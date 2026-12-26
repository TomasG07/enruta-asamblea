// Navegación e inicio
on('abrir', id => { vista = { ...vista, anima: true, viaje: false, abierto: false, ev: id, tab: 'resumen', dia: 1, sentido: 'ida', parada: 0, bus: '', buscar: '' }; render(); scrollTo(0, 0); });
on('inicio', () => { vista.animaInicio = true; vista.ev = null; vista.pantalla = 'eventos'; render(); });
on('volver', () => render());
on('quien', q => { vista.quien = q; render(); });
on('tab', t => { vista.tab = t; vista.anima = true; render(); scrollTo(0, 0); });
on('pantalla', p => { vista.pantalla = p; vista.ev = null; render(); scrollTo(0, 0); });

const TABS = { resumen: ['casa', 'Inicio'], hermanos: ['lista', 'Personas'], plata: ['caja', 'Plata'], ruta: ['bus', 'Viaje'], caja: ['caja', 'Caja'], paradas: ['paradas', 'Paradas'], asistencia: ['lista', 'Asistencia'] };
// Pantallas que se abren desde una pestaña
const DENTRO = { cotizaciones: 'plata', paradas: 'ruta', asistencia: 'ruta', mas: 'resumen' };
const menuAbajo = (items, a, activo) => `<nav>${items.map(([k, i, t]) => btn(`<i>${icono(i)}</i>${t}`, a, k, k === activo ? 'activo' : '')).join('')}</nav>`;
on('filtro', t => { vista.filtro = t; render(); });
function filtrar() {
  const q = vista.buscar.toLowerCase();
  app.querySelectorAll('.persona').forEach(c => { c.hidden = !c.dataset.n.includes(q); });
}
function render() {
  if (modo && !db.eventos.some(e => e.id === modo.ev)) { modo = null; localStorage.removeItem('enruta-modo'); }
  if (modo) vista.ev = modo.ev;
  const e = ev();
  if (e) {
    const tabs = modo ? ['asistencia', 'hermanos', 'caja', 'paradas'] : ['resumen', 'hermanos', 'plata', 'ruta'];
    const padre = !modo && DENTRO[vista.tab];
    if (!padre && !tabs.includes(vista.tab)) vista.tab = tabs[0];
    app.innerHTML = `${modo ? `<div class="sub">Modo encargado · ${esc(modo.nombre)}</div>` : `<div class="barra-arriba">${padre ? btn('‹ ' + TABS[padre === 'resumen' ? 'resumen' : padre][1], 'tab', padre, 'enlace') : btn('‹ Mis eventos', 'inicio', '', 'enlace')}${btn('⋯', 'tab', 'mas', 'enlace puntos')}</div>`}
    <h1>${esc(e.nombre)}</h1><div class="sub">${esc(tipoDe(e))} · ${esc(fechaDia(e, 1))} · ${esc(e.lugar || 'Lugar por definir')}</div>
    ${vistas[vista.tab](e)}
    ${modo ? btn('Salir del modo encargado', 'salirModo', '', 'sec') : ''}
    ${menuAbajo(tabs.map(t => [t, ...TABS[t]]), 'tab', padre || vista.tab)}`;
    vista.anima = false;
    filtrar();
    montarRecorrido();
    montarClima();
    return;
  }
  const menu = menuAbajo([['eventos', 'eventos', 'Eventos'], ['transportistas', 'bus', 'Transportes'], ['cifras', 'cifras', 'Cifras'], ['ajustes', 'ajustes', 'Ajustes']], 'pantalla', vista.pantalla);
  const cabeza = `<div class="marca">EnRuta</div><div class="sub">Transporte para asambleas</div>`;
  if (vista.pantalla !== 'eventos') { app.innerHTML = cabeza + vistas[vista.pantalla]() + menu; return; }
  const viejo = !db.ajustes.respaldo || (new Date(hoy()) - new Date(db.ajustes.respaldo)) / 864e5 > 7;
  // Primero los que vienen, del más cercano al más lejano; luego los pasados
  const pasado = x => cuenta(x) === 'Ya pasó';
  const lista = db.eventos.filter(x => !vista.filtro || x.tipo === vista.filtro)
    .sort((a, b) => pasado(a) - pasado(b) || (pasado(a) ? b.fecha.localeCompare(a.fecha) : a.fecha.localeCompare(b.fecha)));
  const animar = vista.animaInicio !== false; vista.animaInicio = false; vista.anima = animar;
  app.innerHTML = `${cabeza}
  ${db.eventos.length > 1 ? `<div class="chips">${[['', 'Todos'], ['circuito', 'Circuito'], ['regional', 'Regional'], ['otro', 'Otros']].map(([k, t]) => btn(t, 'filtro', k, k === (vista.filtro || '') ? '' : 'sec')).join('')}</div>` : ''}
  ${db.eventos.length ? '<h1>Tus viajes</h1>' : ''}
  ${lista.map(x => tarjeta(x, true)).join('') || `<div class="card">${db.eventos.length ? 'No hay eventos de ese tipo.' : 'Creá tu primera asamblea para empezar.'}</div>`}
  ${btn('+ Nuevo evento', 'nuevo')}
  ${db.eventos.length && viejo ? `<div class="card parcial">Guardá un respaldo en archivo.${btn('Guardar respaldo', 'exportar', '', 'sec')}</div>` : ''}${menu}`;
}

app.addEventListener('click', s => {
  const b = s.target.closest('[data-a]');
  if (b) acciones[b.dataset.a](b.dataset.arg);
});
app.addEventListener('input', s => { if (s.target.id === 'buscar') { vista.buscar = s.target.value; filtrar(); } });

// Marca las pantallas principales: solo ahí se aplican cambios que llegan del servidor
const dibujar = render;
render = () => { dibujar(); app.insertAdjacentHTML('beforeend', '<i id="principal" hidden></i>'); };

Store.load().then(d => { db = normalizar(d); render(); Sync.pronto(); })
  .catch(() => { app.textContent = 'No se pudo abrir el almacenamiento. Si estás en modo privado, abrí la app en una ventana normal.'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
