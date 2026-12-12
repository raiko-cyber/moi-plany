/* cloud.js — связь с базой друзей (Supabase).
   Работает в версии на сайте (GitHub Pages) и при запуске через python3 -m http.server.
   Внутри Claude страница не может ходить на другие сайты, поэтому там друзья недоступны. */
window.Cloud = (() => {
  const C = window.CONFIG || {};
  const ok = () => !!(C.SUPABASE_URL && C.SUPABASE_KEY) && !Store.inClaude() && location.protocol.startsWith('http');

  async function rpc(fn, args) {
    const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_KEY },
      body: JSON.stringify(args || {})
    });
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok) {
      const err = new Error((data && (data.message || data.hint)) || ('HTTP ' + r.status));
      err.status = r.status;
      throw err;
    }
    return data;
  }

  // секрет игрока: длинная случайная строка, хранится только на телефоне
  function secret() {
    const a = new Uint8Array(24);
    crypto.getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }

  return { ok, rpc, secret };
})();
