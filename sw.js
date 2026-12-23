// Hält nur die Oberfläche vor: die App startet sofort aus dem Gerät, eine neue Version wird im Hintergrund geladen und gilt ab dem nächsten Öffnen. Trainingsdaten laufen hier nie durch.
const VERSION = '96a936ce8b', CACHE = 'sport-' + VERSION;
const DATEIEN = ['index.html', 'config.js', 'verbindung.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'ente-sitzt.svg', 'ente-schlaeft.svg', 'ente-cappuccino.svg', 'ente-badet.svg', 'ente-sonnt.svg', 'ente-spielt-bass.svg', 'ente-isst-pizza.svg', 'ente-fest.svg', 'ente-rpe.svg', 'ente-lukas.svg', 'ente-klassenarbeit.svg', 'ente-spacer.svg'];
// Mit Versionsnummer geladen, damit kein Zwischenspeicher alte Dateien unterschiebt; passt die Seite nicht zur Version, scheitert das Update und wird später wiederholt
const hole = async (c, n) => {
  const r = await fetch(n + '?v=' + VERSION, { cache: 'reload' });
  if (!r.ok || (n === 'index.html' && !(await r.clone().text()).includes('?v=' + VERSION))) throw new Error('Noch nicht bereit: ' + n);
  await c.put(n, r);
};
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(DATEIEN.map(n => hole(c, n)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('sport-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
