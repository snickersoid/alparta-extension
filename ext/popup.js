// ALPARTA: extension popup: search by number, recent items, my list with export, settings.
const $ = s => document.querySelector(s);
const esc = s => window.AlpartaCard.esc(s);
const send = msg => new Promise(res => chrome.runtime.sendMessage(msg, r => res(r || { ok: false })));
const cardEl = $('#card'), mainEl = $('#main');
const shadow = cardEl.attachShadow({ mode: 'open' });
let stack = [];

async function open(n, b, push = true) {
  if (!n) return;
  if (push) stack.push({ n, b });
  cardEl.style.display = 'block'; mainEl.style.display = 'none';
  const h = {
    header: false,
    onOpen: (n2, b2) => open(n2, b2),
    onCopy: t => navigator.clipboard.writeText(t),
    onAdd: async item => { await send({ type: 'list-add', item }); drawList(); },
    onAsk: q => showTab('ai', q),
    onLogin: () => login(),
    img: async sha => (await send({ type: 'img', sha })).url,
  };
  window.AlpartaCard.render(shadow, null, h);
  const d = await send({ type: 'card', n, b });
  window.AlpartaCard.render(shadow, d, h);
  // "back to list" button over the card
  const back = document.createElement('div');
  back.innerHTML = `<div style="padding:8px 14px 0"><button class="btn" id="back">← ${stack.length > 1 ? 'Назад' : 'К недавним'}</button></div>`;
  cardEl.shadowRoot.prepend(back);
  back.querySelector('#back').onclick = () => { stack.pop(); const p = stack[stack.length - 1]; if (p) open(p.n, p.b, false); else home(); };
  back.querySelector('#back').style.cssText = 'border:0;border-radius:9px;padding:7px 11px;font:700 12.5px/1 -apple-system,Segoe UI,Arial;background:#eaf0fb;color:#0f2a66;cursor:pointer';
  drawRecent();
}
function home() { stack = []; cardEl.style.display = 'none'; mainEl.style.display = 'block'; drawRecent(); drawList(); }

const row = (x, i, del) => `<div class="item" data-n="${esc(x.number)}" data-b="${esc(x.brand)}"><div class="tx"><div class="b">${esc(x.brand)}</div><div class="n">${esc(x.number)}</div>${x.name ? `<div class="m">${esc(x.name)}</div>` : ''}</div>${del ? `<button class="x" data-i="${i}" title="Убрать из списка">×</button>` : ''}</div>`;
function bindRows(el) {
  el.querySelectorAll('.item').forEach(x => x.onclick = e => { if (e.target.classList.contains('x')) return; open(x.dataset.n, x.dataset.b); });
}
async function drawRecent() {
  const { recent = [] } = await chrome.storage.local.get('recent');
  const el = $('#p-recent');
  el.innerHTML = recent.length ? recent.map(x => row(x)).join('') : `<div class="empty"><b>Здесь появятся ваши поиски</b>Введите номер детали выше или выделите его на любом сайте и нажмите правую кнопку мыши.</div>`;
  bindRows(el);
}
async function drawList() {
  const { list = [] } = await chrome.storage.local.get('list');
  $('#lc').textContent = list.length ? '(' + list.length + ')' : '';
  const el = $('#p-list');
  el.innerHTML = list.length
    ? `<div class="bar"><button class="btn pr" id="csv">Скачать для Excel</button><button class="btn" id="copyall">Копировать номера</button><button class="btn" id="clear">Очистить</button></div>` + list.map((x, i) => row(x, i, true)).join('')
    : `<div class="empty"><b>Список пуст</b>Нажмите «☆ В список» в карточке детали, чтобы собрать детали с разных сайтов в одном месте и выгрузить в Excel.</div>`;
  bindRows(el);
  el.querySelectorAll('.x').forEach(b => b.onclick = async () => { list.splice(+b.dataset.i, 1); await chrome.storage.local.set({ list }); drawList(); });
  const csv = el.querySelector('#csv'); if (csv) csv.onclick = () => {
    const q = s => '"' + String(s || '').replace(/"/g, '""') + '"';
    const text = '﻿' + ['Бренд;Номер;Название;Где найдено;Добавлено', ...list.map(x => [x.brand, x.number, x.name, x.url, new Date(x.at).toLocaleString('ru-RU')].map(q).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = 'alparta-spisok-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  };
  const ca = el.querySelector('#copyall'); if (ca) ca.onclick = async () => { await navigator.clipboard.writeText(list.map(x => x.brand + ' ' + x.number).join('\n')); ca.textContent = 'Скопировано'; };
  const cl = el.querySelector('#clear'); if (cl) cl.onclick = async () => { if (confirm('Очистить весь список?')) { await chrome.storage.local.set({ list: [] }); drawList(); } };
}

// AI assistant: the same page as alparta.ru/assistant, embedded in a tab (loaded on first open)
const AI = 'https://alparta.ru/assistant?embed=1&utm_source=extension';
function showTab(t, q) {
  if (t === 'ai') { cardEl.style.display = 'none'; mainEl.style.display = 'block'; stack = []; }
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
  document.body.classList.toggle('ai', t === 'ai');
  if (t === 'ai') { const f = $('#aiframe'); const src = AI + (q ? '&q=' + encodeURIComponent(q) : ''); if (q || !f.src) f.src = src; }
  chrome.storage.local.set({ tab: t });
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.t));
$('#aitab').onclick = () => { send({ type: 'ask', q: '', side: false }); window.close(); };
// the side panel opens directly from a click in the popup
$('#aiside').onclick = async () => {
  const ff = globalThis.browser && browser.sidebarAction;
  if (!chrome.sidePanel && !ff) { send({ type: 'ask', q: '', side: false }); return window.close(); }
  chrome.storage.session.set({ askSide: '' });
  try { if (chrome.sidePanel) { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); await chrome.sidePanel.open({ windowId: t.windowId }); } else await browser.sidebarAction.open(); }
  catch { send({ type: 'ask', q: '', side: false }); }
  window.close();
};

// ---------- ALPARTA account ----------
async function login() { await send({ type: 'login-start' }); window.close(); }
async function drawAccount() {
  const a = await send({ type: 'account' }); const el = $('#acc');
  if (a.user) {
    const who = a.user.email || (a.user.tg ? '@' + a.user.tg : '') || a.user.name || 'аккаунт ALPARTA';
    el.innerHTML = `<div class="who"><span><b>Вы вошли</b><span style="color:var(--muted)">${esc(who)} · 600 карточек в день</span></span><button class="btn" id="logout">Выйти</button></div><p style="margin:10px 0 0"><a href="https://alparta.ru/lk?utm_source=extension" target="_blank" style="color:var(--blue);font-weight:700;text-decoration:none">Открыть кабинет alparta.ru →</a></p>`;
    $('#logout').onclick = async () => { await send({ type: 'logout' }); drawAccount(); drawNudge(); };
  } else {
    el.innerHTML = `<b>Войдите в ALPARTA</b><p>${a.waiting ? 'Ждём подтверждения на странице входа… Если закрыли её, нажмите ещё раз.' : 'Почтой или через Telegram. Лимит вырастет в 4 раза — 600 карточек в день, аккаунт работает и на сайте, и в боте.'}</p><button class="btn pr" id="login">Войти</button>`;
    $('#login').onclick = login;
  }
}
async function drawNudge() {
  const a = await send({ type: 'account' }); const { recent = [], nudgeX = 0 } = await chrome.storage.local.get(['recent', 'nudgeX']);
  const el = $('#nudge');
  if (a.user || recent.length < 3 || Date.now() - nudgeX < 3 * 864e5) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="nudge"><span><b>Войдите в ALPARTA</b> — 600 карточек в день вместо 150. Почтой или через Telegram.</span><button class="btn pr" id="nl">Войти</button><button class="x2" id="nx" title="Скрыть">×</button></div>`;
  $('#nl').onclick = login; $('#nx').onclick = async () => { await chrome.storage.local.set({ nudgeX: Date.now() }); drawNudge(); };
}
$('#f').onsubmit = e => { e.preventDefault(); const v = $('#q').value.trim(); if (v) open(v); };
chrome.storage.local.get('highlight').then(st => { $('#hl').checked = st.highlight !== false; });
$('#hl').onchange = e => chrome.storage.local.set({ highlight: e.target.checked });
$('#ver').textContent = 'версия ' + chrome.runtime.getManifest().version;

// Firefox grants site access on request: if there is no access to alparta.ru, ask with one button
async function ffAccess() {
  if (!(globalThis.browser && browser.permissions)) return;
  const need = { origins: chrome.runtime.getManifest().host_permissions || [] };
  if (await browser.permissions.contains(need)) return;
  const bar = document.createElement('div'); bar.className = 'nudge';
  bar.innerHTML = '<span><b>Разрешите доступ</b> к alparta.ru и сайтам запчастей — без него расширение не сможет искать.</span><button class="btn pr">Разрешить</button>';
  bar.querySelector('button').onclick = async () => { if (await browser.permissions.request(need)) bar.remove(); };
  document.body.prepend(bar);
}
ffAccess();
(async () => {
  drawRecent(); drawList(); drawAccount(); drawNudge();
  const { tab } = await chrome.storage.local.get('tab'); if (tab === 'ai') showTab('ai');
  const { pending } = await chrome.storage.session.get('pending');
  if (pending) { await chrome.storage.session.remove('pending'); $('#q').value = pending; open(pending); }
  const qn = new URLSearchParams(location.search).get('n');   // opened from the "ALPARTA found the part" notification
  if (qn && !pending) { chrome.action.setBadgeText({ text: '' }); $('#q').value = qn; open(qn); }
  $('#q').focus();
})();
