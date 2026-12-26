// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v23';
const FILES = ['./', 'index.html', 'styles.css?v=23', 'store.js?v=23', 'core.js?v=23', 'eventos.js?v=23', 'pagos.js?v=23', 'viaje.js?v=23', 'orden.js?v=23', 'app.js?v=23', 'mapa.js?v=23', 'extras.js?v=23', 'mas.js?v=23', 'extra2.js?v=23', 'paradas.js?v=23', 'sync.js?v=23', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
