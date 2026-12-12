/* scenes.js — рисунки кабинетов (SVG 360×260): библиотека, лаборатория, кафешка, дом.
   Каждая сцена знает свои «места» (seats) — туда садятся твоя аватарка и аватарки друзей.
   Анимации (дождь, пар, пузырьки, огоньки) описаны в css/rooms.css. Днём и ночью сцены разные. */
window.Scenes = (() => {
  // одинаковый «случайный» узор каждый раз (чтобы книги не прыгали)
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const rg = (id, c, o = 1) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

  // ряд книг на полке
  function books(x1, x2, base, r, pal) {
    let s = '', x = x1;
    while (x < x2 - 6) {
      const w = 6 + Math.floor(r() * 6), h = 24 + Math.floor(r() * 12), c = pal[Math.floor(r() * pal.length)];
      if (x + w > x2) break;
      if (r() < 0.08) { x += 5; continue; }  // щель
      if (r() < 0.07 && x + h < x2) {        // лежащая стопка
        s += `<rect x="${x}" y="${base - 7}" width="${h - 4}" height="7" rx="1" fill="${c}"/><rect x="${x + 2}" y="${base - 13}" width="${h - 9}" height="6" rx="1" fill="${pal[(pal.indexOf(c) + 2) % pal.length]}"/>`;
        x += h; continue;
      }
      s += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="1" fill="${c}"/><rect x="${x}" y="${base - h + 4}" width="${w}" height="1.6" fill="rgba(255,236,200,.45)"/><rect x="${x}" y="${base - 7}" width="${w}" height="1.2" fill="rgba(255,236,200,.3)"/>`;
      x += w + 1;
    }
    return s;
  }
  // струйка пара
  const steam = (x, y, d = 0) => `<path class="steam" style="animation-delay:${d}s" d="M${x} ${y} q-3 -5 0 -9 t0 -9" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.6" stroke-linecap="round"/>`;
  // дождь за окном
  function rain(x1, x2, y1, n, r) {
    let s = '';
    for (let i = 0; i < n; i++) { const x = x1 + r() * (x2 - x1), y = y1 + r() * 40; s += `<line class="rain" style="animation-delay:${(-r() * 1.2).toFixed(2)}s;animation-duration:${(0.7 + r() * 0.5).toFixed(2)}s" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 2.5).toFixed(1)}" y2="${(y + 12).toFixed(1)}"/>`; }
    return s;
  }
  function stars(x1, x2, y1, y2, n, r) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle class="tw" style="animation-delay:${(-r() * 3).toFixed(2)}s" cx="${(x1 + r() * (x2 - x1)).toFixed(1)}" cy="${(y1 + r() * (y2 - y1)).toFixed(1)}" r="${(0.5 + r() * 0.8).toFixed(2)}" fill="#fff"/>`;
    return s;
  }

  /* ---------- Библиотека ---------- */
  function library(n, p) {
    const r = rng(7);
    const pal = n ? ['#7a2f30', '#2f5b44', '#273f60', '#a77d2c', '#5a2f50', '#cdb88f', '#3f2a22'] : ['#9b3a3a', '#3f7656', '#34557d', '#c9973a', '#764068', '#e8d6b0', '#5a3a2a'];
    const wood = n ? ['#4a2e1e', '#2b1a10'] : ['#8b5a39', '#68412a'];
    const shelf = (x, w) => `<rect x="${x}" y="14" width="${w}" height="190" rx="3" fill="url(#${p}wd)"/><rect x="${x + 5}" y="20" width="${w - 10}" height="180" fill="${n ? '#1d120b' : '#4d3020'}"/>`
      + [62, 106, 150, 194].map(y => books(x + 6, x + w - 5, y, r, pal) + `<rect x="${x + 3}" y="${y}" width="${w - 6}" height="5" fill="${wood[0]}"/>`).join('');
    return `<defs>${lg(p + 'w', n ? ['#3d2a1e', '#22160f'] : ['#dcc09d', '#b88f69'])}${lg(p + 'sky', n ? ['#0c1830', '#243a60'] : ['#9fb4c6', '#dde6eb'])}${lg(p + 'wd', wood, 1, 0)}${lg(p + 'fl', n ? ['#2c1b11', '#160d07'] : ['#9a6a45', '#704a30'])}${rg(p + 'lamp', '#ffd58a', n ? 0.75 : 0.45)}${rg(p + 'moon', '#fff3cf', 0.5)}
      <clipPath id="${p}win"><path d="M132 150V72a48 48 0 0 1 96 0v78z"/></clipPath></defs>
      <rect width="360" height="260" fill="url(#${p}w)"/>
      <rect y="0" width="360" height="10" fill="${wood[1]}"/>
      <g clip-path="url(#${p}win)"><rect x="120" y="20" width="120" height="140" fill="url(#${p}sky)"/>
        ${n ? `<circle cx="206" cy="56" r="26" fill="url(#${p}moon)"/><circle cx="206" cy="56" r="8" fill="#f8efd6"/>${stars(140, 225, 30, 100, 12, r)}` : `<ellipse cx="160" cy="60" rx="30" ry="9" fill="rgba(255,255,255,.55)"/><ellipse cx="208" cy="80" rx="24" ry="7" fill="rgba(255,255,255,.45)"/>`}
        <g class="rains" stroke="${n ? 'rgba(190,215,255,.5)' : 'rgba(90,120,150,.45)'}" stroke-width="1" stroke-linecap="round">${rain(132, 232, 10, 22, r)}</g></g>
      <path d="M132 150V72a48 48 0 0 1 96 0v78z" fill="none" stroke="${wood[0]}" stroke-width="6"/>
      <path d="M180 24v126M132 104h96" stroke="${wood[0]}" stroke-width="3.5"/>
      <rect x="124" y="148" width="112" height="8" rx="2" fill="${wood[0]}"/>
      ${shelf(6, 108)}${shelf(246, 108)}
      <path d="M262 14c4-10 14-12 18-4-6-2-10 2-12 6M280 12c6-8 16-6 16 2-6-3-11-1-14 3" fill="${n ? '#2f5b3e' : '#5d9a68'}"/>
      <rect y="204" width="360" height="56" fill="url(#${p}fl)"/>
      <path d="M0 222h360M0 242h360M60 204v18M170 222v20M280 204v18M110 242v18M240 242v18" stroke="rgba(0,0,0,.18)"/>
      <ellipse cx="180" cy="246" rx="150" ry="12" fill="${n ? '#4a1f22' : '#8f3b3e'}" opacity=".7"/>
      <ellipse class="flick" cx="180" cy="186" rx="120" ry="70" fill="url(#${p}lamp)"/>
      <rect x="28" y="196" width="304" height="8" rx="3" fill="${n ? '#6b4128' : '#a8744c'}"/>
      <rect x="38" y="204" width="284" height="30" fill="${n ? '#3e2516' : '#7a4f33'}"/>
      <path d="M48 234v18M312 234v18" stroke="${n ? '#3e2516' : '#7a4f33'}" stroke-width="7"/>
      <rect x="44" y="210" width="130" height="18" rx="2" fill="none" stroke="rgba(255,220,170,.18)"/><rect x="186" y="210" width="130" height="18" rx="2" fill="none" stroke="rgba(255,220,170,.18)"/>
      <ellipse cx="180" cy="196" rx="12" ry="3" fill="#c9a24a"/><rect x="178.5" y="174" width="3" height="22" fill="#b38b35"/>
      <path d="M158 176q22-22 44 0z" fill="#2f7d5b"/><path d="M162 174q18-15 36 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
      <ellipse cx="180" cy="177" rx="20" ry="2.5" fill="#ffe2a0" opacity=".9"/>
      <path d="M134 195l11-5 11 5 11-5v-2l-11 4-11-4-11 4z" fill="#f4ead6"/><path d="M134 195l11-5 11 5" fill="none" stroke="#c8b897" stroke-width=".8"/>
      <rect x="205" y="188" width="22" height="4" rx="1" fill="#34557d"/><rect x="207" y="184" width="18" height="4" rx="1" fill="#9b3a3a"/><rect x="204" y="192" width="24" height="4" rx="1" fill="#c9973a"/>
      <rect x="316" y="184" width="11" height="12" rx="2" fill="#e9dccb"/><path d="M327 187a3 3 0 0 1 0 6" fill="none" stroke="#e9dccb" stroke-width="2"/>${steam(321, 182)}${steam(324, 182, 1.4)}
      ${[0, 1, 2, 3, 4, 5].map(i => `<circle class="dust" style="animation-delay:${-i * 1.2}s" cx="${150 + i * 12}" cy="${150 + (i % 3) * 8}" r=".9" fill="#ffe9b8"/>`).join('')}`;
  }

  /* ---------- Лаборатория ---------- */
  function flask(x, y, c, s, n, d) {  // колба Эрленмейера, низ в (x, y)
    const k = s;
    return `<g>${n ? `<ellipse cx="${x}" cy="${y - 8 * k}" rx="${20 * k}" ry="${16 * k}" fill="${c}" fill-opacity=".22" class="flick"/>` : ''}
      <path d="M${x - 4 * k} ${y - 30 * k}h${8 * k}v${10 * k}l${12 * k} ${17 * k}q${2 * k} ${3 * k} ${-2 * k} ${3 * k}h${-28 * k}q${-4 * k} 0 ${-2 * k} ${-3 * k}l${12 * k} ${-17 * k}z" fill="rgba(255,255,255,${n ? 0.12 : 0.55})" stroke="rgba(255,255,255,.8)" stroke-width="1"/>
      <path d="M${x - 9 * k} ${y - 12 * k}h${18 * k}l${5 * k} ${9 * k}q${1 * k} ${3 * k} ${-2 * k} ${3 * k}h${-24 * k}q${-3 * k} 0 ${-2 * k} ${-3 * k}z" fill="${c}" opacity=".9"/>
      ${[0, 1, 2].map(i => `<circle class="bub" style="animation-delay:${d + i * 0.8}s" cx="${x - 3 * k + i * 3 * k}" cy="${y - 6 * k}" r="${1.2 * k}" fill="rgba(255,255,255,.85)"/>`).join('')}</g>`;
  }
  function roundFlask(x, y, c, n, d) {
    return `<g>${n ? `<circle cx="${x}" cy="${y - 11}" r="18" fill="${c}" fill-opacity=".22" class="flick"/>` : ''}<rect x="${x - 3}" y="${y - 36}" width="6" height="16" fill="rgba(255,255,255,${n ? 0.12 : 0.5})" stroke="rgba(255,255,255,.8)" stroke-width="1"/>
      <circle cx="${x}" cy="${y - 11}" r="11" fill="rgba(255,255,255,${n ? 0.12 : 0.5})" stroke="rgba(255,255,255,.8)" stroke-width="1"/>
      <path d="M${x - 10.5} ${y - 9}a10.5 10.5 0 0 0 21 0z" fill="${c}"/>${[0, 1].map(i => `<circle class="bub" style="animation-delay:${d + i}s" cx="${x - 2 + i * 4}" cy="${y - 6}" r="1.2" fill="rgba(255,255,255,.85)"/>`).join('')}</g>`;
  }
  function lab(n, p) {
    const C = n ? ['#38e1d8', '#b07cff', '#ff6fb5', '#a3e635', '#ffd166'] : ['#19b3aa', '#8b5cf6', '#ec4899', '#65a30d', '#f59e0b'];
    const ink = n ? '#7df3ec' : '#2563eb', ink2 = n ? '#f0abfc' : '#db2777';
    let tubes = '';
    for (let i = 0; i < 5; i++) { const x = 270 + i * 13, c = C[i]; tubes += `<rect x="${x}" y="88" width="7" height="30" rx="3.5" fill="rgba(255,255,255,${n ? 0.12 : 0.5})" stroke="rgba(255,255,255,.8)" stroke-width=".8"/><rect x="${x + 0.8}" y="${100 + (i % 3) * 3}" width="5.4" height="${17 - (i % 3) * 3}" rx="2.7" fill="${c}"/>${n ? `<circle cx="${x + 3.5}" cy="108" r="9" fill="${c}" opacity=".22"/>` : ''}`; }
    const cells = []; for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 9; c2++) if (!(r2 === 0 && c2 > 0 && c2 < 8) && !(r2 < 3 && c2 > 1 && c2 < 6)) cells.push(`<rect x="${263 + c2 * 9.4}" y="${32 + r2 * 8.4}" width="8" height="7" rx="1" fill="${C[(r2 + c2) % 5]}" opacity="${n ? 0.75 : 0.6}"/>`);
    return `<defs>${lg(p + 'w', n ? ['#10222b', '#0a151b'] : ['#ecf5f6', '#d2e5ea'])}${rg(p + 'ceil', n ? '#7df3ec' : '#ffffff', n ? 0.35 : 0.8)}${lg(p + 'fl', n ? ['#16303b', '#0b1a21'] : ['#cfe0e4', '#b9cfd5'])}${lg(p + 'fire', ['#bfe8ff', '#3b82f6'])}
      <pattern id="${p}tile" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="${n ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.75)'}" stroke-width="1"/></pattern></defs>
      <rect width="360" height="260" fill="url(#${p}w)"/><rect width="360" height="190" fill="url(#${p}tile)"/>
      <ellipse class="flick" cx="180" cy="20" rx="140" ry="60" fill="url(#${p}ceil)"/>
      <rect x="120" y="4" width="120" height="7" rx="3" fill="${n ? '#bff8f5' : '#ffffff'}"/>
      <rect x="110" y="28" width="140" height="86" rx="6" fill="${n ? '#18323d' : '#fbfefe'}" stroke="${n ? '#3d5f6b' : '#a9c0c7'}" stroke-width="3"/>
      <text x="124" y="54" font-family="Onest, sans-serif" font-size="15" font-style="italic" font-weight="600" fill="${ink}">E = mc²</text>
      <text x="124" y="78" font-family="Onest, sans-serif" font-size="12" fill="${ink2}">2H₂ + O₂ → 2H₂O</text>
      <text x="124" y="100" font-family="Onest, sans-serif" font-size="11" fill="${ink}">pH = 7</text>
      <g fill="none" stroke="${ink}" stroke-width="1.6"><path d="M213 40l12 7v14l-12 7-12-7V47z"/><circle cx="213" cy="54" r="6"/></g>
      <path d="M168 104q14-22 26-10t24-14" fill="none" stroke="${ink2}" stroke-width="1.6"/><path d="M166 106h66M166 106V84" stroke="${n ? '#5b7c88' : '#9fb3ba'}" stroke-width="1"/>
      <rect x="258" y="26" width="94" height="52" rx="4" fill="${n ? '#13262e' : '#ffffff'}" stroke="${n ? '#3d5f6b' : '#c3d4d9'}"/>${cells.join('')}
      <rect x="8" y="70" width="94" height="5" rx="2" fill="${n ? '#3d5f6b' : '#9fb3ba'}"/><rect x="8" y="128" width="94" height="5" rx="2" fill="${n ? '#3d5f6b' : '#9fb3ba'}"/>
      ${flask(28, 70, C[0], 0.9, n, 0)}${roundFlask(58, 70, C[1], n, 0.6)}${flask(86, 70, C[2], 0.7, n, 1.1)}
      ${roundFlask(26, 128, C[3], n, 0.3)}${flask(56, 128, C[4], 0.85, n, 0.9)}<rect x="74" y="108" width="20" height="20" rx="3" fill="${n ? '#2a4752' : '#c9dade'}"/><rect x="77" y="104" width="14" height="5" rx="2" fill="${n ? '#5b7c88' : '#8ea6ad'}"/>
      <rect x="262" y="118" width="80" height="5" rx="2" fill="${n ? '#3d5f6b' : '#9fb3ba'}"/><rect x="266" y="110" width="72" height="9" rx="2" fill="${n ? '#2a4752' : '#b7cbd0'}"/>${tubes}
      <rect y="186" width="360" height="10" fill="${n ? '#1f2c33' : '#2d3d45'}"/>
      <rect y="196" width="360" height="64" fill="url(#${p}fl)"/>
      <path d="M0 228h360M90 196v64M180 196v64M270 196v64" stroke="${n ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)'}"/>
      ${[45, 135, 225, 315].map(x => `<rect x="${x - 10}" y="210" width="20" height="3" rx="1.5" fill="${n ? '#5b7c88' : '#8ea6ad'}"/>`).join('')}
      <path d="M172 186v-8h16v8" fill="${n ? '#5b7c88' : '#7b9399'}"/><rect x="177" y="166" width="6" height="12" fill="${n ? '#7b9aa4' : '#9fb3ba'}"/>
      <path class="flame" d="M180 166c-5-6-3-12 0-17 3 5 5 11 0 17z" fill="url(#${p}fire)"/>
      <path d="M164 148h32M168 148l-4 30M192 148l4 30" stroke="${n ? '#7b9aa4' : '#6b8389'}" stroke-width="1.6"/>
      <path d="M168 128h24v16a4 4 0 0 1-4 4h-16a4 4 0 0 1-4-4z" fill="rgba(255,255,255,${n ? 0.12 : 0.55})" stroke="rgba(255,255,255,.85)"/><rect x="169" y="134" width="22" height="13" rx="3" fill="${C[1]}" opacity=".85"/>
      ${[0, 1, 2, 3].map(i => `<circle class="bub" style="animation-delay:${i * 0.5}s" cx="${172 + i * 5}" cy="140" r="1.3" fill="#fff"/>`).join('')}
      <g fill="${n ? '#a8c3cb' : '#34474e'}"><rect x="330" y="182" width="22" height="4" rx="2"/><rect x="338" y="152" width="5" height="30" rx="2"/><path d="M332 146l14-10 4 5-14 10z"/><rect x="346" y="134" width="5" height="8" rx="1" transform="rotate(-35 348 138)"/><rect x="332" y="170" width="16" height="3" rx="1"/></g>
      ${flask(22, 186, C[2], 0.75, n, 0.4)}`;
  }

  /* ---------- Кафешка ---------- */
  function cafe(n, p) {
    const r = rng(11);
    const pink = n ? '#8f3e5c' : '#e99ab0', cream = n ? '#e9d9de' : '#ffffff';
    let awn = '';
    for (let i = 0; i < 10; i++) awn += `<path d="M${112 + i * 13.6} 16h13.6v14a6.8 6.8 0 0 1-13.6 0z" fill="${i % 2 ? cream : pink}"/>`;
    let bokeh = '';
    if (n) for (let i = 0; i < 14; i++) bokeh += `<circle class="tw" style="animation-delay:${(-r() * 3).toFixed(2)}s" cx="${(124 + r() * 112).toFixed(1)}" cy="${(60 + r() * 60).toFixed(1)}" r="${(1.5 + r() * 3.5).toFixed(1)}" fill="${['#ffd27a', '#ff9fb3', '#ffe9a8', '#9fd8ff'][i % 4]}" fill-opacity=".45"/>`;
    const lamp = (x, len, d) => `<g class="sway" style="animation-delay:${d}s"><line x1="${x}" y1="0" x2="${x}" y2="${len}" stroke="${n ? '#5a3b2c' : '#6b4a3a'}" stroke-width="1.2"/><path d="M${x - 13} ${len + 12}q13-20 26 0z" fill="${n ? '#d8a24a' : '#c9973a'}"/><ellipse cx="${x}" cy="${len + 12}" rx="13" ry="2" fill="#ffe2a0"/><circle cx="${x}" cy="${len + 13}" r="4" fill="#fff3c4"/></g>`;
    const table = (x) => `<ellipse cx="${x}" cy="198" rx="58" ry="8" fill="${n ? '#6b4128' : '#b07b52'}"/><ellipse cx="${x}" cy="196" rx="58" ry="7" fill="${n ? '#8a5636' : '#c99568'}"/><rect x="${x - 3}" y="203" width="6" height="40" fill="${n ? '#3e2516' : '#6b4a3a'}"/><ellipse cx="${x}" cy="244" rx="20" ry="4" fill="${n ? '#3e2516' : '#6b4a3a'}"/>`;
    const cup = (x, d) => `<path d="M${x - 6} 184h12l-1.5 9a2 2 0 0 1-2 1.6h-5a2 2 0 0 1-2-1.6z" fill="${cream}"/><path d="M${x + 6} 186a3 3 0 0 1 0 5" fill="none" stroke="${cream}" stroke-width="1.6"/><ellipse cx="${x}" cy="194.8" rx="9" ry="1.8" fill="${cream}" opacity=".8"/><ellipse cx="${x}" cy="184.4" rx="5.4" ry="1" fill="#a8693f"/>${steam(x - 1, 181, d)}`;
    return `<defs>${lg(p + 'w', n ? ['#2c1a21', '#1a0f14'] : ['#f8e6dd', '#efcdbf'])}${lg(p + 'sky', n ? ['#12162e', '#2a2140'] : ['#cfe3f1', '#f6e7e9'])}${rg(p + 'gl', '#ffd58a', n ? 0.6 : 0.35)}
      <pattern id="${p}ck" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="${n ? '#2b1c22' : '#f3e4db'}"/><rect width="12" height="12" fill="${n ? '#20141a' : '#e6cbbd'}"/><rect x="12" y="12" width="12" height="12" fill="${n ? '#20141a' : '#e6cbbd'}"/></pattern></defs>
      <rect width="360" height="260" fill="url(#${p}w)"/>
      <rect y="140" width="360" height="66" fill="${n ? '#4a2232' : '#e7b1bf'}"/>${[30, 80, 280, 330].map(x => `<rect x="${x - 20}" y="148" width="40" height="50" rx="3" fill="none" stroke="rgba(255,255,255,${n ? 0.08 : 0.45})" stroke-width="1.5"/>`).join('')}
      <rect x="0" y="138" width="360" height="4" fill="${n ? '#6a3047' : '#d48ea2'}"/>
      <rect x="116" y="30" width="128" height="96" rx="6" fill="url(#${p}sky)"/>
      ${n ? bokeh + stars(124, 236, 36, 60, 6, r) : `<circle cx="140" cy="112" r="18" fill="#9cc49a" opacity=".7"/><circle cx="160" cy="118" r="14" fill="#86b384" opacity=".7"/><circle cx="222" cy="114" r="16" fill="#9cc49a" opacity=".7"/><ellipse cx="196" cy="52" rx="20" ry="6" fill="#fff" opacity=".8"/>`}
      <path d="M180 30v96M116 78h128" stroke="${n ? '#4a2a36' : '#fff'}" stroke-width="3"/><rect x="116" y="30" width="128" height="96" rx="6" fill="none" stroke="${n ? '#4a2a36' : '#fff'}" stroke-width="5"/>
      ${awn}<rect x="110" y="12" width="140" height="5" rx="2" fill="${n ? '#5a2a3e' : '#c4627e'}"/>
      <path d="M176 66c-4-5 1-10 4-5 3-5 8 0 4 5l-4 4z" fill="${pink}" opacity=".8"/>
      <rect x="14" y="30" width="70" height="86" rx="4" fill="#2a2a2c" stroke="${n ? '#6b4128' : '#a8744c'}" stroke-width="4"/>
      <g font-family="Onest, sans-serif" fill="#f5f0ea"><text x="49" y="48" font-size="10" font-weight="700" text-anchor="middle">МЕНЮ</text><text x="22" y="64" font-size="8">латте</text><text x="22" y="77" font-size="8">какао</text><text x="22" y="90" font-size="8">матча</text><text x="22" y="103" font-size="8">круассан</text></g>
      <g fill="#f5a3bd"><circle cx="74" cy="61" r="2"/><circle cx="74" cy="74" r="2"/><circle cx="74" cy="87" r="2"/><circle cx="74" cy="100" r="2"/></g>
      <rect x="272" y="66" width="78" height="4" rx="2" fill="${n ? '#6b4128' : '#a8744c'}"/><rect x="272" y="110" width="78" height="4" rx="2" fill="${n ? '#6b4128' : '#a8744c'}"/>
      ${[278, 293, 306].map((x, i) => `<path d="M${x} 56h11l-1 10h-9z" fill="${[cream, pink, '#f3d27a'][i]}"/>`).join('')}<rect x="318" y="48" width="12" height="18" rx="3" fill="rgba(255,255,255,.5)" stroke="rgba(255,255,255,.8)"/><rect x="319" y="56" width="10" height="9" rx="2" fill="#a8693f"/>
      <rect x="334" y="52" width="10" height="14" rx="2" fill="${n ? '#5a3a2a' : '#c99568'}"/><path d="M339 52c-8-10-2-16 0-10 2-6 8 0 0 10" fill="${n ? '#2f5b3e' : '#6aa876'}"/>
      ${[282, 298, 314, 330].map((x, i) => `<rect x="${x - 6}" y="${96 - i % 2 * 4}" width="12" height="${14 + i % 2 * 4}" rx="3" fill="${['#f3d27a', cream, pink, '#c9e4c5'][i]}" opacity=".9"/>`).join('')}
      <path d="M344 0c-2 20 6 30 2 50M336 0c4 14-4 24 0 40" stroke="${n ? '#2f5b3e' : '#6aa876'}" stroke-width="2" fill="none"/><g fill="${n ? '#3d7350' : '#82c08e'}"><ellipse cx="346" cy="22" rx="5" ry="3"/><ellipse cx="340" cy="34" rx="5" ry="3"/><ellipse cx="347" cy="44" rx="5" ry="3"/><ellipse cx="337" cy="14" rx="5" ry="3"/></g>
      ${lamp(100, 58, 0)}${lamp(180, 0, 0.8)}${lamp(258, 58, 1.6)}
      <ellipse class="flick" cx="100" cy="86" rx="56" ry="40" fill="url(#${p}gl)"/><ellipse class="flick" cx="258" cy="86" rx="56" ry="40" fill="url(#${p}gl)"/>
      <rect x="140" y="146" width="80" height="44" rx="4" fill="${n ? '#6a3047' : '#d48ea2'}"/><rect x="136" y="142" width="88" height="6" rx="2" fill="${n ? '#8a5636' : '#c99568'}"/>
      <rect x="150" y="120" width="26" height="22" rx="3" fill="${n ? '#b9b2b6' : '#d9d4d6'}"/><rect x="154" y="124" width="18" height="6" rx="1" fill="#2a2a2c"/><rect x="160" y="132" width="5" height="6" fill="#555"/>
      <path d="M190 142a14 12 0 0 1 28 0z" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.8)"/><path d="M196 142h16v-5a2 2 0 0 0-2-2h-12a2 2 0 0 0-2 2z" fill="${pink}"/><circle cx="204" cy="133" r="2" fill="#d33"/>
      <rect y="206" width="360" height="54" fill="url(#${p}ck)"/>
      ${table(88)}${table(272)}
      ${cup(70, 0)}${cup(254, 0.9)}
      <path d="M104 192c2-6 14-6 16 0-4-2-12-2-16 0z" fill="#e0a85c"/><path d="M106 192c3-3 9-3 12 0" fill="none" stroke="#b9783a"/>
      <rect x="286" y="184" width="6" height="10" rx="2" fill="rgba(255,255,255,.55)"/><path d="M289 184c0-6-4-8-4-12M289 184c0-5 4-6 4-10" stroke="#6aa876" fill="none"/><circle cx="285" cy="171" r="3" fill="${pink}"/><circle cx="293" cy="173" r="3" fill="#f3d27a"/>`;
  }

  /* ---------- Дом ---------- */
  function home(n, p) {
    const r = rng(23);
    let bulbs = '';
    for (let i = 1; i < 16; i++) {
      const t = i / 16, x = 360 * t, y = (1 - t) * (1 - t) * 10 + 2 * (1 - t) * t * 46 + t * t * 10;
      const c = ['#ffd27a', '#ff9fb3', '#ffe9a8', '#ffb38a'][i % 4];
      bulbs += `<g class="tw" style="animation-delay:${(-r() * 2.5).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="${n ? 6 : 4.5}" fill="${c}" fill-opacity="${n ? 0.3 : 0.25}"/><circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="2.4" fill="${c}"/></g>`;
    }
    const peach = n ? '#7a3f4f' : '#f4b6c2';
    return `<defs>${lg(p + 'w', n ? ['#2b1d18', '#1b120e'] : ['#f8e8d8', '#efd3ba'])}${lg(p + 'sky', n ? ['#0e1733', '#2b2a55'] : ['#bfe0f5', '#fbe9e1'])}${lg(p + 'fl', n ? ['#3a2417', '#20130b'] : ['#c89468', '#a87449'])}${rg(p + 'lp', '#ffd58a', n ? 0.7 : 0.35)}${rg(p + 'sc', '#a5d8ff', n ? 0.55 : 0.2)}${rg(p + 'moon', '#fff3cf', 0.5)}</defs>
      <rect width="360" height="260" fill="url(#${p}w)"/>
      <path d="M0 10Q180 82 360 10" fill="none" stroke="${n ? '#5a4030' : '#8a6a52'}" stroke-width="1"/>${bulbs}
      <rect x="192" y="40" width="110" height="92" rx="4" fill="url(#${p}sky)"/>
      ${n ? `<circle cx="276" cy="66" r="24" fill="url(#${p}moon)"/><circle cx="276" cy="66" r="9" fill="#f8efd6"/><circle cx="280" cy="63" r="8" fill="#2b2a55" opacity=".9"/>${stars(198, 296, 46, 120, 14, r)}` : `<ellipse cx="226" cy="70" rx="18" ry="7" fill="#fff"/><ellipse cx="240" cy="66" rx="12" ry="7" fill="#fff"/><ellipse cx="278" cy="96" rx="14" ry="5" fill="#fff" opacity=".8"/><circle cx="282" cy="56" r="9" fill="#ffe08a"/>`}
      <path d="M247 40v92M192 86h110" stroke="${n ? '#4a3a30' : '#fff'}" stroke-width="3"/><rect x="192" y="40" width="110" height="92" rx="4" fill="none" stroke="${n ? '#4a3a30' : '#fff'}" stroke-width="5"/>
      <path d="M184 34h126" stroke="${n ? '#6b4a36' : '#a8744c'}" stroke-width="3" stroke-linecap="round"/>
      <path d="M186 34c4 40 2 70 10 104h-16c-4-40-2-70 6-104z" fill="${peach}"/><path d="M308 34c-4 40-2 70-10 104h16c4-40 2-70-6-104z" fill="${peach}"/>
      <rect x="186" y="132" width="122" height="6" rx="2" fill="${n ? '#4a3a30' : '#fff'}"/><path d="M200 132c0-8 8-8 8 0zM212 132c-2-10 6-14 10-6 2-6 10-2 6 6z" fill="${n ? '#3d7350' : '#7cb88a'}"/>
      <rect x="18" y="38" width="44" height="34" rx="3" fill="${n ? '#4a3a30' : '#fff'}"/><rect x="22" y="42" width="36" height="26" fill="${n ? '#2c4a5e' : '#bfe0f5'}"/><path d="M22 68l12-14 8 8 6-6 10 12z" fill="${n ? '#3d7350' : '#7cb88a'}"/>
      <rect x="72" y="50" width="30" height="36" rx="3" fill="${n ? '#4a3a30' : '#fff'}"/><rect x="76" y="54" width="22" height="28" fill="${peach}"/><path d="M87 74c-6-5-3-11 0-7 3-4 6 2 0 7z" fill="#fff"/>
      <rect x="114" y="62" width="64" height="4" rx="2" fill="${n ? '#6b4a36' : '#a8744c'}"/><rect x="118" y="44" width="8" height="18" rx="1" fill="#e99ab0"/><rect x="127" y="48" width="7" height="14" rx="1" fill="#9fc6e8"/><rect x="135" y="46" width="8" height="16" rx="1" fill="#f3d27a"/><rect x="152" y="52" width="12" height="10" rx="3" fill="${n ? '#8a6a52' : '#c99568'}"/><path d="M158 52c-8-10-2-16 0-10 2-6 8 0 0 10" fill="${n ? '#3d7350' : '#7cb88a'}"/>
      <rect y="210" width="360" height="50" fill="url(#${p}fl)"/><path d="M0 230h360M0 248h360" stroke="rgba(0,0,0,.14)"/>
      <ellipse cx="120" cy="236" rx="110" ry="14" fill="${n ? '#5a3044' : '#f6c7d2'}" opacity=".85"/>
      <rect x="14" y="132" width="168" height="44" rx="16" fill="${n ? '#6a4a5a' : '#f2cfc4'}"/>
      <rect x="8" y="168" width="180" height="34" rx="12" fill="${n ? '#5a3c4c' : '#e9b9ad'}"/>
      <rect x="4" y="150" width="22" height="52" rx="10" fill="${n ? '#6a4a5a' : '#f2cfc4'}"/><rect x="170" y="150" width="22" height="52" rx="10" fill="${n ? '#6a4a5a' : '#f2cfc4'}"/>
      <path d="M16 202v10M180 202v10" stroke="${n ? '#3a2417' : '#8a5a39'}" stroke-width="5" stroke-linecap="round"/>
      <path d="M120 150c20-4 46-2 56 6l-6 30c-16-6-34-8-52-4z" fill="${peach}" opacity=".95"/><path d="M124 160c14-3 30-2 42 4M122 172c14-3 30-2 44 4" stroke="rgba(255,255,255,.4)" fill="none"/>
      <rect x="30" y="144" width="26" height="22" rx="8" fill="#fff" opacity=".9" transform="rotate(-8 43 155)"/><rect x="146" y="142" width="22" height="20" rx="7" fill="${n ? '#e9b44c' : '#ffd27a'}" transform="rotate(10 157 152)"/>
      <rect x="196" y="186" width="156" height="7" rx="2" fill="${n ? '#6b4128' : '#c99568'}"/><path d="M204 193v24M344 193v24" stroke="${n ? '#4a2e1e' : '#a8744c'}" stroke-width="5"/>
      <ellipse class="flick" cx="214" cy="176" rx="50" ry="36" fill="url(#${p}lp)"/>
      <path d="M210 186v-26l10-8" stroke="${n ? '#d8a24a' : '#b38b35'}" stroke-width="2.5" fill="none"/><path d="M212 146l16 4-5 10-14-6z" fill="${n ? '#e99ab0' : '#f4a6b8'}"/><ellipse cx="210" cy="186" rx="8" ry="2" fill="${n ? '#d8a24a' : '#b38b35'}"/>
      <ellipse class="flick" cx="330" cy="172" rx="36" ry="24" fill="url(#${p}sc)"/>
      <path d="M316 186l4-24h26l-2 24z" fill="${n ? '#9aa3ad' : '#c9cfd6'}"/><path d="M319 182l3.5-17h20l-1.5 17z" fill="${n ? '#bfe3ff' : '#e8f4ff'}"/><rect x="310" y="185" width="40" height="3" rx="1.5" fill="${n ? '#9aa3ad' : '#c9cfd6'}"/>
      <rect x="292" y="176" width="10" height="11" rx="2" fill="#fff"/><path d="M302 179a3 3 0 0 1 0 5" fill="none" stroke="#fff" stroke-width="1.8"/>${steam(296, 173)}${steam(299, 173, 1.3)}
      <rect x="160" y="196" width="10" height="12" rx="1" fill="#fff3e0"/><path class="flame" d="M165 195c-3-3-2-7 0-9 2 2 3 6 0 9z" fill="#ffb347"/><circle class="flick" cx="165" cy="190" r="10" fill="#ffd58a" fill-opacity="${n ? 0.3 : 0.12}"/>`;
  }

  const DRAW = { library, lab, cafe, home };
  // места: [x, y] центров аватарок (за столом / на диване)
  const SEATS = {
    library: [[62, 178], [112, 178], [248, 178], [298, 178]],
    lab: [[62, 168], [112, 168], [248, 168], [298, 168]],
    cafe: [[52, 172], [124, 172], [236, 172], [308, 172]],
    home: [[52, 150], [100, 150], [250, 168], [292, 168]]
  };
  // nid — префикс, чтобы у каждой картинки на странице были свои градиенты
  function svg(id, night, nid, cls) {
    return `<svg class="rm-svg${cls ? ' ' + cls : ''}" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(DRAW[id] || home)(night, nid + id)}</svg>`;
  }
  return { svg, SEATS };
})();
