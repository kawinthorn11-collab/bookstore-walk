// sw.js: keeps the store's own files (room, layout, shelf list, shelf textures) on disk so the app opens fast after the first visit.
// Covers loaded from the store's CDN are cached by the browser as usual.
const CACHE = 'bookstore-v54';
// shelf atlases are not precached: phones load the half-size set (atlas/m/), desktops the full one; both get cached when first fetched
const FILES = ['./editions54/stock.js','./editions53/collection.js','./promenade.js?v=54','./atelier/islands.js','./editions52/catalog.js','./', './index.html', './main.js?v=54','./library.js?v=52','./collectibles.js','./retail-light.js?v=52','./stock-tickets.js?v=53','./reading.js?v=50','./reading/titles.js','./reading/editions.js','./district.js?v=52','./district.css?v=50', './bookstore-shelves.js?v=52', './bookstore-extension.json?v=46', './surfaces.js?v=54', './mp.js?v=54', './vendor/rtc-0.27.0.js', './music.js?v=41', './market.js?v=54', './atelier.js?v=52', './atelier/plan.js?v=48', './atelier/photos.js', './gallery.js?v=52', './atelier/walls.js?v=52', './market-ledger.js', './west-wing.json', './court-shops.json', './court-products.js?v=54', './court-interior.js', './food.json', './layout.json', './shelves.json', './mall.json', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './bags/casual.jpg', './bags/denim.jpg', './bags/lifestyle.jpg', './bags/sport.jpg', './bags/western.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // network first so updates show up; fall back to the cache when offline
  // no-cache: ask the server every time (a 304 when unchanged), so a new version is never held back by the 10-minute HTTP cache
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request, { cache: 'no-cache' })).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
