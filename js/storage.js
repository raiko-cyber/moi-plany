/* storage.js — сохранение данных.
   Всё хранится в браузере (localStorage). Если приложение открыто внутри Claude,
   данные ещё и синхронизируются с твоим аккаунтом Claude — тогда они одинаковые на телефоне и компьютере.

   Ключи: profile, settings, tasks, water, mood, time, timer */
window.Store = (() => {
  const P = 'mp2-';
  const mem = {};
  const subs = [];
  const queue = {};
  let db = null, live = false;

  function readLocal(k) {
    try { const r = localStorage.getItem(P + k); return r == null ? undefined : JSON.parse(r); } catch (e) { return undefined; }
  }
  function writeLocal(k, v) {
    try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {}
  }
  function get(k, def) {
    if (!(k in mem)) { const v = readLocal(k); if (v !== undefined) mem[k] = v; }
    return k in mem && mem[k] !== undefined ? mem[k] : def;
  }
  function set(k, v) {
    mem[k] = v;
    writeLocal(k, v);
    if (db && live) {
      // по одной записи за раз на каждый ключ
      queue[k] = (queue[k] || Promise.resolve())
        .then(() => db.doc('kv/' + k).set({ v }))
        .catch(e => U.toast(e && e.code === 'quota_exceeded' ? 'Хранилище заполнено' : 'Не сохранилось — проверь интернет'));
    }
    emit(k);
  }
  function emit(k) { for (const f of subs) { try { f(k); } catch (e) { console.error(e); } } }
  function onChange(f) { subs.push(f); }

  // подключение к хранилищу Claude (только когда открыто в Claude)
  async function connect() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return false;
    let d = null;
    try { d = await c.use('db'); } catch (e) {}
    if (!d) return false;
    db = d;
    return new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), 10000);
      db.collection('kv').onSnapshot(snap => {
        for (const doc of snap.docs) {
          const body = doc.data();
          if (body && 'v' in body) { mem[doc.id] = body.v; writeLocal(doc.id, body.v); }
        }
        if (!snap.metadata.fromCache && !live) { live = true; clearTimeout(timer); resolve(true); }
        emit('*');
      }, () => { clearTimeout(timer); resolve(false); });
    });
  }

  return { get, set, onChange, connect, inClaude: () => !!(window.claude && typeof window.claude.use === 'function'), isLive: () => live };
})();
