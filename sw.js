// Warm-up Coach 6.0 – production PWA
const PREFIX = 'cx-warmup:' + self.registration.scope + ':';
const CACHE = PREFIX + '6.0-pwa1';
const BASE = new URL('./', self.location.href);
const url = name => new URL(name, BASE).href;
const INDEX = url('index.html');
const ASSETS = ['index.html','manifest.json','am-wu-192.png','am-wu-512.png','am-wu-maskable-512.png','am-wu-apple-touch.png','Coach_Andre_Home_Armen_Over_Elkaar.png','Coach_Andre_Coachtip_Open_Hand.png','Coach_Andre_Feedback_Duim_Omhoog.png','rider-profiles.jpg'].map(url);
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
