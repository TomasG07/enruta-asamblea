// Directorio de familias, cobro con SINPE, acuerdo con el transportista y recordatorios

// ---- Directorio: se anota una vez y se reutiliza ----
const clave = n => String(n || '').trim().toLowerCase();
const DATOS_FAMILIA = ['nombre', 'tel', 'campos', 'nombres', 'nota', 'emergencia', 'preferencial'];
function alDirectorio(d, h) {
  if (!h.nombre) return;
  let x = d.familias.find(x => clave(x.nombre) === clave(h.nombre));
  if (!x) d.familias.push(x = { id: uid() });
  for (const k of DATOS_FAMILIA) x[k] = h[k] ?? '';
}
const porNombre = (a, b) => String(a.nombre).localeCompare(b.nombre);
on('directorio', () => {
  const e = ev(), ya = new Set(e.hermanos.map(h => clave(h.nombre)));
  const libres = db.familias.filter(x => !ya.has(clave(x.nombre))).sort(porNombre);
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Agregar del directorio</h1><div class="sub">Marcá quiénes van. Entran para todos los días; parada y bus los ajustás después.</div>
  ${libres.length > 1 ? btn('Marcar todas', 'marcarTodas', '', 'sec') : ''}
  ${libres.map(x => `<label class="card"><input type="checkbox" name="fam" value="${esc(x.id)}">${esc(x.nombre)} · ${x.campos || 1} campo(s)</label>`).join('') || '<div class="card">Todas las familias del directorio ya están en este evento.</div>'}
  ${libres.length ? btn('Agregar marcadas', 'agregarFamilias') : ''}`;
  scrollTo(0, 0);
});
on('agregarFamilias', () => {
  const e = ev(), ids = [...app.querySelectorAll('[name=fam]:checked')].map(i => i.value);
  if (!ids.length) return alert('Marcá al menos una familia');
  const bus = pactadas(e).length === 1 ? pactadas(e)[0] : null;
  let espera = 0;
  for (const x of db.familias.filter(x => ids.includes(x.id))) {
    const campos = Math.max(1, Number(x.campos) || 1);
    const sinCupo = capacidad(e) > 0 && camposDe(e) + campos > capacidad(e);
    if (sinCupo) espera++;
    e.hermanos.push({ ...Object.fromEntries(DATOS_FAMILIA.map(k => [k, x[k] ?? ''])), campos, id: uid(), parada: '', bus: bus && !sinCupo ? bus.id : '', espera: sinCupo, dias: Array.from({ length: e.dias }, (_, i) => i + 1), descuento: 0, motivo: '', abonos: [], movs: [] });
  }
  cambio(`Agregó ${ids.length} familia(s) del directorio`);
  if (espera) alert(`${espera} quedaron en lista de espera por falta de cupo.`);
});
on('familias', () => {
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Directorio de familias</h1>${btn('Pegar una lista', 'pegarLista')}
  ${[...db.familias].sort(porNombre).map(x => `<div class="card fila"><span><b>${esc(x.nombre)}</b><div class="sub">${x.campos || 1} campo(s) ${esc(x.tel)}</div></span>${btn('Quitar', 'quitarFamilia', x.id, 'sec')}</div>`).join('') || '<div class="card">Se llena solo al apuntar familias en un evento.</div>'}`;
  scrollTo(0, 0);
});
on('pegarLista', () => form('Pegar una lista', [['lista', 'Un nombre por línea', 'textarea']], f => {
  const lineas = String(f.get('lista') || '').split('\n').map(l => l.trim()).filter(Boolean);
  for (const linea of lineas) {
    const [, nombre, campos] = linea.match(/^(.*?)(?:\s*[,:]\s*(\d{1,2}))?$/);
    if (!db.familias.some(x => clave(x.nombre) === clave(nombre))) alDirectorio(db, { nombre, campos: Number(campos) || 1 });
  }
}, 'Si es familia, poné cuántos campos después de una coma. Los repetidos no se duplican.'));
on('marcarTodas', () => app.querySelectorAll('[name=fam]').forEach(i => (i.checked = true)));
on('quitarFamilia', async id => {
  if (!confirm('¿Quitar del directorio? Los eventos no cambian.')) return;
  db.familias = db.familias.filter(x => x.id !== id); await guardar(); acciones.familias();
});

// ---- SINPE ----
const textoSinpe = (e, h) => {
  const d = debe(e, h), n = db.ajustes.sinpe;
  return n && d > 0 ? ` Podés pagar por SINPE Móvil al ${n}${db.ajustes.sinpeNombre ? ' (' + db.ajustes.sinpeNombre + ')' : ''}. Monto: ${col(d)}. En el detalle poné: ${h.nombre} ${e.nombre}.` : '';
};
on('sinpe', () => form('Datos de SINPE', [
  ['sinpe', 'Número de SINPE Móvil', 'tel', db.ajustes.sinpe], ['sinpeNombre', 'A nombre de', 'text', db.ajustes.sinpeNombre],
], f => { db.ajustes.sinpe = txt(f, 'sinpe'); db.ajustes.sinpeNombre = txt(f, 'sinpeNombre'); }, 'Se agrega a los mensajes de cobro.'));

// ---- Acuerdo con el transportista ----
function lineasAcuerdo(e, c) {
  const pagado = adelantado(c);
  return [
    ['Evento', titulo(e)], ['Lugar', e.lugar || 'Por definir'], ['Fecha', `${fechaDia(e, 1)}${e.dias > 1 ? ' (' + e.dias + ' días)' : ''}`],
    ...e.agenda.slice(0, e.dias).map((a, i) => [`Día ${i + 1}`, `Salida: ${a?.salida || 'por definir'} · Regreso: ${a?.regreso || 'por definir'}`]),
    ['Empresa', c.empresa], ['Contacto', `${c.contacto || ''} ${c.tel || ''}`.trim()], ['Bus', `${c.marca || ''} ${c.placa ? 'placa ' + c.placa : ''}`.trim() || 'Por definir'],
    ['Pasajeros', String(c.capacidad)], ['Precio total', col(c.precio)],
    ...(c.adelantos || []).map(a => ['Adelanto', `${col(a.monto)} · ${a.metodo} · ${a.fecha}`]),
    ['Pendiente de pago', col(c.precio - pagado)], ['Fecha límite de pago', c.limitePago || 'Por definir'],
    ['Condiciones', c.acuerdo || 'Sin condiciones anotadas'],
  ];
}
on('acuerdo', id => {
  const e = ev(), c = pactadas(e).find(x => x.id === id), lineas = lineasAcuerdo(e, c);
  app.innerHTML = `${botonImprimir()}<div class="card"><h1>Acuerdo de transporte</h1>${lineas.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join('')}
  <p class="firma">Transportista</p><p class="firma">Encargado de transporte${encargadoDe(e) ? ': ' + esc(encargadoDe(e)) : ''}</p></div>
  ${enlaceWa('Enviar por WhatsApp', c.tel, '*Acuerdo de transporte*\n' + lineas.map(([k, v]) => `${k}: ${v}`).join('\n'), 'noimp')}`;
  scrollTo(0, 0);
});

// ---- Recordatorios: archivo de calendario (.ics) ----
function fechasDe(e) {
  return [
    ...(e.limite ? [[e.limite, `Fecha límite de pago de los hermanos · ${e.nombre}`]] : []),
    ...pactadas(e).filter(c => c.limitePago).map(c => [c.limitePago, `Pagar a ${c.empresa} · ${e.nombre}`]),
    ...(e.fecha ? [[e.fecha, `${titulo(e)}: día del viaje`]] : []),
  ].filter(([f]) => f >= hoy());
}
function calendario(fechas) {
  const limpio = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
  const sello = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EnRuta//ES',
    ...fechas.flatMap(([f, t], i) => {
      const fin = new Date(f + 'T12:00Z'); fin.setUTCDate(fin.getUTCDate() + 1);
      return ['BEGIN:VEVENT', `UID:${f}-${i}-${uid()}@enruta`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${f.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${fin.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${limpio(t)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpio(t)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT']; // avisa la víspera a las 9 a. m.
    }), 'END:VCALENDAR', ''].join('\r\n');
}
on('recordatorios', () => {
  const e = ev(), fechas = fechasDe(e);
  if (!fechas.length) return alert('No hay fechas futuras. Poné la fecha límite en el evento o en Datos del viaje.');
  bajar(new Blob([calendario(fechas)], { type: 'text/calendar' }), 'enruta-fechas.ics');
});
