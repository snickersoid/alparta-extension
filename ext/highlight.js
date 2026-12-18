// ALPARTA: finds part numbers in the page text on parts sites and puts a badge next to them.
// Numbers are detected in the browser; only the candidates themselves (up to 40 at a time) go to the server, never the page text.
(() => {
  if (window.__alpartaHL) return; window.__alpartaHL = true;
  const send = msg => new Promise(res => { try { chrome.runtime.sendMessage(msg, r => res(r || { ok: false })); } catch { res({ ok: false }); } });
  const norm = s => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  // part number: 5-20 chars, contains a digit; groups via hyphen, dot or slash. Spaces allowed only in known
  // formats (Bosch "0 986 452 041", VAG "1K0 615 301 AA"), otherwise model and years get glued: "A3 08/10"
  const RX = /(?<![0-9A-Za-zА-Яа-я])(?:\d \d{3} \d{3} \d{3}|[0-9A-Z]{3} \d{3} \d{3}(?: [A-Z]{1,3})?|(?=[0-9A-Za-z\-./]*\d)[0-9A-Za-z]{1,14}(?:[\-./][0-9A-Za-z]{1,14}){0,4})(?![0-9A-Za-zА-Яа-я])/g;
  const STOP = /^(?:\d{1,4}|(?:19|20)\d\d|\d+(?:MM|ММ|KG|L|W|V|ML|ШТ|PCS|RUB|ГБ|GB)|[A-Z]+\d{1,2}|\d{1,2}[A-Z]+)$/;
  const known = new Map();    // normalized number -> true/false
  const askedTotal = { n: 0 };
  let enabled = true, busy = false;

  const skipTag = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'SVG', 'ALPARTA-MARK', 'ALPARTA-PANEL']);
  function textNodes(rootEl) {
    const out = []; const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement; if (!p || skipTag.has(p.tagName) || p.isContentEditable || p.closest('alparta-mark,[data-alparta]')) return NodeFilter.FILTER_REJECT;
        return /\d/.test(n.nodeValue) && n.nodeValue.length < 400 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      } });
    while (w.nextNode() && out.length < 4000) out.push(w.currentNode);
    return out;
  }
  function candidates(nodes) {
    const found = new Map();
    for (const t of nodes) for (const m of t.nodeValue.matchAll(RX)) {
      const raw = m[0].trim(); const n = norm(raw);
      if (n.length < 5 || n.length > 20 || STOP.test(n) || /^\d{5,6}$/.test(n) && /\d\s?(₽|руб)/i.test(t.nodeValue)) continue;
      if (/^\+?\d[\d \-()]{9,}$/.test(raw) && /^[78]9/.test(n)) continue;   // phone numbers
      // dates, amounts with digit groups, counters: "13.10.2026", "500 000", "19516" are frequent false matches
      if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}$/.test(raw) || /^\d{1,3}( \d{3})+$/.test(raw)) continue;
      if (/^\d+$/.test(n) && (n.length < 7 || /^(19|20)\d\d/.test(n) && n.length === 8)) continue;
      const tail = t.nodeValue.slice(m.index + m[0].length, m.index + m[0].length + 14);
      if (/^\s*(₽|руб|р\.|км|шт|мм|л\.с|%|просм|отзыв|коммент|лайк|подпис|год|лет)/i.test(tail)) continue;
      if (!found.has(n)) found.set(n, []); found.get(n).push({ t, raw, i: m.index });
      // "0986452041/OP575": two numbers via slash, check each one separately too
      if (raw.includes('/')) { let off = 0; for (const part of raw.split('/')) { const pn = norm(part);
        if (pn.length >= 5 && /\d/.test(pn) && pn !== n) { if (!found.has(pn)) found.set(pn, []); found.get(pn).push({ t, raw: part, i: m.index + off }); } off += part.length + 1; } }
    }
    return found;
  }
  function mark(t, raw, i) {
    if (!t.parentNode || t.nodeValue.substr(i, raw.length) !== raw) return;
    // wrap the number in a marked span: the next pass will not touch this text again
    const mid = t.splitText(i); mid.splitText(raw.length);
    const wrap = document.createElement('span'); wrap.setAttribute('data-alparta', '1');
    mid.parentNode.insertBefore(wrap, mid); wrap.appendChild(mid);
    const b = document.createElement('alparta-mark');
    b.setAttribute('data-alparta', '1'); b.title = 'ALPARTA: аналоги и оригинальные номера для ' + raw;
    b.style.cssText = 'display:inline-block;width:15px;height:15px;margin:0 2px 0 4px;vertical-align:-2px;cursor:pointer;border-radius:4px;background:#0a5bd8 url(' + chrome.runtime.getURL('img/badge.png') + ') center/13px no-repeat;box-shadow:0 1px 2px rgba(10,26,63,.25);flex:none';
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); window.__alpartaPanel && window.__alpartaPanel.show(raw); }, true);
    wrap.appendChild(b);
  }
  async function scan() {
    if (!enabled || busy || askedTotal.n > 200) return;
    busy = true;
    try {
      const cands = candidates(textNodes(document.body));
      const ask = [...cands.keys()].filter(n => !known.has(n)).slice(0, 40);
      if (ask.length) {
        askedTotal.n += ask.length;
        const r = await send({ type: 'detect', nums: ask });
        const ok = new Set((r && r.known) || []);
        for (const n of ask) known.set(n, ok.has(n));
      }
      // mark from the end of the text to the start: offsets of not-yet-marked numbers in the same node stay valid
      const todo = [];
      for (const [n, occ] of cands) if (known.get(n)) todo.push(...occ.slice(0, 2));
      todo.sort((a, b) => b.i - a.i).slice(0, 80).forEach(o => mark(o.t, o.raw, o.i));
    } finally { busy = false; }
  }
  chrome.storage.local.get('highlight').then(st => {
    enabled = st.highlight !== false;
    if (!enabled) return;
    setTimeout(scan, 800);
    let tm = null; new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(scan, 1500); }).observe(document.body, { childList: true, subtree: true });
  });
})();
