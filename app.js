// Navegación e inicio
on('abrir', id => { vista = { ...vista, abierto: false, ev: id, tab: 'resumen', dia: 1, sentido: 'ida', parada: 0, bus: '', buscar: '' }; render(); scrollTo(0, 0); });
on('inicio', () => { vista.ev = null; vista.pantalla = 'eventos'; render(); });
on('volver', () => render());
on('tab', t => { vista.tab = t; render(); });
on('pantalla', p => { vista.pantalla = p; vista.ev = null; render(); scrollTo(0, 0); });

const TABS = { resumen: 'Resumen', cotizaciones: 'Cotizaciones', hermanos: 'Pagos', caja: 'Caja', paradas: 'Paradas', asistencia: 'Asistencia' };
function filtrar() {
  const q = vista.buscar.toLowerCase();
  app.querySelectorAll('.persona').forEach(c => { c.hidden = !c.dataset.n.includes(q); });
}
function render() {
  if (modo && !db.eventos.some(e => e.id === modo.ev)) { modo = null; localStorage.removeItem('enruta-modo'); }
  if (modo) vista.ev = modo.ev;
  const e = ev();
  if (e) {
    const tabs = modo ? ['asistencia', 'hermanos', 'caja', 'paradas'] : Object.keys(TABS);
    if (!tabs.includes(vista.tab)) vista.tab = tabs[0];
    app.innerHTML = `${modo ? `<div class="sub">Modo encargado · ${esc(modo.nombre)}</div>` : btn('‹ Mis eventos', 'inicio', '', 'sec')}<h1>${esc(e.nombre)}</h1>
    <nav>${tabs.map(t => btn(TABS[t], 'tab', t, t === vista.tab ? '' : 'sec')).join('')}</nav>${vistas[vista.tab](e)}
    ${modo ? btn('Salir del modo encargado', 'salirModo', '', 'sec') : vista.tab === 'resumen' ? btn('Modo encargado', 'modoEncargado', '', 'sec') : ''}`;
    filtrar();
    montarRecorrido();
    return;
  }
  const menu = `<nav>${[['eventos', 'Eventos'], ['transportistas', 'Transportes'], ['ajustes', 'Ajustes']].map(([k, t]) => btn(t, 'pantalla', k, k === vista.pantalla ? '' : 'sec')).join('')}</nav>`;
  const cabeza = `<div class="marca">EnRuta</div><div class="sub">Transporte para asambleas</div>${menu}`;
  if (vista.pantalla !== 'eventos') { app.innerHTML = cabeza + vistas[vista.pantalla](); return; }
  const viejo = !db.ajustes.respaldo || (new Date(hoy()) - new Date(db.ajustes.respaldo)) / 864e5 > 7;
  app.innerHTML = `${cabeza}<h1>Mis eventos</h1>
  ${db.eventos.length && viejo ? `<div class="card parcial">Guardá un respaldo en archivo.${btn('Guardar respaldo', 'exportar', '', 'sec')}</div>` : ''}
  ${db.eventos.map(x => `<div class="card"><b>${esc(x.nombre)}</b><div class="sub"><b>${cuenta(x)}</b> · ${esc(x.lugar)} · ${esc(fechaDia(x, 1))}${pactadas(x).length ? ` · ${camposDe(x)} de ${capacidad(x)} campos` : ' · cotizando'}</div>${btn('Abrir', 'abrir', x.id)}${btn('Duplicar', 'duplicar', x.id, 'sec')}</div>`).join('')}
  ${btn('+ Nuevo evento', 'nuevo')}`;
}

app.addEventListener('click', s => {
  const b = s.target.closest('[data-a]');
  if (b) acciones[b.dataset.a](b.dataset.arg);
});
app.addEventListener('input', s => { if (s.target.id === 'buscar') { vista.buscar = s.target.value; filtrar(); } });

Store.load().then(d => { db = normalizar(d); render(); })
  .catch(() => { app.textContent = 'No se pudo abrir el almacenamiento. Si estás en modo privado, abrí la app en una ventana normal.'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
