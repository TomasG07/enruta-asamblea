// Eventos, resumen, cotizaciones, presentación y transportistas
const vistas = {};

function formEvento(e) {
  const dias = e?.dias || 1;
  form(e ? 'Editar evento' : 'Nuevo evento', [
    ['tipo', 'Tipo de evento', 'select', e?.tipo || 'circuito', Object.entries(TIPOS_EV)],
    ['tipoOtro', 'Si es otro, ¿cuál?', 'text', e?.tipoOtro],
    ['nombre', 'Título o tema (ej. Seamos valientes)', 'text', e?.nombre],
    ['lugar', 'Lugar', 'text', e?.lugar],
    ['encargado', 'Encargado de transporte de este evento', 'text', e ? e.encargado : ''],
    ['telEncargado', 'Teléfono del encargado', 'tel', e?.telEncargado],
    ['fecha', 'Primer día', 'date', e?.fecha || hoy()],
    ['dias', 'Cantidad de días', 'number', dias],
    ['', 'Precio', 'titulo'],
    ['asientos', 'Usar asientos numerados', 'select', e?.asientos ? '1' : '0', [['0', 'No'], ['1', 'Sí']]],
    ['porDia', 'El pasaje se cobra', 'select', e?.porDia ? '1' : '0', [['0', 'Una vez por todo el evento'], ['1', 'Por día']]],
    ['apoyo', 'Apoyo de contabilidad (₡)', 'number', e?.apoyo || 0],
    ['pasaje', 'Pasaje pactado (₡). En 0 se calcula solo', 'number', e?.pasaje || 0],
    ['promoPaga', 'Promoción: paga (ej. 2). En 0 no hay promoción', 'number', e?.promoPaga || 0],
    ['promoLleva', 'Promoción: lleva (ej. 3)', 'number', e?.promoLleva || 0],
    ['limite', 'Fecha límite de pago', 'date', e?.limite],
    ...Array.from({ length: dias }, (_, i) => [
      ['', 'Horario ' + (e ? fechaDia(e, i + 1) : 'del día 1'), 'titulo'],
      ['salida' + i, 'Lugar y hora de salida', 'text', e?.agenda[i]?.salida],
      ['regreso' + i, 'Lugar y hora de regreso', 'text', e?.agenda[i]?.regreso],
    ]).flat(),
  ], f => {
    if (!txt(f, 'nombre')) return aviso('Falta el título');
    const paga = num(f, 'promoPaga'), lleva = num(f, 'promoLleva');
    if ((paga || lleva) && !(paga > 0 && lleva > paga)) return aviso('En la promoción, "lleva" debe ser mayor que "paga"');
    const x = e || { id: uid(), cotizaciones: [], hermanos: [], paradas: [], asistencia: {}, entregas: [], agenda: [] };
    if (!e) x.paradas = paradasHabituales();
    for (const k of ['tipo', 'tipoOtro', 'encargado', 'telEncargado', 'nombre', 'lugar', 'fecha', 'limite']) x[k] = txt(f, k);
    x.dias = Math.min(10, Math.max(1, num(f, 'dias')));
    x.porDia = f.get('porDia') === '1';
    x.asientos = f.get('asientos') === '1';
    x.apoyo = num(f, 'apoyo'); x.pasaje = num(f, 'pasaje');
    x.promoPaga = paga; x.promoLleva = lleva;
    x.agenda = Array.from({ length: x.dias }, (_, i) => (f.has('salida' + i) ? { salida: txt(f, 'salida' + i), regreso: txt(f, 'regreso' + i) } : x.agenda[i] || { salida: '', regreso: '' }));
    x.hermanos.forEach(h => { h.dias = h.dias.filter(d => d <= x.dias); if (!h.dias.length) h.dias = [1]; });
    vista.dia = 1;
    if (!e) { db.eventos.push(x); vista = { ...vista, ev: x.id, tab: 'resumen' }; }
    registrar((e ? 'Editó el evento ' : 'Creó el evento ') + x.nombre, x);
  }, e ? '' : 'Si son varios días, guardá y luego editá para anotar el horario de cada uno.');
}
on('nuevo', () => formEvento());
on('editar', () => formEvento(ev()));
on('duplicar', id => {
  const o = db.eventos.find(e => e.id === id), c = structuredClone(o);
  Object.assign(c, { id: uid(), nombre: o.nombre + ' (copia)', fecha: hoy(), limite: '', apoyo: 0, pasaje: 0, asistencia: {}, entregas: [], marcas: {}, tareas: (o.tareas || []).map(t => ({ ...t, lista: false })) });
  const ids = {};
  c.cotizaciones.forEach(q => { const n = uid(); ids[q.id] = n; Object.assign(q, { id: n, estado: 'cotizada', adelantos: [], chofer: '', telChofer: '', emergencia: '', placa: '', fechaPacto: '' }); });
  c.hermanos = c.hermanos.filter(h => !h.cancelado);
  c.hermanos.forEach(h => Object.assign(h, { id: uid(), abonos: [], movs: [], descuento: 0, espera: false, bus: ids[h.bus] || '' }));
  db.eventos.push(c); vista.ev = null; vista.pantalla = 'eventos'; scrollTo(0, 0); cambio('Duplicó el evento ' + o.nombre, c);
});
on('borrarEvento', () => {
  const e = ev();
  if (e.hermanos.some(h => h.abonos.length) || pactadas(e).some(c => c.adelantos.length)) return alert('Este evento tiene dinero registrado y no se puede borrar.');
  if (!confirm('¿Borrar el evento ' + e.nombre + '?')) return;
  db.eventos = db.eventos.filter(x => x !== e); vista.ev = null; cambio('Borró el evento ' + e.nombre, e);
});

// Tarjeta tipo boleto; en el inicio toda la tarjeta abre el evento
function tarjeta(e, abre = false) {
  const c = costo(e), pct = c ? Math.min(100, Math.max(0, Math.round(100 * (c - falta(e)) / c))) : 0;
  const dato = (k, v) => `<span><small>${k}</small><b>${v}</b></span>`;
  const dentro = `<span class="arriba"><span class="tipo">${esc(tipoDe(e))}</span><span>${cuenta(e)}</span></span>
  <span class="tema">${esc(e.nombre)}</span><span class="donde">${esc(fechaDia(e, 1))}${e.dias > 1 ? ` · ${e.dias} días` : ''} · ${esc(e.lugar || 'Lugar por definir')}</span>
  <span class="corte"></span>
  <span class="datos">${pactadas(e).length
    ? dato('Pasaje', col(pasaje(e))) + dato('Campos', `${camposDe(e)} / ${capacidad(e)}`) + dato('Cubierto', pct + '%')
    : dato('Transporte', 'Por definir') + dato('Cotizaciones', e.cotizaciones.length)}${icono('bus', 32)}</span>`;
  return abre ? btn(dentro, 'abrir', e.id, `evento ${e.tipo}`) : `<article class="evento ${e.tipo}">${dentro}</article>`;
}

vistas.resumen = e => {
  const buses = pactadas(e), tarde = atrasados(e), espera = e.hermanos.filter(h => h.espera).length;
  const f = falta(e);
  const perdido = suma(activos(e), h => gratis(e, h.campos) * (e.porDia ? h.dias.length : 1) * pasaje(e) + (h.descuento || 0));
  const libres = capacidad(e) - camposDe(e);
  const lista = pendientes(e), hechas = lista.filter(t => t[1]).length;
  return `${tarjeta(e)}<div class="card">Encargado: <b>${esc(encargadoDe(e) || 'sin asignar')}</b> ${esc(e.telEncargado)} ${llamar(e.telEncargado)}</div><div class="card" id="clima" hidden></div>${btn('Modo viaje', 'modoViaje')}
  <details class="card" data-d="pendientes" ${vista.abierto ? 'open' : ''}><summary><b>Pendientes: ${hechas} de ${lista.length}</b></summary>
  ${lista.map(([t, ok, k]) => (k && !modo ? btn(`${ok ? '✅' : '⬜'} ${esc(t)}`, 'marcar', k, 'item') : `<div class="item">${ok ? '✅' : '⬜'} ${esc(t)}</div>`)).join('')}
  ${btn('+ Pendiente propio', 'tarea', '', 'sec')}</details>
  ${btn('Compartir resumen por WhatsApp', 'resumenWa', '', 'sec')}
  ${libres < 0 ? `<div class="card falta">Hay ${-libres} campos más que la capacidad.</div>` : ''}
  ${buses.length ? `<div class="card">Transporte ${col(costo(e))}<br>Apoyo ${col(e.apoyo)}<br>Cobrado ${col(cobrado(e))}<br>
  <span class="${f > 0 ? 'falta' : 'ok'}">${f > 0 ? 'Falta ' + col(f) : 'Cubierto. Sobra ' + col(-f)}</span>
  ${perdido ? `<div class="sub">Promociones y descuentos: ${col(perdido)}</div>` : ''}
  ${capacidad(e) && pasaje(e) * capacidad(e) * factorDias(e) - perdido < costo(e) - e.apoyo ? '<div class="falta">Con este pasaje y estas promociones no se cubre el transporte aun con el bus lleno.</div>' : ''}</div>` : ''}
  ${tarde.length ? `<div class="card"><b class="falta">${tarde.length} atrasado(s)</b><br>${tarde.map(h => esc(h.nombre) + ' · ' + col(debe(e, h))).join('<br>')}</div>` : ''}
  ${espera ? `<div class="card parcial">${espera} en lista de espera</div>` : ''}
  ${buses.map((c, i) => `<div class="card"><b>Bus ${i + 1}: ${esc(c.empresa)}</b><div class="sub">${camposDe(e, c.id)} de ${c.capacidad} campos</div>
    Propietario: ${esc(c.contacto)} ${llamar(c.tel)}<br>Chofer: ${esc(c.chofer || 'pendiente')} ${esc(c.telChofer)} ${llamar(c.telChofer)}<br>Emergencia: ${esc(c.emergencia || 'pendiente')}<br>Placa: ${esc(c.placa || 'pendiente')}<br>
    Pagado al transportista ${col(adelantado(c))} · <b>resta ${col(c.precio - adelantado(c))}</b>
    ${c.limitePago ? `<div class="${hoy() > c.limitePago && adelantado(c) < c.precio ? 'falta' : 'sub'}">Fecha límite: ${esc(c.limitePago)}</div>` : ''}
    ${(c.adelantos || []).map(a => `<div class="sub">${esc(a.fecha)} ${col(a.monto)} ${esc(a.metodo)} ${a.foto ? btn('Ver comprobante', 'foto', a.foto, 'mini') : ''}</div>`).join('')}
    ${e.asientos ? btn('Ver asientos', 'asientos', c.id) : ''}${btn('Acuerdo (PDF o WhatsApp)', 'acuerdo', c.id, 'sec')}${btn('Datos del viaje', 'viaje', c.id, 'sec')}${btn('+ Adelanto', 'adelanto', c.id, 'sec')}</div>`).join('')}
  <div class="card">${Array.from({ length: e.dias }, (_, i) => `<b>${esc(fechaDia(e, i + 1))}</b><br>Salida: ${esc(e.agenda[i]?.salida)}<br>Regreso: ${esc(e.agenda[i]?.regreso)}`).join('<br>')}</div>
  ${btn('Aviso de viaje por WhatsApp', 'avisos', '', 'sec')}${btn('Informes, lista para imprimir y Excel', 'informes')}
  ${btn('Recordatorios al calendario', 'recordatorios', '', 'sec')}${btn('Editar evento', 'editar', '', 'sec')}${btn('Duplicar evento', 'duplicar', e.id, 'sec')}${btn('Borrar evento', 'borrarEvento', '', 'sec')}`;
};
on('marcar', k => {
  const e = ev();
  if (k.startsWith('t:')) { const t = e.tareas.find(t => t.id === k.slice(2)); t.lista = !t.lista; }
  else (e.marcas ||= {})[k] = !e.marcas[k];
  vista.abierto = true; cambio();
});
on('tarea', () => form('Pendiente propio', [['texto', 'Qué hay que hacer', 'text']], f => {
  if (!txt(f, 'texto')) return aviso('Escribí el pendiente');
  (ev().tareas ||= []).push({ id: uid(), texto: txt(f, 'texto'), lista: false }); vista.abierto = true;
}));
on('resumenWa', () => {
  const e = ev(), f = falta(e);
  const msg = [`*${titulo(e)}*`, `${e.lugar || ''} ${fechaDia(e, 1)}`.trim(), ...pactadas(e).map(c => `Transporte: ${c.empresa} (${c.capacidad} campos)`),
    `Pasaje: ${col(pasaje(e))}${e.porDia ? ' por día' : ''}`, `Campos apuntados: ${camposDe(e)} de ${capacidad(e)}`,
    `Costo: ${col(costo(e))}`, `Apoyo: ${col(e.apoyo)}`, `Cobrado: ${col(cobrado(e))}`, f > 0 ? `Falta: ${col(f)}` : `Sobra: ${col(-f)}`].join('\n');
  window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
});
on('viaje', id => {
  const c = ev().cotizaciones.find(x => x.id === id);
  form('Datos del viaje', [
    ['contacto', 'Propietario del bus', 'text', c.contacto], ['chofer', 'Nombre del chofer', 'text', c.chofer], ['telChofer', 'Teléfono del chofer', 'tel', c.telChofer],
    ['emergencia', 'Número de emergencia', 'tel', c.emergencia], ['placa', 'Placa', 'text', c.placa], ['limitePago', 'Fecha límite para pagar al transportista', 'date', c.limitePago],
  ], f => { for (const [k, v] of f) c[k] = v.trim(); registrar('Actualizó datos del viaje de ' + c.empresa); });
});
on('adelanto', id => {
  const c = ev().cotizaciones.find(x => x.id === id);
  form('Adelanto a ' + c.empresa, [
    ['monto', 'Monto (₡)', 'number'], ['metodo', 'Forma de pago', 'select', 'SINPE', [['SINPE', 'SINPE'], ['Efectivo', 'Efectivo']]],
    ['fecha', 'Fecha', 'date', hoy()], ['foto', 'Comprobante (opcional)', 'foto'],
  ], async f => {
    const monto = num(f, 'monto');
    if (!monto) return aviso('Escribí el monto');
    if (monto > c.precio - adelantado(c) && !confirm('El monto es mayor que lo que resta. ¿Guardar de todos modos?')) return false;
    c.adelantos.push({ monto, metodo: f.get('metodo'), fecha: f.get('fecha'), foto: (await fotosDe(f, 'foto', 1))[0] || '' });
    registrar(`Adelanto ${col(monto)} a ${c.empresa}`);
  }, `Resta por pagar: ${col(c.precio - adelantado(c))}`);
});
on('foto', src => { app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<img class="grande" src="${esc(src)}" alt="Comprobante">`; scrollTo(0, 0); });

// ---- Cotizaciones ----
function formCot(c, base) {
  const v = c || base || {};
  form(c ? 'Editar cotización' : 'Nueva cotización', [
    ['empresa', 'Empresa o transportista', 'text', v.empresa || v.nombre],
    ['contacto', 'Propietario o contacto', 'text', v.contacto], ['tel', 'Teléfono', 'tel', v.tel],
    ['marca', 'Marca del bus', 'text', v.marca], ['capacidad', 'Cantidad de pasajeros', 'number', v.capacidad],
    ['precio', 'Precio total del evento (₡)', 'number', c?.precio],
    ['acuerdo', 'Acuerdo y condiciones', 'textarea', c?.acuerdo],
    ['fotos', 'Fotos de los buses (hasta 6; reemplazan las actuales)', 'fotos'],
  ], async f => {
    if (!txt(f, 'empresa')) return aviso('Falta la empresa');
    const x = c || { id: uid(), fotos: base?.fotos || [], estado: 'cotizada', adelantos: [] };
    for (const k of ['empresa', 'contacto', 'tel', 'marca', 'acuerdo']) x[k] = txt(f, k);
    x.capacidad = num(f, 'capacidad'); x.precio = num(f, 'precio');
    let fotos;
    try { fotos = await fotosDe(f, 'fotos', 6); } catch { return aviso('No se pudo leer una foto'); }
    if (fotos.length) x.fotos = fotos;
    if (!c) ev().cotizaciones.push(x);
    // Directorio reutilizable de transportistas
    let t = db.transportistas.find(t => t.nombre.toLowerCase() === x.empresa.toLowerCase());
    if (!t) db.transportistas.push(t = { id: uid(), nombre: x.empresa, notas: '', calif: '' });
    Object.assign(t, { contacto: x.contacto, tel: x.tel, marca: x.marca, capacidad: x.capacidad, fotos: x.fotos });
    registrar(`${c ? 'Editó' : 'Agregó'} cotización de ${x.empresa}: ${col(x.precio)}`);
  });
}
on('cot', id => formCot(ev().cotizaciones.find(c => c.id === id)));
on('nuevaCot', () => {
  if (!db.transportistas.length) return formCot();
  app.innerHTML = `<h1>Nueva cotización</h1>${btn('Transportista nuevo', 'cotBase', '')}<h2>O usar uno guardado</h2>${db.transportistas.map(t => btn(esc(t.nombre), 'cotBase', t.id, 'sec')).join('')}${btn('Cancelar', 'volver', '', 'sec')}`;
});
on('cotBase', id => formCot(null, db.transportistas.find(t => t.id === id)));
on('estado', arg => {
  const [id, estado] = arg.split('|'), c = ev().cotizaciones.find(q => q.id === id);
  if (estado !== 'pactada' && c.adelantos.length) return alert('Esta cotización ya tiene adelantos registrados.');
  c.estado = estado; c.fechaPacto = estado === 'pactada' ? hoy() : '';
  if (estado !== 'pactada') ev().hermanos.forEach(h => { if (h.bus === id) h.bus = ''; });
  cambio(`${c.empresa}: ${estado}`);
});
on('otroBus', id => {
  const c = structuredClone(ev().cotizaciones.find(q => q.id === id));
  Object.assign(c, { id: uid(), estado: 'cotizada', adelantos: [], chofer: '', telChofer: '', emergencia: '', placa: '', fechaPacto: '' });
  ev().cotizaciones.push(c); cambio('Agregó otro bus de ' + c.empresa);
});

// Orden de las cotizaciones: solo para el administrador; no cambia la presentación
const ORDENES = { barato: 'Más baratas', caro: 'Más caras', campo: 'Mejor precio por campo', campos: 'Más campos', llegada: 'Como las anoté' };
const porCampoDe = c => (c.capacidad ? c.precio / c.capacidad : Infinity);
const comparar = { barato: (a, b) => (a.precio || Infinity) - (b.precio || Infinity), caro: (a, b) => b.precio - a.precio,
  campo: (a, b) => (porCampoDe(a) || Infinity) - (porCampoDe(b) || Infinity), campos: (a, b) => b.capacidad - a.capacidad, llegada: () => 0 };
on('orden', o => { vista.orden = o; render(); });
function ordenadas(e) {
  // las descartadas siempre al final
  return [...e.cotizaciones].sort((a, b) => (a.estado === 'descartada') - (b.estado === 'descartada') || comparar[vista.orden || 'barato'](a, b));
}
function barraOrden(e) {
  if (e.cotizaciones.length < 2) return '';
  const validas = e.cotizaciones.filter(c => c.estado !== 'descartada' && c.precio > 0);
  const barata = [...validas].sort(comparar.barato)[0], rinde = validas.filter(c => c.capacidad).sort(comparar.campo)[0];
  return `${barata ? `<div class="card">Más barata: <b>${esc(barata.empresa)}</b> · ${col(barata.precio)}${rinde ? `<br>Mejor por campo: <b>${esc(rinde.empresa)}</b> · ${col(porCampoDe(rinde))}` : ''}</div>` : ''}
  <label>Ordenar por<select id="orden">${Object.entries(ORDENES).map(([k, t]) => `<option value="${k}" ${k === (vista.orden || 'barato') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
}
app.addEventListener('change', s => { if (s.target.id === 'orden') acciones.orden(s.target.value); });

vistas.cotizaciones = e => (e.cotizaciones.length ? btn('Modo presentación', 'presentar') : '') + barraOrden(e) + ordenadas(e).map(c => `<div class="card">
  <div class="fila"><b>${esc(c.empresa)}</b><span class="${c.estado === 'pactada' ? 'ok' : c.estado === 'descartada' ? 'falta' : 'sub'}">${esc(c.estado)}</span></div>
  ${esc(c.marca)} · ${c.capacidad} pasajeros · ${col(c.precio)}${c.capacidad && c.precio ? `<div class="sub">${col(porCampoDe(c))} por campo</div>` : '<br>'}${esc(c.contacto)} ${esc(c.tel)}${c.fechaPacto ? `<div class="sub">Pactada el ${esc(c.fechaPacto)}</div>` : ''}
  ${c.estado === 'pactada' ? btn('Quitar pactada', 'estado', c.id + '|cotizada', 'sec') : btn('Marcar como pactada', 'estado', c.id + '|pactada') + (c.estado === 'descartada' ? btn('Recuperar', 'estado', c.id + '|cotizada', 'sec') : btn('Descartar', 'estado', c.id + '|descartada', 'sec'))}
  ${btn('Editar', 'cot', c.id, 'sec')}${btn('Otro bus de esta empresa', 'otroBus', c.id, 'sec')}</div>`).join('') + btn('+ Cotización', 'nuevaCot');

on('presentar', () => {
  const e = ev(), cots = e.cotizaciones;
  app.innerHTML = `${btn('‹ Salir de la presentación', 'volver', '', 'sec noimp')}<div class="sub">${esc(titulo(e))} · ${esc(e.lugar)} · deslizá para ver cada empresa</div>
  <div class="carrusel">${cots.map(c => `<section class="card"><h1>${esc(c.empresa)}</h1>
    <div class="carrusel">${c.fotos.map(s => `<img src="${esc(s)}" alt="Bus de ${esc(c.empresa)}">`).join('')}</div>
    <p>Contacto: <b>${esc(c.contacto)}</b><br>Teléfono: <b>${esc(c.tel)}</b><br>Bus: <b>${esc(c.marca)}</b> · ${c.capacidad} pasajeros<br>Precio total: <b>${col(c.precio)}</b></p>
    <h2>Pasaje ${col(sugerido(e, c.precio, c.capacidad))}${e.porDia ? ' por día' : ''}</h2><div class="sub">Con apoyo de ${col(e.apoyo)} restado, con este bus lleno</div>
    <p>${esc(c.acuerdo)}</p></section>`).join('')}</div>
  <h2>Comparativo</h2><div class="card scroll"><table><tr><th>Empresa</th><th>Teléfono</th><th>Campos</th><th>Precio</th><th>Pasaje</th></tr>
  ${cots.map(c => `<tr><td>${esc(c.empresa)}</td><td>${esc(c.tel)}</td><td>${c.capacidad}</td><td>${col(c.precio)}</td><td>${col(sugerido(e, c.precio, c.capacidad))}</td></tr>`).join('')}</table></div>
  ${btn('Imprimir o guardar PDF', 'imprimir', '', 'noimp')}`;
  scrollTo(0, 0);
});

// ---- Transportistas e historial ----
vistas.transportistas = () => `<h1>Transportistas</h1>${db.transportistas.map(t => {
  const usos = db.eventos.flatMap(e => e.cotizaciones.filter(c => c.empresa.toLowerCase() === t.nombre.toLowerCase()).map(c => `${titulo(e)}: ${col(c.precio)} (${c.estado})`));
  return `<div class="card"><b>${esc(t.nombre)}</b> ${t.calif ? '★'.repeat(+t.calif) : ''}<br>${esc(t.contacto)} ${esc(t.tel)}<div class="sub">${esc(t.marca)} · ${+t.capacidad || 0} pasajeros</div>
  ${t.notas ? `<p>${esc(t.notas)}</p>` : ''}<div class="sub">${usos.map(esc).join('<br>')}</div>${btn('Calificar y anotar', 'calificar', t.id, 'sec')}</div>`;
}).join('') || '<div class="card">Se agregan solos al registrar cotizaciones.</div>'}`;
on('calificar', id => {
  const t = db.transportistas.find(t => t.id === id);
  form(t.nombre, [['calif', 'Calificación', 'select', t.calif, [['', 'Sin calificar'], ...[1, 2, 3, 4, 5].map(n => [n, '★'.repeat(n)])]], ['notas', 'Notas: puntualidad, estado del bus', 'textarea', t.notas]],
    f => { t.calif = f.get('calif'); t.notas = txt(f, 'notas'); });
});
