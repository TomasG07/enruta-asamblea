// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v8';
const FILES = ['./', 'index.html', 'styles.css?v=8', 'store.js?v=8', 'core.js?v=8', 'eventos.js?v=8', 'pagos.js?v=8', 'viaje.js?v=8', 'app.js?v=8', 'mapa.js?v=8', 'extras.js?v=8', 'mas.js?v=8', 'vendor/qrcode.js', 'vendor/jsQR.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
