// Service worker: programos failai saugomi talpykloje (veikia be interneto),
// duomenys (data/*.json) – visada pirmiausia iš tinklo, be interneto – paskutiniai išsaugoti.
const VERSION = 'v2';
const SHELL = `shell-${VERSION}`, DATA = 'data';
const FILES = ['./', 'index.html', 'style.css', 'pwa.css', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(FILES)),
    caches.open(DATA).then(c => c.addAll(['data/index.json', 'data/latest.json'])).catch(() => {}),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.includes('/data/')) {
    // tinklas -> talpykla
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA).then(c => c.put(req.url.split('?')[0], copy)); }
      return res;
    }).catch(() => caches.match(req.url.split('?')[0], { cacheName: DATA }).then(r => r || Response.error())));
    return;
  }
  // programos failai ir šriftai: talpykla -> tinklas (ir atnaujinama fone)
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok && (url.origin === location.origin || url.host.endsWith('gstatic.com') || url.host.endsWith('googleapis.com'))) {
        const copy = res.clone(); caches.open(SHELL).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    return hit || net;
  }));
});
