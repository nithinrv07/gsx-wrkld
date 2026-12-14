// Wrkld service worker. Deliberately small: it never caches the app's pages
// or data (those must always be fresh). It only shows a friendly offline
// screen when a page can't be reached at all.
const CACHE = 'wrkld-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, '/icons/icon-192.png'])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Page loads: always from the network; the offline screen only if that fails.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // The offline screen's own icon.
  if (new URL(req.url).pathname === '/icons/icon-192.png') {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
  }
  // Everything else goes straight to the network, untouched.
});
