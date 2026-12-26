// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v20';
const FILES = ['./', 'index.html', 'styles.css?v=20', 'store.js?v=20', 'core.js?v=20', 'eventos.js?v=20', 'pagos.js?v=20', 'viaje.js?v=20', 'app.js?v=20', 'mapa.js?v=20', 'extras.js?v=20', 'mas.js?v=20', 'extra2.js?v=20', 'paradas.js?v=20', 'sync.js?v=20', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
