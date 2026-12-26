// Utilidades, cálculos y formularios
let db, modo = null;
try { modo = JSON.parse(localStorage.getItem('enruta-modo')); } catch {}
let vista = { pantalla: 'eventos', ev: null, tab: 'resumen', dia: 1, sentido: 'ida', parada: 0, bus: '', buscar: '' };
const app = document.getElementById('app');
const acciones = {};
const on = (n, f) => (acciones[n] = f);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const col = n => (n < 0 ? '-₡' : '₡') + Math.abs(Math.round(n)).toLocaleString('es-CR');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoy = () => new Date().toLocaleDateString('en-CA');
const suma = (lista, f) => lista.reduce((s, x) => s + (f(x) || 0), 0);
const fechaDia = (e, d) => { if (!e.fecha) return 'Día ' + d; const f = new Date(e.fecha + 'T12:00'); f.setDate(f.getDate() + d - 1); return f.toLocaleDateString('es-CR', { weekday: 'short', day: 'numeric', month: 'short' }); };
const btn = (texto, a, arg = '', clase = '') => `<button type="button" class="${clase}" data-a="${a}" data-arg="${esc(arg)}">${texto}</button>`;
const wa = (tel, msg) => { let t = String(tel || '').replace(/\D/g, ''); if (t.length === 8) t = '506' + t; return `https://wa.me/${t}?text=${encodeURIComponent(msg)}`; };
const enlaceWa = (texto, tel, msg, clase = 'sec') => `<a class="btn ${clase}" href="${esc(wa(tel, msg))}" target="_blank" rel="noopener">${texto}</a>`;

// ---- Cálculos ----
const ev = () => db.eventos.find(e => e.id === vista.ev);
const herm = id => ev().hermanos.find(h => h.id === id);
const pactadas = e => e.cotizaciones.filter(c => c.estado === 'pactada');
const costo = e => suma(pactadas(e), c => c.precio);
const capacidad = e => suma(pactadas(e), c => c.capacidad);
const factorDias = e => (e.porDia ? e.dias : 1);
// Pasaje sugerido: (precio - apoyo) / capacidad, redondeado hacia arriba
const sugerido = (e, precio = costo(e), cap = capacidad(e)) => (cap ? Math.ceil(Math.max(0, precio - e.apoyo) / cap / factorDias(e)) : 0);
const pasaje = e => e.pasaje || sugerido(e);
const gratis = (e, campos) => (e.promoLleva > e.promoPaga && e.promoPaga > 0 ? Math.floor(campos / e.promoLleva) * (e.promoLleva - e.promoPaga) : 0);
function total(e, h) {
  if (h.cancelado) return h.retenido || 0;
  if (h.espera) return 0;
  return Math.max(0, (h.campos - gratis(e, h.campos)) * pasaje(e) * (e.porDia ? h.dias.length : 1) - (h.descuento || 0));
}
const abonosDe = h => h.abonos.filter(a => !a.anulado);
const movsDe = h => (h.movs || []).filter(m => !m.anulado);
const abonado = h => suma(abonosDe(h), a => a.monto);
const salidas = h => suma(movsDe(h), m => m.monto);
const neto = h => abonado(h) - salidas(h);
const debe = (e, h) => total(e, h) - neto(h);
const activos = e => e.hermanos.filter(h => !h.cancelado && !h.espera);
const camposDe = (e, busId) => suma(activos(e).filter(h => !busId || h.bus === busId), h => h.campos);
const cobrado = e => suma(e.hermanos, neto);
const falta = e => costo(e) - e.apoyo - cobrado(e);
const atrasados = e => (e.limite && hoy() > e.limite ? activos(e).filter(h => debe(e, h) > 0) : []);
const adelantado = c => suma(c.adelantos || [], a => a.monto);
function estadoDe(e, h) {
  if (h.cancelado) return ['Cancelado', 'falta'];
  if (h.espera) return ['En espera', 'parcial'];
  const d = debe(e, h);
  if (d < 0) return ['Saldo a favor ' + col(-d), 'ok'];
  if (d === 0 && total(e, h) > 0) return ['Pagado', 'ok'];
  return abonado(h) ? ['Parcial', 'parcial'] : ['Pendiente', 'falta'];
}

const TIPOS_EV = { circuito: 'Asamblea de circuito', regional: 'Asamblea regional', otro: 'Otro evento' };
const tipoDe = e => (e.tipo === 'otro' && e.tipoOtro ? e.tipoOtro : TIPOS_EV[e.tipo] || TIPOS_EV.circuito);
const titulo = e => `${tipoDe(e)}: ${e.nombre}`;
const ICONOS = {
  eventos: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 18v3M16 18v3M8 15h.01M16 15h.01"/>',
  cifras: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  casa: '<path d="M4 11l8-7 8 7v9H4z"/>',
  pagos: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/>',
  caja: '<path d="M4 8h16v12H4zM4 8l3-4h10l3 4M9 13h6"/>',
  paradas: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2"/>',
  lista: '<path d="M4 7l2 2 3-3M4 16l2 2 3-3M13 8h7M13 17h7"/>',
};
const icono = (n, t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n]}</svg>`;
const encargadoDe = e => e.encargado || db.ajustes.encargado || '';
const llamar = t => (t ? `<a href="tel:${esc(String(t).replace(/[^\d+]/g, ''))}">Llamar</a>` : '');
// Días que faltan para el primer día del evento
function cuenta(e) {
  if (!e.fecha) return '';
  const d = Math.round((new Date(e.fecha + 'T12:00') - new Date(hoy() + 'T12:00')) / 864e5);
  if (d > 1) return `Faltan ${d} días`;
  if (d === 1) return 'Es mañana';
  return d > -e.dias ? '¡Es hoy!' : 'Ya pasó';
}
// Pendientes: los automáticos se marcan solos según los datos
function pendientes(e) {
  const b = pactadas(e), m = e.marcas || {};
  return [
    ['Cotizar al menos 3 empresas', new Set(e.cotizaciones.map(c => c.empresa.toLowerCase())).size >= 3],
    ['Presentar a los ancianos', !!m.ancianos, 'ancianos'],
    ['Pactar el transporte', b.length > 0],
    ['Confirmar apoyo de contabilidad', !!m.apoyo, 'apoyo'],
    ['Crear las paradas', e.paradas.length > 0],
    ['Completar chofer, placa y emergencia', b.length > 0 && b.every(c => c.chofer && c.telChofer && c.placa && c.emergencia)],
    ['Pagar al transportista', b.length > 0 && b.every(c => adelantado(c) >= c.precio)],
    ['Enviar el aviso de viaje', !!m.aviso, 'aviso'],
    ['Entregar el informe final', !!m.informe, 'informe'],
    ...(e.tareas || []).map(t => [t.texto, t.lista, 't:' + t.id]),
  ];
}
const mapa = lugar => `https://waze.com/ul?q=${encodeURIComponent(lugar)}&navigate=yes`;
const ubicacion = p => (Number.isFinite(p.lat) && Number.isFinite(p.lng) ? `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes` : /^https?:\/\//i.test(p.ubicacion || '') ? p.ubicacion : p.ubicacion ? mapa(p.ubicacion) : '');

// ---- Guardado e historial ----
function registrar(texto, evento = ev()) {
  db.historial.unshift({ t: new Date().toISOString(), ev: evento?.id || '', quien: modo ? modo.nombre : 'Admin', texto });
  db.historial.length = Math.min(db.historial.length, 1000);
}
async function guardar() {
  try { await Store.save(db); Sync.pronto(); return true; }
  catch { alert('No se pudo guardar en este equipo. Liberá espacio e intentá de nuevo.'); return false; }
}
async function cambio(texto, evento) { if (texto) registrar(texto, evento); await guardar(); render(); }

function normalizar(d) {
  d ||= {};
  d.eventos ||= []; d.transportistas ||= []; d.historial ||= []; d.ajustes ||= { pin: '' };
  if (!d.familias) { d.familias = []; for (const e of d.eventos) for (const h of e.hermanos || []) alDirectorio(d, h); }
  const n = v => Math.max(0, Number(v) || 0);
  for (const e of d.eventos) {
    for (const k of ['apoyo', 'pasaje', 'promoPaga', 'promoLleva']) e[k] = n(e[k]);
    e.dias = Math.min(10, n(e.dias) || 1);
    if (!TIPOS_EV[e.tipo]) e.tipo = 'circuito';
    e.cotizaciones ||= []; e.hermanos ||= []; e.paradas ||= []; e.asistencia ||= {}; e.entregas ||= [];
    e.agenda ||= [{ salida: e.salida || '', regreso: e.regreso || '' }];
    for (const c of e.cotizaciones) { c.estado ||= c.pactada ? 'pactada' : 'cotizada'; c.fotos ||= []; c.adelantos ||= []; c.capacidad = n(c.capacidad); c.precio = n(c.precio); for (const a of c.adelantos) a.monto = n(a.monto); }
    for (const h of e.hermanos) { h.abonos ||= []; h.movs ||= []; h.dias ||= [1]; h.campos = n(h.campos) || 1; h.movs ||= []; for (const a of h.abonos) { a.id ||= uid(); a.monto = n(a.monto); } for (const m of h.movs) m.monto = n(m.monto); }
  }
  return d;
}

// ---- Formularios ----
// campo = [nombre, etiqueta, tipo, valor, opciones]
function form(titulo, campos, alGuardar, ayuda = '') {
  app.innerHTML = `<h1>${esc(titulo)}</h1>${ayuda ? `<div class="sub">${ayuda}</div>` : ''}<form>${campos.map(([n, l, t = 'text', v = '', ops]) => {
    if (t === 'titulo') return `<h2>${esc(l)}</h2>`;
    if (t === 'select') return `<label>${l}<select name="${n}">${ops.map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
    if (t === 'textarea') return `<label>${l}<textarea name="${n}" rows="3">${esc(v)}</textarea></label>`;
    if (t === 'fotos' || t === 'foto') return `<label>${l}<input name="${n}" type="file" accept="image/*" ${t === 'fotos' ? 'multiple' : ''}></label>`;
    return `<label>${l}<input name="${n}" type="${t}" value="${esc(v)}" ${t === 'number' ? 'min="0" step="1" inputmode="numeric"' : ''}></label>`;
  }).join('')}<button>Guardar</button>${btn('Cancelar', 'volver', '', 'sec')}</form>`;
  const el = app.querySelector('form');
  let ocupado = false;
  el.onsubmit = async s => {
    s.preventDefault();
    if (ocupado) return;
    ocupado = true;
    const r = await alGuardar(new FormData(el));
    ocupado = false;
    if (r === false) return;
    if (await guardar()) render();
  };
  scrollTo(0, 0);
}
const aviso = m => { alert(m); return false; };
const num = (f, n) => Math.max(0, Math.round(+f.get(n) || 0));
const txt = (f, n) => String(f.get(n) || '').trim();

// Reduce las fotos antes de guardarlas
async function achicar(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
async function fotosDe(f, n, max) {
  const files = f.getAll(n).filter(a => a.size).slice(0, max);
  return Promise.all(files.map(achicar));
}
