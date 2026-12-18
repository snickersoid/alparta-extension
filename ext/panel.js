// ALPARTA: floating panel with a part card over any page. Lives in a Shadow DOM, so site styles do not affect it.
(() => {
  if (window.__alpartaPanel) return;
  const send = msg => new Promise(res => { try { chrome.runtime.sendMessage(msg, r => res(r || { ok: false })); } catch { res({ ok: false }); } });
  let host = null, root = null, stack = [];

  function ensure() {
    if (host && document.documentElement.contains(host)) return;
    host = document.createElement('alparta-panel');
    host.style.cssText = 'position:fixed;top:16px;right:16px;width:380px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;z-index:2147483647;border-radius:16px;box-shadow:0 18px 50px rgba(10,26,63,.28),0 2px 6px rgba(10,26,63,.12);background:#fff;overscroll-behavior:contain';
    root = host.attachShadow({ mode: 'closed' });
    document.documentElement.appendChild(host);
  }
  function close() { if (host) host.remove(); host = null; stack = []; }

  async function show(n, b, push = true) {
    ensure();
    if (push) stack.push({ n, b });
    const handlers = {
      logo: chrome.runtime.getURL('img/word-white.png'),
      onClose: close,
      onBack: stack.length > 1 ? () => { stack.pop(); const p = stack[stack.length - 1]; show(p.n, p.b, false); } : null,
      onOpen: (n2, b2) => show(n2, b2),
      onCopy: t => navigator.clipboard.writeText(t).catch(() => {}),
      onAdd: item => send({ type: 'list-add', item }),
      onAsk: q => send({ type: 'ask', q }),
      onLogin: () => send({ type: 'login-start' }),
      img: async sha => (await send({ type: 'img', sha })).url,
    };
    window.AlpartaCard.render(root, null, handlers);
    const d = await send({ type: 'card', n, b });
    if (!host) return;
    window.AlpartaCard.render(root, d, handlers);
    host.scrollTop = 0;
  }

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg && msg.type === 'alparta-show') { show(msg.n); reply({ ok: true }); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && host) close(); }, true);
  document.addEventListener('mousedown', e => { if (host && !e.composedPath().includes(host) && !(e.target.closest && e.target.closest('alparta-mark'))) close(); }, true);
  window.__alpartaPanel = { show, close };
})();
