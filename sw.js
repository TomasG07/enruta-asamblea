// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v19';
const FILES = ['./', 'index.html', 'styles.css?v=19', 'store.js?v=19', 'core.js?v=19', 'eventos.js?v=19', 'pagos.js?v=19', 'viaje.js?v=19', 'app.js?v=19', 'mapa.js?v=19', 'extras.js?v=19', 'mas.js?v=19', 'extra2.js?v=19', 'paradas.js?v=19', 'sync.js?v=19', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
