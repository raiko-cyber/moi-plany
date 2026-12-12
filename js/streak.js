/* streak.js — огонь серии: сколько дней подряд ты заходила.
   Огонь живой (частицы на canvas) и меняет цвет, когда серия растёт:
   Искра → Костёр → Розовое → Синее → Звёздное пламя. Вокруг основания кружат 7 угольков — дни этой недели. */
window.Streak = (() => {
  const TIERS = [
    { min: 0, n: 'Уголёк', c: ['#fff1d6', '#ffb45c', '#c2410c', '#3b0a05'], size: 0.6 },
    { min: 1, n: 'Искра', c: ['#fff6cf', '#ffc94a', '#ff6a1a', '#7a1a06'], size: 0.72 },
    { min: 3, n: 'Костёр', c: ['#fff8d8', '#ffd25a', '#ff4d1a', '#8a1204'], size: 0.86 },
    { min: 7, n: 'Розовое пламя', c: ['#fff0f7', '#ffa3d8', '#ff3d8b', '#6d0c44'], size: 0.95 },
    { min: 14, n: 'Синее пламя', c: ['#f0fbff', '#8fe6ff', '#2f8bff', '#14206b'], size: 1 },
    { min: 30, n: 'Звёздное пламя', c: ['#fdf4ff', '#d8a8ff', '#9b4dff', '#2e0b6b'], size: 1.08 }
  ];
  const tier = n => TIERS.filter(t => n >= t.min).pop();

  // дни, когда ты была в приложении: отметки входа + любые записи (вода, настроение, время)
  function daySet() {
    const s = new Set(Object.keys(Store.get('visits', {})));
    for (const key of ['water', 'mood', 'time']) for (const [d, a] of Object.entries(Store.get(key, {}))) if (a && a.length) s.add(d);
    return s;
  }
  function stats() {
    const s = daySet(), t = U.today();
    let cur = 0, k = s.has(t) ? t : U.addDays(t, -1);
    while (s.has(k)) { cur++; k = U.addDays(k, -1); }
    const days = [...s].filter(d => d <= t).sort();
    let best = 0, run = 0, prev = null;
    for (const d of days) { run = prev && U.diff(d, prev) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
    return { cur, best: Math.max(best, cur), total: days.length, set: s, tier: tier(cur) };
  }
  function markVisit() {
    const v = Store.get('visits', {}), t = U.today();
    if (!v[t]) Store.set('visits', { ...v, [t]: 1 });
  }

  /* ---------- живой огонь ---------- */
  let cv = null, ctx = null, raf = 0, running = false, parts = [], sprites = [], spark = null, T = null, dpr = 1, Wc = 0, Hc = 0, week = [];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function colorAt(cols, t) {  // цвет по «возрасту» частицы: белое ядро → жёлтое → цвет пламени → тёмный край
    const pos = [0, 0.1, 0.42, 1], c = cols.map(rgb);
    let i = 0; while (i < 2 && t > pos[i + 1]) i++;
    const k = (t - pos[i]) / (pos[i + 1] - pos[i]);
    return c[i].map((v, j) => Math.round(v + (c[i + 1][j] - v) * Math.max(0, Math.min(1, k))));
  }
  function sprite(col, soft) {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(soft, `rgba(${col},.5)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return s;
  }
  function build(t) {
    T = t;
    sprites = Array.from({ length: 24 }, (_, i) => sprite(colorAt(t.c, i / 23).join(','), 0.38));
    spark = sprite(colorAt(t.c, 0.12).join(','), 0.2);
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    Wc = cv.clientWidth || 130; Hc = cv.clientHeight || 160;
    cv.width = Math.round(Wc * dpr); cv.height = Math.round(Hc * dpr);
  }
  function spawn(n) {
    const sz = T.size;
    for (let i = 0; i < n; i++) {
      const sp = Math.random() < 0.06;
      parts.push({
        x: Wc / 2 + (Math.random() - 0.5) * Wc * 0.34 * sz,
        y: Hc * 0.8 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -(1.2 + Math.random() * 1.5) * sz * (sp ? 1.7 : 1),
        life: 0, max: sp ? 70 : 34 + Math.random() * 24,
        r: sp ? 2.2 : (11 + Math.random() * 10) * sz, sp
      });
    }
  }
  function step(now) {
    const tt = now / 1000;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (++p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx += (Wc / 2 - p.x) * (p.sp ? 0.0005 : 0.0042) + Math.sin(tt * 3.1 + p.y * 0.06) * 0.035;
      p.x += p.vx; p.y += p.vy;
    }
    spawn(3);
  }
  function draw(now) {
    const tt = now / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, Wc, Hc);
    const base = colorAt(T.c, 0.35).join(',');
    const gl = ctx.createRadialGradient(Wc / 2, Hc * 0.8, 0, Wc / 2, Hc * 0.8, Wc * 0.46);
    gl.addColorStop(0, `rgba(${base},.55)`); gl.addColorStop(1, `rgba(${base},0)`);
    ctx.fillStyle = gl; ctx.fillRect(0, 0, Wc, Hc);
    // кольцо из 7 угольков — дни недели (сзади огня)
    ring(tt, true);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const k = p.life / p.max;
      const r = p.sp ? p.r : p.r * (1 - k * 0.82);
      ctx.globalAlpha = p.sp ? 1 - k : Math.min(1, k / 0.12) * (1 - k) * 0.55;
      ctx.drawImage(p.sp ? spark : sprites[Math.min(23, Math.floor(k * 23))], p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ring(tt, false);  // передняя половина кольца
  }
  function ring(tt, back) {
    const cx = Wc / 2, cy = Hc * 0.84, rx = Wc * 0.36, ry = Hc * 0.07;
    for (let i = 0; i < 7; i++) {
      const a = tt * 0.6 + i * Math.PI * 2 / 7, front = Math.sin(a) > 0;
      if (front === back) continue;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, on = week[i];
      const s = (front ? 1 : 0.75) * (on ? 4.2 : 2.6);
      ctx.globalAlpha = on ? (front ? 1 : 0.7) : (front ? 0.45 : 0.25);
      ctx.fillStyle = on ? `rgb(${colorAt(T.c, 0.18).join(',')})` : 'rgba(255,255,255,.7)';
      ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function loop(now) {
    if (!running) return;
    step(now); draw(now);
    raf = requestAnimationFrame(loop);
  }
  function start(canvas, s, weekDays) {
    week = weekDays;
    if (cv !== canvas) { cv = canvas; ctx = cv.getContext('2d'); size(); parts = []; }
    if (!T || T.n !== s.tier.n) build(s.tier);
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { running = false; cancelAnimationFrame(raf); for (let i = 0; i < 60; i++) step(i * 16); draw(1000); return; }
    if (!running) { running = true; raf = requestAnimationFrame(loop); }
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (cv && App.view() === 'home') { running = true; raf = requestAnimationFrame(loop); } });
  window.addEventListener('resize', () => { if (cv) size(); });

  return { stats, markVisit, start, stop, TIERS, tier };
})();
