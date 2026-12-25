// Mapa de asientos, pase de abordar y confeti

// Primero los asientos apartados a mano; luego quienes tienen prioridad y el resto por orden de parada
function repartoDe(e, c) {
  const unico = pactadas(e).length === 1, orden = id => { const i = e.paradas.findIndex(p => p.id === id); return i < 0 ? 999 : i; };
  const lista = activos(e).filter(h => h.bus === c.id || (unico && !h.bus))
    .sort((a, b) => !!b.preferencial - !!a.preferencial || orden(a.parada) - orden(b.parada) || a.nombre.localeCompare(b.nombre));
  const quien = (h, i) => ({ h, quien: (h.nombres || '').split(/[\n,]/).map(s => s.trim()).filter(Boolean)[i] || h.nombre });
  const puestos = [], puestas = new Map();
  for (const h of lista) for (const n of (h.asientosBus === c.id ? h.asientos || [] : [])) {
    const i = puestas.get(h) || 0;
    if (i < h.campos && n < c.capacidad && !puestos[n]) { puestos[n] = quien(h, i); puestas.set(h, i + 1); }
  }
  let libre = 0;
  for (const h of lista) for (let i = puestas.get(h) || 0; i < h.campos; i++) { while (puestos[libre]) libre++; puestos[libre] = quien(h, i); }
  return puestos;
}
let apartarPara = '';
function pintarAsientos(id, elegido = -1) {
  const e = ev(), c = pactadas(e).find(x => x.id === id), puestos = repartoDe(e, c);
  const total = Math.max(c.capacidad, puestos.length), ocupados = puestos.filter(Boolean).length, p = puestos[elegido];
  const familias = activos(e).filter(h => h.bus === id || (pactadas(e).length === 1 && !h.bus));
  const parada = p && e.paradas.find(x => x.id === p.h.parada);
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Asientos · ${esc(c.empresa)}</h1>
  <div class="sub">${ocupados} ocupados de ${c.capacidad}. <span class="ok">Pagado</span> · <span class="parcial">Parcial</span> · <span class="falta">Pendiente</span></div>
  ${modo ? '' : `<label>Apartar asientos para<select id="apartar" data-bus="${esc(id)}"><option value="">Nadie (solo ver)</option>${familias.map(h => `<option value="${esc(h.id)}" ${h.id === apartarPara ? 'selected' : ''}>${h.preferencial ? '⭐ ' : ''}${esc(h.nombre)} (${h.campos})</option>`).join('')}</select></label>`}
  <div class="card buscar-fijo">${p ? `<b>Asiento ${elegido + 1}: ${esc(p.quien)}</b><div class="sub">${esc(p.h.nombre)} · ${esc(parada?.nombre || 'sin parada')} · ${esc(estadoDe(e, p.h)[0])}</div>` : elegido >= 0 ? `<b>Asiento ${elegido + 1}</b> libre` : 'Tocá un asiento'}</div>
  <div class="bus">${Array.from({ length: total }, (_, i) => (i % 4 === 2 ? '<span></span>' : '') + btn(i + 1, 'asiento', `${id}|${i}`, `${puestos[i] ? estadoDe(e, puestos[i].h)[1] : ''} ${i === elegido || (apartarPara && puestos[i]?.h.id === apartarPara) ? 'elegido' : ''}`)).join('')}</div>`;
}
on('asientos', id => { apartarPara = ''; pintarAsientos(id); scrollTo(0, 0); });
on('asiento', async arg => {
  const [id, n] = arg.split('|'), i = +n, h = apartarPara && herm(apartarPara);
  if (h && !modo) {
    let mios = h.asientosBus === id ? [...(h.asientos || [])] : [];
    const otro = ev().hermanos.find(x => x !== h && x.asientosBus === id && (x.asientos || []).includes(i));
    if (mios.includes(i)) mios = mios.filter(x => x !== i);
    else if (otro) return alert('Ese asiento está apartado para ' + otro.nombre);
    else mios = [...mios, i].slice(-h.campos);
    Object.assign(h, { asientos: mios, asientosBus: id });
    await guardar();
  }
  pintarAsientos(id, i);
});
app.addEventListener('change', s => { if (s.target.id === 'apartar') { apartarPara = s.target.value; pintarAsientos(s.target.dataset.bus); } });

// Imagen tipo boleto para mandar por WhatsApp
function dibujarPase(e, h) {
  const lienzo = document.createElement('canvas'); lienzo.width = 900; lienzo.height = 1750;
  const x = lienzo.getContext('2d');
  const fondo = x.createLinearGradient(0, 0, 900, 1400);
  const tonos = { circuito: ['#4c3bd1', '#12153a'], regional: ['#0e7c86', '#08202f'], otro: ['#b04a1f', '#2c0d22'] }[e.tipo];
  fondo.addColorStop(0, tonos[0]); fondo.addColorStop(1, tonos[1]);
  x.fillStyle = fondo; x.fillRect(0, 0, 900, 1750);
  const texto = (t, y, px, color = '#fff', peso = 700) => {
    x.fillStyle = color;
    do x.font = `${peso} ${px}px system-ui,sans-serif`; while (x.measureText(t).width > 780 && --px > 18);
    x.fillText(t, 60, y);
  };
  const parada = e.paradas.find(p => p.id === h.parada), bus = pactadas(e).find(c => c.id === h.bus) || (pactadas(e).length === 1 ? pactadas(e)[0] : null);
  texto('EnRuta · PASE DE ABORDAR', 100, 34, '#c7d2fe');
  texto(tipoDe(e).toUpperCase(), 190, 34, '#a5f3fc');
  texto(e.nombre, 275, 72, '#fff', 900);
  texto(`${fechaDia(e, 1)}${e.lugar ? ' · ' + e.lugar : ''}`, 340, 36, '#dbe2ff', 400);
  x.strokeStyle = '#ffffff70'; x.lineWidth = 4; x.setLineDash([16, 14]); x.beginPath(); x.moveTo(40, 400); x.lineTo(860, 400); x.stroke();
  const debePlata = debe(e, h);
  [['PASAJERO', h.nombre], ['CAMPOS', String(h.campos)], ['PARADA', parada ? `${parada.nombre}${parada.hora ? ' · ' + parada.hora : ''}` : 'Por confirmar'],
    ['SALIDA', e.agenda[0]?.salida || 'Por confirmar'], ['BUS', bus ? `${bus.empresa}${bus.placa ? ' · placa ' + bus.placa : ''}` : 'Por confirmar'],
    ['PAGO', debePlata > 0 ? 'Pendiente ' + col(debePlata) : 'Al día']].forEach(([k, v], i) => {
    texto(k, 480 + i * 140, 28, '#a5b4fc'); texto(v, 535 + i * 140, 48);
  });
  const qr = qrcode(0, 'M'); qr.addData(`enruta:${e.id}:${h.id}`); qr.make();
  const lado = 340, n = qr.getModuleCount(), m = lado / (n + 8), izq = (900 - lado) / 2, arriba = 1310;
  x.fillStyle = '#fff'; x.fillRect(izq, arriba, lado, lado); x.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (qr.isDark(f, k)) x.fillRect(izq + (k + 4) * m, arriba + (f + 4) * m, Math.ceil(m), Math.ceil(m));
  texto('¡Buen viaje! Mostrá este código al subir.', 1710, 32, '#c7d2fe', 400);
  return lienzo;
}
let pase = null;
on('pase', id => {
  const e = ev(), h = herm(id), lienzo = dibujarPase(e, h);
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<img class="grande" src="${lienzo.toDataURL('image/png')}" alt="Pase de abordar de ${esc(h.nombre)}">${btn('Compartir o guardar imagen', 'compartirPase')}`;
  lienzo.toBlob(b => { pase = new File([b], `pase-${h.nombre.replace(/[^\p{L}\p{N} ]/gu, '')}.png`, { type: 'image/png' }); });
  scrollTo(0, 0);
});
on('compartirPase', async () => {
  if (!pase) return;
  if (navigator.canShare?.({ files: [pase] })) { try { await navigator.share({ files: [pase] }); } catch {} return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(pase); a.download = pase.name; a.click();
});

function confeti() {
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('div'); p.className = 'confeti';
    p.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 90% 65%);animation-delay:${Math.random() * .7}s`;
    document.body.append(p); setTimeout(() => p.remove(), 3500);
  }
}
