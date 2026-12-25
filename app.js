// EnRuta - Transporte para asambleas. Etapa 1: datos guardados en este equipo.
// Toda la lectura y escritura pasa por load()/save(), para cambiar luego a un servidor.
const KEY = 'enruta-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { eventos: [] }; } catch { return { eventos: [] }; } };
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch { alert('No se pudo guardar. El almacenamiento está lleno: quitá algunas fotos.'); db = load(); return false; }
}

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const col = n => '₡' + Math.round(n).toLocaleString('es-CR');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoy = () => new Date().toLocaleDateString('en-CA');
let vista = { ev: null, tab: 'resumen', dia: 1, sentido: 'ida', parada: 0 };
let acciones = {};
const on = (name, fn) => (acciones[name] = fn);
const btn = (texto, fn, arg = '', clase = '') => `<button type="button" class="${clase}" data-a="${fn}" data-arg="${esc(arg)}">${texto}</button>`;

const ev = () => db.eventos.find(e => e.id === vista.ev);
const pactada = e => e.cotizaciones.find(c => c.pactada);
function sugerido(e, c = pactada(e)) {
  if (!c || !c.capacidad) return 0;
  const base = Math.max(0, c.precio - e.apoyo) / c.capacidad;
  return Math.ceil(e.porDia ? base / e.dias : base);
}
const pasaje = e => e.pasaje || sugerido(e);
const total = (e, h) => Math.max(0, h.campos * pasaje(e) * (e.porDia ? h.dias.length : 1) - (h.descuento || 0));
const pagado = h => h.abonos.reduce((s, a) => s + a.monto, 0);

// Formulario simple: campos = [nombre, etiqueta, tipo, valor, opciones]
function form(titulo, campos, alGuardar) {
  app.innerHTML = `<h1>${titulo}</h1><form>${campos.map(([n, l, t = 'text', v = '', ops]) => {
    if (t === 'select') return `<label>${l}<select name="${n}">${ops.map(([k, txt]) => `<option value="${esc(k)}" ${k == v ? 'selected' : ''}>${esc(txt)}</option>`).join('')}</select></label>`;
    if (t === 'textarea') return `<label>${l}<textarea name="${n}">${esc(v)}</textarea></label>`;
    if (t === 'file') return `<label>${l}<input name="${n}" type="file" accept="image/*" multiple></label>`;
    return `<label>${l}<input name="${n}" type="${t}" value="${esc(v)}" ${t === 'number' ? 'min="0" inputmode="numeric"' : ''}></label>`;
  }).join('')}<button>Guardar</button>${btn('Cancelar', 'volver', '', 'sec')}</form>`;
  app.querySelector('form').onsubmit = async s => {
    s.preventDefault();
    if (await alGuardar(new FormData(s.target)) === false) return;
    save(); render();
  };
  scrollTo(0, 0);
}

// Reduce las fotos para que quepan en el teléfono
async function achicar(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

function formEvento(e) {
  form(e ? 'Editar evento' : 'Nuevo evento', [
    ['nombre', 'Nombre (ej. Asamblea de circuito)', 'text', e?.nombre],
    ['lugar', 'Lugar', 'text', e?.lugar],
    ['fecha', 'Primer día', 'date', e?.fecha || hoy()],
    ['dias', 'Cantidad de días', 'number', e?.dias || 1],
    ['porDia', 'El pasaje se cobra', 'select', e?.porDia ? '1' : '0', [['0', 'Una vez por todo el evento'], ['1', 'Por día']]],
    ['apoyo', 'Apoyo de contabilidad (₡)', 'number', e?.apoyo || 0],
    ['pasaje', 'Pasaje pactado (₡). Dejar en 0 para calcularlo', 'number', e?.pasaje || 0],
    ['limite', 'Fecha límite de pago', 'date', e?.limite],
    ['salida', 'Lugar y hora de salida', 'text', e?.salida],
    ['regreso', 'Lugar y hora de regreso', 'text', e?.regreso],
  ], f => {
    const nombre = f.get('nombre').trim();
    if (!nombre) { alert('Falta el nombre'); return false; }
    const x = e || { id: uid(), cotizaciones: [], hermanos: [], paradas: [], asistencia: {} };
    for (const k of ['lugar', 'fecha', 'limite', 'salida', 'regreso']) x[k] = f.get(k);
    x.nombre = nombre;
    x.dias = Math.max(1, Math.floor(+f.get('dias')) || 1);
    x.porDia = f.get('porDia') === '1';
    x.apoyo = +f.get('apoyo') || 0;
    x.pasaje = +f.get('pasaje') || 0;
    x.hermanos.forEach(h => { h.dias = h.dias.filter(d => d <= x.dias); });
    vista.dia = 1;
    if (!e) { db.eventos.push(x); vista.ev = x.id; vista.tab = 'resumen'; }
  });
}
on('nuevo', () => formEvento());
on('editar', () => formEvento(ev()));
on('duplicar', id => {
  const o = db.eventos.find(e => e.id === id);
  const c = structuredClone(o);
  Object.assign(c, { id: uid(), nombre: o.nombre + ' (copia)', fecha: hoy(), limite: '', apoyo: 0, pasaje: 0, asistencia: {} });
  c.cotizaciones.forEach(q => { q.pactada = false; q.chofer = q.telChofer = q.emergencia = q.placa = ''; });
  c.hermanos.forEach(h => { h.abonos = []; h.descuento = 0; });
  db.eventos.push(c); save(); render();
});
on('abrir', id => { vista = { ev: id, tab: 'resumen', dia: 1, sentido: 'ida', parada: 0 }; render(); });
on('inicio', () => { vista.ev = null; render(); });
on('volver', () => render());
on('tab', t => { vista.tab = t; render(); });

// Cotizaciones
function formCot(c) {
  form(c ? 'Editar cotización' : 'Nueva cotización', [
    ['empresa', 'Empresa o transportista', 'text', c?.empresa],
    ['contacto', 'Propietario o contacto', 'text', c?.contacto],
    ['tel', 'Teléfono', 'tel', c?.tel],
    ['marca', 'Marca del bus', 'text', c?.marca],
    ['capacidad', 'Cantidad de pasajeros', 'number', c?.capacidad],
    ['precio', 'Precio total del evento (₡)', 'number', c?.precio],
    ['acuerdo', 'Acuerdo y condiciones', 'textarea', c?.acuerdo],
    ['fotos', 'Fotos de los buses (máximo 4)', 'file'],
  ], async f => {
    if (!f.get('empresa').trim()) { alert('Falta la empresa'); return false; }
    const x = c || { id: uid(), fotos: [], pactada: false };
    for (const k of ['empresa', 'contacto', 'tel', 'marca', 'acuerdo']) x[k] = f.get(k);
    x.capacidad = +f.get('capacidad') || 0;
    x.precio = +f.get('precio') || 0;
    const files = f.getAll('fotos').filter(a => a.size).slice(0, 4);
    if (files.length) {
      try { x.fotos = await Promise.all(files.map(achicar)); }
      catch { alert('No se pudo leer una foto'); return false; }
    }
    if (!c) ev().cotizaciones.push(x);
  });
}
on('cot', id => formCot(ev().cotizaciones.find(c => c.id === id)));
on('pactar', id => {
  const c = ev().cotizaciones.find(q => q.id === id);
  ev().cotizaciones.forEach(q => { q.pactada = q === c; });
  c.fechaPacto = hoy(); save(); render();
});
on('chofer', () => {
  const c = pactada(ev());
  form('Datos del viaje', [
    ['chofer', 'Nombre del chofer', 'text', c.chofer], ['telChofer', 'Teléfono del chofer', 'tel', c.telChofer],
    ['emergencia', 'Número de emergencia', 'tel', c.emergencia], ['placa', 'Placa', 'text', c.placa],
  ], f => { for (const [k, v] of f) c[k] = v; });
});
on('presentar', () => {
  const e = ev();
  app.innerHTML = `${btn('‹ Salir de la presentación', 'volver', '', 'sec')}<div class="sub">${esc(e.nombre)} · deslizá para ver cada empresa</div>
  <div class="carrusel">${e.cotizaciones.map(c => `<section class="card">
    <h1>${esc(c.empresa)}</h1>
    <div class="carrusel">${c.fotos.map(src => `<img src="${esc(src)}" alt="Bus de ${esc(c.empresa)}">`).join('')}</div>
    <p>Contacto: <b>${esc(c.contacto)}</b><br>Teléfono: <b>${esc(c.tel)}</b><br>Bus: <b>${esc(c.marca)}</b> · ${c.capacidad} pasajeros<br>Precio total: <b>${col(c.precio)}</b></p>
    <h2>Pasaje ${col(sugerido(e, c))}${e.porDia ? ' por día' : ''}</h2>
    <div class="sub">Con apoyo de ${col(e.apoyo)} restado</div>
    <p>${esc(c.acuerdo)}</p></section>`).join('')}</div>`;
});

// Hermanos y pagos
function formHermano(h) {
  const e = ev();
  const dias = Array.from({ length: e.dias }, (_, i) => i + 1);
  form(h ? 'Editar registro' : 'Nuevo hermano o familia', [
    ['nombre', 'Nombre (ej. Familia Rojas)', 'text', h?.nombre],
    ['tel', 'Teléfono', 'tel', h?.tel],
    ['campos', 'Campos', 'number', h?.campos || 1],
    ['parada', 'Parada', 'select', h?.parada || '', [['', 'Sin asignar'], ...e.paradas.map(p => [p.id, p.nombre])]],
    ['dias', 'Días que van (ej. 1,2,3)', 'text', (h?.dias || dias).join(',')],
    ['descuento', 'Descuento o promoción (₡)', 'number', h?.descuento || 0],
    ['nota', 'Notas de apoyo', 'textarea', h?.nota],
  ], f => {
    if (!f.get('nombre').trim()) { alert('Falta el nombre'); return false; }
    const van = [...new Set(f.get('dias').split(/\D+/).map(Number))].filter(d => d >= 1 && d <= e.dias);
    if (!van.length) { alert('Indicá al menos un día entre 1 y ' + e.dias); return false; }
    const x = h || { id: uid(), abonos: [] };
    for (const k of ['nombre', 'tel', 'parada', 'nota']) x[k] = f.get(k);
    x.campos = Math.max(1, Math.floor(+f.get('campos')) || 1);
    x.descuento = +f.get('descuento') || 0;
    x.dias = van;
    if (!h) e.hermanos.push(x);
  });
}
const herm = id => ev().hermanos.find(h => h.id === id);
on('hermano', id => formHermano(herm(id)));
on('abono', id => {
  const h = herm(id);
  form('Abono de ' + esc(h.nombre), [
    ['monto', 'Monto (₡)', 'number'],
    ['metodo', 'Forma de pago', 'select', 'SINPE', [['SINPE', 'SINPE'], ['Efectivo', 'Efectivo']]],
    ['fecha', 'Fecha', 'date', hoy()],
  ], f => {
    const monto = +f.get('monto');
    if (!(monto > 0)) { alert('Escribí el monto'); return false; }
    h.abonos.push({ monto, metodo: f.get('metodo'), fecha: f.get('fecha') });
  });
});
on('quitarAbono', id => {
  const h = herm(id);
  if (h.abonos.length && confirm('¿Anular el último abono de ' + h.nombre + '?')) { h.abonos.pop(); save(); render(); }
});
function whatsapp(e, h) {
  let tel = String(h.tel || '').replace(/\D/g, '');
  if (tel.length === 8) tel = '506' + tel;
  const debe = total(e, h) - pagado(h);
  const msg = `Hola ${h.nombre}. ${e.nombre}: total ${col(total(e, h))}, abonado ${col(pagado(h))}, ${debe > 0 ? 'pendiente ' + col(debe) : debe < 0 ? 'saldo a favor ' + col(-debe) : 'pagado completo'}.`;
  return `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
}

// Paradas y asistencia
on('parada', id => {
  const e = ev(), p = e.paradas.find(x => x.id === id);
  form(p ? 'Editar parada' : 'Nueva parada', [['nombre', 'Nombre', 'text', p?.nombre], ['hora', 'Hora', 'time', p?.hora]], f => {
    if (!f.get('nombre').trim()) { alert('Falta el nombre'); return false; }
    const x = p || { id: uid() };
    x.nombre = f.get('nombre'); x.hora = f.get('hora');
    if (!p) e.paradas.push(x);
  });
});
on('subir', i => { const p = ev().paradas; i = +i; [p[i - 1], p[i]] = [p[i], p[i - 1]]; save(); render(); });
on('dia', d => { vista.dia = +d; vista.parada = 0; render(); });
on('sentido', s => { vista.sentido = s; vista.parada = 0; render(); });
on('mover', n => { vista.parada += +n; render(); });
on('subio', id => {
  const e = ev(), h = herm(id), k = `${vista.dia}-${vista.sentido}`;
  const a = (e.asistencia[k] ||= {});
  a[id] = ((a[id] || 0) + 1) % (h.campos + 1);
  save(); render();
});

// Respaldo
on('exportar', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
  a.download = `enruta-respaldo-${hoy()}.json`; a.click();
});
on('importar', () => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    try {
      const d = JSON.parse(await i.files[0].text());
      if (!Array.isArray(d.eventos)) throw 0;
      if (!confirm('Esto reemplaza los datos de este equipo. ¿Continuar?')) return;
      db = d; save(); vista.ev = null; render();
    } catch { alert('Ese archivo no es un respaldo de EnRuta'); }
  };
  i.click();
});

const vistas = {
  resumen(e) {
    const c = pactada(e);
    const cobrado = e.hermanos.reduce((s, h) => s + pagado(h), 0);
    const falta = c ? c.precio - e.apoyo - cobrado : 0;
    const campos = e.hermanos.reduce((s, h) => s + h.campos, 0);
    return `<div class="card oscura"><div class="sub">${esc(e.lugar)} · ${esc(e.fecha)} · ${e.dias} día(s)</div>
    ${c ? `<h2>${esc(c.empresa)}</h2>Pasaje ${col(pasaje(e))}${e.porDia ? ' por día' : ''}<br>${campos} de ${c.capacidad} campos apuntados` : '<h2>Sin transporte pactado</h2>'}</div>
    ${c ? `<div class="card">Precio ${col(c.precio)}<br>Apoyo ${col(e.apoyo)}<br>Cobrado ${col(cobrado)}<br><span class="${falta > 0 ? 'falta' : 'ok'}">${falta > 0 ? 'Falta ' + col(falta) : 'Cubierto. Sobra ' + col(-falta)}</span></div>
    <div class="card"><b>Datos del viaje</b><br>Chofer: ${esc(c.chofer || 'pendiente')} ${esc(c.telChofer)}<br>Emergencia: ${esc(c.emergencia || 'pendiente')}<br>Placa: ${esc(c.placa || 'pendiente')}${btn('Completar datos', 'chofer', '', 'sec')}</div>` : ''}
    <div class="card">Salida: ${esc(e.salida)}<br>Regreso: ${esc(e.regreso)}</div>${btn('Editar evento', 'editar', '', 'sec')}`;
  },
  cotizaciones(e) {
    return (e.cotizaciones.length ? btn('Modo presentación', 'presentar') : '') + e.cotizaciones.map(c => `<div class="card"><b>${esc(c.empresa)}</b> ${c.pactada ? '<span class="ok">Pactada</span>' : ''}<br>${esc(c.marca)} · ${c.capacidad} pasajeros · ${col(c.precio)}<br>${esc(c.contacto)} ${esc(c.tel)}
    ${c.pactada ? '' : btn('Marcar como pactada', 'pactar', c.id, 'sec')}${btn('Editar', 'cot', c.id, 'sec')}</div>`).join('') + btn('+ Cotización', 'cot');
  },
  hermanos(e) {
    const tarde = e.limite && hoy() > e.limite;
    return (pasaje(e) ? '' : '<div class="card parcial">Pactá una cotización o escribí el pasaje en el evento para calcular saldos.</div>') + e.hermanos.map(h => {
      const t = total(e, h), p = pagado(h), debe = t - p, listo = t > 0 && debe <= 0;
      const estado = listo ? (debe < 0 ? 'Saldo a favor ' + col(-debe) : 'Pagado') : p ? 'Parcial' : 'Pendiente';
      return `<div class="card"><div class="fila"><b>${esc(h.nombre)} · ${h.campos} campo(s)</b><span class="${listo ? 'ok' : p ? 'parcial' : 'falta'}">${estado}</span></div>
      Total ${col(t)} · abonó ${col(p)}${debe > 0 ? ` · <b>debe ${col(debe)}</b>` : ''}${debe > 0 && tarde ? ' <span class="falta">Atrasado</span>' : ''}
      <div class="sub">${h.abonos.map(a => `${esc(a.fecha)} ${col(a.monto)} ${esc(a.metodo)}`).join('<br>')}${h.nota ? '<br>Nota: ' + esc(h.nota) : ''}</div>
      ${btn('+ Abono', 'abono', h.id)}<a class="btn sec" href="${esc(whatsapp(e, h))}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
      ${btn('Editar', 'hermano', h.id, 'sec')}${h.abonos.length ? btn('Anular último abono', 'quitarAbono', h.id, 'sec') : ''}</div>`;
    }).join('') + btn('+ Hermano o familia', 'hermano');
  },
  paradas(e) {
    return e.paradas.map((p, i) => `<div class="card fila"><span><b>${i + 1}. ${esc(p.nombre)}</b><br>${esc(p.hora)}</span><span class="fila">${i ? btn('↑', 'subir', i, 'sec') : ''}${btn('Editar', 'parada', p.id, 'sec')}</span></div>`).join('') + btn('+ Parada', 'parada');
  },
  asistencia(e) {
    const lista = vista.sentido === 'ida' ? e.paradas : [...e.paradas].reverse();
    const grupos = [...lista, { id: '', nombre: 'Sin parada asignada' }]
      .filter(p => p.id || e.hermanos.some(h => !e.paradas.some(x => x.id === h.parada)));
    vista.parada = Math.max(0, Math.min(vista.parada, grupos.length - 1));
    const p = grupos[vista.parada];
    const a = e.asistencia[`${vista.dia}-${vista.sentido}`] || {};
    const van = e.hermanos.filter(h => h.dias.includes(vista.dia));
    const aqui = van.filter(h => p && (p.id ? h.parada === p.id : !e.paradas.some(x => x.id === h.parada)));
    const chips = e.dias > 1 ? `<nav>${Array.from({ length: e.dias }, (_, i) => btn('Día ' + (i + 1), 'dia', i + 1, vista.dia === i + 1 ? '' : 'sec')).join('')}</nav>` : '';
    return chips + `<nav>${btn('Ida', 'sentido', 'ida', vista.sentido === 'ida' ? '' : 'sec')}${btn('Regreso', 'sentido', 'regreso', vista.sentido === 'regreso' ? '' : 'sec')}</nav>
    <div class="card oscura"><div class="sub">${p ? `Parada ${vista.parada + 1} de ${grupos.length} ${esc(p.hora)}` : 'Agregá paradas y hermanos'}</div><h2>${esc(p?.nombre)}</h2>${van.reduce((s, h) => s + Math.min(a[h.id] || 0, h.campos), 0)} de ${van.reduce((s, h) => s + h.campos, 0)} campos a bordo</div>
    ${aqui.map(h => btn(`${esc(h.nombre)} — ${a[h.id] || 0}/${h.campos}`, 'subio', h.id, (a[h.id] || 0) >= h.campos ? '' : 'sec')).join('')}
    <div class="sub">Tocá el nombre cada vez que suba alguien.</div>
    ${vista.parada > 0 ? btn('‹ Parada anterior', 'mover', -1, 'sec') : ''}${vista.parada < grupos.length - 1 ? btn('Siguiente parada ›', 'mover', 1) : ''}`;
  },
};

function render() {
  const e = ev();
  if (!e) {
    app.innerHTML = `<div class="marca">EnRuta</div><div class="sub">Transporte para asambleas</div><h1>Mis eventos</h1>
    ${db.eventos.map(x => `<div class="card"><b>${esc(x.nombre)}</b><div class="sub">${esc(x.lugar)} · ${esc(x.fecha)}</div>${btn('Abrir', 'abrir', x.id)}${btn('Duplicar', 'duplicar', x.id, 'sec')}</div>`).join('')}
    ${btn('+ Nuevo evento', 'nuevo')}<h2>Respaldo</h2><div class="sub">Los datos están solo en este equipo. Guardá un respaldo seguido.</div>${btn('Guardar respaldo', 'exportar', '', 'sec')}${btn('Restaurar respaldo', 'importar', '', 'sec')}`;
    return;
  }
  const tabs = ['resumen', 'cotizaciones', 'hermanos', 'paradas', 'asistencia'];
  app.innerHTML = `${btn('‹ Mis eventos', 'inicio', '', 'sec')}<h1>${esc(e.nombre)}</h1>
  <nav>${tabs.map(t => btn(t[0].toUpperCase() + t.slice(1), 'tab', t, t === vista.tab ? '' : 'sec')).join('')}</nav>${vistas[vista.tab](e)}`;
}

app.addEventListener('click', s => {
  const b = s.target.closest('[data-a]');
  if (b) acciones[b.dataset.a](b.dataset.arg);
});
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
