// Ferro: cache offline. Mude VERSION ao publicar uma nova versão.
const VERSION = 'ferro-v46';
const CORE = ['./', './index.html', './firebase-config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './taco.json'];
// Só estes hosts entram no cache. Firebase (login e banco) sempre vai direto para a rede.
const CACHE_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const own = url.origin === self.location.origin;
  if (!own && !CACHE_HOSTS.includes(url.hostname)) return;
  if (own && url.pathname.includes('/__/')) return;
  // O painel (admin.html) e outras páginas que não são o app vão sempre direto para a rede.
  const scope = new URL(self.registration.scope).pathname;
  const isApp = url.pathname === scope || url.pathname === scope + 'index.html';
  if (own && req.mode === 'navigate' && !isApp) return;
  if (own && url.pathname.endsWith('/admin.html')) return;
  // Arquivos do app: abre na hora com a cópia salva e atualiza a cópia em segundo plano.
  // Versões novas chegam pelo sw.js (VERSION), que o app confere ao abrir e ao voltar para ele.
  if (own) {
    const key = req.mode === 'navigate' ? './index.html' : req;
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(key, c)); }
      return r;
    });
    e.respondWith(caches.match(key, { ignoreSearch: true }).then(hit => {
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
    return;
  }
  // SDK do Firebase e fontes: cache primeiro (as versões são fixas).
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); }
    return r;
  })));
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
