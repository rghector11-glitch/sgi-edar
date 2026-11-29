// SGI EDAR · Service Worker
// Red primero para el HTML (siempre la última versión publicada),
// caché primero para los recursos con hash de /assets/ (nunca cambian).
const CACHE = 'sgi-edar-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Firebase y CDNs: siempre red

  const esHTML = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  const esAsset = url.pathname.includes('/assets/');

  if (esAsset) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => guardar(req, res))));
    return;
  }
  e.respondWith(
    (esHTML ? fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).catch(() => fetch(req)) : fetch(req))
      .then((res) => guardar(req, res))
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./'))),
  );
});

function guardar(req, res) {
  if (res && res.status === 200) {
    const copia = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copia));
  }
  return res;
}
