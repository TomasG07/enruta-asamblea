// Las 4 pestañas del evento (Inicio, Personas, Plata, Viaje) y el bus que se llena
function asientos(e) {
  const total = capacidad(e), n = camposDe(e);
  if (!total) return `<span class="asientos vacio">Aún sin bus escogido · ${n} campo(s) apuntados</span>`;
  const cols = Math.ceil(total / 4), pct = Math.round(100 * n / total);
  let s = '';
  for (let i = 0; i < total; i++) s += `<i class="${i < n ? 'o' : ''}" style="grid-row:${[1, 2, 4, 5][i % 4]};grid-column:${Math.floor(i / 4) + 1};animation-delay:${i < n ? (i * 1.6 / n).toFixed(2) : 0}s"></i>`;
  return `<span class="asientos${vista.anima ? ' anima' : ''}"><span class="rotulo"><b>${n} de ${total} asientos</b><b class="pct" style="--p:${pct}"></b></span>
  <span class="carro"><span class="volante"></span><span class="filas" style="grid-template-columns:repeat(${cols},1fr)">${s}</span></span></span>`;
}

vistas.resumen = e => {
  const tarde = atrasados(e), espera = e.hermanos.filter(h => h.espera).length, f = falta(e);
  const libres = capacidad(e) - camposDe(e);
  const lista = pendientes(e), hechas = lista.filter(t => t[1]).length;
  return `<div class="card">${asientos(e)}</div>
  ${modo ? '' : btn(e.cotizaciones.length ? `Cotizaciones (${e.cotizaciones.length}) ›` : '+ Subir cotizaciones ›', 'tab', 'cotizaciones', pactadas(e).length ? 'sec' : '')}
  ${pactadas(e).length ? `<div class="card fila"><span><b>${f > 0 ? 'Falta por recoger' : 'Cubierto, sobra'}</b><div class="sub">de ${col(costo(e) - e.apoyo)}</div></span><b class="grandote ${f > 0 ? 'falta' : 'ok'}">${col(Math.abs(f))}</b></div>` : ''}
  <div class="card" id="clima" hidden></div>
  ${libres < 0 && capacidad(e) ? `<div class="card falta">Hay ${-libres} campos más que la capacidad.</div>` : ''}
  ${tarde.length ? `<div class="card"><b class="falta">${tarde.length} atrasado(s)</b><br>${tarde.map(h => esc(h.nombre) + ' · ' + col(debe(e, h))).join('<br>')}</div>` : ''}
  ${espera ? `<div class="card parcial">${espera} en lista de espera</div>` : ''}
  <details class="card" data-d="pendientes" ${vista.abierto ? 'open' : ''}><summary><b>Pendientes: ${hechas} de ${lista.length}</b></summary>
  ${lista.map(([t, ok, k]) => (k && !modo ? btn(`${ok ? '✅' : '⬜'} ${esc(t)}`, 'marcar', k, 'item') : `<div class="item">${ok ? '✅' : '⬜'} ${esc(t)}</div>`)).join('')}
  ${btn('+ Pendiente propio', 'tarea', '', 'sec')}</details>
  ${btn('Compartir resumen por WhatsApp', 'resumenWa', '', 'sec')}`;
};

vistas.plata = e => {
  const c = caja(e), buses = pactadas(e);
  const perdido = suma(activos(e), h => gratis(e, h.campos) * (e.porDia ? h.dias.length : 1) * pasaje(e) + (h.descuento || 0));
  return `<div class="card"><div class="sub">Cobrado</div><div class="enorme">${col(cobrado(e))}</div><div class="sub">SINPE ${col(c.sinpe)} · Efectivo ${col(c.efectivo)}</div>
  ${buses.length ? `<div class="sub">Transporte ${col(costo(e))} · apoyo ${col(e.apoyo)}</div>` : `<div class="sub">Apoyo ${col(e.apoyo)}</div>`}
  ${perdido ? `<div class="sub">Promociones y descuentos: ${col(perdido)}</div>` : ''}
  ${capacidad(e) && pasaje(e) * capacidad(e) * factorDias(e) - perdido < costo(e) - e.apoyo ? '<div class="falta">Con este pasaje y estas promociones no se cubre el transporte aun con el bus lleno.</div>' : ''}</div>
  ${pasaje(e) ? btn('Cobrar uno por uno', 'cobrar') : ''}
  ${btn(`Cotizaciones (${e.cotizaciones.length}) ›`, 'tab', 'cotizaciones', 'sec')}
  ${buses.length ? '<h2>Pago al transporte</h2>' : ''}${buses.map((b, i) => `<div class="card"><b>Bus ${i + 1}: ${esc(b.empresa)}</b><br>Pagado ${col(adelantado(b))} · <b>resta ${col(b.precio - adelantado(b))}</b>
    ${b.limitePago ? `<div class="${hoy() > b.limitePago && adelantado(b) < b.precio ? 'falta' : 'sub'}">Fecha límite: ${esc(b.limitePago)}</div>` : ''}
    ${(b.adelantos || []).map(a => `<div class="sub">${esc(a.fecha)} ${col(a.monto)} ${esc(a.metodo)} ${a.foto ? btn('Ver comprobante', 'foto', a.foto, 'mini') : ''}</div>`).join('')}
    ${btn('+ Adelanto', 'adelanto', b.id)}${btn('Acuerdo (PDF o WhatsApp)', 'acuerdo', b.id, 'sec')}</div>`).join('')}
  <h2>Caja</h2>${vistas.caja(e)}`;
};

vistas.ruta = e => {
  const buses = pactadas(e);
  return `${btn('Modo viaje', 'modoViaje')}
  <div class="card">Encargado: <b>${esc(encargadoDe(e) || 'sin asignar')}</b> ${esc(e.telEncargado)} ${llamar(e.telEncargado)}</div>
  <div class="card">${Array.from({ length: e.dias }, (_, i) => `<b>${esc(fechaDia(e, i + 1))}</b><br>Salida: ${esc(e.agenda[i]?.salida)}<br>Regreso: ${esc(e.agenda[i]?.regreso)}`).join('<br>')}</div>
  ${buses.map((c, i) => `<div class="card"><b>Bus ${i + 1}: ${esc(c.empresa)}</b><div class="sub">${camposDe(e, c.id)} de ${c.capacidad} campos</div>
    Propietario: ${esc(c.contacto)} ${llamar(c.tel)}<br>Chofer: ${esc(c.chofer || 'pendiente')} ${esc(c.telChofer)} ${llamar(c.telChofer)}<br>Emergencia: ${esc(c.emergencia || 'pendiente')}<br>Placa: ${esc(c.placa || 'pendiente')}
    ${e.asientos ? btn('Ver asientos', 'asientos', c.id) : ''}${btn('Datos del viaje', 'viaje', c.id, 'sec')}</div>`).join('')}
  ${btn('Paradas y mapa ›', 'tab', 'paradas', 'sec')}${btn('Asistencia ›', 'tab', 'asistencia', 'sec')}
  ${btn('Aviso de viaje por WhatsApp', 'avisos', '', 'sec')}${btn('Modo encargado', 'modoEncargado', '', 'sec')}`;
};

vistas.mas = e => `<h2>Más opciones</h2>${btn('Editar evento', 'editar')}${btn('Informes, lista para imprimir y Excel', 'informes', '', 'sec')}
  ${btn('Recordatorios al calendario', 'recordatorios', '', 'sec')}${btn('Duplicar evento', 'duplicar', e.id, 'sec')}${btn('Borrar evento', 'borrarEvento', '', 'sec')}`;
