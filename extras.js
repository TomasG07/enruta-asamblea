// Mapa de asientos, pase de abordar y confeti

// Reparte los asientos en orden de parada; sin bus asignado cuenta si solo hay un bus
function repartoDe(e, c) {
  const unico = pactadas(e).length === 1, orden = id => { const i = e.paradas.findIndex(p => p.id === id); return i < 0 ? 999 : i; };
  return activos(e).filter(h => h.bus === c.id || (unico && !h.bus))
    .sort((a, b) => orden(a.parada) - orden(b.parada) || a.nombre.localeCompare(b.nombre))
    .flatMap(h => Array.from({ length: h.campos }, (_, i) => ({ h, quien: (h.nombres || '').split(/[\n,]/).map(s => s.trim()).filter(Boolean)[i] || h.nombre })));
}
on('asientos', id => {
  const e = ev(), c = pactadas(e).find(x => x.id === id), puestos = repartoDe(e, c);
  const total = Math.max(c.capacidad, puestos.length);
  app.innerHTML = `${btn('‹ Volver', 'volver', '', 'sec')}<h1>Asientos · ${esc(c.empresa)}</h1>
  <div class="sub">${puestos.length} ocupados de ${c.capacidad}. Tocá un asiento. <span class="ok">Pagado</span> · <span class="parcial">Parcial</span> · <span class="falta">Pendiente</span></div>
  <div class="card buscar-fijo" id="quien">Ningún asiento elegido</div>
  <div class="bus">${Array.from({ length: total }, (_, i) => {
    const p = puestos[i], clase = p ? estadoDe(e, p.h)[1] : '';
    return (i % 4 === 2 ? '<span></span>' : '') + btn(i + 1, 'asiento', `${id}|${i}`, clase);
  }).join('')}</div>`;
  scrollTo(0, 0);
});
on('asiento', arg => {
  const [id, i] = arg.split('|'), e = ev(), p = repartoDe(e, pactadas(e).find(x => x.id === id))[+i];
  app.querySelectorAll('.bus button').forEach((b, n) => b.classList.toggle('elegido', n === +i));
  const parada = p && e.paradas.find(x => x.id === p.h.parada);
  document.getElementById('quien').innerHTML = p
    ? `<b>Asiento ${+i + 1}: ${esc(p.quien)}</b><div class="sub">${esc(p.h.nombre)} · ${esc(parada?.nombre || 'sin parada')} · ${esc(estadoDe(e, p.h)[0])}</div>`
    : `<b>Asiento ${+i + 1}</b> libre`;
});

// Imagen tipo boleto para mandar por WhatsApp
function dibujarPase(e, h) {
  const lienzo = document.createElement('canvas'); lienzo.width = 900; lienzo.height = 1400;
  const x = lienzo.getContext('2d');
  const fondo = x.createLinearGradient(0, 0, 900, 1400);
  const tonos = { circuito: ['#4c3bd1', '#12153a'], regional: ['#0e7c86', '#08202f'], otro: ['#b04a1f', '#2c0d22'] }[e.tipo];
  fondo.addColorStop(0, tonos[0]); fondo.addColorStop(1, tonos[1]);
  x.fillStyle = fondo; x.fillRect(0, 0, 900, 1400);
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
  texto('¡Buen viaje! Presentá este pase al subir.', 1350, 32, '#c7d2fe', 400);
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
