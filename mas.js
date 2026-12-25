// Modo viaje, clima, cifras y cobro uno por uno

on('modoViaje', () => { vista.viaje = !vista.viaje; vista.tab = 'asistencia'; render(); scrollTo(0, 0); });

// ---- Clima del día (Open-Meteo, gratis y sin clave) ----
const climas = {};
async function montarClima() {
  const caja = document.getElementById('clima'), e = ev();
  if (!caja || !e?.fecha) return;
  const faltan = Math.round((new Date(e.fecha + 'T12:00') - new Date(hoy() + 'T12:00')) / 864e5);
  if (faltan < 0) return;
  const poner = t => { caja.hidden = false; caja.textContent = t; };
  if (faltan > 15) return poner('🌤️ El pronóstico aparece 15 días antes.');
  if (!tienePunto(e.destino) && !e.lugar) return poner('🌤️ Anotá el lugar para ver el clima.');
  const clave = `${e.fecha}|${e.destino?.lat || e.lugar}`;
  try {
    if (!climas[clave]) {
      let lat = e.destino?.lat, lng = e.destino?.lng;
      if (!tienePunto(e.destino)) { const r = (await lugares(e.lugar))[0]; lat = r.lat; lng = r.lon; }
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FCosta_Rica&start_date=${e.fecha}&end_date=${e.fecha}`);
      const d = (await r.json()).daily;
      const lluvia = d.precipitation_probability_max[0];
      climas[clave] = `${lluvia >= 50 ? '🌧️' : '🌤️'} ${Math.round(d.temperature_2m_min[0])}° a ${Math.round(d.temperature_2m_max[0])}° · ${lluvia}% de lluvia${lluvia >= 50 ? '. Llevar paraguas.' : ''}`;
    }
    poner(climas[clave]);
  } catch { poner('🌤️ No se pudo consultar el clima.'); }
}

// ---- Cifras entre asambleas ----
vistas.cifras = () => {
  const lista = db.eventos.filter(e => pactadas(e).length).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!lista.length) return '<h1>Cifras</h1><div class="card">Aparecen cuando pactés un transporte.</div>';
  const porCampo = e => Math.round(costo(e) / capacidad(e) / factorDias(e));
  const abordo = e => suma(Object.entries(e.asistencia).filter(([k]) => k.endsWith('-ida')), ([, a]) => suma(Object.values(a), n => n));
  const mayor = Math.max(...lista.map(porCampo), 1);
  const empresas = {};
  for (const e of lista) for (const c of pactadas(e)) (empresas[c.empresa] ||= []).push(c.capacidad ? c.precio / c.capacidad / e.dias : 0);
  return `<h1>Cifras</h1><h2>Costo por campo${lista.some(e => e.porDia) ? ' (por día si así se cobra)' : ''}</h2>${lista.map(e => `<div class="card"><b>${esc(e.nombre)}</b><div class="sub">${esc(tipoDe(e))} · ${esc(fechaDia(e, 1))}</div>
    <div class="barra"><div style="width:${100 * porCampo(e) / mayor}%"></div></div>${col(porCampo(e))} por campo · transporte ${col(costo(e))}<div class="sub">${camposDe(e)} de ${capacidad(e)} campos apuntados · cobrado ${col(cobrado(e))} · abordajes de ida ${abordo(e)}</div></div>`).join('')}
    <h2>Empresas usadas</h2>${Object.entries(empresas).map(([n, v]) => `<div class="card fila"><span><b>${esc(n)}</b><div class="sub">${v.length} viaje(s)</div></span><span>${col(suma(v, x => x) / v.length)}<div class="sub">por campo y día</div></span></div>`).join('')}`;
};

// ---- Cobro uno por uno ----
let turno = 0;
function cobro() {
  const e = ev(), deben = activos(e).filter(h => debe(e, h) > 0 && (!modo?.bus || h.bus === modo.bus));
  if (!deben.length) { app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<div class="card">🎉 Nadie debe nada.</div>`; return; }
  turno %= deben.length;
  const h = deben[turno];
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<div class="sub">${turno + 1} de ${deben.length} · faltan ${col(suma(deben, x => debe(e, x)))}</div>
  <div class="card"><h1>${esc(h.nombre)}</h1><div class="falta">Debe ${col(debe(e, h))}</div><div class="sub">${esc(textoEstado(e, h))}</div></div>
  ${enlaceWa('Cobrar por WhatsApp', h.tel, `Hola ${h.nombre}, un recordatorio de ${titulo(e)}. ${textoEstado(e, h)}${e.limite ? ' Fecha límite: ' + e.limite + '.' : ''}${textoSinpe(e, h)}`, '')}
  ${btn('+ Abono', 'abono', h.id, 'sec')}${btn('Siguiente ›', 'cobrarSig', '', 'sec')}`;
  scrollTo(0, 0);
}
on('cobrar', () => { turno = 0; cobro(); });
on('cobrarSig', () => { turno++; cobro(); });
