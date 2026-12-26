// Capa de datos. Es el único lugar que lee y escribe: al conectar un servidor se cambia este archivo.
const Store = (() => {
  let idb;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('enruta', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = (mode, fn) => new Promise((ok, no) => {
    const t = idb.transaction('kv', mode), r = fn(t.objectStore('kv'));
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
  });
  const get = k => tx('readonly', s => s.get(k));
  const put = (k, v) => tx('readwrite', s => s.put(v, k));
  const del = k => tx('readwrite', s => s.delete(k));
  const keys = () => tx('readonly', s => s.getAllKeys());

  return {
    async load() {
      idb = await open();
      navigator.storage?.persist?.();
      let db = await get('db');
      // Datos creados con la primera etapa
      if (!db) { try { db = JSON.parse(localStorage.getItem('enruta-v1')); } catch {} }
      return db;
    },
    // Antes del primer cambio de cada día se guarda una copia; se conservan 7.
    async save(db) {
      const k = 'copia-' + new Date().toLocaleDateString('en-CA');
      if (!(await get(k))) {
        const prev = await get('db');
        if (prev) await put(k, prev);
        const copias = (await keys()).filter(x => x.startsWith('copia-')).sort();
        for (const old of copias.slice(0, -7)) await del(old);
      }
      await put('db', db);
    },
    copias: async () => (await keys()).filter(x => x.startsWith('copia-')).sort().reverse(),
    copia: get,
    poner: put,
  };
})();
