// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v6';
const FILES = ['./', 'index.html', 'styles.css?v=6', 'store.js?v=6', 'core.js?v=6', 'eventos.js?v=6', 'pagos.js?v=6', 'viaje.js?v=6', 'app.js?v=6', 'mapa.js?v=6', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
