/* friends.js — друзья: заявки по нику, кто сейчас занимается, «заниматься вместе», «позвать», рейтинг недели.
   Данные хранятся в Supabase (см. cloud.js и supabase/friends.sql). */
window.Friends = (() => {
  const $ = U.$;
  let snap = { friends: [], nudges: [] }, loaded = false, err = '', last = 0, soonT = null, seenNudge = '';
  const acc = () => Store.get('account', null);
  const online = () => Cloud.ok() && !!(acc() && acc().id);

  // карточка, которую видят друзья
  function avatarSmall() {
    const p = Store.get('profile', {}).photo || '';
    if (!/^data:image\//.test(p)) return Promise.resolve('');
    return new Promise(res => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 72; c.getContext('2d').drawImage(img, 0, 0, 72, 72); res(c.toDataURL('image/jpeg', 0.7)); };
      img.onerror = () => res('');
      img.src = p;
    });
  }
  async function payload() {
    const d = U.today(), I = Level.info(), S = Streak.stats(), t = Timer.totals(d), mon = U.monday(d);
    let ws = 0, wp = 0;
    for (let i = 0; i < 7; i++) { const x = Timer.totals(U.addDays(mon, i)); ws += x.study; wp += x.sport; }
    const R = Timer.run(), p = Store.get('profile', {});
    const data = {
      name: p.name || '', lvl: I.lvl, xp: I.total, streak: S.cur, today: d,
      today_study: Math.round(t.study / 60), today_sport: Math.round(t.sport / 60),   // в минутах
      week_study: Math.round(ws / 60), week_sport: Math.round(wp / 60),
      studying: R ? { k: R.k, start: R.start, with: R.with || '', room: Rooms.cur() } : null
    };
    const sig = (p.photo || '').length + ':' + (p.photo || '').slice(-40);
    if (acc().avatarSig !== sig) { data.avatar = await avatarSmall(); data._sig = sig; }
    return data;
  }

  async function sync() {
    if (acc() && acc().local) await Register.finishLocal();   // ник был сохранён без сервера — пробуем подключить
    if (!online()) { render(); return; }
    try {
      const data = await payload(), sig = data._sig;
      delete data._sig;
      const a = acc();
      snap = await Cloud.rpc('mp_sync', { p_id: a.id, p_secret: a.secret, p_data: data }) || snap;
      if (sig !== undefined) Store.set('account', { ...acc(), avatarSig: sig });
      loaded = true; err = ''; last = Date.now();
    } catch (e) {
      err = /auth/.test(e.message || '') ? 'Аккаунт не найден на сервере' : 'Нет связи с сервером друзей';
      last = Date.now();
    }
    render();
    nudgeCheck();
  }
  function soon() { clearTimeout(soonT); soonT = setTimeout(sync, 800); }

  async function act(fn, args, okMsg) {
    const a = acc();
    try {
      const r = await Cloud.rpc(fn, { p_id: a.id, p_secret: a.secret, ...args });
      if (okMsg) U.toast(typeof okMsg === 'function' ? okMsg(r) : okMsg);
      await sync();
      return r;
    } catch (e) { U.toast('Нет связи с сервером'); return null; }
  }

  // данные друга «на сегодня» и «на эту неделю» считаем только если они свежие
  const fresh = f => f.today === U.today();
  const thisWeek = f => f.today && f.today >= U.monday(U.today());
  const studyNow = f => f.studying && f.studying.start && (Date.now() - f.studying.start) < 6 * 3600e3 && (Date.now() - new Date(f.seen_at).getTime()) < 30 * 60e3;
  const friends = () => (snap.friends || []).filter(f => f.rel === 'friend');
  const color = nick => { let h = 0; for (const ch of nick) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 70% 62%)`; };
  const safeAva = a => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a || '');
  function ava(f, size) {
    return safeAva(f.avatar)
      ? `<span class="fa" style="width:${size}px;height:${size}px"><img src="${f.avatar}" alt=""></span>`
      : `<span class="fa" style="width:${size}px;height:${size}px;background:${color(f.nick)}">${U.esc(f.nick.charAt(0).toUpperCase())}</span>`;
  }
  const myPhoto = () => Store.get('profile', {}).photo || '';
  const together = f => { const R = Timer.run(); return !!(R && R.with === f.nick); };
  const kname = k => k === 'sport' ? 'тренировка' : 'уроки';
  const where = f => (f.studying && f.studying.room) ? ' · ' + Rooms.info(f.studying.room).n.toLowerCase() : '';

  /* ---------- главная: полоска друзей ---------- */
  function renderStrip() {
    const row = $('frRow'), now = $('frNow');
    if (!row) return;
    if (!Cloud.ok()) {
      now.textContent = '';
      row.innerHTML = '<p class="fr-off">Друзья работают в версии на твоём сайте — там все видят друг друга.</p>';
      return;
    }
    const F = friends(), live = F.filter(studyNow);
    now.textContent = live.length ? `${live.length} ${U.plural(live.length, ['занимается', 'занимаются', 'занимаются'])} сейчас` : '';
    row.innerHTML = F.sort((a, b) => (studyNow(b) - studyNow(a)) || (b.streak - a.streak)).map(f => {
      const on = studyNow(f);
      return `<button type="button" class="fr-it${on ? ' live' : ''}" data-fr="${U.esc(f.id)}" aria-label="@${U.esc(f.nick)}${on ? ', занимается' : ''}">
        <span class="fr-ring">${ava(f, 50)}</span>
        <b>${U.esc(f.nick)}</b>
        <small>${on ? `<span data-live="${+f.studying.start}">${U.clock((Date.now() - f.studying.start) / 1000)}</span>` : `<span class="fl-ic">●</span> ${f.streak} дн.`}</small>
      </button>`;
    }).join('') + `<button type="button" class="fr-it add" data-go="friends" aria-label="Добавить друга"><span class="fr-ring"><span class="fa plus">+</span></span><b>Добавить</b><small>по нику</small></button>`;
  }

  /* ---------- экран «Друзья» ---------- */
  function renderView() {
    if (!$('frMe')) return;
    const a = acc();
    $('frMe').innerHTML = a
      ? `<div class="me-row">${ava({ nick: a.nick, avatar: myPhoto() }, 46)}<div><b>@${U.esc(a.nick)}</b><small>${online() ? 'Отправь этот ник друзьям' : (Cloud.ok() ? 'Подключаюсь…' : 'Друзья — в версии на сайте')}</small></div><button type="button" class="pill" id="frCopy">Скопировать</button></div>`
      : '';
    if (!Cloud.ok()) {
      $('frAdd').hidden = true;
      $('frBody').innerHTML = `<div class="card"><h3>Друзья работают на твоём сайте</h3><p class="mute" style="margin:0">Внутри Claude приложение не может связаться с сервером друзей. Открой версию на GitHub Pages (или запусти через <code>python3 -m http.server</code>) — там можно добавлять друзей по нику, видеть, кто занимается, и заниматься вместе.</p></div>`;
      return;
    }
    $('frAdd').hidden = false;
    const F = friends(), inc = (snap.friends || []).filter(f => f.rel === 'in'), out = (snap.friends || []).filter(f => f.rel === 'out');
    const live = F.filter(studyNow);
    const me = { nick: a.nick, avatar: myPhoto(), week: Math.round(weekMine() / 60), me: true };   // всё в минутах
    const board = [me, ...F.map(f => ({ nick: f.nick, avatar: f.avatar, week: thisWeek(f) ? f.week_study + f.week_sport : 0 }))].sort((x, y) => y.week - x.week);
    const bmax = Math.max(...board.map(b => b.week), 1);
    let h = '';
    if (err) h += `<p class="hint">${U.esc(err)}</p>`;
    if (inc.length) h += `<h2>Заявки в друзья</h2><div class="fr-list">${inc.map(f => `<div class="glass fr-card">${ava(f, 44)}<div class="fr-t"><b>@${U.esc(f.nick)}</b><small>${U.esc(f.name || 'хочет дружить')}</small></div><button type="button" class="pill on" data-acc="${U.esc(f.id)}">Принять</button><button type="button" class="x" data-dec="${U.esc(f.id)}" aria-label="Отклонить">×</button></div>`).join('')}</div>`;
    h += `<h2>Сейчас занимаются</h2>`;
    h += live.length
      ? `<div class="fr-list">${live.map(f => `<div class="glass fr-card live" data-fr="${U.esc(f.id)}">${ava(f, 44)}<div class="fr-t"><b>@${U.esc(f.nick)}</b><small>${kname(f.studying.k)}${where(f)} · <span data-live="${+f.studying.start}">${U.clock((Date.now() - f.studying.start) / 1000)}</span>${f.studying.with === a.nick ? ' · вместе с тобой' : ''}</small></div>${together(f) ? '<span class="pill done">вместе ✓</span>' : `<button type="button" class="pill on" data-join="${U.esc(f.id)}">Вместе</button>`}</div>`).join('')}</div>`
      : `<p class="hint">Никто из друзей сейчас не занимается. Начни сама — они увидят, что ты в деле.</p>`;
    h += `<h2>Рейтинг недели</h2><div class="card fr-board">${board.map((b, i) => `<div class="fb${b.me ? ' me' : ''}"><span class="n">${i + 1}</span>${ava(b, 30)}<b>${b.me ? 'ты' : '@' + U.esc(b.nick)}</b><div class="fbar"><i style="width:${b.week / bmax * 100}%"></i></div><span class="t">${U.durShort(b.week * 60)}</span></div>`).join('')}</div>`;
    h += `<h2>Все друзья <span class="tag">${F.length}</span></h2>`;
    h += F.length
      ? `<div class="fr-list">${F.map(f => `<div class="glass fr-card" data-fr="${U.esc(f.id)}">${ava(f, 44)}<div class="fr-t"><b>@${U.esc(f.nick)} <i class="lv">ур. ${+f.lvl}</i></b><small>огонь ${+f.streak} дн. · сегодня ${fresh(f) ? U.durShort((f.today_study + f.today_sport) * 60) : '0 мин'}</small></div><button type="button" class="pill" data-nudge="${U.esc(f.id)}">Позвать</button></div>`).join('')}</div>`
      : `<p class="hint">Пока нет друзей. Добавь по нику — им придёт заявка.</p>`;
    if (out.length) h += `<h2>Ждут ответа</h2><div class="fr-list">${out.map(f => `<div class="glass fr-card dim">${ava(f, 36)}<div class="fr-t"><b>@${U.esc(f.nick)}</b><small>заявка отправлена</small></div><button type="button" class="x" data-dec="${U.esc(f.id)}" aria-label="Отменить заявку">×</button></div>`).join('')}</div>`;
    $('frBody').innerHTML = h;
  }
  function weekMine() { const mon = U.monday(U.today()); let s = 0; for (let i = 0; i < 7; i++) { const x = Timer.totals(U.addDays(mon, i)); s += x.study + x.sport; } return s; }

  function render() { renderStrip(); if ($('v-friends').classList.contains('on')) renderView(); }

  // карточка друга
  function openFriend(id) {
    const f = friends().find(x => x.id === id); if (!f) return;
    const on = studyNow(f);
    U.openSheet(`<div class="fr-sheet">${ava(f, 84)}<h3>@${U.esc(f.nick)}</h3><p class="mute" style="margin:-8px 0 12px">${U.esc(f.name || '')} · уровень ${+f.lvl}</p>
      <div class="fr-stats"><div><b>${+f.streak}</b><span>дней огня</span></div><div><b>${fresh(f) ? U.durShort((f.today_study + f.today_sport) * 60) : '0 мин'}</b><span>сегодня</span></div><div><b>${thisWeek(f) ? U.durShort((f.week_study + f.week_sport) * 60) : '0 мин'}</b><span>за неделю</span></div></div>
      ${on ? `<p class="live-note">Сейчас: ${kname(f.studying.k)}${where(f)} · <span data-live="${+f.studying.start}">${U.clock((Date.now() - f.studying.start) / 1000)}</span></p>` : ''}
      <div class="acts"><button type="button" class="ghost danger" data-del="${U.esc(f.id)}">Удалить</button>${on && together(f) ? '<span class="pill done">вы занимаетесь вместе ✓</span>' : on ? `<button type="button" class="btn" data-join="${U.esc(f.id)}">Заниматься вместе</button>` : `<button type="button" class="btn" data-nudge="${U.esc(f.id)}">Позвать заниматься</button>`}</div></div>`);
  }

  function join(id) {
    const f = friends().find(x => x.id === id); if (!f || !studyNow(f)) return;
    U.closeSheet();
    if (f.studying.room && f.studying.room !== Rooms.cur()) Store.set('settings', { ...Store.get('settings', {}), room: f.studying.room });
    const R = Timer.run();
    if (!R) Timer.start(f.studying.k, f.nick);
    else U.toast('У тебя уже идёт таймер');
    App.go('rooms');   // садишься рядом с другом в его кабинете
  }

  // кто-то зовёт заниматься
  function nudgeCheck() {
    const n = (snap.nudges || [])[0];
    if (!n || n.at === seenNudge || Store.get('seenNudge', '') === n.at) return;
    seenNudge = n.at;
    Store.set('seenNudge', n.at);
    U.toast(`@${n.from} зовёт заниматься!`, () => { if (!Timer.run()) Timer.start('study', n.from); App.go('time'); }, 'Начать');
  }

  // живые таймеры друзей
  setInterval(() => {
    document.querySelectorAll('[data-live]').forEach(el => { el.textContent = U.clock((Date.now() - +el.dataset.live) / 1000); });
  }, 1000);

  function start() { sync(); }

  function init() {
    document.addEventListener('click', async e => {
      const b = e.target.closest('[data-fr],[data-acc],[data-dec],[data-join],[data-nudge],[data-del],#frCopy');
      if (!b) return;
      if (b.id === 'frCopy') {
        const t = '@' + acc().nick;
        try { await navigator.clipboard.writeText(t); U.toast('Ник скопирован'); } catch (err) { U.toast(t); }
        return;
      }
      if (b.dataset.acc) return act('mp_respond', { p_other: b.dataset.acc, p_accept: true }, 'Теперь вы друзья!');
      if (b.dataset.dec) return act('mp_respond', { p_other: b.dataset.dec, p_accept: false }, 'Готово');
      if (b.dataset.del) { U.closeSheet(); return act('mp_respond', { p_other: b.dataset.del, p_accept: false }, 'Удалено из друзей'); }
      if (b.dataset.join) return join(b.dataset.join);
      if (b.dataset.nudge) { U.closeSheet(); return act('mp_nudge', { p_other: b.dataset.nudge }, r => r === 'wait' ? 'Уже позвала — подожди 10 минут' : 'Позвала заниматься!'); }
      if (b.dataset.fr && !e.target.closest('[data-nudge]')) openFriend(b.dataset.fr);
    });
    $('frAdd').addEventListener('submit', async e => {
      e.preventDefault();
      const nick = $('frNick').value.trim().toLowerCase().replace(/^@/, '');
      if (!nick) return;
      const r = await act('mp_request', { p_nick: nick }, r => ({ sent: 'Заявка отправлена', accepted: 'Теперь вы друзья!', not_found: 'Такого ника нет', self: 'Это твой ник', exists: 'Уже в друзьях или заявка ждёт' }[r] || 'Готово'));
      if (r === 'sent' || r === 'accepted') $('frNick').value = '';
    });
    setInterval(() => { if (!document.hidden && Date.now() - last > 30000) { last = Date.now(); sync(); } }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }

  return { init, start, sync, soon, render, renderView, live: () => friends().filter(studyNow) };
})();
