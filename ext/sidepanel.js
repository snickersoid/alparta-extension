// ALPARTA: AI assistant in the browser side panel (next to any site). Same page as alparta.ru/assistant.
// A question can be passed via storage.session.askSide ("Ask" button, context menu).
const AI = 'https://alparta.ru/assistant?embed=1&utm_source=extension-side';
const f = document.getElementById('f');
async function load() {
  const { askSide } = await chrome.storage.session.get('askSide');
  if (askSide) { await chrome.storage.session.remove('askSide'); f.src = AI + '&q=' + encodeURIComponent(askSide); }
  else if (!f.src) f.src = AI;
}
load();
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'session' && ch.askSide && ch.askSide.newValue) load(); });
