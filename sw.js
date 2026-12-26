// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v21';
const FILES = ['./', 'index.html', 'styles.css?v=21', 'store.js?v=21', 'core.js?v=21', 'eventos.js?v=21', 'pagos.js?v=21', 'viaje.js?v=21', 'app.js?v=21', 'mapa.js?v=21', 'extras.js?v=21', 'mas.js?v=21', 'extra2.js?v=21', 'paradas.js?v=21', 'sync.js?v=21', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
