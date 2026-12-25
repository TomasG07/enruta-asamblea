// Primero la red; sin señal usa la copia guardada.
const C = 'enruta-v3';
const FILES = ['./', 'index.html', 'styles.css?v=3', 'store.js?v=3', 'core.js?v=3', 'eventos.js?v=3', 'pagos.js?v=3', 'viaje.js?v=3', 'app.js?v=3', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
