// Offline play. The service worker stores the whole game once; nothing here ever asks a server for permission.
export function offline({ ready, update }) {
  const o = { prompt: null, waiting: null, apply() { if (o.waiting) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); o.waiting.postMessage('activate'); } } }; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); o.prompt = e; });
  if (!('serviceWorker' in navigator) || new URLSearchParams(location.search).has('nosw')) return o; navigator.storage?.persist?.().catch(() => {});
  navigator.serviceWorker.register('sw.js').then((reg) => { const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { o.waiting = w; update(); } if (w.state === 'activated') ready(); }); if (reg.active) ready(); if (reg.waiting && navigator.serviceWorker.controller) { o.waiting = reg.waiting; update(); } watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing)); }).catch(() => {}); return o;
}
