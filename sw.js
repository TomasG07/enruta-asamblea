// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v22';
const FILES = ['./', 'index.html', 'styles.css?v=22', 'store.js?v=22', 'core.js?v=22', 'eventos.js?v=22', 'pagos.js?v=22', 'viaje.js?v=22', 'orden.js?v=22', 'app.js?v=22', 'mapa.js?v=22', 'extras.js?v=22', 'mas.js?v=22', 'extra2.js?v=22', 'paradas.js?v=22', 'sync.js?v=22', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
