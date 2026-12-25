// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v4';
const FILES = ['./', 'index.html', 'styles.css?v=4', 'store.js?v=4', 'core.js?v=4', 'eventos.js?v=4', 'pagos.js?v=4', 'viaje.js?v=4', 'app.js?v=4', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
