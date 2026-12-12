/* water.js — трекер воды: глянцевая стеклянная бутылка на 5 литров наполняется, когда ты пьёшь */
window.Water = (() => {
  const $ = U.$;
  const JAR = 5000;  // объём бутылки в мл

  // данные: { 'ГГГГ-ММ-ДД': [250, 500, ...] }
  const data = () => Store.get('water', {});
  const goal = () => Store.get('profile', {}).waterGoal || 2000;
  const total = day => (data()[day] || []).reduce((s, x) => s + (+x || 0), 0);

  function add(ml) {
    const d = U.today(), before = total(d);
    const m = { ...data(), [d]: [...(data()[d] || []), ml] };
    const old = U.addDays(d, -400);
    for (const k of Object.keys(m)) if (k < old) delete m[k];
    Store.set('water', m);
    const now = total(d);
    U.toast(before < goal() && now >= goal() ? 'Цель на сегодня выполнена!' : `+${ml} мл · сегодня ${U.liters(now)} л`);
  }
  function undo() {
    const d = U.today(), a = [...(data()[d] || [])];
    if (!a.length) { U.toast('Сегодня ещё нет записей'); return; }
    const ml = a.pop();
    Store.set('water', { ...data(), [d]: a });
    U.toast(`Убрано ${ml} мл`);
  }

  // глянцевая бутылка (SVG): крышка с рёбрами, стекло с бликами, вода с волной, деления, линия цели, капля
  const BODY = 'M72 60H148V74Q190 80 190 120V250Q190 288 152 288H68Q30 288 30 250V120Q30 80 72 74Z';
  function bottleSVG(ml, g) {
    const TOP = 96, BOT = 284, H = BOT - TOP;
    const wy = BOT - H * Math.min(ml / JAR, 1);
    const gy = BOT - H * Math.min(g / JAR, 1);
    let wave = 'M-200 0';
    for (let i = 0; i < 12; i++) wave += ` q20 ${i % 2 ? 7 : -7} 40 0`;
    wave += ` V${H + 60} H-200 Z`;
    let marks = '';
    for (let l = 1; l <= 4; l++) {
      const y = BOT - H * l / 5;
      const near = g < JAR && Math.abs(y - gy) < 12;  // у линии цели подпись не дублируем
      marks += `<line x1="160" x2="178" y1="${y}" y2="${y}" class="mk"/>${near ? '' : `<text x="154" y="${y + 5}" class="ml" text-anchor="end">${l} л</text>`}`;
    }
    let ribs = '';
    for (let x = 78; x <= 142; x += 8) ribs += `<line x1="${x}" x2="${x}" y1="24" y2="48"/>`;
    return `<defs>
        <linearGradient id="bGlass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".3" stop-color="#fff" stop-opacity=".06"/><stop offset=".8" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
        <linearGradient id="bCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdeaff"/><stop offset=".45" stop-color="#62b5f2"/><stop offset="1" stop-color="#2671bd"/></linearGradient>
        <linearGradient id="bWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d8ff" stop-opacity=".75"/><stop offset="1" stop-color="#3b80d4" stop-opacity=".88"/></linearGradient>
        <radialGradient id="bHalo"><stop offset="0" stop-color="#3a9be0" stop-opacity=".42"/><stop offset="1" stop-color="#3a9be0" stop-opacity="0"/></radialGradient>
        <clipPath id="bClip"><path d="${BODY}"/></clipPath>
      </defs>
      <ellipse cx="110" cy="180" rx="125" ry="130" fill="url(#bHalo)"/>
      <ellipse cx="110" cy="293" rx="72" ry="7" fill="#000" opacity=".35"/>
      <path d="${BODY}" fill="url(#bGlass)"/>
      <g clip-path="url(#bClip)">
        ${ml > 0 ? `<g transform="translate(0 ${wy})"><g class="wave"><path d="${wave}" fill="url(#bWater)"/></g><path d="M30 1 H190" stroke="#e6f4ff" stroke-opacity=".55" stroke-width="2"/></g>` : ''}
        <path d="M110 248c-7 9-11 15-11 20a11 11 0 0 0 22 0c0-5-4-11-11-20z" fill="#fff" fill-opacity=".38" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>
        <ellipse cx="105" cy="266" rx="2.5" ry="4" fill="#fff" opacity=".7"/>
      </g>
      ${marks}
      ${g < JAR ? `<line x1="34" x2="186" y1="${gy}" y2="${gy}" class="goal"/><rect x="36" y="${gy - 27}" width="76" height="22" rx="11" class="gpillbg"/><text x="74" y="${gy - 11.5}" text-anchor="middle" class="gtx">цель ${U.liters(g)} л</text>` : ''}
      <path d="${BODY}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4"/>
      <rect x="44" y="112" width="13" height="150" rx="6.5" fill="#fff" opacity=".26"/>
      <rect x="170" y="124" width="5" height="104" rx="2.5" fill="#fff" opacity=".18"/>
      <rect x="62" y="46" width="96" height="20" rx="7" fill="#2a6db3"/>
      <rect x="68" y="14" width="84" height="40" rx="13" fill="url(#bCap)"/>
      <g stroke="#fff" stroke-opacity=".28" stroke-width="2">${ribs}</g>
      <ellipse cx="110" cy="21" rx="32" ry="4" fill="#fff" opacity=".55"/>`;
  }

  function render() {
    const d = U.today(), ml = total(d), g = goal();
    $('wJar').innerHTML = bottleSVG(ml, g);
    $('wAmt').textContent = U.liters(ml);
    $('wGoalTx').textContent = ml >= g ? 'Цель выполнена!' : `До цели ${U.liters(g - ml)} л`;
    const week = [];
    for (let i = -6; i <= 0; i++) week.push(U.addDays(d, i));
    const max = Math.max(g, ...week.map(total));
    $('wWeek').innerHTML = week.map(k => {
      const v = total(k), dd = U.parse(k);
      return `<div class="wd${k === d ? ' now' : ''}"><span class="v">${v ? U.liters(v) : ''}</span><div class="col"><i style="height:${v / max * 100}%"></i></div><span class="l">${U.WD[dd.getDay()]}</span></div>`;
    }).join('');
  }

  function init() {
    document.querySelectorAll('#v-water [data-ml]').forEach(b => b.addEventListener('click', () => add(+b.dataset.ml)));
    $('wUndo').addEventListener('click', undo);
    U.sparkles($('wCard'), [[6, 10, 16], [44, 4, 10], [88, 30, 12], [60, 78, 14], [92, 72, 9], [4, 70, 10]]);
  }

  return { init, render, add, total, goal, JAR };
})();
