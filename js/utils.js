/* utils.js — общие помощники: даты, время, форматирование, шторка и всплывающие сообщения */
window.U = (() => {
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');

  // даты храним строкой 'ГГГГ-ММ-ДД' в местном времени
  const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const p = String(k).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
  const today = () => key(new Date());
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
  const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
  const monday = k => addDays(k, -((parse(k).getDay() + 6) % 7));
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const WF = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const MG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MN = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MSH = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // текст из данных всегда экранируем, прежде чем вставлять в HTML
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2]; };
  const days = n => n + ' ' + plural(n, ['день', 'дня', 'дней']);
  const rel = k => { const n = diff(k, today()); return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : n === -1 ? 'вчера' : n > 1 ? 'через ' + days(n) : days(-n) + ' назад'; };

  // время: 3725 сек → «1 ч 2 мин», «01:02:05», «1 ч 2 м»
  const dur = sec => { const m = Math.round(sec / 60), h = Math.floor(m / 60), r = m % 60; return h ? `${h} ч${r ? ' ' + r + ' мин' : ''}` : `${r} мин`; };
  const durShort = sec => { const m = Math.round(sec / 60), h = Math.floor(m / 60), r = m % 60; return h ? `${h} ч ${r} м` : `${r} мин`; };
  const clock = sec => { sec = Math.max(0, Math.floor(sec)); return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec % 3600 / 60))}:${pad(sec % 60)}`; };
  const liters = ml => (ml / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 });

  // всплывающее сообщение снизу (с кнопкой «Вернуть», если передать undo)
  let tt = null, undoFn = null;
  function toast(msg, undo, label) {
    $('toastMsg').textContent = msg;
    $('toastBtn').textContent = label || 'Вернуть';
    undoFn = undo || null;
    $('toastBtn').hidden = !undo;
    $('toast').classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => $('toast').classList.remove('on'), undo ? 6000 : 3000);
  }

  // шторка снизу для форм
  let back = null;
  function openSheet(html) {
    back = document.activeElement;
    $('pane').innerHTML = html;
    $('sheet').classList.add('on');
    setTimeout(() => { const f = $('pane').querySelector('[autofocus]'); (f || $('pane')).focus(); }, 60);
    return $('pane');
  }
  function closeSheet() {
    $('sheet').classList.remove('on');
    $('pane').innerHTML = '';
    if (back && back.focus) try { back.focus(); } catch (e) {}
  }

  // скачать файл (работает в обычном браузере; внутри Claude скачивание недоступно)
  function download(name, text, type) {
    if (window.AndroidApp) { window.AndroidApp.saveFile(name, type || 'text/plain', String(text)); return; }  // приложение для Android
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }

  // иконки-плашки разделов
  const ICONS = {
    tasks: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    water: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>',
    mood: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 10h.01M15 10h.01"/>',
    study: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    sport: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
    stats: '<path d="M5 20V11M12 20V4M19 20v-6"/>'
  };
  const icon = k => `<span class="chip-ic ic-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg></span>`;

  // круговая диаграмма: segs = [{ v, c }], c — цвет (можно var(--…))
  function donut(segs, size, stroke, center) {
    const r = (size - stroke) / 2, C = 2 * Math.PI * r, h = size / 2;
    const tot = segs.reduce((s, x) => s + x.v, 0), many = segs.filter(x => x.v && x.c !== 'transparent').length > 1;
    let off = 0, arcs = '';
    if (tot > 0) for (const s of segs) {
      if (!s.v) continue;
      const len = s.v / tot * C;
      if (s.c !== 'transparent') arcs += `<circle r="${r}" cx="${h}" cy="${h}" fill="none" style="stroke:${s.c}" stroke-width="${stroke}" stroke-linecap="${many ? 'butt' : 'round'}" stroke-dasharray="${Math.max(len - (many ? 3 : 0), 0.1)} ${C}" stroke-dashoffset="${-off}"/>`;
      off += len;
    }
    return `<div class="dn" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg)" aria-hidden="true"><circle r="${r}" cx="${h}" cy="${h}" fill="none" style="stroke:var(--soft)" stroke-width="${stroke}"/>${arcs}</svg><div class="dc">${center}</div></div>`;
  }
  // кольцо прогресса: p от 0 до 1
  function ring(p, color, size, stroke, center) {
    p = Math.max(0, Math.min(1, p || 0));
    return donut(p >= 1 ? [{ v: 1, c: color }] : [{ v: p, c: color }, { v: 1 - p, c: 'transparent' }], size, stroke, center);
  }
  // изменение к прошлому периоду
  function delta(now, before) {
    if (!before && !now) return '<span class="delta flat">—</span>';
    if (!before) return '<span class="delta up">↑ новое</span>';
    const p = Math.round((now - before) / before * 100);
    return p > 0 ? `<span class="delta up">↑ ${p}%</span>` : p < 0 ? `<span class="delta down">↓ ${-p}%</span>` : '<span class="delta flat">0%</span>';
  }

  // искорки-звёздочки вокруг витрины (вода, настроение): [[left %, top %, размер px], ...]
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0z"/></svg>';
  function sparkles(el, list) {
    if (!el) return;
    el.insertAdjacentHTML('afterbegin', list.map(([x, y, s], i) => `<i class="spk" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${(i * 0.37).toFixed(2)}s">${STAR}</i>`).join(''));
  }

  function initUI() {
    $('toastBtn').addEventListener('click', () => { if (undoFn) undoFn(); undoFn = null; $('toast').classList.remove('on'); });
    $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('sheet').classList.contains('on')) closeSheet(); });
  }

  return { $, pad, key, parse, today, addDays, diff, monday, nowTime, WD, WF, MG, MN, MSH, cap, esc, uid, plural, days, rel, dur, durShort, clock, liters, toast, openSheet, closeSheet, download, initUI, icon, donut, ring, delta, sparkles };
})();
