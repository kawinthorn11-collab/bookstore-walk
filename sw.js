// sw.js: ultra-light cache for the Sky Circle circular rotunda mall (bookstore + food hall only)
const CACHE = 'bookstore-v95';
const FILES = [
  './',
  './index.html',
  './rotunda.css?v=95',
  './rotunda.js?v=95',
  './rotunda-layout.json?v=95',
  './rotunda.glb?v=95',
  './food.json',
  './bots62.js?v=95',
  './bots62.css?v=95',
  './guest57.js?v=95',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(FILES.map(f => c.add(f).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const isNav = e.request.mode === 'navigate';
    const cached = await caches.match(e.request);
    if (!isNav && cached && u.searchParams.has('v')) return cached;
    try {
      const req = isNav ? new Request(e.request.url, { cache: 'no-cache' }) : e.request;
      const r = await fetch(req);
      if (r && r.status === 200 && Number(r.headers.get('content-length') || 0) <= 6_000_000) {
        const clone = r.clone();
        e.waitUntil(caches.open(CACHE).then(cc => cc.put(e.request, clone).catch(() => {})).catch(() => {}));
      }
      return r;
    } catch {
      return cached || await caches.match(e.request, { ignoreSearch: true }) || new Response('', { status: 503 });
    }
  })());
});
