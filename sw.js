// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v7';
const FILES = ['./', 'index.html', 'styles.css?v=7', 'store.js?v=7', 'core.js?v=7', 'eventos.js?v=7', 'pagos.js?v=7', 'viaje.js?v=7', 'app.js?v=7', 'mapa.js?v=7', 'extras.js?v=7', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
