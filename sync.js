// Sincronización con tu servidor. Sin servidor configurado la app funciona igual que antes.
const Sync = (() => {
  let cfg = null, base = null, ocupado = false, espera = 0;
  try { cfg = JSON.parse(localStorage.getItem('enruta-servidor')); } catch {}
  const guardarCfg = () => cfg ? localStorage.setItem('enruta-servidor', JSON.stringify(cfg)) : localStorage.removeItem('enruta-servidor');
  const estable = v => Array.isArray(v) ? `[${v.map(estable)}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + estable(v[k]))}}` : JSON.stringify(v) ?? 'null';
  const huella = v => { const s = estable(v); let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; };

  // La base se parte en registros para que dos teléfonos no se pisen
  function registros(d) {
    const r = {};
    for (const e of d.eventos) {
      const { hermanos, asistencia, ...resto } = e;
      r['ev|' + e.id] = resto;
      for (const h of hermanos) r[`he|${e.id}|${h.id}`] = h;
      for (const [k, v] of Object.entries(asistencia)) r[`as|${e.id}|${k}`] = v;
    }
    for (const f of d.familias) r['fa|' + clave(f.nombre)] = f;
    for (const t of d.transportistas) r['tr|' + clave(t.nombre)] = t;
    r.aj = d.ajustes;
    return r;
  }
  function poner(d, k, v) {
    const [tipo, a, b] = k.split('|');
    const lista = (l, i, nuevo) => { const n = l.findIndex(i); if (nuevo === null) { if (n >= 0) l.splice(n, 1); } else if (n >= 0) l[n] = nuevo; else l.push(nuevo); };
    if (tipo === 'aj') { if (v) d.ajustes = v; return; }
    if (tipo === 'fa') return lista(d.familias, x => clave(x.nombre) === a, v);
    if (tipo === 'tr') return lista(d.transportistas, x => clave(x.nombre) === a, v);
    const e = d.eventos.find(x => x.id === a);
    if (tipo === 'ev') return lista(d.eventos, x => x.id === a, v && { ...v, hermanos: e?.hermanos || [], asistencia: e?.asistencia || {} });
    if (!e) return;
    if (tipo === 'he') return lista(e.hermanos, x => x.id === b, v);
    if (v === null) delete e.asistencia[b]; else e.asistencia[b] = v;
  }

  async function pedir(cambios, desde) {
    const r = await fetch(cfg.url + '/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: cfg.pin, desde, cambios }) });
    if (r.status === 401 || r.status === 429) {
      cfg.parado = r.status === 401 ? 'PIN incorrecto. Conectá de nuevo.' : 'Bloqueado por intentos fallidos. Esperá 15 minutos y conectá de nuevo.';
      guardarCfg();
      throw new Error(cfg.parado);
    }
    if (!r.ok) throw new Error('El servidor respondió ' + r.status);
    return r.json();
  }

  const enPrincipal = () => !!document.getElementById('principal');
  async function aplicar(res, intactos) {
    // Lo que cambió aquí mientras tanto no se pisa: se sube en la siguiente vuelta
    const local = registros(db);
    const orden = res.registros.filter(x => x.k.startsWith('ev|')).concat(res.registros.filter(x => !x.k.startsWith('ev|')));
    let hubo = false;
    for (const { k, d } of orden) {
      const mia = k in local ? huella(local[k]) : undefined;
      if (!intactos && mia !== base.h[k]) continue;
      const suya = d === null ? undefined : huella(d);
      if (mia !== suya) { poner(db, k, d); hubo = true; }
      if (suya) base.h[k] = suya; else delete base.h[k];
    }
    base.desde = res.hasta;
    if (hubo) { db = normalizar(db); await Store.save(db); }
    await Store.poner('sync', base);
    return hubo;
  }

  async function ahora() {
    if (!cfg || cfg.parado || ocupado || !db || !enPrincipal()) return;
    ocupado = true;
    let hubo = false;
    try {
      base ||= (await Store.copia('sync')) || { desde: 0, h: {} };
      // Primera vez: primero se baja, y lo del servidor gana
      if (!base.desde) {
        const res = await pedir([], 0);
        if (!enPrincipal()) return;
        hubo = await aplicar(res, true);
      }
      const antes = registros(db), cambios = [], enviadas = {};
      for (const [k, v] of Object.entries(antes)) { const h = huella(v); if (h !== base.h[k]) { cambios.push({ k, d: v }); enviadas[k] = h; } }
      for (const k of Object.keys(base.h)) if (!(k in antes)) { cambios.push({ k, d: null }); enviadas[k] = undefined; }
      const res = await pedir(cambios, base.desde);
      if (!enPrincipal()) return; // hay un formulario abierto: se repite luego
      for (const [k, h] of Object.entries(enviadas)) if (h) base.h[k] = h; else delete base.h[k];
      hubo = (await aplicar(res)) || hubo;
      cfg.ultima = new Date().toLocaleString('es-CR'); cfg.error = ''; guardarCfg();
    } catch (x) {
      cfg.error = x instanceof TypeError ? 'Sin conexión con el servidor.' : x.message; guardarCfg();
    } finally {
      ocupado = false;
      if (enPrincipal() && (hubo || vista.pantalla === 'ajustes')) render();
    }
  }

  const pronto = () => { clearTimeout(espera); espera = setTimeout(ahora, 1200); };
  const reiniciar = async () => { base = { desde: 0, h: {} }; await Store.poner('sync', base); };
  addEventListener('online', pronto);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pronto(); });
  setInterval(() => { if (!document.hidden) ahora(); }, 30000);

  return {
    pronto, reiniciar,
    estado: () => cfg,
    async conectar(url, pin) { cfg = { url: url.replace(/\/+$/, ''), pin }; guardarCfg(); await reiniciar(); },
    desconectar() { cfg = null; guardarCfg(); },
  };
})();

const panelServidor = () => {
  const c = Sync.estado();
  return `<h2>Servidor</h2><div class="card">${c ? `${esc(c.url)}<br>${esc(c.parado || c.error || (c.ultima ? 'Sincronizado: ' + c.ultima : 'Conectando…'))}` : 'Sin conectar. Los datos quedan solo en este teléfono.'}</div>
  ${btn(c ? 'Conectar de nuevo' : 'Conectar al servidor', 'conectar', '', 'sec')}${c ? btn('Desconectar', 'desconectar', '', 'sec') : ''}`;
};
on('conectar', () => form('Conectar al servidor', [
  ['url', 'Dirección (https://…)', 'text', Sync.estado()?.url || ''], ['pin', 'PIN', 'password'],
], async f => {
  const url = txt(f, 'url'), pin = txt(f, 'pin');
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/.test(url)) return aviso('La dirección debe empezar con https://');
  if (!pin) return aviso('Falta el PIN');
  await Sync.conectar(url, pin);
  Sync.pronto();
}));
on('desconectar', () => { if (confirm('¿Dejar de sincronizar en este teléfono? Los datos se quedan aquí.')) { Sync.desconectar(); render(); } });
