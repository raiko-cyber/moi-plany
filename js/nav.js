/* nav.js — «жидкая» панель снизу (как Liquid Tab Bar):
   цветной шарик сидит в выемке панели, выемка перетекает за ним,
   шарик окрашивается в цвет каждой вкладки, которую проходит, и его можно тянуть пальцем. */
window.Nav = (() => {
  const T = [
    { id: 'home', n: 'Главная', c: '#f26b2c', ic: '<path d="M4 11.2 12 4.8l8 6.4V20h-5.2v-5.4H9.2V20H4z"/>' },
    { id: 'cal', n: 'Календарь', c: '#f2a93b', dark: true, ic: '<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>' },
    { id: 'water', n: 'Вода', c: '#3a9be0', ic: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>' },
    { id: 'mood', n: 'Настроение', c: '#ec6a8c', ic: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 10h.01M15 10h.01"/>' },
    { id: 'time', n: 'Время', c: '#8b6cf6', ic: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M10 3h4"/>' },
    { id: 'stats', n: 'Статистика', c: '#2fb37a', ic: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M14.5 2.8A9 9 0 0 1 21.2 9.5h-6.7z"/>' },
    { id: 'rooms', n: 'Кабинеты', c: '#b0703c', ic: '<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M3.5 21h17M14.5 14h.01"/>' }
  ];
  // размеры: шарик 48, выемка на 6 шире, плавные «скругления» 8, панель 62 высотой
  const R = 24, RS = 30, CY = -6, F = 8, H = 62, CR = 22, SINK = 10;
  let root, bar, rim, bead, ic, glow, tabsEl, tabs = [];
  let W = 0, pad = 0, cx = 0, cy = CY, cur = 0, raf = 0, drag = null, shown = -1;

  const slot = () => (W - 2 * pad) / T.length;
  const center = i => pad + (i + 0.5) * slot();
  const nearest = x => Math.max(0, Math.min(T.length - 1, Math.round((x - pad) / slot() - 0.5)));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function colorAt(x) {  // цвет шарика между вкладками — плавный переход
    let f = Math.max(0, Math.min(T.length - 1, (x - pad) / slot() - 0.5));
    const i = Math.floor(f), j = Math.min(i + 1, T.length - 1), a = rgb(T[i].c), b = rgb(T[j].c);
    f -= i;
    return a.map((v, k) => Math.round(v + (b[k] - v) * f));
  }

  // форма панели с выемкой под шарик (x — центр шарика, y — высота его центра)
  function shape(x, y) {
    const dy = F - y, dx = Math.sqrt(Math.max((RS + F) ** 2 - dy ** 2, 0));
    x = Math.max(CR + dx, Math.min(W - CR - dx, x));
    const k = RS / (RS + F), ty = y + dy * k, n = v => v.toFixed(2);
    return `M${CR} 0H${n(x - dx)}A${F} ${F} 0 0 1 ${n(x - dx * k)} ${n(ty)}A${RS} ${RS} 0 0 0 ${n(x + dx * k)} ${n(ty)}A${F} ${F} 0 0 1 ${n(x + dx)} 0H${W - CR}A${CR} ${CR} 0 0 1 ${W} ${CR}V${H - CR}A${CR} ${CR} 0 0 1 ${W - CR} ${H}H${CR}A${CR} ${CR} 0 0 1 0 ${H - CR}V${CR}A${CR} ${CR} 0 0 1 ${CR} 0Z`;
  }

  function draw(sx = 1, sy = 1) {
    if (!W) return;
    const p = shape(cx, cy);
    bar.style.clipPath = `path('${p}')`;
    bar.style.webkitClipPath = `path('${p}')`;
    rim.setAttribute('d', p);
    const c = colorAt(cx);
    bead.style.background = `rgb(${c})`;
    bead.style.transform = `translate(${cx - R}px, ${cy - R}px) scale(${sx}, ${sy})`;
    glow.style.background = `radial-gradient(34% 60% at ${(cx / W * 100).toFixed(1)}% 55%, rgba(${c}, .38), transparent 72%)`;
    const n = nearest(cx);
    if (n !== shown) { shown = n; ic.innerHTML = T[n].ic; bead.style.color = T[n].dark ? '#1c1814' : '#fff'; }
  }

  function animateTo(tx, instant) {
    cancelAnimationFrame(raf);
    const sx = cx, dist = Math.abs(tx - sx);
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instant || still || dist < 1) { cx = tx; cy = CY; draw(); return; }
    const dur = Math.min(680, 340 + dist * 1.2), t0 = performance.now();
    const ease = t => t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), s = Math.sin(Math.PI * t);
      cx = sx + (tx - sx) * ease(t);
      cy = CY + SINK * s;              // шарик слегка «тонет» в панели по пути
      draw(1 + 0.14 * s, 1 - 0.1 * s); // и чуть растягивается
      if (t < 1) raf = requestAnimationFrame(step); else { cy = CY; draw(); }
    };
    raf = requestAnimationFrame(step);
  }

  function set(id, instant) {
    if (id === 'profile' || id === 'friends') id = 'home';  // профиль и друзья открываются с главной
    const i = T.findIndex(t => t.id === id); if (i < 0) return;
    cur = i;
    tabs.forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    animateTo(center(i), instant);
  }

  function measure() {
    W = root.clientWidth;
    const dxMax = Math.sqrt((RS + F) ** 2 - (F - CY - SINK) ** 2);
    pad = Math.max(8, (CR + dxMax - W / (2 * T.length)) * T.length / (T.length - 1) + 2);
    tabsEl.style.padding = `0 ${pad}px`;
    cancelAnimationFrame(raf);
    cx = center(cur); cy = CY;
    draw();
  }

  function init() {
    const nav = U.$('nav');
    nav.innerHTML = `<div class="lq" id="lq">
      <div class="lq-glow" id="lqGlow"></div>
      <div class="lq-bar" id="lqBar"></div>
      <svg class="lq-rim" aria-hidden="true"><path id="lqRim"/></svg>
      <div class="lq-tabs" id="lqTabs">${T.map((t, i) => `<button type="button" class="lq-t" data-go="${t.id}" style="--tc:${t.c}" aria-label="${t.n}"><svg viewBox="0 0 24 24" aria-hidden="true">${t.ic}</svg><span>${t.n}</span></button>`).join('')}</div>
      <button type="button" class="lq-bead" id="lqBead" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" id="lqIc"></svg></button>
    </div>`;
    root = U.$('lq'); bar = U.$('lqBar'); rim = U.$('lqRim'); bead = U.$('lqBead'); ic = U.$('lqIc'); glow = U.$('lqGlow'); tabsEl = U.$('lqTabs');
    tabs = [...tabsEl.children];

    // тянем шарик пальцем
    bead.addEventListener('pointerdown', e => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      try { bead.setPointerCapture(e.pointerId); } catch (err) {}
      drag = { x0: e.clientX, moved: false };
      root.classList.add('drag');
    });
    bead.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = root.getBoundingClientRect();
      if (Math.abs(e.clientX - drag.x0) > 3) drag.moved = true;
      cx = Math.max(center(0), Math.min(center(T.length - 1), e.clientX - r.left));
      cy = CY + 4;
      draw(1.08, 0.95);
    });
    const end = () => {
      if (!drag) return;
      const moved = drag.moved; drag = null;
      root.classList.remove('drag');
      const i = moved ? nearest(cx) : cur;
      if (T[i].id !== App.view()) App.go(T[i].id); else animateTo(center(i));
    };
    bead.addEventListener('pointerup', end);
    bead.addEventListener('pointercancel', end);

    const ro = new ResizeObserver(measure);
    ro.observe(root);
    measure();
  }

  return { init, set };
})();
