/* stats.js — статистика за неделю, месяц, год:
   цифры с изменением к прошлому периоду, график «сейчас и раньше» с бегунком,
   круговые диаграммы (время, настроение), кольца и вода — «общий анализ» */
window.Stats = (() => {
  const $ = U.$;
  let per = 'week';          // 'week' | 'month' | 'year'
  let anchor = U.today();    // любой день внутри выбранного периода
  const COL = { study: 'var(--c-study)', sport: 'var(--c-sport)', water: 'var(--c-water)', tasks: 'var(--accent)', mood: 'var(--c-mood)' };
  const YM = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const NAMES = { week: ['Эта неделя', 'Прошлая'], month: ['Этот месяц', 'Прошлый'], year: ['Этот год', 'Прошлый'] };

  // дни периода, в который попадает день a
  function rangeOf(a) {
    const d = U.parse(a), y = d.getFullYear(), m = d.getMonth();
    if (per === 'week') {
      const s = U.monday(a), days = Array.from({ length: 7 }, (_, i) => U.addDays(s, i));
      const A = U.parse(days[0]), B = U.parse(days[6]);
      return { days, label: `${A.getDate()} ${U.MSH[A.getMonth()]} — ${B.getDate()} ${U.MSH[B.getMonth()]}` };
    }
    if (per === 'month') {
      const n = new Date(y, m + 1, 0).getDate();
      return { days: Array.from({ length: n }, (_, i) => U.key(new Date(y, m, i + 1))), label: `${U.MN[m]} ${y}` };
    }
    const days = [];
    for (let x = new Date(y, 0, 1); x.getFullYear() === y; x.setDate(x.getDate() + 1)) days.push(U.key(x));
    return { days, label: String(y) };
  }
  function moved(a, n) {
    const d = U.parse(a);
    return per === 'week' ? U.addDays(a, 7 * n)
      : per === 'month' ? U.key(new Date(d.getFullYear(), d.getMonth() + n, 1))
      : U.key(new Date(d.getFullYear() + n, 0, 1));
  }
  function shift(n) { anchor = moved(anchor, n); render(); }

  // считаем всё за список дней
  function compute(days) {
    const t = U.today(), set = new Set(days);
    const S = { study: 0, sport: 0, water: 0, past: 0, done: 0, all: 0, moods: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, mSum: 0, mN: 0, byDay: {} };
    for (const d of days) {
      const tt = Timer.totals(d), w = Water.total(d);
      S.study += tt.study; S.sport += tt.sport; S.water += w;
      if (d <= t) S.past++;
      for (const e of Mood.entries(d)) { S.moods[e.m] = (S.moods[e.m] || 0) + 1; S.mSum += e.m; S.mN++; }
      S.byDay[d] = { study: tt.study, sport: tt.sport, water: w };
    }
    for (const x of Cal.list()) if (set.has(x.d)) { S.all++; if (x.done) S.done++; }
    S.waterAvg = S.past ? S.water / S.past : 0;
    S.moodAvg = S.mN ? S.mSum / S.mN : 0;
    return S;
  }
  // сводка за последние n дней (для главной и для Claude)
  function summary(n) {
    const d = U.today(), days = [];
    for (let i = n - 1; i >= 0; i--) days.push(U.addDays(d, -i));
    return compute(days);
  }

  // точки графика: по дням (неделя, месяц) или по месяцам (год); будущие дни — пусто
  function series(days, S) {
    const t = U.today();
    if (per !== 'year') return days.map(d => d > t ? null : (S.byDay[d].study + S.byDay[d].sport));
    const out = Array(12).fill(0), has = Array(12).fill(false);
    for (const d of days) { const m = U.parse(d).getMonth(); if (d <= t) has[m] = true; out[m] += S.byDay[d].study + S.byDay[d].sport; }
    return out.map((v, m) => has[m] ? v : null);
  }
  function labelsFor(days) {
    if (per === 'week') return days.map(d => U.WD[U.parse(d).getDay()]);
    if (per === 'month') return days.map((d, i) => String(i + 1));
    return YM;
  }

  // линейный график с бегунком
  function drawLine(el) {
    const D = el._d; if (!D) return;
    const W = Math.max(el.clientWidth, 240), H = 190, P = { l: 6, r: 6, t: 12, b: 24 };
    const n = D.labels.length;
    const vals = D.cur.concat(D.prev).filter(v => v != null);
    const max = Math.max(...vals, 60);
    const x = i => P.l + (n > 1 ? i * (W - P.l - P.r) / (n - 1) : (W - P.l - P.r) / 2);
    const y = v => P.t + (1 - v / max) * (H - P.t - P.b);
    const path = arr => { let s = '', pen = false; arr.forEach((v, i) => { if (v == null) { pen = false; return; } s += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)} `; pen = true; }); return s; };
    const lastCur = D.cur.reduce((m, v, i) => v != null ? i : m, -1);
    const area = lastCur >= 0 ? path(D.cur.slice(0, lastCur + 1)) + `L${x(lastCur).toFixed(1)} ${H - P.b} L${x(0).toFixed(1)} ${H - P.b} Z` : '';
    const step = Math.ceil(n / 7);
    let ax = '';
    D.labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) ax += `<text class="ax" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
    let grid = '';
    for (let g = 0; g <= 3; g++) { const gy = P.t + g * (H - P.t - P.b) / 3; grid += `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${gy}" y2="${gy}"/>`; }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="График времени: этот период и прошлый">
      <defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f26b2c" stop-opacity=".35"/><stop offset="1" stop-color="#f26b2c" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${area}" fill="url(#lcg)"/><path class="l-prev" d="${path(D.prev)}"/><path class="l-cur" d="${path(D.cur)}"/>
      <g id="lcHover" style="display:none"><line class="guide" y1="${P.t}" y2="${H - P.b}"/><circle class="dot-p" r="4.5"/><circle class="dot-c" r="5.5"/></g>${ax}</svg>
      <div class="tip" id="lcTip" hidden></div>`;
    el._g = { x, y, n, W, P };
  }
  function hover(el, clientX) {
    const D = el._d, G = el._g; if (!D || !G) return;
    const r = el.getBoundingClientRect(), px = (clientX - r.left) * (G.W / r.width);
    const i = Math.max(0, Math.min(G.n - 1, Math.round((px - G.P.l) / ((G.W - G.P.l - G.P.r) / Math.max(G.n - 1, 1)))));
    const g = el.querySelector('#lcHover'), tip = el.querySelector('#lcTip');
    const c = D.cur[i], p = D.prev[i], X = G.x(i);
    g.style.display = '';
    g.querySelector('.guide').setAttribute('x1', X); g.querySelector('.guide').setAttribute('x2', X);
    const dc = g.querySelector('.dot-c'), dp = g.querySelector('.dot-p');
    dc.style.display = c == null ? 'none' : ''; dp.style.display = p == null ? 'none' : '';
    if (c != null) { dc.setAttribute('cx', X); dc.setAttribute('cy', G.y(c)); }
    if (p != null) { dp.setAttribute('cx', X); dp.setAttribute('cy', G.y(p)); }
    tip.hidden = false;
    tip.innerHTML = `<b>${U.esc(D.tips[i])}</b>${NAMES[per][0]}: ${c == null ? '—' : U.durShort(c)}<br>${NAMES[per][1]}: ${p == null ? '—' : U.durShort(p)}`;
    tip.style.left = Math.max(60, Math.min(r.width - 60, X / G.W * r.width)) + 'px';
  }

  // легенда с полосками (как «Time by activity»)
  const legend = rows => {
    const tot = rows.reduce((s, x) => s + x.v, 0);
    return rows.map(x => `<div class="sl"><i style="background:${x.c}"></i>${x.n}<span>${x.txt}</span><div class="lbar"><u style="width:${tot ? x.v / tot * 100 : 0}%;background:${x.c}"></u></div></div>`).join('');
  };

  // столбики воды
  function waterBars(days, S) {
    const t = U.today();
    let B;
    if (per !== 'year') B = days.map((d, i) => ({ l: per === 'week' ? U.WD[U.parse(d).getDay()] : (i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : ''), v: S.byDay[d].water, now: d === t }));
    else B = YM.map((l, m) => {
      let s = 0, n = 0;
      for (const d of days) if (U.parse(d).getMonth() === m && d <= t) { s += S.byDay[d].water; n++; }
      return { l: l.charAt(0).toUpperCase(), v: n ? s / n : 0, now: t.slice(0, 7) === days[0].slice(0, 4) + '-' + U.pad(m + 1) };
    });
    const max = Math.max(...B.map(b => b.v), 0);
    return `<div class="bmax">${max ? 'Максимум: ' + U.liters(max) + ' л' + (per === 'year' ? ' в день' : '') : 'Пока нет данных'}</div>
      <div class="bars${B.length > 12 ? ' dense' : ''}">${B.map(b => `<div class="b${b.now ? ' now' : ''}"><div class="bc"><i style="height:${max ? b.v / max * 100 : 0}%;background:${b.now ? 'var(--accent)' : COL.water}"></i></div><span>${b.l}</span></div>`).join('')}</div>`;
  }

  function render() {
    const R = rangeOf(anchor), S = compute(R.days);
    const PR = rangeOf(moved(anchor, -1)), PS = compute(PR.days);
    $('sRange').textContent = R.label;
    $('sSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === per));
    $('sCurL').textContent = NAMES[per][0];
    $('sPrevL').textContent = NAMES[per][1];

    // цифры с изменением
    $('sFigs').innerHTML = [
      ['study', 'Уроки', U.durShort(S.study), S.study, PS.study],
      ['sport', 'Тренировки', U.durShort(S.sport), S.sport, PS.sport],
      ['tasks', 'Задачи', `${S.done} из ${S.all}`, S.done, PS.done],
      ['water', 'Вода', `${U.liters(S.water)} л`, S.water, PS.water]
    ].map(([k, n, v, a, b]) => `<div class="fig glass"><div class="fh">${U.icon(k)}${n}</div><b>${v}</b>${U.delta(a, b)}</div>`).join('');

    // график «сейчас и раньше»
    const el = $('sLine'), cur = series(R.days, S), prevRaw = series(PR.days, PS), labels = labelsFor(R.days);
    const prev = labels.map((_, i) => prevRaw[i] === undefined ? null : (prevRaw[i] == null ? 0 : prevRaw[i]));
    const tips = per === 'year' ? U.MN.map(m => m) : R.days.map(d => { const x = U.parse(d); return `${U.cap(U.WD[x.getDay()])}, ${x.getDate()} ${U.MG[x.getMonth()]}`; });
    el._d = { cur, prev, labels, tips };
    drawLine(el);

    // время по занятиям
    const tot = S.study + S.sport;
    $('sTime').innerHTML = U.donut([{ v: S.study, c: COL.study }, { v: S.sport, c: COL.sport }], 168, 22, `<b>${U.durShort(tot)}</b><small>всего</small>`);
    $('sTimeLeg').innerHTML = legend([
      { n: 'Уроки', v: S.study, c: COL.study, txt: tot ? Math.round(S.study / tot * 100) + '%' : '0%' },
      { n: 'Тренировки', v: S.sport, c: COL.sport, txt: tot ? Math.round(S.sport / tot * 100) + '%' : '0%' }
    ]);

    // кольца: задачи, вода, настроение
    const g = Water.goal(), mAvg = S.moodAvg;
    $('sRings').innerHTML = [
      `<div class="ring glass">${U.ring(S.all ? S.done / S.all : 0, COL.tasks, 86, 10, `<b>${S.all ? Math.round(S.done / S.all * 100) : 0}%</b>`)}<span>Задачи</span><small>${S.done} из ${S.all}</small></div>`,
      `<div class="ring glass">${U.ring(S.waterAvg / g, COL.water, 86, 10, `<b>${U.liters(S.waterAvg)}</b>`)}<span>Вода в день</span><small>цель ${U.liters(g)} л</small></div>`,
      `<div class="ring glass">${U.ring(mAvg / 5, COL.mood, 86, 10, mAvg ? Mood.face(Math.round(mAvg), 32) : '<b>—</b>')}<span>Настроение</span><small>${mAvg ? mAvg.toFixed(1).replace('.', ',') + ' из 5' : 'нет записей'}</small></div>`
    ].join('');

    // настроение
    $('sMood').innerHTML = U.donut(Mood.M.map(m => ({ v: S.moods[m.v] || 0, c: m.c })), 150, 20, `<b>${S.mN}</b><small>${U.plural(S.mN, ['шарик', 'шарика', 'шариков'])}</small>`);
    $('sMoodLeg').innerHTML = legend(Mood.M.map(m => ({ n: m.n, v: S.moods[m.v] || 0, c: m.c, txt: String(S.moods[m.v] || 0) })));

    $('sWater').innerHTML = waterBars(R.days, S);
  }

  function init() {
    $('sSeg').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; per = b.dataset.p; anchor = U.today(); render(); });
    $('sPrev').addEventListener('click', () => shift(-1));
    $('sNext').addEventListener('click', () => shift(1));
    const el = $('sLine');
    el.addEventListener('pointermove', e => hover(el, e.clientX));
    el.addEventListener('pointerdown', e => hover(el, e.clientX));
    el.addEventListener('pointerleave', () => { const g = el.querySelector('#lcHover'), t = el.querySelector('#lcTip'); if (g) g.style.display = 'none'; if (t) t.hidden = true; });
    const ro = new ResizeObserver(() => { if (App.view() === 'stats') drawLine(el); });
    ro.observe(el);
  }

  return { init, render, summary };
})();
