const CACHE_PREFIX = 'starlight-racing-';
const CACHE_NAME = CACHE_PREFIX + 'master30_18_glb_props_lotus';
const PRECACHE_URLS = [
  './',
  './index.html',
  './launch.html',
  './manifest.webmanifest',
  './config/game.config.json?v=m30_01_black_ai',
  './config/shop.config.json?v=m30_01_black_ai',
  './config/config.fallback.js?v=m30_01_black_ai',
  './assets/data/scenery_pack.js?v=m30_01_black_ai',
  './assets/js/glb_slot_loader.js?v=m30_18_glb_props_lotus',
  './assets/js/sync_duel.js?v=m30_04_sync',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS)).catch(err => console.warn('[sw] precache failed:', err))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isNavOrHtml =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');
  const isFreshFirst =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    req.url.includes('/config/') ||
    req.url.includes('/assets/js/') ||
    req.url.includes('.glb');
  if (isFreshFirst) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || (isNavOrHtml ? caches.match('./index.html') : new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
