/* mood.js — настроение: выбираешь смайлик, и в стеклянную банку месяца падает сердечко его цвета */
window.Mood = (() => {
  const $ = U.$;
  const M = [
    { v: 5, n: 'Супер', c: '#ffc93c' },
    { v: 4, n: 'Хорошо', c: '#6fd6a0' },
    { v: 3, n: 'Нормально', s: 'Норм', c: '#7cc0ff' },
    { v: 2, n: 'Грустно', c: '#b5a3ff' },
    { v: 1, n: 'Плохо', c: '#ff8aa1' }
  ];
  const byV = v => M.find(x => x.v === v) || M[2];
  let month = U.today().slice(0, 7);

  // данные: { 'ГГГГ-ММ-ДД': [ { m: 1..5, n: 'заметка', t: '18:40' } ] }
  const data = () => Store.get('mood', {});
  const entries = day => data()[day] || [];

  // смайлик (SVG): цвет и рот зависят от настроения
  function face(v, px) {
    const m = byV(v);
    const mouth = { 5: 'M-9 3 Q0 14 9 3', 4: 'M-7 5 Q0 11 7 5', 3: 'M-7 7 H7', 2: 'M-7 9 Q0 4 7 9', 1: 'M-8 10 Q0 1 8 10' }[m.v];
    const cheeks = m.v >= 4 ? '<ellipse cx="-10.5" cy="4" rx="3.3" ry="2" fill="#ff6f91" opacity=".45"/><ellipse cx="10.5" cy="4" rx="3.3" ry="2" fill="#ff6f91" opacity=".45"/>' : '';
    const brows = m.v === 1 ? '<path d="M-10 -10 l5 2 M10 -10 l-5 2" stroke="#2a2238" stroke-width="2" stroke-linecap="round"/>' : '';
    return `<svg viewBox="-20 -20 40 40" width="${px}" height="${px}" aria-hidden="true"><circle r="18" fill="${m.c}"/><ellipse cx="-6" cy="-10" rx="7" ry="4" fill="#fff" opacity=".35"/>${cheeks}${brows}<circle cx="-6" cy="-3.5" r="2.4" fill="#2a2238"/><circle cx="6" cy="-3.5" r="2.4" fill="#2a2238"/><path d="${mouth}" fill="none" stroke="#2a2238" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }

  function add(v, note) {
    const d = U.today();
    Store.set('mood', { ...data(), [d]: [...entries(d), { m: v, n: note || '', t: U.nowTime() }] });
    U.toast(`${byV(v).n} — сердечко в банке`);
  }
  function del(day, i) {
    const a = [...entries(day)], [e] = a.splice(i, 1);
    Store.set('mood', { ...data(), [day]: a });
    U.toast('Запись удалена', () => { const b = [...entries(day)]; b.splice(i, 0, e); Store.set('mood', { ...data(), [day]: b }); });
  }

  function monthEntries(ym) {
    const out = [];
    for (const [k, a] of Object.entries(data())) if (k.startsWith(ym)) a.forEach((e, i) => out.push({ d: k, i, ...e }));
    return out.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || '') < (b.t || '') ? -1 : 1);
  }

  // цвета для объёмного сердечка: светлее сверху, темнее по краю
  const shade = (hex, to, k) => {
    const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), b = to === 'w' ? [255, 255, 255] : [40, 10, 30];
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  const HEART = 'M0 .36C-.1 .27-.52 .02-.52-.26C-.52-.52-.27-.62 0-.4C.27-.62.52-.52.52-.26C.52 .02.1 .27 0 .36Z';

  // банка с сердечками: крышка с сердцем, стекло с бликами, этикетка, искорки
  function jarSVG(list, ym) {
    const X0 = 48, X1 = 212, BOT = 258, TOP = 104;
    const layout = r => {
      const pos = [];
      for (let row = 0; ; row++) {
        const y = BOT - r - row * r * 1.62;
        if (y < TOP + r * 0.6) break;
        const off = row % 2 ? r : 0, n = Math.floor((X1 - X0 - off) / (2 * r));
        for (let c = 0; c < n; c++) pos.push([X0 + off + r + c * 2 * r, y]);
      }
      return pos;
    };
    let r = 17, pos = layout(r);
    while (r > 5 && pos.length < list.length) { r -= 0.5; pos = layout(r); }
    const hearts = list.map((e, i) => {
      const [x, y] = pos[i] || pos[pos.length - 1], rot = ((i * 47) % 50) - 25;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot}) scale(${(r * 2.15).toFixed(1)})"><path d="${HEART}" fill="url(#hg${e.m})"/><ellipse cx="-.24" cy="-.3" rx=".11" ry=".065" fill="#fff" opacity=".75" transform="rotate(-30 -.24 -.3)"/></g>`;
    }).join('');
    const grads = M.map(m => `<radialGradient id="hg${m.v}" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="${shade(m.c, 'w', 0.55)}"/><stop offset=".55" stop-color="${m.c}"/><stop offset="1" stop-color="${shade(m.c, 'd', 0.3)}"/></radialGradient>`).join('');
    const [y, mm] = ym.split('-').map(Number);
    const label = list.length
      ? `<text x="130" y="176" text-anchor="middle" class="lb1">${U.MN[mm - 1]}</text><text x="130" y="198" text-anchor="middle" class="lb2">${list.length} ${U.plural(list.length, ['сердечко', 'сердечка', 'сердечек'])}</text>`
      : `<text x="130" y="180" text-anchor="middle" class="lb1">Пока пусто</text><path d="M130 204c-1-1-9-6-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 5-8 10-9 11z" fill="none" stroke="#6b2142" stroke-width="2"/>`;
    const STAR = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-12C1-4 4-1 12 0 4 1 1 4 0 12-1 4-4 1-12 0-4-1-1-4 0-12z" class="jstar"/>`;
    return `<defs>${grads}
        <linearGradient id="jGlass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset=".8" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
        <linearGradient id="jLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc2d8"/><stop offset=".5" stop-color="#f07aa3"/><stop offset="1" stop-color="#c94a7a"/></linearGradient>
        <radialGradient id="jKnob" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffd3e4"/><stop offset=".6" stop-color="#f27aa6"/><stop offset="1" stop-color="#b8436f"/></radialGradient>
        <radialGradient id="jHalo"><stop offset="0" stop-color="#ec6a8c" stop-opacity=".4"/><stop offset="1" stop-color="#ec6a8c" stop-opacity="0"/></radialGradient>
        <clipPath id="jClip"><rect x="40" y="92" width="180" height="172" rx="46"/></clipPath>
      </defs>
      <ellipse cx="130" cy="180" rx="135" ry="130" fill="url(#jHalo)"/>
      <ellipse cx="130" cy="270" rx="80" ry="7" fill="#000" opacity=".35"/>
      <rect x="62" y="76" width="136" height="22" rx="8" fill="url(#jGlass)" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>
      <rect x="40" y="92" width="180" height="172" rx="46" fill="url(#jGlass)"/>
      <g clip-path="url(#jClip)">${hearts}</g>
      <rect x="66" y="150" width="128" height="62" rx="16" class="jlabel"/>
      ${label}
      <rect x="40" y="92" width="180" height="172" rx="46" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.4"/>
      <rect x="52" y="110" width="12" height="130" rx="6" fill="#fff" opacity=".24"/>
      <rect x="203" y="122" width="5" height="92" rx="2.5" fill="#fff" opacity=".16"/>
      <rect x="54" y="58" width="152" height="22" rx="9" fill="#b8436f"/>
      <rect x="60" y="34" width="140" height="32" rx="13" fill="url(#jLid)"/>
      <ellipse cx="130" cy="40" rx="54" ry="4" fill="#fff" opacity=".5"/>
      <g transform="translate(130 22) scale(34)"><path d="${HEART}" fill="url(#jKnob)"/><ellipse cx="-.22" cy="-.3" rx=".12" ry=".07" fill="#fff" opacity=".7"/></g>
      ${STAR(30, 130, 0.9)}${STAR(232, 96, 0.6)}${STAR(240, 236, 0.75)}${STAR(22, 238, 0.5)}
      <g class="jmotion"><path d="M38 70l10 9M30 84l12 4"/><path d="M226 150l-10 6M232 164l-12 2"/></g>`;
  }

  function render() {
    const [y, mm] = month.split('-').map(Number);
    $('mTitle').textContent = `${U.MN[mm - 1]} ${y}`;
    const list = monthEntries(month);
    $('mJar').innerHTML = jarSVG(list, month);
    $('mLeg').innerHTML = M.map(m => `<span class="lg"><i style="background:${m.c}"></i>${m.n} <b>${list.filter(e => e.m === m.v).length}</b></span>`).join('');
    const today = entries(U.today()), last = today.length ? today[today.length - 1].m : 0;
    $('mFaces').querySelectorAll('[data-mood]').forEach(b => { const on = +b.dataset.mood === last; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const recent = list.slice(-15).reverse();
    $('mLog').innerHTML = recent.length
      ? recent.map(e => {
          const d = U.parse(e.d);
          return `<li>${face(e.m, 38)}<div><b>${byV(e.m).n}</b><small>${d.getDate()} ${U.MG[d.getMonth()]}${e.t ? ', ' + U.esc(e.t) : ''}</small>${e.n ? `<p>${U.esc(e.n)}</p>` : ''}</div><button type="button" class="x" data-mdel="${e.d}|${e.i}" aria-label="Удалить запись">×</button></li>`;
        }).join('')
      : '<li class="empty">Нажми на смайлик — и в банке появится первое сердечко.</li>';
  }

  function init() {
    $('mFaces').innerHTML = M.map(m => `<button type="button" class="mchip" data-mood="${m.v}" style="--mc:${m.c}" aria-label="${m.n}">${face(m.v, 34)}<span>${m.s || m.n}</span></button>`).join('');
    $('mFaces').addEventListener('click', e => {
      const b = e.target.closest('[data-mood]'); if (!b) return;
      add(+b.dataset.mood, $('mNote').value.trim());
      $('mNote').value = '';
      month = U.today().slice(0, 7);
    });
    U.sparkles($('mCard'), [[5, 30, 12], [92, 22, 10], [8, 62, 9], [90, 58, 13]]);
    $('mLog').addEventListener('click', e => {
      const b = e.target.closest('[data-mdel]'); if (!b) return;
      const [d, i] = b.dataset.mdel.split('|');
      del(d, +i);
    });
    const shift = n => { const [y, m] = month.split('-').map(Number); month = U.key(new Date(y, m - 1 + n, 1)).slice(0, 7); render(); };
    $('mPrev').addEventListener('click', () => shift(-1));
    $('mNext').addEventListener('click', () => shift(1));
  }

  return { init, render, face, add, entries, monthEntries, byV, M };
})();
