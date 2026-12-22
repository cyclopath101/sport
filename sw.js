// Hält nur die Oberfläche vor, damit die App auch bei schlechtem Netz startet. Trainingsdaten laufen hier nie durch.
const CACHE = 'sport-bc14e55d66';
const DATEIEN = ['./', 'index.html', 'config.js', 'verbindung.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'ente-sitzt.svg', 'ente-schlaeft.svg', 'ente-cappuccino.svg', 'ente-badet.svg', 'ente-sonnt.svg', 'ente-spielt-bass.svg', 'ente-isst-pizza.svg', 'ente-fest.svg', 'ente-rpe.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('sport-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
