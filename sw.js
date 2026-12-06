// CX Warm-Up Coach 4.0 beta – PWA 1.0
const PREFIX = 'cx-warmup:' + self.registration.scope + ':';
const CACHE = PREFIX + '4.0-beta-pwa1';
const BASE = new URL('./', self.location.href);
const url = name => new URL(name, BASE).href;
const INDEX = url('index.html');
const ASSETS = ['index.html','manifest.json','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'].map(url);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.origin !== BASE.origin || !target.pathname.startsWith(BASE.pathname)) return;
  const isEntry = request.mode === 'navigate' && (target.pathname === BASE.pathname || target.pathname === new URL(INDEX).pathname);
  if (isEntry) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, {cache:'no-cache'});
        if (response.ok) { await cache.put(INDEX,response.clone()); return response; }
        return (await cache.match(INDEX)) || response;
      } catch (error) {
        return (await cache.match(INDEX)) || Response.error();
      }
    })());
  } else if (ASSETS.includes(target.href)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(request)) || fetch(request))());
  }
});
