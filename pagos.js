// Hermanos, abonos, saldos a favor, cancelaciones y caja
function formHermano(h) {
  const e = ev(), buses = pactadas(e);
  const dias = Array.from({ length: e.dias }, (_, i) => i + 1);
  form(h ? 'Editar registro' : 'Nuevo hermano o familia', [
    ['nombre', 'Nombre (ej. Familia Rojas)', 'text', h?.nombre], ['tel', 'Teléfono', 'tel', h?.tel],
    ['campos', 'Campos', 'number', h?.campos || 1], ['nombres', 'Nombre de cada campo (opcional)', 'textarea', h?.nombres],
    ['parada', 'Parada de ida', 'select', h?.parada || '', [['', 'Sin asignar'], ...deIda(e).map(p => [p.id, p.nombre])]],
    ['paradaRegreso', 'Parada de regreso', 'select', h?.paradaRegreso || '', [['', 'Sin asignar'], ...deRegreso(e).map(p => [p.id, p.nombre])]],
    ['bus', 'Bus', 'select', h?.bus || (buses.length === 1 ? buses[0].id : ''), [['', 'Sin asignar'], ...buses.map((c, i) => [c.id, `Bus ${i + 1}: ${c.empresa} (${capacidad(e) && c.capacidad - camposDe(e, c.id)} libres)`])]],
    ...(e.dias > 1 ? dias.map(d => ['dia' + d, 'Va el ' + fechaDia(e, d), 'select', !h || h.dias.includes(d) ? '1' : '0', [['1', 'Sí'], ['0', 'No']]]) : []),
    ['descuento', 'Descuento especial (₡)', 'number', h?.descuento || 0], ['motivo', 'Motivo del descuento', 'text', h?.motivo],
    ['preferencial', 'Prioridad adelante', 'select', h?.preferencial ? '1' : '0', [['0', 'No'], ['1', 'Sí (mayor, se marea u otro)']]],
    ['nota', 'Notas de apoyo (ej. asiento adelante)', 'textarea', h?.nota], ['emergencia', 'Contacto de emergencia', 'text', h?.emergencia],
  ], f => {
    if (!txt(f, 'nombre')) return aviso('Falta el nombre');
    const van = e.dias > 1 ? dias.filter(d => f.get('dia' + d) === '1') : [1];
    if (!van.length) return aviso('Marcá al menos un día');
    const x = h || { id: uid(), abonos: [], movs: [] };
    const campos = Math.max(1, num(f, 'campos')), bus = f.get('bus');
    // Cupo: si no cabe, se ofrece la lista de espera
    const cap = bus ? buses.find(c => c.id === bus).capacidad : capacidad(e);
    const ocupados = camposDe(e, bus) - (h && !h.espera && !h.cancelado && (!bus || h.bus === bus) ? h.campos : 0);
    let espera = h?.espera || false;
    if (!espera && !h?.cancelado && cap && ocupados + campos > cap) {
      if (!confirm(`No hay cupo (${Math.max(0, cap - ocupados)} libres). ¿Guardar en lista de espera?`)) return false;
      espera = true;
    }
    for (const k of ['nombre', 'tel', 'nombres', 'parada', 'paradaRegreso', 'motivo', 'nota', 'emergencia']) x[k] = txt(f, k);
    x.preferencial = f.get('preferencial') === '1';
    Object.assign(x, { campos, bus, espera, dias: van, descuento: modo ? x.descuento || 0 : num(f, 'descuento') });
    if (!h) e.hermanos.push(x);
    alDirectorio(db, x);
    registrar(`${h ? 'Editó' : 'Apuntó'} a ${x.nombre} (${x.campos} campo/s${espera ? ', en espera' : ''})`);
  });
}
on('hermano', id => formHermano(id ? herm(id) : null));

on('abono', id => {
  const e = ev(), h = herm(id);
  form('Abono de ' + h.nombre, [
    ['monto', 'Monto (₡)', 'number'],
    ['metodo', 'Forma de pago', 'select', 'SINPE', [['SINPE', 'SINPE'], ['Efectivo', 'Efectivo']]],
    ['fecha', 'Fecha', 'date', hoy()],
    ['recibio', 'Recibió', 'text', modo ? modo.nombre : db.ajustes.nombre || 'Admin'],
    ['foto', 'Comprobante SINPE (opcional)', 'foto'],
  ], async f => {
    const monto = num(f, 'monto');
    if (!monto) return aviso('Escribí el monto');
    const a = { id: uid(), monto, metodo: f.get('metodo'), fecha: f.get('fecha'), recibio: modo ? modo.nombre : txt(f, 'recibio'), foto: (await fotosDe(f, 'foto', 1))[0] || '' };
    h.abonos.push(a);
    registrar(`Abono ${col(monto)} ${a.metodo} de ${h.nombre}`);
    await guardar();
    recibo(e, h, a);
    return false; // se queda en la pantalla del recibo
  }, `Debe ${col(Math.max(0, debe(e, h)))}`);
});
const textoEstado = (e, h) => { const d = debe(e, h); return `Total ${col(total(e, h))}, abonado ${col(neto(h))}, ${d > 0 ? 'pendiente ' + col(d) : d < 0 ? 'saldo a favor ' + col(-d) : 'pagado completo'}.`; };
function recibo(e, h, a) {
  app.innerHTML = `<div class="card"><h2>Abono registrado</h2>${esc(h.nombre)}<br>${col(a.monto)} por ${esc(a.metodo)}<br>${esc(textoEstado(e, h))}</div>
  ${enlaceWa('Enviar recibo por WhatsApp', h.tel, `Hola ${h.nombre}. Recibimos ${col(a.monto)} (${a.metodo}, ${a.fecha}) para ${titulo(e)}. ${textoEstado(e, h)}`, '')}${btn('Listo', 'volver', '', 'sec')}`;
  if (debe(e, h) <= 0) confeti();
  scrollTo(0, 0);
}
on('anular', arg => {
  const [hid, aid] = arg.split('|'), h = herm(hid), a = h.abonos.find(a => a.id === aid);
  if (!a.traslado && salidas(h) && neto(h) - a.monto < total(ev(), h)) return alert('Parte de este dinero ya se devolvió, trasladó o donó. Anulá primero ese movimiento.');
  const motivo = prompt(`¿Anular ${col(a.monto)} de ${h.nombre}? Escribí el motivo:`);
  if (!motivo) return;
  a.anulado = true; a.motivo = motivo;
  if (a.traslado) for (const e of db.eventos) for (const x of e.hermanos) for (const m of x.movs) if (m.id === a.traslado) m.anulado = true;
  cambio(`Anuló abono ${col(a.monto)} de ${h.nombre}: ${motivo}`);
});

on('anularMov', arg => {
  const [hid, mid] = arg.split('|'), h = herm(hid), m = h.movs.find(m => m.id === mid);
  if (!confirm(`¿Anular ${TIPOS[m.tipo].toLowerCase()} de ${col(m.monto)}?`)) return;
  m.anulado = true;
  if (m.tipo === 'traslado') for (const e of db.eventos) for (const x of e.hermanos) for (const a of x.abonos) if (a.traslado === m.id) { a.anulado = true; a.motivo = 'Traslado anulado'; }
  cambio(`Anuló ${TIPOS[m.tipo].toLowerCase()} ${col(m.monto)} de ${h.nombre}`);
});

// Saldo a favor: trasladar, devolver, donar o caja de gastos locales
const TIPOS = { traslado: 'Trasladado', devuelto: 'Devuelto', donacion: 'Donación', gastos: 'Caja de gastos locales' };
on('saldo', id => {
  const e = ev(), h = herm(id), favor = -debe(e, h);
  const destinos = db.eventos.filter(x => x !== e).map(x => [x.id, titulo(x)]);
  form('Saldo a favor de ' + h.nombre, [
    ['tipo', 'Qué decidió', 'select', 'devuelto', [['devuelto', 'Devolverlo'], ['traslado', 'Trasladar a otra asamblea'], ['donacion', 'Donación'], ['gastos', 'Caja de gastos locales']]],
    ['monto', 'Monto (₡)', 'number', favor], ['metodo', 'Si se devuelve', 'select', 'SINPE', [['SINPE', 'SINPE'], ['Efectivo', 'Efectivo']]],
    ['destino', 'Si se traslada, a cuál evento', 'select', '', [['', 'Elegir'], ...destinos]], ['fecha', 'Fecha', 'date', hoy()],
  ], f => {
    const monto = num(f, 'monto'), tipo = f.get('tipo');
    if (!monto || monto > favor) return aviso('El monto debe estar entre ₡1 y ' + col(favor));
    const m = { id: uid(), tipo, monto, fecha: f.get('fecha'), metodo: tipo === 'devuelto' ? f.get('metodo') : '' };
    if (tipo === 'traslado') {
      const otro = db.eventos.find(x => x.id === f.get('destino'));
      if (!otro) return aviso('Elegí el evento');
      let x = otro.hermanos.find(x => !x.cancelado && x.nombre.toLowerCase() === h.nombre.toLowerCase());
      if (!x) otro.hermanos.push(x = { id: uid(), nombre: h.nombre, tel: h.tel, campos: h.campos, dias: [1], parada: '', bus: '', abonos: [], movs: [] });
      x.abonos.push({ id: uid(), monto, metodo: 'Traslado', fecha: m.fecha, recibio: e.nombre, traslado: m.id });
      m.destino = otro.nombre;
      registrar(`Recibió traslado ${col(monto)} de ${h.nombre}`, otro);
    }
    h.movs.push(m);
    registrar(`${TIPOS[tipo]} ${col(monto)} de ${h.nombre}`);
  }, 'Registrá solo lo que el hermano o la hermana decidió.');
});
on('cancelar', id => {
  const e = ev(), h = herm(id);
  form('Cancelación de ' + h.nombre, [['retenido', 'Monto que no se devuelve (₡)', 'number', 0]], f => {
    const r = num(f, 'retenido');
    if (r > neto(h)) return aviso('No puede ser más de lo abonado: ' + col(neto(h)));
    h.cancelado = true; h.espera = false; h.retenido = r;
    registrar('Canceló ' + h.nombre);
    const espera = e.hermanos.filter(x => x.espera);
    if (espera.length) alert('Se liberó cupo. En espera: ' + espera.map(x => `${x.nombre} (${x.campos})`).join(', '));
  }, 'El campo se libera. Lo abonado queda como saldo a favor para trasladar, devolver o donar.');
});
on('reactivar', id => { const h = herm(id); h.cancelado = false; h.retenido = 0; h.espera = true; cambio(h.nombre + ' pasó a lista de espera'); });
on('darCupo', id => {
  const e = ev(), h = herm(id), bus = pactadas(e).find(c => c.id === h.bus);
  const libres = bus ? bus.capacidad - camposDe(e, bus.id) : capacidad(e) - camposDe(e);
  if (capacidad(e) && h.campos > libres) return alert('Aún no hay cupo suficiente. Libres: ' + Math.max(0, libres));
  h.espera = false; cambio('Dio campo a ' + h.nombre);
});
on('borrarHermano', id => {
  const h = herm(id);
  if (h.abonos.length) return alert('Tiene pagos registrados: usá Cancelar en lugar de borrar.');
  if (!confirm('¿Borrar a ' + h.nombre + '?')) return;
  ev().hermanos = ev().hermanos.filter(x => x !== h); cambio('Borró a ' + h.nombre);
});

vistas.hermanos = e => {
  const lista = e.hermanos.filter(h => !modo || !modo.bus || h.bus === modo.bus);
  return (pasaje(e) ? '' : '<div class="card parcial">Pactá una cotización o escribí el pasaje en el evento para calcular saldos.</div>') +
  (pasaje(e) ? btn('Cobrar uno por uno', 'cobrar', '', 'sec') : '') +
  `<input id="buscar" type="search" placeholder="Buscar por nombre" value="${esc(vista.buscar)}">` +
  `<div class="chips">${[['', 'Todas'], ['deben', 'Deben'], ['dia', 'Al día']].map(([k, t]) => btn(t, 'quien', k, k === (vista.quien || '') ? '' : 'sec')).join('')}</div>` +
  lista.filter(h => !vista.quien || (vista.quien === 'deben') === (debe(e, h) > 0)).map(h => {
    const d = debe(e, h), [estado, clase] = estadoDe(e, h), tarde = atrasados(e).includes(h);
    const parada = e.paradas.find(p => p.id === h.parada);
    return `<div class="card persona" data-n="${esc(h.nombre.toLowerCase())}"><div class="fila"><b>${esc(h.nombre)} · ${h.campos} campo(s)</b><span class="${clase}">${estado}</span></div>
    Total ${col(total(e, h))} · abonó ${col(neto(h))}${d > 0 ? ` · <b>debe ${col(d)}</b>` : ''}${tarde ? ' <span class="falta">Atrasado</span>' : ''}
    <div class="sub">${esc(parada?.nombre || 'Sin parada')}${e.porDia && e.dias > 1 ? ` · cubre ${total(e, h) ? Math.min(h.dias.length, Math.floor(neto(h) / (total(e, h) / h.dias.length))) : 0} de ${h.dias.length} días` : ''}${gratis(e, h.campos) ? ` · ${gratis(e, h.campos)} campo(s) gratis` : ''}${h.nota ? '<br>Nota: ' + esc(h.nota) : ''}</div>
    ${h.abonos.map(a => `<div class="sub ${a.anulado ? 'tachado' : ''}">${esc(a.fecha)} ${col(a.monto)} ${esc(a.metodo)} · ${esc(a.recibio)} ${a.foto ? btn('Comprobante', 'foto', a.foto, 'mini') : ''}${!modo && !a.anulado ? btn('Anular', 'anular', h.id + '|' + a.id, 'mini') : ''}</div>`).join('')}
    ${h.movs.filter(m => !m.anulado).map(m => `<div class="sub">${esc(m.fecha)} ${TIPOS[m.tipo] || ''} ${col(m.monto)} ${esc(m.metodo || m.destino)} ${modo ? '' : btn('Anular', 'anularMov', h.id + '|' + m.id, 'mini')}</div>`).join('')}
    ${h.cancelado ? '' : btn('+ Abono', 'abono', h.id)}${h.cancelado || h.espera ? '' : btn('Pase de abordar', 'pase', h.id, 'sec')}
    ${d > 0 ? enlaceWa('Recordar por WhatsApp', h.tel, `Hola ${h.nombre}, un recordatorio de ${titulo(e)}. ${textoEstado(e, h)}${e.limite ? ' Fecha límite: ' + e.limite + '.' : ''}${textoSinpe(e, h)}`) : ''}
    ${d < 0 && !modo ? btn('Saldo a favor', 'saldo', h.id, 'sec') : ''}
    ${h.espera ? btn('Dar campo', 'darCupo', h.id, 'sec') : ''}
    ${btn('Editar', 'hermano', h.id, 'sec')}
    ${modo ? '' : h.cancelado ? btn('Reactivar', 'reactivar', h.id, 'sec') : btn('Cancelar viaje', 'cancelar', h.id, 'sec') + (h.abonos.length ? '' : btn('Borrar', 'borrarHermano', h.id, 'sec'))}</div>`;
  }).join('') + btn('+ Hermano o familia', 'hermano') + (!modo && db.familias.length ? btn('Agregar del directorio', 'directorio', '', 'sec') : '');
};

// Caja: cuánto entró y quién tiene efectivo
function caja(e) {
  const abonos = e.hermanos.flatMap(abonosDe), movs = e.hermanos.flatMap(movsDe);
  const efectivo = {};
  for (const a of abonos) if (a.metodo === 'Efectivo') efectivo[a.recibio] = (efectivo[a.recibio] || 0) + a.monto;
  for (const x of e.entregas) efectivo[x.de] = (efectivo[x.de] || 0) - x.monto;
  const de = (lista, k, v) => suma(lista.filter(x => x[k] === v), x => x.monto);
  return { sinpe: de(abonos, 'metodo', 'SINPE'), efectivo: de(abonos, 'metodo', 'Efectivo'), traslado: de(abonos, 'metodo', 'Traslado'),
    devuelto: de(movs, 'tipo', 'devuelto'), trasladado: de(movs, 'tipo', 'traslado'), donacion: de(movs, 'tipo', 'donacion'), gastos: de(movs, 'tipo', 'gastos'), enMano: efectivo };
}
vistas.caja = e => {
  const c = caja(e);
  const nombres = Object.keys(c.enMano).filter(n => !modo || n === modo.nombre);
  return `${modo ? '' : `<div class="card">SINPE ${col(c.sinpe)}<br>Efectivo ${col(c.efectivo)}<br>Recibido por traslado ${col(c.traslado)}<br>Devuelto ${col(c.devuelto)}<br>Trasladado a otro evento ${col(c.trasladado)}<br>Donaciones ${col(c.donacion)}<br>Gastos locales ${col(c.gastos)}</div>`}
  <h2>Efectivo por entregar</h2>${nombres.map(n => `<div class="card fila"><span><b>${esc(n)}</b><br>${col(c.enMano[n])}</span>${modo || c.enMano[n] <= 0 ? '' : btn('Recibí', 'entrega', n, 'sec')}</div>`).join('') || '<div class="card">Nada pendiente.</div>'}
  ${e.entregas.filter(x => !modo || x.de === modo.nombre).map(x => `<div class="sub">${esc(x.fecha)} ${esc(x.de)} entregó ${col(x.monto)}</div>`).join('')}`;
};
on('entrega', nombre => {
  const e = ev(), tiene = caja(e).enMano[nombre];
  form('Efectivo de ' + nombre, [['monto', 'Monto recibido (₡)', 'number', tiene], ['fecha', 'Fecha', 'date', hoy()]], f => {
    const monto = num(f, 'monto');
    if (!monto || monto > tiene) return aviso('El monto debe estar entre ₡1 y ' + col(tiene));
    e.entregas.push({ de: nombre, monto, fecha: f.get('fecha') });
    registrar(`${nombre} entregó ${col(monto)} en efectivo`);
  });
});
