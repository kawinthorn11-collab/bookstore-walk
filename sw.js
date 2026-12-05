// sw.js: keeps the store's own files (room, layout, items, shelf textures) on disk so the app opens fast after the first visit.
// Covers loaded from the store's CDN are cached by the browser as usual.
const CACHE = 'bookstore-v4';
const FILES = ['./', './index.html', './main.js', './mp.js', './layout.json', './items.json', './room.glb', './manifest.webmanifest',
  './atlas/spine0.jpg', './atlas/spine1.jpg', './atlas/spine2.jpg', './atlas/spine3.jpg', './atlas/cover0.jpg', './atlas/cover1.jpg', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // network first so updates show up; fall back to the cache when offline
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
