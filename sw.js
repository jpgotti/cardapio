/* Funciona sem internet: rede primeiro, cópia guardada se não houver rede. Trocar VERSAO a cada publicação. */
const VERSAO = 'cardapio-v1';
const BASE = ['./', 'index.html', 'app.css', 'app.js', 'dados.bin', 'icone-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cardapio-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const guarda = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(VERSAO).then(x => x.put(e.request, c))); } return r; };
  const local = () => caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: new URL(e.request.url).origin === location.origin }));
  if (new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request).then(guarda).catch(local));
  else e.respondWith(local().then(m => m || fetch(e.request).then(guarda)));
});
