// ALPARTA: part card rendering. Shared by the on-page floating panel and the extension popup.
// window.AlpartaCard.render(root, data, {onOpen(number, brand), onCopy(text), onAdd(item), img(sha)})
(() => {
  if (window.AlpartaCard) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c); };

  const CSS = `
  :host{all:initial}
  .al{--navy:#0a1a3f;--blue:#0a5bd8;--sky:#18b0f5;--ink:#0f1b33;--muted:#5d6b85;--line:#e3e8f2;--bg:#f5f7fb;--ok:#12a660;
    font:13.5px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased}
  .al *{box-sizing:border-box}
  .hd{display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(120deg,#0a3fa8 0%,#0a5bd8 45%,#18b0f5 100%);color:#fff}
  .hd img{height:15px;display:block}.hd .sp{flex:1}
  .hd button{all:unset;cursor:pointer;color:#fff;opacity:.85;font-size:18px;line-height:1;padding:2px 6px;border-radius:6px}
  .hd button:hover{opacity:1;background:rgba(255,255,255,.15)}
  .bd{padding:14px 14px 6px}
  .top{display:flex;gap:12px;align-items:flex-start}
  .ph{width:64px;height:64px;border-radius:10px;border:1px solid var(--line);object-fit:contain;background:#fff;flex:none}
  .tt{flex:1;min-width:0}
  .num{font-size:17px;font-weight:800;letter-spacing:.01em;word-break:break-all}
  .br{font-size:12px;font-weight:700;color:var(--blue);text-transform:uppercase;letter-spacing:.04em}
  .nm{color:var(--muted);margin-top:2px}
  .tag{display:inline-block;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px;margin-top:6px;background:#eaf0fb;color:#0f2a66}
  .acts{display:flex;gap:6px;margin:12px 0 4px}
  .btn{all:unset;box-sizing:border-box;cursor:pointer;font-weight:700;font-size:12.5px;padding:7px 11px;border-radius:9px;background:#eaf0fb;color:#0f2a66;transition:.15s}
  .btn:hover{background:#dfe8f8}.btn.pr{background:var(--blue);color:#fff}.btn.pr:hover{background:#0848b0}.btn.done{background:#e3f6ec;color:#0b7a45}
  .sec{border-top:1px solid var(--line);margin-top:10px;padding-top:10px}
  .sh{display:flex;align-items:center;justify-content:space-between;cursor:pointer;user-select:none;font-weight:800;font-size:13px}
  .sh .c{color:var(--muted);font-weight:600;font-size:12px}
  .sh:after{content:"▾";color:var(--muted);margin-left:6px;transition:.15s}.sec.cl .sh:after{transform:rotate(-90deg)}
  .sec.cl .sb{display:none}
  .sb{margin-top:8px}
  .grp{display:flex;gap:8px;align-items:baseline;padding:4px 0;border-bottom:1px dashed #edf1f7}
  .grp:last-child{border-bottom:0}
  .gb{width:112px;flex:none;font-weight:700;font-size:12px;color:var(--navy);word-break:break-word}
  .chips{display:flex;flex-wrap:wrap;gap:4px;flex:1}
  .ch{all:unset;cursor:pointer;font:600 12.5px/1.3 ui-monospace,SFMono-Regular,Consolas,monospace;padding:3px 7px;border-radius:7px;background:var(--bg);border:1px solid var(--line);color:var(--ink)}
  .ch:hover{border-color:var(--blue);color:var(--blue)}
  .ch .s{color:var(--ok);margin-left:3px;font-family:inherit}
  .ch .v{color:var(--muted);font-size:10.5px;margin-left:3px}
  .an{color:var(--muted);font-size:11.5px;margin:-1px 0 0 120px}
  .mk{font-weight:800;font-size:12px;color:var(--navy);margin-top:6px}
  .md{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:2px 0}
  .md .y{color:var(--muted);white-space:nowrap}
  .md .e{color:var(--muted);font-size:11.5px}
  .kv{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;padding:2px 0}.kv span:first-child{color:var(--muted)}
  .more{color:var(--muted);font-size:12px;margin-top:4px}
  .oth{display:flex;flex-wrap:wrap;gap:4px}
  .empty{padding:18px 4px;text-align:center;color:var(--muted)}
  .empty b{display:block;color:var(--ink);font-size:15px;margin-bottom:4px}
  .ft{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;border-top:1px solid var(--line);background:var(--bg);font-size:11.5px;color:var(--muted)}
  .ft a{color:var(--blue);text-decoration:none;font-weight:700}
  .ld{padding:26px;text-align:center;color:var(--muted)}
  .sp1{display:inline-block;width:18px;height:18px;border:2.5px solid #cfe0fb;border-top-color:var(--blue);border-radius:50%;animation:r .8s linear infinite;vertical-align:middle;margin-right:8px}
  @keyframes r{to{transform:rotate(360deg)}}
  .note{font-size:11.5px;color:var(--muted);margin-top:6px}
  `;

  function section(title, count, body, open) {
    if (!body) return '';
    return `<div class="sec${open ? '' : ' cl'}"><div class="sh">${esc(title)} <span class="c">${count != null ? esc(count) : ''}</span></div><div class="sb">${body}</div></div>`;
  }
  const chip = (it, brand) => `<button class="ch" data-n="${esc(it.number)}" data-b="${esc(brand || it.brand || '')}" title="Открыть карточку${it.name ? ': ' + esc(it.name) : ''}">${esc(it.number)}${it.sure ? '<span class="s" title="Подтверждено несколькими источниками">✓</span>' : ''}${it.via === 'oem' ? '<span class="v" title="Связь через оригинальный номер">OE</span>' : ''}</button>`;

  function body(d, hs) {
    hs = hs || {};
    if (!d) return `<div class="ld"><span class="sp1"></span>Ищу в базе ALPARTA…</div>`;
    if (d.error === 'limit') return d.user || !hs.onLogin
      ? `<div class="empty"><b>На сегодня лимит поиска исчерпан</b>Расширение бесплатное, поэтому у него есть дневной лимит запросов. Завтра поиск снова заработает.</div>`
      : `<div class="empty"><b>Гостевой лимит на сегодня исчерпан</b>Войдите в аккаунт ALPARTA — почтой или через Telegram — и лимит вырастет в 4 раза: 600 карточек в день.<div style="margin-top:12px"><button class="btn pr" data-act="login">Войти в ALPARTA</button></div></div>`;
    if (d.error === 'bad_number') return `<div class="empty"><b>Это не похоже на номер детали</b>Выделите артикул целиком: например, OC90 или 0 986 452 041.</div>`;
    if (!d.ok && d.error === 'offline') return `<div class="empty"><b>Нет связи с ALPARTA</b>Проверьте интернет и попробуйте ещё раз.</div>`;
    if (!d.ok) return `<div class="empty"><b>База не успела ответить</b>Попробуйте ещё раз через несколько секунд.</div>`;
    if (!d.found) return `<div class="empty"><b>Номер ${esc(d.number)} пока не найден</b>Мы поставили его в очередь на поиск по каталогам и сообщим уведомлением, когда найдём, обычно в течение дня. Если номер выделен не целиком, выделите его заново.</div>`;
    let h = `<div class="top">${d.photos && d.photos[0] ? `<img class="ph" data-sha="${esc(d.photos[0])}" alt="">` : ''}<div class="tt">
      <div class="br">${esc(d.brand)}</div><div class="num">${esc(d.number)}</div>${d.name ? `<div class="nm">${esc(d.name)}</div>` : ''}
      ${d.isOem ? '<span class="tag">Оригинальный номер производителя авто</span>' : ''}</div></div>
      <div class="acts"><button class="btn pr" data-act="copy">Копировать номер</button><button class="btn" data-act="add">☆ В список</button>${hs.onAsk ? '<button class="btn" data-act="ask">💬 Спросить</button>' : ''}</div>`;
    const an = (d.analogs || []).map(g => `<div class="grp"><div class="gb">${esc(g.brand)}</div><div class="chips">${g.items.map(it => chip(it, g.brand)).join('')}</div></div>`).join('');
    const anMore = d.analogsTotal > (d.analogs || []).reduce((s, g) => s + g.items.length, 0) ? `<div class="more">Показаны главные из ${esc(d.analogsTotal)}. ✓ — подтверждено несколькими источниками, OE — связь через оригинальный номер.</div>` : `<div class="more">✓ — подтверждено несколькими источниками.</div>`;
    h += section('Аналоги других брендов', d.analogsTotal || '', an ? an + anMore : (d.partial ? '<div class="note">Аналоги не успели загрузиться. Откройте карточку ещё раз через минуту.</div>' : ''), true);
    const byB = new Map(); for (const o of d.oem || []) { const a = byB.get(o.brand) || []; a.push(o); byB.set(o.brand, a); }
    const oem = [...byB.entries()].map(([b, items]) => `<div class="grp"><div class="gb">${esc(b)}</div><div class="chips">${items.map(it => chip(it, b)).join('')}</div></div>`).join('');
    h += section(d.isOem ? 'Номера других автопроизводителей' : 'Оригинальные номера (OE)', d.oemTotal || '', oem, !d.isOem && !an);
    const rp = (d.replacements || []).map(r => `<div class="kv"><span>${r.kind === 'new' ? 'Новый номер' : 'Прежний номер'}</span>${chip(r, r.brand)}</div>`).join('')
      + ((d.own || []).length ? `<div class="kv"><span>Другие номера ${esc(d.brand)}</span><span class="chips" style="justify-content:flex-end">${d.own.map(n => chip({ number: n }, d.brand)).join('')}</span></div>` : '')
      + ((d.ean || []).length ? `<div class="kv"><span>Штрихкод EAN</span><span>${d.ean.map(esc).join(', ')}</span></div>` : '');
    h += section('Замены и другие номера', '', rp, false);
    const ap = (d.applic || []).map(a => `<div class="mk">${esc(a.make)}</div>` + a.models.map(m => `<div class="md"><div>${esc(m.model)}${m.engines.length ? `<div class="e">${esc(m.engines.join(' · '))}</div>` : ''}</div><div class="y">${esc(m.years)}</div></div>`).join('') + (a.more ? `<div class="more">и ещё ${plural(a.more, 'модель', 'модели', 'моделей')}</div>` : '')).join('');
    h += section('Подходит к машинам', d.applicTotal ? plural(d.applicTotal, 'вариант', 'варианта', 'вариантов') : '', ap ? ap + '<div class="note">По данным каталогов. Перед покупкой сверьте по VIN или с продавцом.</div>' : '', false);
    if (!an && !oem && !rp && !ap) h += `<div class="note" style="margin-top:12px">Аналогов и применяемости для этого номера в базе пока нет.</div>`;
    const at = (d.attrs || []).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('');
    h += section('Характеристики', '', at, false);
    const ot = (d.others || []).map(b => `<button class="ch" data-n="${esc(d.number)}" data-b="${esc(b)}">${esc(b)}</button>`).join('');
    h += section('Этот же номер у других брендов', (d.others || []).length || '', ot ? `<div class="oth">${ot}</div>` : '', false);
    return h;
  }

  function render(root, d, h) {
    root.innerHTML = `<style>${CSS}</style><div class="al">${h.header === false ? '' : `<div class="hd"><img src="${esc(h.logo || '')}" alt="ALPARTA"><span class="sp"></span>${h.onBack ? '<button data-act="back" title="Назад">←</button>' : ''}${h.onClose ? '<button data-act="close" title="Закрыть">×</button>' : ''}</div>`}
      <div class="bd">${body(d, h)}</div>
      ${h.header === false ? '' : '<div class="ft"><span>Данные: <a href="https://alparta.ru/?utm_source=alparta-extension" target="_blank" rel="noopener">ALPARTA Data</a></span><span>часть <a href="https://alparta.ru/?utm_source=extension" target="_blank" rel="noopener">alparta.ru</a></span></div>'}</div>`;
    const $ = s => root.querySelectorAll(s);
    $('.sh').forEach(x => x.onclick = () => x.parentElement.classList.toggle('cl'));
    $('.ch').forEach(x => x.onclick = () => h.onOpen && h.onOpen(x.dataset.n, x.dataset.b));
    $('[data-act=close]').forEach(x => x.onclick = () => h.onClose());
    $('[data-act=back]').forEach(x => x.onclick = () => h.onBack());
    $('[data-act=copy]').forEach(x => x.onclick = async () => { await h.onCopy(d.number); x.textContent = 'Скопировано'; x.classList.add('done'); setTimeout(() => { x.textContent = 'Копировать номер'; x.classList.remove('done'); }, 1500); });
    $('[data-act=login]').forEach(x => x.onclick = () => h.onLogin && h.onLogin());
    $('[data-act=ask]').forEach(x => x.onclick = () => h.onAsk((d.brand ? d.brand + ' ' : '') + d.number + (d.name ? ' (' + d.name + ')' : '') + ' — подберите, пожалуйста, аналоги и цены'));
    $('[data-act=add]').forEach(x => x.onclick = async () => { await h.onAdd({ brand: d.brand, number: d.number, name: d.name || '', url: location.href.startsWith('http') ? location.href : '' }); x.textContent = '★ В списке'; x.classList.add('done'); });
    $('img.ph').forEach(async x => { x.src = await h.img(x.dataset.sha); x.onerror = () => x.remove(); });
  }
  window.AlpartaCard = { render, esc };
})();
