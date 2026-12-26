// Paradas, asistencia, avisos, informes, Excel, respaldo y modo encargado
on('parada', id => {
  const e = ev(), p = e.paradas.find(x => x.id === id);
  form(p ? 'Editar parada' : 'Nueva parada', [['nombre', 'Nombre', 'text', p?.nombre], ['hora', 'Hora', 'time', p?.hora], ['ubicacion', 'Lugar para Waze (nombre o enlace)', 'text', p?.ubicacion]], f => {
    if (!txt(f, 'nombre')) return aviso('Falta el nombre');
    const x = p || { id: uid(), r: id === 'regreso' };
    x.nombre = txt(f, 'nombre'); x.hora = f.get('hora'); x.ubicacion = txt(f, 'ubicacion');
    if (!p) e.paradas.push(x);
    registrar('Guardó la parada ' + x.nombre);
  });
});
on('subir', id => {
  const p = ev().paradas, i = p.findIndex(x => x.id === id);
  let j = i - 1; while (j >= 0 && !p[j].r !== !p[i].r) j--;
  if (j < 0) return;
  [p[i], p[j]] = [p[j], p[i]]; cambio('Reordenó paradas');
});
on('borrarParada', id => {
  const e = ev(), p = e.paradas.find(x => x.id === id);
  if (!confirm('¿Borrar la parada ' + p.nombre + '?')) return;
  e.paradas = e.paradas.filter(x => x !== p); e.hermanos.forEach(h => { if (h.parada === id) h.parada = ''; if (h.paradaRegreso === id) h.paradaRegreso = ''; });
  cambio('Borró la parada ' + p.nombre);
});
const tarjetaParada = (e, campo) => (p, i) => `<div class="card"><b>${i + 1}. ${esc(p.nombre)}</b> ${esc(p.hora)}
  <div class="sub">${suma(activos(e).filter(h => h[campo] === p.id), h => h.campos)} campos</div>${ubicacion(p) ? `<a class="btn sec" href="${esc(ubicacion(p))}" target="_blank" rel="noopener">Abrir ubicación</a>` : ''}
  ${modo ? '' : btn(tienePunto(p) ? '📍 Cambiar punto' : '📍 Marcar en el mapa', 'ubicar', p.id, 'sec') + (i ? btn('Subir ↑', 'subir', p.id, 'sec') : '') + btn('Editar', 'parada', p.id, 'sec') + btn('Borrar', 'borrarParada', p.id, 'sec')}</div>`;
vistas.paradas = e => `<div id="mapa"></div><div class="sub" id="rutaInfo"></div>
  ${modo ? '' : btn(tienePunto(e.destino) ? 'Cambiar destino en el mapa' : 'Marcar el destino (lugar de la asamblea)', 'ubicar', 'destino', 'sec') + btn('Cargar paradas habituales', 'habituales', '', 'sec')}
  <h2>Ida</h2>${deIda(e).map(tarjetaParada(e, 'parada')).join('')}${modo ? '' : btn('+ Parada de ida', 'parada', '')}
  <h2>Regreso</h2>${deRegreso(e).map(tarjetaParada(e, 'paradaRegreso')).join('') || '<div class="sub">Sin paradas propias: se usan las de ida al revés.</div>'}${modo ? '' : btn('+ Parada de regreso', 'parada', 'regreso')}`;

on('dia', d => { vista.dia = +d; vista.parada = 0; render(); });
on('sentido', s => { vista.sentido = s; vista.parada = 0; render(); });
on('mover', n => { vista.parada += +n; render(); scrollTo(0, 0); });
on('bus', b => { vista.bus = b; vista.parada = 0; render(); });
on('subio', id => {
  const e = ev(), h = herm(id), a = (e.asistencia[`${vista.dia}-${vista.sentido}`] ||= {});
  a[id] = ((a[id] || 0) + 1) % (h.campos + 1);
  cambio();
});
vistas.asistencia = e => {
  const buses = pactadas(e), bus = modo ? modo.bus : vista.bus;
  const van = activos(e).filter(h => h.dias.includes(vista.dia) && (!bus || h.bus === bus));
  const propias = vista.sentido === 'regreso' && deRegreso(e).length > 0, campo = propias ? 'paradaRegreso' : 'parada';
  const lista = propias ? deRegreso(e) : vista.sentido === 'ida' ? deIda(e) : deIda(e).reverse();
  const sinParada = h => !lista.some(p => p.id && p.id === h[campo]);
  if (van.some(sinParada)) lista.push({ id: '', nombre: 'Sin parada asignada' });
  vista.parada = Math.max(0, Math.min(vista.parada, lista.length - 1));
  const p = lista[vista.parada], a = e.asistencia[`${vista.dia}-${vista.sentido}`] || {};
  const aqui = van.filter(h => p && (p.id ? h[campo] === p.id : sinParada(h)));
  const marcados = h => Math.min(a[h.id] || 0, h.campos);
  const chip = (t, ac, v, activo) => btn(t, ac, v, activo ? '' : 'sec');
  const horario = e.agenda[vista.dia - 1] || {};
  const faltan = van.filter(h => marcados(h) < h.campos);
  const acciones_ = btn(vista.viaje ? 'Salir del modo viaje' : 'Modo viaje', 'modoViaje', '', 'sec');
  if (vista.viaje) {
    return `<div class="viaje"><div class="card"><div class="sub">${esc(fechaDia(e, vista.dia))} · ${vista.sentido} · parada ${p ? vista.parada + 1 : 0} de ${lista.length}</div><h2>${esc(p?.nombre || 'Sin paradas')} ${esc(p?.hora)}</h2>
    <b>${suma(van, marcados)} de ${suma(van, h => h.campos)} a bordo</b><div class="barra"><div style="width:${suma(van, marcados) / (suma(van, h => h.campos) || 1) * 100}%"></div></div></div>
    ${p && ubicacion(p) ? `<a class="btn sec" href="${esc(ubicacion(p))}" target="_blank" rel="noopener">🧭 Ir a la parada</a>` : ''}
    ${aqui.map(h => btn(`${marcados(h) >= h.campos ? '✅ ' : ''}${esc(h.nombre)} ${marcados(h)}/${h.campos}`, 'subio', h.id, marcados(h) >= h.campos ? '' : 'sec') + (h.tel && marcados(h) < h.campos ? `<a class="btn sec" href="tel:${esc(h.tel.replace(/[^\d+]/g, ''))}">📞 Llamar a ${esc(h.nombre)}</a>` : '')).join('') || '<div class="card">Nadie sube aquí.</div>'}
    <div class="dos">${vista.parada > 0 ? btn('‹ Anterior', 'mover', -1, 'sec') : '<span></span>'}${vista.parada < lista.length - 1 ? btn('Siguiente ›', 'mover', 1) : ''}</div>${acciones_}</div>`;
  }
  return acciones_ + (e.dias > 1 ? `<nav>${Array.from({ length: e.dias }, (_, i) => chip(esc(fechaDia(e, i + 1)), 'dia', i + 1, vista.dia === i + 1)).join('')}</nav>` : '') +
    (!modo && buses.length > 1 ? `<nav>${chip('Todos', 'bus', '', !bus)}${buses.map((c, i) => chip('Bus ' + (i + 1), 'bus', c.id, bus === c.id)).join('')}</nav>` : '') +
    `<nav>${chip('Ida', 'sentido', 'ida', vista.sentido === 'ida')}${chip('Regreso', 'sentido', 'regreso', vista.sentido === 'regreso')}</nav>
    <div class="sub">${vista.sentido === 'ida' ? 'Salida: ' + esc(horario.salida) : 'Regreso: ' + esc(horario.regreso)}</div>
    <div class="card oscura"><div class="sub">${p ? `Parada ${vista.parada + 1} de ${lista.length} ${esc(p.hora)}` : 'Agregá paradas y hermanos'}</div><h2>${esc(p?.nombre)}</h2>${suma(van, marcados)} de ${suma(van, h => h.campos)} campos a bordo</div>
    ${aqui.map(h => btn(`${esc(h.nombre)} — ${marcados(h)}/${h.campos}<small>${debe(e, h) > 0 ? 'Debe ' + col(debe(e, h)) : 'Al día'}${h.nota ? ' · ' + esc(h.nota) : ''}</small>`, 'subio', h.id, marcados(h) >= h.campos ? '' : 'sec')).join('')}
    <div class="sub">Tocá el nombre cada vez que suba alguien.</div>
    ${vista.parada > 0 ? btn('‹ Parada anterior', 'mover', -1, 'sec') : ''}${vista.parada < lista.length - 1 ? btn('Siguiente parada ›', 'mover', 1) : ''}
    ${faltan.length ? `<div class="card"><b>Faltan por subir</b><br>${faltan.map(h => `${esc(h.nombre)} (${h.campos - marcados(h)}) ${h.tel ? `<a href="tel:${esc(h.tel.replace(/[^\d+]/g, ''))}">Llamar</a>` : ''}`).join('<br>')}</div>` : ''}`;
};

// ---- Aviso de viaje ----
on('avisos', () => {
  const e = ev();
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Aviso de viaje</h1><div class="sub">Tocá cada nombre para abrir WhatsApp con el mensaje listo.</div>${activos(e).map(h => {
    const p = e.paradas.find(x => x.id === h.parada), v = e.paradas.find(x => x.id === h.paradaRegreso), c = pactadas(e).find(c => c.id === h.bus) || pactadas(e)[0];
    const dias = h.dias.map(d => `${fechaDia(e, d)}: salida ${e.agenda[d - 1]?.salida || 'por confirmar'}, regreso ${e.agenda[d - 1]?.regreso || 'por confirmar'}`).join('. ');
    const msg = `Hola ${h.nombre}. ${titulo(e)}. ${dias}. Tu parada: ${p ? p.nombre + (p.hora ? ' a las ' + p.hora : '') : 'por confirmar'}.${p && ubicacion(p) ? ' Ubicación: ' + ubicacion(p) : ''}${v ? ' De regreso te dejamos en: ' + v.nombre + '.' : ''} Bus: ${c?.empresa || 'por confirmar'}${c?.placa ? ', placa ' + c.placa : ''}.${modo ? ' Encargado: ' + modo.nombre + '.' : encargadoDe(e) ? ' Encargado: ' + encargadoDe(e) + (e.telEncargado ? ', ' + e.telEncargado : '') + '.' : ''}`;
    return enlaceWa(esc(h.nombre), h.tel, msg);
  }).join('')}`;
  scrollTo(0, 0);
});

// ---- Informes ----
const tabla = (cab, filas) => `<div class="scroll"><table><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr>${filas.map(f => `<tr>${f.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`;
on('informes', () => {
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Informes</h1>${btn('Informe final', 'informeFinal')}${btn('Lista por parada para imprimir', 'listaImprimir')}${btn('Descargar Excel', 'excel', '', 'sec')}`;
});
const botonImprimir = () => btn('‹ Volver', 'volver', '', 'sec noimp') + btn('Imprimir o guardar PDF', 'imprimir', '', 'noimp');
on('imprimir', () => window.print());
on('informeFinal', () => {
  const e = ev(), c = caja(e), f = falta(e);
  app.innerHTML = `${botonImprimir()}<h1>Informe final</h1><div>${esc(titulo(e))} · ${esc(e.lugar)} · ${esc(fechaDia(e, 1))}</div>
  <h2>Transporte</h2>${tabla(['Concepto', 'Monto'], [['Costo del transporte', col(costo(e))], ['Apoyo de contabilidad', col(e.apoyo)], ['Aportes de hermanos', col(cobrado(e))], [f > 0 ? 'Faltante' : 'Sobrante', col(Math.abs(f))]])}
  <h2>Pagos al transportista</h2>${tabla(['Empresa', 'Precio', 'Pagado', 'Resta'], pactadas(e).map(q => [q.empresa, col(q.precio), col(adelantado(q)), col(q.precio - adelantado(q))]))}
  <h2>Caja</h2>${tabla(['Concepto', 'Monto'], [['SINPE', col(c.sinpe)], ['Efectivo', col(c.efectivo)], ['Recibido por traslado', col(c.traslado)], ['Devuelto', col(c.devuelto)], ['Trasladado', col(c.trasladado)]])}
  <h2>Aparte del transporte</h2>${tabla(['Destino', 'Monto'], [['Donaciones', col(c.donacion)], ['Caja de gastos locales', col(c.gastos)]])}
  <h2>Detalle</h2>${tabla(['Nombre', 'Campos', 'Total', 'Abonado', 'Saldo', 'Estado'], e.hermanos.map(h => [h.nombre, h.campos, col(total(e, h)), col(neto(h)), col(debe(e, h)), estadoDe(e, h)[0]]))}`;
  scrollTo(0, 0);
});
on('listaImprimir', () => {
  const e = ev(), grupos = [...deIda(e), { id: '', nombre: 'Sin parada asignada' }];
  app.innerHTML = `${botonImprimir()}<h1>${esc(titulo(e))}</h1>${grupos.map(p => {
    const l = activos(e).filter(h => (p.id ? h.parada === p.id : !e.paradas.some(x => x.id === h.parada)));
    return l.length ? `<h2>${esc(p.nombre)} ${esc(p.hora)}</h2>${tabla(['✓', 'Nombre', 'Campos', 'Teléfono', 'Debe', 'Notas'], l.map(h => ['☐', h.nombre + (h.nombres ? ': ' + h.nombres : ''), h.campos, h.tel, col(Math.max(0, debe(e, h))), h.nota]))}` : '';
  }).join('')}${deRegreso(e).map(p => {
    const l = activos(e).filter(h => h.paradaRegreso === p.id);
    return l.length ? `<h2>Regreso: ${esc(p.nombre)}</h2>${tabla(['✓', 'Nombre', 'Campos', 'Teléfono'], l.map(h => ['☐', h.nombre, h.campos, h.tel]))}` : '';
  }).join('')}`;
  scrollTo(0, 0);
});

// ---- Excel (.xlsx) sin librerías ----
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(archivos) {
  const enc = new TextEncoder(), partes = [], dir = []; let pos = 0;
  const le = (...v) => { const out = []; for (const [n, size] of v) for (let i = 0; i < size; i++) out.push((n >>> (8 * i)) & 255); return new Uint8Array(out); };
  for (const [nombre, texto] of archivos) {
    const n = enc.encode(nombre), d = enc.encode(texto), crc = crc32(d);
    const local = le([0x04034b50, 4], [20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]);
    dir.push(le([0x02014b50, 4], [20, 2], [20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]), n);
    partes.push(local, n, d); pos += local.length + n.length + d.length;
  }
  const tam = suma(dir, x => x.length);
  return new Blob([...partes, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [tam, 4], [pos, 4], [0, 2])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xlsx(hojas) {
  const x = s => esc(String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''));
  const celda = v => (typeof v === 'number' ? `<c><v>${v}</v></c>` : `<c t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`);
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${P}.sheet.main+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${P}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${hojas.map(([n], i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`],
    ...hojas.map(([, filas], i) => [`xl/worksheets/sheet${i + 1}.xml`, `${cab}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${filas.map(f => `<row>${f.map(celda).join('')}</row>`).join('')}</sheetData></worksheet>`]),
  ]);
}
async function bajar(blob, nombre) {
  const file = new File([blob], nombre, { type: blob.type });
  // En el teléfono se abre la hoja de compartir (Archivos, WhatsApp, correo)
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
    try { return await navigator.share({ files: [file] }); } catch (err) { if (err.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
}
on('excel', () => {
  const e = ev(), parada = (h, k = 'parada') => e.paradas.find(p => p.id === h[k])?.nombre || '';
  bajar(xlsx([
    ['Hermanos', [['Nombre', 'Teléfono', 'Campos', 'Parada', 'Regreso', 'Total', 'Abonado', 'Saldo', 'Estado', 'Notas'], ...e.hermanos.map(h => [h.nombre, h.tel || '', h.campos, parada(h), parada(h, 'paradaRegreso'), total(e, h), neto(h), debe(e, h), estadoDe(e, h)[0], h.nota || ''])]],
    ['Abonos', [['Fecha', 'Nombre', 'Monto', 'Forma', 'Recibió', 'Anulado'], ...e.hermanos.flatMap(h => h.abonos.map(a => [a.fecha, h.nombre, a.monto, a.metodo, a.recibio || '', a.anulado ? 'Sí: ' + a.motivo : 'No']))]],
    ['Saldos', [['Fecha', 'Nombre', 'Tipo', 'Monto', 'Detalle'], ...e.hermanos.flatMap(h => movsDe(h).map(m => [m.fecha, h.nombre, TIPOS[m.tipo], m.monto, m.metodo || m.destino || '']))]],
    ['Cotizaciones', [['Empresa', 'Contacto', 'Teléfono', 'Marca', 'Pasajeros', 'Precio', 'Estado', 'Acuerdo'], ...e.cotizaciones.map(c => [c.empresa, c.contacto || '', c.tel || '', c.marca || '', c.capacidad, c.precio, c.estado, c.acuerdo || ''])]],
  ]), `enruta-${e.nombre.replace(/[^\p{L}\p{N} ]/gu, '')}.xlsx`);
});

// ---- Ajustes, respaldo y modo encargado ----
vistas.ajustes = () => `<h1>Ajustes</h1><div class="card">Admin: ${esc(db.ajustes.nombre || 'sin nombre')}<br>Encargado por defecto: ${esc(db.ajustes.encargado || 'sin nombre')}${btn('Editar nombres y PIN', 'ajustes', '', 'sec')}</div>
  ${panelServidor()}
  <h2>Respaldo</h2><div class="sub">La app guarda copias automáticas, pero si se pierde el teléfono solo sirve el respaldo en archivo.${db.ajustes.respaldo ? ' Último: ' + esc(db.ajustes.respaldo) : ''}</div>
  ${btn('Guardar respaldo en archivo', 'exportar')}${btn('Restaurar desde archivo', 'importar', '', 'sec')}${btn('Copias automáticas', 'copias', '', 'sec')}
  <h2>Cobros y familias</h2>${btn(db.ajustes.sinpe ? 'SINPE: ' + esc(db.ajustes.sinpe) : 'Poner número de SINPE', 'sinpe', '', 'sec')}${btn('Directorio de familias', 'familias', '', 'sec')}
  <h2>Historial de cambios</h2>${btn('Ver historial', 'historial', '', 'sec')}`;
on('ajustes', () => form('Nombres y PIN', [
  ['nombre', 'Tu nombre (admin)', 'text', db.ajustes.nombre], ['encargado', 'Encargado por defecto (si el evento no tiene uno)', 'text', db.ajustes.encargado],
  ['pin', 'PIN para salir del modo encargado', 'tel', db.ajustes.pin],
], f => { for (const k of ['nombre', 'encargado', 'pin']) db.ajustes[k] = txt(f, k); }));
on('historial', () => {
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Historial</h1>${db.historial.slice(0, 200).map(h => `<div class="card"><div class="sub">${esc(new Date(h.t).toLocaleString('es-CR'))} · ${esc(h.quien)} · ${esc(db.eventos.find(e => e.id === h.ev)?.nombre)}</div>${esc(h.texto)}</div>`).join('') || '<div class="card">Sin cambios todavía.</div>'}`;
});
on('exportar', async () => {
  db.ajustes.respaldo = hoy(); await guardar();
  await bajar(new Blob([JSON.stringify(db)], { type: 'application/json' }), `enruta-respaldo-${hoy()}.json`);
  render();
});
async function restaurar(d) {
  if (!d || !Array.isArray(d.eventos)) return alert('Ese archivo no es un respaldo de EnRuta');
  if (!confirm('Esto reemplaza los datos de este equipo. ¿Continuar?')) return;
  db = normalizar(d); vista.ev = null; await Sync.reiniciar(); await guardar(); render();
}
on('importar', () => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => { let d; try { d = JSON.parse(await i.files[0].text()); } catch {} restaurar(d); };
  i.click();
});
on('copias', async () => {
  const c = await Store.copias();
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Copias automáticas</h1><div class="sub">Cada copia tiene los datos de antes del primer cambio de ese día.</div>${c.map(k => btn('Restaurar ' + esc(k.slice(6)), 'copia', k, 'sec')).join('') || '<div class="card">Todavía no hay copias.</div>'}`;
});
on('copia', async k => restaurar(await Store.copia(k)));

on('modoEncargado', () => {
  const e = ev(), buses = pactadas(e);
  if (!db.ajustes.pin) return alert('Primero poné un PIN en Ajustes.');
  form('Modo encargado', [
    ['nombre', 'Nombre del encargado', 'text', encargadoDe(ev())],
    ['bus', 'Bus', 'select', '', [['', 'Todos'], ...buses.map((c, i) => [c.id, `Bus ${i + 1}: ${c.empresa}`])]],
  ], f => {
    if (!txt(f, 'nombre')) return aviso('Falta el nombre');
    modo = { ev: e.id, bus: f.get('bus'), nombre: txt(f, 'nombre') };
    localStorage.setItem('enruta-modo', JSON.stringify(modo));
    vista.tab = 'asistencia';
  }, 'Muestra solo pagos, caja, paradas y asistencia. Es una vista para prestar el teléfono; la seguridad con usuarios llega con el servidor.');
});
on('salirModo', () => {
  if (prompt('PIN del admin:') !== db.ajustes.pin) return alert('PIN incorrecto');
  modo = null; localStorage.removeItem('enruta-modo'); render();
});
