/* Funciona sem internet e com sinal fraco: tenta a rede; se ela não responder em 1,5 s, abre a cópia guardada. Trocar VERSAO a cada publicação. */
const VERSAO = 'cardapio-v10', ESPERA = 1500;
const BASE = ['./', 'index.html', 'app.css', 'app.js', 'dados.bin', 'icone-180.png'];
let lentaAte = 0; // rede lenta numa peça vale para as seguintes: a espera não se soma
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cardapio-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const daqui = new URL(e.request.url).origin === location.origin;
  const guardada = caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: daqui }));
  const daRede = () => { // no-cache: sem isso, o iPhone mistura arquivos da versão velha com a nova
    const r = fetch(...(daqui ? [e.request.url, { cache: 'no-cache' }] : [e.request])).then(async r => { if (r.ok || r.type === 'opaque') await (await caches.open(VERSAO)).put(e.request, r.clone()); return r; });
    e.waitUntil(r.catch(() => {})); return r;
  };
  if (!daqui) { e.respondWith(guardada.then(m => m || daRede())); return; }
  const rede = daRede();
  e.respondWith(guardada.then(m => {
    if (!m) return rede;
    if (Date.now() < lentaAte) return m;
    return new Promise(ok => {
      const t = setTimeout(() => { lentaAte = Date.now() + 10000; ok(m); }, ESPERA);
      rede.then(r => { clearTimeout(t); ok(r); }, () => { clearTimeout(t); ok(m); });
    });
  }));
});
