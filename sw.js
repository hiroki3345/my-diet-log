// My Diet Log service worker.
// Purpose: always fetch the newest page when online so food/meal
// registrations reach the installed app, and keep the last fetched
// page available offline. App data lives in IndexedDB and is not
// touched here.
const CACHE = 'my-diet-log-page-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    // Reload open pages once so a page still showing an old copy
    // picks up the newest version right away.
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.all(clients.map((client) => client.navigate(client.url).catch(() => {})));
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request.url, { cache: 'no-store' });
        const cache = await caches.open(CACHE);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (err) {
        const cache = await caches.open(CACHE);
        const cached = await cache.match('./index.html');
        if (cached) return cached;
        throw err;
      }
    })());
    return;
  }

  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => caches.match(request)));
});
