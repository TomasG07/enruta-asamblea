// Sincronización de EnRuta en Cloudflare Workers + D1. Enlaces: DB (base D1) y ENRUTA_PIN (secreto, 6 dígitos o más).
const ORIGEN = 'https://tomasg07.github.io';
const MAX_FALLOS = 5, BLOQUEO = 15 * 60, TROZO = 900000;

const responder = (estado, datos) => new Response(datos === undefined ? null : JSON.stringify(datos), {
  status: estado,
  headers: {
    'Access-Control-Allow-Origin': ORIGEN, 'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8',
  },
});

const hex = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

// Parte una lista para que ningún parámetro pase el límite de D1
function trozos(lista) {
  const r = [];
  let actual = [], largo = 0;
  for (const x of lista) {
    const s = JSON.stringify(x);
    if (actual.length && largo + s.length > TROZO) { r.push('[' + actual + ']'); actual = []; largo = 0; }
    actual.push(s); largo += s.length;
  }
  if (actual.length) r.push('[' + actual + ']');
  return r;
}

async function preparar(db) {
  await db.batch([
    'create table if not exists reg(k text primary key, d text, v integer not null)',
    'create index if not exists reg_v on reg(v)',
    'create table if not exists hist(k text, d text, v integer, t integer)',
    'create table if not exists fotos(h text primary key, s text)',
    'create table if not exists acceso(id integer primary key, n integer not null, hasta integer not null)',
    'insert or ignore into acceso values(1,0,0)',
  ].map(q => db.prepare(q)));
}

async function revisarPin(env, pin) {
  const db = env.DB, ahora = Math.floor(Date.now() / 1000);
  // El intento se cuenta antes de comparar, para que varios a la vez no se salten el bloqueo
  const fila = await db.prepare('update acceso set n=n+1 where id=1 and hasta<=?1 returning n').bind(ahora).first();
  if (!fila) return 429;
  const bien = fila.n <= MAX_FALLOS && await hex(pin) === await hex(env.ENRUTA_PIN);
  if (bien) { await db.prepare('update acceso set n=0 where id=1').run(); return 200; }
  if (fila.n >= MAX_FALLOS) await db.prepare('update acceso set n=0, hasta=?1 where id=1').bind(ahora + BLOQUEO).run();
  return fila.n > MAX_FALLOS ? 429 : 401;
}

async function sincronizar(db, desde, cambios) {
  const ultimos = new Map(), fotos = new Map();
  for (const c of cambios) ultimos.set(String(c.k).slice(0, 200), c.d == null ? null : JSON.stringify(c.d));
  const filas = [];
  let i = 0;
  for (let [k, d] of ultimos) {
    // Las fotos van aparte: un registro con varias pasaría el límite de tamaño
    if (d && d.includes('"data:image/')) {
      for (const s of new Set(d.match(/"data:image\/[^"\\]+"/g) || [])) {
        const h = await hex(s);
        fotos.set(h, s);
        d = d.split(s).join(`"@foto:${h}"`);
      }
    }
    filas.push({ k, d, i: i++ });
  }
  const pasos = [];
  for (const t of trozos([...fotos].map(([h, s]) => ({ h, s }))))
    pasos.push(db.prepare("insert or ignore into fotos select json_extract(value,'$.h'), json_extract(value,'$.s') from json_each(?1)").bind(t));
  const t0 = Math.floor(Date.now() / 1000);
  const entrada = "select json_extract(value,'$.k') k, json_extract(value,'$.d') d, json_extract(value,'$.i') i from json_each(?1)";
  for (const t of trozos(filas)) {
    // Se guarda lo anterior por si hay que recuperarlo
    pasos.push(db.prepare(`insert into hist select r.k, r.d, r.v, ?2 from reg r join (${entrada}) c on c.k=r.k where r.d is not c.d`).bind(t, t0));
    pasos.push(db.prepare(`insert into reg(k,d,v)
      select c.k, c.d, (select coalesce(max(v),0) from reg) + row_number() over (order by c.i) from (${entrada}) c
      where not exists(select 1 from reg r where r.k=c.k and r.d is c.d)
      on conflict(k) do update set d=excluded.d, v=excluded.v`).bind(t));
  }
  pasos.push(db.prepare('select coalesce(max(v),0) m from reg'));
  pasos.push(db.prepare('select k, d from reg where v>?1 order by v').bind(desde));
  const res = await db.batch(pasos); // todo o nada
  const nuevas = res[res.length - 1].results;
  const faltan = [...new Set(nuevas.flatMap(f => f.d?.match(/(?<="@foto:)[0-9a-f]{64}(?=")/g) || []))];
  const guardadas = new Map();
  if (faltan.length) {
    const { results } = await db.prepare('select h, s from fotos where h in (select value from json_each(?1))').bind(JSON.stringify(faltan)).all();
    for (const f of results) guardadas.set(f.h, f.s);
  }
  return {
    hasta: res[res.length - 2].results[0].m,
    registros: nuevas.map(f => ({ k: f.k, d: f.d == null ? null : JSON.parse(f.d.replace(/"@foto:([0-9a-f]{64})"/g, (x, h) => guardadas.get(h) || '""')) })),
  };
}

export default {
  async fetch(pedido, env) {
    if (pedido.method === 'OPTIONS') return responder(204);
    if (pedido.method !== 'POST' || new URL(pedido.url).pathname.replace(/\/$/, '') !== '/sync') return responder(404, { error: 'no existe' });
    if (!env.DB || !/^\d{6,}$/.test(env.ENRUTA_PIN || '')) return responder(500, { error: 'falta configurar' });
    let cuerpo;
    try { cuerpo = await pedido.json(); } catch { return responder(400, { error: 'formato' }); }
    if (!cuerpo || !Array.isArray(cuerpo.cambios || []) || (cuerpo.cambios || []).some(c => !c || !c.k)) return responder(400, { error: 'formato' });
    await preparar(env.DB);
    const estado = await revisarPin(env, String(cuerpo.pin ?? ''));
    if (estado !== 200) return responder(estado, { error: estado === 429 ? 'bloqueado' : 'pin' });
    return responder(200, await sincronizar(env.DB, Number(cuerpo.desde) || 0, cuerpo.cambios || []));
  },
};
