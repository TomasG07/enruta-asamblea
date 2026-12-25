// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v11';
const FILES = ['./', 'index.html', 'styles.css?v=11', 'store.js?v=11', 'core.js?v=11', 'eventos.js?v=11', 'pagos.js?v=11', 'viaje.js?v=11', 'app.js?v=11', 'mapa.js?v=11', 'extras.js?v=11', 'mas.js?v=11', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
