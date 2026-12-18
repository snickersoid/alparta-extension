// ALPARTA: background part of the extension. Talks to the alparta.ru server, keeps the install key,
// caches part cards, keeps the parts list and opens a card from the right-click menu.
const API = 'https://alparta.ru/ext/v1';
const CACHE_MIN = 60;   // keep a card for an hour so a repeated view does not spend the quota

async function getKey(force) {
  const st = await chrome.storage.local.get(['key', 'ukey']);
  if (st.ukey && !force) return st.ukey;            // signed-in user: alparta.ru account key
  if (st.key && !force) return st.key;
  const r = await fetch(API + '/hello', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: chrome.runtime.getManifest().version }) });
  const d = await r.json().catch(() => ({}));
  if (!d.key) throw new Error(d.error === 'limit' ? 'limit' : 'offline');
  await chrome.storage.local.set({ key: d.key });
  return d.key;
}

async function api(path, init = {}, retry = true) {
  const key = await getKey();
  const r = await fetch(API + path, { ...init, headers: { ...(init.headers || {}), 'x-alparta-key': key } });
  if (r.status === 401 && retry) {
    const { ukey } = await chrome.storage.local.get('ukey');
    if (ukey && key === ukey) await chrome.storage.local.remove(['ukey', 'user']); else await getKey(true);
    return api(path, init, false);
  }
  const d = await r.json().catch(() => ({ ok: false, error: 'offline' }));
  if (r.status === 429) return { ok: false, error: 'limit', limit: d.limit, user: !!d.user };
  return d;
}

const normNum = s => String(s || '').toUpperCase().replace(/[^0-9A-ZА-Я]/g, '');

async function card(n, b, host) {
  const k = 'c:' + normNum(n) + '|' + (b || '');
  const ses = await chrome.storage.session.get(k);
  if (ses[k] && Date.now() - ses[k].at < CACHE_MIN * 60e3) return ses[k].d;
  const d = await api('/card?n=' + encodeURIComponent(n) + (b ? '&b=' + encodeURIComponent(b) : '') + (host ? '&h=' + encodeURIComponent(host) : ''));
  if (d && d.ok && !d.found) await pendingAdd(n, host);   // not found: queue it for lookup, notify later
  if (d && d.ok) {
    await chrome.storage.session.set({ [k]: { at: Date.now(), d } });
    if (d.found) {   // recent search history for the extension popup
      const { recent = [] } = await chrome.storage.local.get('recent');
      const item = { brand: d.brand, number: d.number, name: d.name || '' };
      const next = [item, ...recent.filter(x => !(x.brand === item.brand && normNum(x.number) === normNum(item.number)))].slice(0, 12);
      await chrome.storage.local.set({ recent: next });
    }
  }
  return d;
}

// ---------- not-found numbers: re-check and notify when the part appears ----------
// The server puts a not-found number first in its queue; here we ask again hourly (at most once per 30 minutes
// per number, for 7 days at most), and when the card is found we show a notification.
async function pendingAdd(n, host) {
  const { pendingNums = [] } = await chrome.storage.local.get('pendingNums');
  const nf = normNum(n); if (!nf || pendingNums.some(x => x.nf === nf)) return;
  pendingNums.unshift({ nf, n: String(n).trim().slice(0, 40), host: host || '', at: Date.now(), checked: Date.now() });
  await chrome.storage.local.set({ pendingNums: pendingNums.slice(0, 30) });
  chrome.alarms.create('alparta-pending', { periodInMinutes: 60 });
}
async function pendingCheck() {
  const { pendingNums = [] } = await chrome.storage.local.get('pendingNums');
  const keep = [], found = [];
  for (const p of pendingNums) {
    if (Date.now() - p.at > 7 * 86400e3) continue;
    if (Date.now() - (p.checked || 0) < 30 * 60e3) { keep.push(p); continue; }
    const d = await api('/card?n=' + encodeURIComponent(p.n)).catch(() => null);
    if (d && d.ok && d.found) found.push({ p, d }); else keep.push({ ...p, checked: Date.now() });
  }
  await chrome.storage.local.set({ pendingNums: keep });
  for (const { p, d } of found) {
    chrome.notifications?.create('alparta-found:' + p.n, { type: 'basic', iconUrl: 'icons/128.png', title: 'ALPARTA нашла деталь',
      message: (d.brand ? d.brand + ' ' : '') + d.number + (d.name ? ' — ' + d.name : '') + '. Нажмите, чтобы открыть карточку.', priority: 1 });
  }
  if (found.length) { chrome.action.setBadgeText({ text: String(found.length) }); chrome.action.setBadgeBackgroundColor({ color: '#0a5bd8' }); }
  if (!keep.length) chrome.alarms.clear('alparta-pending');
}
chrome.notifications?.onClicked.addListener(id => {
  if (!id.startsWith('alparta-found:')) return;
  chrome.action.setBadgeText({ text: '' });
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?n=' + encodeURIComponent(id.slice(14))) });
});

async function listAdd(item) {
  const { list = [] } = await chrome.storage.local.get('list');
  const key = (item.brand || '') + '|' + normNum(item.number);
  if (!list.some(x => (x.brand || '') + '|' + normNum(x.number) === key)) list.unshift({ ...item, at: Date.now() });
  await chrome.storage.local.set({ list: list.slice(0, 500) });
  return list.length;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    try {
      if (msg.type === 'card') { let host = ''; try { host = sender.tab && sender.tab.url ? new URL(sender.tab.url).hostname : ''; } catch { /* */ } return reply(await card(msg.n, msg.b, host)); }
      if (msg.type === 'detect') return reply(await api('/detect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ n: msg.nums }) }));
      if (msg.type === 'list-add') return reply({ ok: true, count: await listAdd(msg.item) });
      if (msg.type === 'img') return reply({ url: API + '/img/' + msg.sha + '.jpg' });
      if (msg.type === 'ask') { if (!(msg.side !== false && sender.tab && openSide(sender.tab, msg.q))) await openAssistant(msg.q); return reply({ ok: true }); }
      if (msg.type === 'side') { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); if (!openSide(t, msg.q || '')) await openAssistant(msg.q); return reply({ ok: true }); }
      if (msg.type === 'login-start') { await loginStart(); return reply({ ok: true }); }
      if (msg.type === 'logout') { await chrome.storage.local.remove(['ukey', 'user']); return reply({ ok: true }); }
      if (msg.type === 'account') { const { user, ukey, xcode } = await chrome.storage.local.get(['user', 'ukey', 'xcode']); return reply({ user: ukey ? user || {} : null, waiting: !!xcode }); }
      reply({ ok: false });
    } catch (e) { reply({ ok: false, error: String(e.message || e) }); }
  })();
  return true;
});

// ---------- alparta.ru account sign-in ----------
const SITE = 'https://alparta.ru';
async function loginStart() {
  const a = new Uint8Array(18); crypto.getRandomValues(a);
  const code = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await chrome.storage.local.set({ xcode: code, xat: Date.now() });
  chrome.alarms.create('alparta-login', { periodInMinutes: 0.5 });
  await chrome.tabs.create({ url: SITE + '/x/login?code=' + code });
}
async function loginPoll() {
  const { xcode, xat } = await chrome.storage.local.get(['xcode', 'xat']);
  if (!xcode) { chrome.alarms.clear('alparta-login'); return; }
  if (Date.now() - (xat || 0) > 30 * 60e3) { await chrome.storage.local.remove(['xcode', 'xat']); chrome.alarms.clear('alparta-login'); return; }
  try {
    const d = await (await fetch(SITE + '/api/xlink?code=' + encodeURIComponent(xcode))).json();
    if (d.ok && d.linked && d.key) {
      await chrome.storage.local.set({ ukey: d.key, user: d.user || {} });
      await chrome.storage.local.remove(['xcode', 'xat']); chrome.alarms.clear('alparta-login');
      chrome.action.setBadgeText({ text: '✓' }); chrome.action.setBadgeBackgroundColor({ color: '#12a660' }); setTimeout(() => chrome.action.setBadgeText({ text: '' }), 8000);
    } else if (!d.ok) { await chrome.storage.local.remove(['xcode', 'xat']); chrome.alarms.clear('alparta-login'); }
  } catch { /* network error: retry on the next step */ }
}
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'alparta-login') loginPoll(); if (a.name === 'alparta-pending') pendingCheck(); });
// the sign-in page was updated (e-mail sign-in or confirmation in Telegram): check immediately
chrome.tabs.onUpdated.addListener((id, info, tab) => { if (info.status === 'complete' && tab.url && tab.url.startsWith(SITE + '/x/login')) loginPoll(); });

// ALPARTA AI assistant: the same as on store sites, the alparta.ru/assistant page
const ASSISTANT = 'https://alparta.ru/assistant';
// side panel: opens only in response to a user action (click, menu), so call it immediately, without awaiting
function openSide(tab, q) {
  const ff = globalThis.browser && browser.sidebarAction;   // Firefox: its own sidebar
  if ((!chrome.sidePanel && !ff) || !tab) return false;
  chrome.storage.session.set({ askSide: q || '' });
  (chrome.sidePanel ? chrome.sidePanel.open({ windowId: tab.windowId }) : browser.sidebarAction.open()).catch(() => openAssistant(q));
  return true;
}
async function openAssistant(q) {
  const url = ASSISTANT + '?utm_source=extension' + (q ? '&q=' + encodeURIComponent(String(q).slice(0, 200)) : '');
  const [t] = await chrome.tabs.query({ url: ASSISTANT + '*' });
  if (t && !q) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
  else await chrome.tabs.create({ url });
}

// show the card on the current tab: listed sites already have the script, on others it is injected on click
async function showOnTab(tab, text) {
  const n = String(text || '').trim().slice(0, 40);
  if (!tab || !tab.id || !n) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'alparta-show', n });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['card.js', 'panel.js'] });
      await chrome.tabs.sendMessage(tab.id, { type: 'alparta-show', n });
    } catch {   // browser internal pages: open the extension popup with search
      await chrome.storage.session.set({ pending: n });
      chrome.action.openPopup?.().catch(() => {});
    }
  }
}

chrome.runtime.onInstalled.addListener(async (info) => {
  chrome.contextMenus.create({ id: 'alparta-lookup', title: 'Найти в ALPARTA: «%s»', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'alparta-ask', title: 'Спросить ИИ-консультанта ALPARTA', contexts: ['selection', 'page'] });
  getKey().catch(() => {});
  if (info.reason === 'install') chrome.tabs.create({ url: 'https://alparta.ru/extension/?installed=1' });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'alparta-lookup') showOnTab(tab, info.selectionText);
  if (info.menuItemId === 'alparta-ask') { if (!openSide(tab, info.selectionText || '')) openAssistant(info.selectionText || ''); }
});
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== 'lookup-selection' || !tab) return;
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(getSelection() || '') });
    if (r && r.result) showOnTab(tab, r.result); else chrome.action.openPopup?.().catch(() => {});
  } catch { chrome.action.openPopup?.().catch(() => {}); }
});
