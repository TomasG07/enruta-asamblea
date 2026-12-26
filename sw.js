// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v18';
const FILES = ['./', 'index.html', 'styles.css?v=18', 'store.js?v=18', 'core.js?v=18', 'eventos.js?v=18', 'pagos.js?v=18', 'viaje.js?v=18', 'app.js?v=18', 'mapa.js?v=18', 'extras.js?v=18', 'mas.js?v=18', 'extra2.js?v=18', 'paradas.js?v=18', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
