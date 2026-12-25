// Mapa del recorrido: Leaflet + OpenStreetMap (gratis, sin claves). Necesita señal.
let mapaActual = null;
const tienePunto = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);
const CR = [9.9, -84.0]; // Costa Rica central

function crearMapa(el) {
  if (mapaActual) { mapaActual.stop(); mapaActual.remove(); }
  mapaActual = L.map(el, { zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView(CR, 9);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapaActual);
  return mapaActual;
}
const pin = texto => L.divIcon({ className: 'pin', html: esc(texto), iconSize: [30, 30], iconAnchor: [15, 15] });

// Se llama después de dibujar cada pantalla
function montarRecorrido() {
  const el = document.getElementById('mapa');
  if (!el || !ev()) return;
  if (!window.L) { el.textContent = 'No se pudo cargar el mapa.'; return; }
  const e = ev(), mapa = crearMapa(el);
  const puntos = e.paradas.map((p, i) => ({ ...p, etiqueta: i + 1 })).filter(tienePunto);
  if (tienePunto(e.destino)) puntos.push({ ...e.destino, nombre: e.lugar || 'Destino', etiqueta: '★' });
  if (!puntos.length) return;
  puntos.forEach(p => L.marker([p.lat, p.lng], { icon: pin(p.etiqueta) }).addTo(mapa).bindPopup(esc(`${p.nombre} ${p.hora || ''}`)));
  const rectas = puntos.map(p => [p.lat, p.lng]);
  mapa.fitBounds(rectas, { padding: [30, 30], maxZoom: 15 });
  if (puntos.length < 2) return;
  const linea = L.polyline(rectas, { color: '#1d5bd6', weight: 4, dashArray: '6 8' }).addTo(mapa);
  // Ruta por carretera (servicio público de demostración de OSRM). Si falla queda la línea recta.
  fetch(`https://router.project-osrm.org/route/v1/driving/${puntos.map(p => p.lng + ',' + p.lat).join(';')}?overview=full&geometries=geojson`)
    .then(r => r.json()).then(d => {
      const ruta = d.routes?.[0];
      if (!ruta || mapaActual !== mapa) return;
      linea.setLatLngs(ruta.geometry.coordinates.map(([x, y]) => [y, x])).setStyle({ dashArray: null });
      const info = document.getElementById('rutaInfo');
      if (info) info.textContent = `Aprox. ${(ruta.distance / 1000).toFixed(1)} km y ${Math.round(ruta.duration / 60)} min en carro, sin contar paradas. En bus suele ser más.`;
    }).catch(() => {});
}

// Busca en Costa Rica; si un servicio falla se intenta con el otro
async function lugares(q) {
  const pedir = async url => { const r = await fetch(url); if (!r.ok) throw 0; return r.json(); };
  try {
    const f = await pedir(`https://photon.komoot.io/api/?limit=4&bbox=-86,8,-82.5,11.3&q=${encodeURIComponent(q)}`);
    if (f.features.length) return f.features.map(({ properties: p, geometry: g }) => ({ lat: g.coordinates[1], lon: g.coordinates[0], display_name: [...new Set([p.name, p.street, p.city, p.county, p.state].filter(Boolean))].join(', ') }));
  } catch {}
  return pedir(`https://nominatim.openstreetmap.org/search?format=json&limit=4&countrycodes=cr&accept-language=es&q=${encodeURIComponent(q)}`);
}

// Pantalla para marcar el punto de una parada o del destino
on('ubicar', id => {
  const e = ev(), esDestino = id === 'destino';
  const obj = esDestino ? e.destino || {} : e.paradas.find(p => p.id === id);
  const nombre = esDestino ? e.lugar || 'Destino' : obj.nombre;
  let punto = tienePunto(obj) ? [obj.lat, obj.lng] : null, marca;
  app.innerHTML = `<h1>${esc(nombre)}</h1><div class="sub">Buscá el lugar o tocá el mapa donde sube la gente.</div>
    <input id="q" type="search" placeholder="Ej. Parque de Paraíso, Cartago">
    <button type="button" class="sec" id="buscarLugar">Buscar</button><div id="resultados"></div>
    <div id="mapa"></div><button type="button" class="sec" id="aqui">Usar mi ubicación</button>
    <button type="button" id="ok">Guardar punto</button>${btn('Cancelar', 'volver', '', 'sec')}`;
  scrollTo(0, 0);
  if (!window.L) return alert('No se pudo cargar el mapa. Revisá la señal.');
  const mapa = crearMapa(document.getElementById('mapa'));
  const poner = (ll, centrar) => {
    punto = ll;
    if (marca) marca.setLatLng(ll); else marca = L.marker(ll, { icon: pin('●') }).addTo(mapa);
    if (centrar) mapa.setView(ll, 16);
  };
  if (punto) poner(punto, true);
  mapa.on('click', x => poner([x.latlng.lat, x.latlng.lng]));
  const buscar = async () => {
    const q = document.getElementById('q').value.trim(), out = document.getElementById('resultados');
    if (!q) return;
    out.textContent = 'Buscando…';
    try {
      const r = await lugares(q);
      out.innerHTML = r.length ? '' : 'No encontré ese lugar. Tocá el mapa directamente.';
      for (const x of r) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sec'; b.textContent = x.display_name;
        b.onclick = () => { poner([+x.lat, +x.lon], true); out.innerHTML = ''; };
        out.append(b);
      }
    } catch { out.textContent = 'No se pudo buscar. Revisá la señal.'; }
  };
  document.getElementById('buscarLugar').onclick = buscar;
  document.getElementById('q').onkeydown = k => { if (k.key === 'Enter') buscar(); };
  document.getElementById('aqui').onclick = () => navigator.geolocation.getCurrentPosition(
    x => poner([x.coords.latitude, x.coords.longitude], true), () => alert('No se pudo obtener tu ubicación'));
  document.getElementById('ok').onclick = () => {
    if (!punto) return alert('Tocá el mapa o buscá un lugar');
    const destino = esDestino ? (e.destino = {}) : obj;
    [destino.lat, destino.lng] = punto;
    cambio('Ubicó en el mapa: ' + nombre);
  };
});
