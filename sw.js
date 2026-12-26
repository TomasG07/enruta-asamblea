// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v17';
const FILES = ['./', 'index.html', 'styles.css?v=17', 'store.js?v=17', 'core.js?v=17', 'eventos.js?v=17', 'pagos.js?v=17', 'viaje.js?v=17', 'app.js?v=17', 'mapa.js?v=17', 'extras.js?v=17', 'mas.js?v=17', 'extra2.js?v=17', 'paradas.js?v=17', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
