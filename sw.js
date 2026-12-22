// sw.js: keeps the store's own files on disk so the app opens fast and stays resilient offline.
// Covers loaded from the store's CDN are cached by the browser as usual.
const CACHE = 'bookstore-v105';
const SKIP_RUNTIME_CACHE = /\.(?:glb|blend)$|\/(?:search|supplement-[a-z]+)\.json$/i;
// shelf atlases are not precached: phones load the half-size set (atlas/m/), desktops the full one; both get cached when first fetched
const FILES = ['./stock60.js','./unique60.js?v=61','./destinations60.js','./ui59.js?v=105','./ui59.css?v=105','./conservatory.js','./finish57.js?v=58','./life57/dishes.js','./retail57.js','./conservatory/foyer.jpg','./life57.js?v=60','./life57.css?v=58','./guest57.js?v=105','./pocket57.js','./call57.js','./sky57.js?v=60','./life57/wardrobe.js','./reading/free57.js','./lighting56.js','./atelier/irradiance56.png','./avenue55.js?v=60','./atelier/avenue55.js','./atelier/units55.json','./editions54/stock.js','./editions53/collection.js','./promenade.js?v=105','./atelier/islands.js','./editions52/catalog.js','./', './index.html', './main.js?v=105','./library.js?v=60','./collectibles.js','./retail-light.js?v=56','./stock-tickets.js?v=53','./reading.js?v=57','./reading/titles.js','./reading/editions.js','./district.js?v=60','./district.css?v=50', './bookstore-shelves.js?v=61', './bookstore-extension55.json', './surfaces.js?v=56', './mp.js?v=105', './vendor/rtc-0.27.0.js', './music.js?v=41', './market.js?v=57', './atelier.js?v=62', './atelier/plan.js?v=48', './atelier/photos.js', './gallery.js?v=58', './atelier/walls55.js', './market-ledger.js', './west-wing.json', './court-shops.json', './court-products.js?v=57', './court-interior.js?v=60', './food.json', './layout.json', './circle-mall.json?v=105', './circle-food.json?v=105', './bots62.js?v=105', './bots62.css?v=105', './shelves.json', './mall.json', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './bags/casual.jpg', './bags/denim.jpg', './bags/lifestyle.jpg', './bags/sport.jpg', './bags/western.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(FILES.map(f => c.add(f).catch(err => console.warn('SW precache failed:', f, err)))))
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
  if (SKIP_RUNTIME_CACHE.test(u.pathname)) return;
  // Network-first for HTML navigations/unversioned assets; cache versioned assets safely (status 200 only).
  e.respondWith((async () => {
    const isNav = e.request.mode === 'navigate';
    const isCode = /\.(?:js|mjs|css|html)$/i.test(u.pathname) || isNav;
    if (!isCode && u.searchParams.has('v')) {
      const cached = await caches.match(e.request);
      if (cached) return cached;
    }
    try {
      const req = isNav ? new Request(e.request.url, { cache: 'no-cache' }) : e.request;
      const r = await fetch(req);
      if (r && r.status === 200 && Number(r.headers.get('content-length') || 0) <= 8_000_000) {
        const clone = r.clone();
        e.waitUntil(caches.open(CACHE).then(cc => cc.put(e.request, clone).catch(() => {})).catch(() => {}));
      }
      return r;
    } catch {
      const hit = await caches.match(e.request) || await caches.match(e.request, { ignoreSearch: true });
      return hit || new Response('', { status: 503, statusText: 'Offline' });
    }
  })());
});
