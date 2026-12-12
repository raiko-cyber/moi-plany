/* rooms.js — «Кабинеты»: выбираешь, где заниматься (библиотека, лаборатория, кафешка, дом).
   Выбранный кабинет становится темой приложения (цвета и фон), а в сцене за столами сидят
   твоя аватарка и аватарки друзей, которые сейчас занимаются в этом же кабинете. */
window.Rooms = (() => {
  const $ = U.$;
  const LIST = [
    { id: 'library', n: 'Библиотека', d: 'Тишина, шелест страниц и дождь за окном', snd: 'дождь и часы' },
    { id: 'lab', n: 'Лаборатория', d: 'Колбы светятся, формулы на доске', snd: 'гул приборов и пузырьки' },
    { id: 'cafe', n: 'Кафешка', d: 'Латте, мягкий свет и тихие разговоры', snd: 'голоса и звон чашек' },
    { id: 'home', n: 'Дом', d: 'Плед, гирлянда и тёплая лампа', snd: 'потрескивание камина' }
  ];
  const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="w" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  let shown = '';   // что сейчас нарисовано (чтобы анимации не перезапускались каждую секунду)

  const cur = () => { const r = Store.get('settings', {}).room; return LIST.some(x => x.id === r) ? r : 'home'; };
  const info = id => LIST.find(x => x.id === id) || LIST[3];
  const night = () => document.documentElement.classList.contains('night');

  // тема приложения = выбранный кабинет
  function apply() { const id = cur(); if (document.documentElement.dataset.room !== id) document.documentElement.dataset.room = id; }

  // кто сидит в кабинете: ты (если идёт таймер) и друзья, которые занимаются здесь
  function people(id) {
    const out = [], R = Timer.run(), p = Store.get('profile', {}), a = Store.get('account', null);
    if (R && id === cur()) out.push({ me: true, nick: (a && a.nick) || p.name || 'ты', photo: p.photo, start: R.start, k: R.k });
    for (const f of Friends.live()) if (((f.studying && f.studying.room) || 'home') === id) out.push({ nick: f.nick, photo: f.avatar, start: +f.studying.start, k: f.studying.k });
    return out;
  }
  function seat(x, y, who) {
    const pos = `left:${(x / 3.6).toFixed(2)}%;top:${(y / 2.6).toFixed(2)}%`;
    if (!who) return `<span class="seat" style="${pos}"></span>`;
    const img = /^data:image\/(jpeg|png|webp);base64,/.test(who.photo || '') ? `<img src="${who.photo}" alt="">` : `<i>${U.esc((who.nick || '?').charAt(0).toUpperCase())}</i>`;
    return `<span class="seat on${who.me ? ' me' : ''}" style="${pos}"><span class="sa">${img}</span><b>${who.me ? 'ты' : '@' + U.esc(who.nick)}</b></span>`;
  }

  function render() {
    apply();
    if (!$('v-rooms').classList.contains('on')) return;
    const id = cur(), I = info(id), N = night(), ppl = people(id), S = Scenes.SEATS[id];
    const key = id + N + ppl.map(x => x.nick).join();
    if (key !== shown) {
      shown = key;
      const extra = Math.max(0, ppl.length - S.length);
      $('rmStage').innerHTML = `<div class="rm-pic">${Scenes.svg(id, N, 'b')}<div class="rm-seats">${S.map(([x, y], i) => seat(x, y, ppl[i])).join('')}</div>${extra ? `<span class="rm-more">+${extra}</span>` : ''}</div>
        <div class="rm-cap"><div><h2>${I.n}</h2><p>${I.d}</p></div><span class="tag">${ppl.length ? `здесь ${ppl.length}` : 'пока пусто'}</span></div>`;
      $('rmList').innerHTML = LIST.map(r => {
        const n = people(r.id).filter(x => !x.me).length;
        return `<button type="button" class="glass rm-card${r.id === id ? ' on' : ''}" data-room="${r.id}" aria-pressed="${r.id === id}">${Scenes.svg(r.id, N, 'm', 'mini')}<b>${r.n}</b><small>${r.id === id ? 'ты здесь' : n ? `${n} ${U.plural(n, ['друг', 'друга', 'друзей'])} здесь` : 'выбрать'}</small></button>`;
      }).join('');
    }
    ctrl();
  }

  // таймер и звук под сценой
  function ctrl() {
    const R = Timer.run(), I = info(cur());
    const sec = R ? (Date.now() - R.start) / 1000 : Timer.totals(U.today()).study;
    const lbl = R ? `${R.k === 'sport' ? 'Тренировка' : 'Уроки'}${R.with ? ' с @' + U.esc(R.with) : ''} · идёт` : 'Сегодня в учёбе';
    const html = `<div class="rm-time"><small>${lbl}</small><b id="rmClock">${U.clock(sec)}</b></div>
      <button type="button" class="btn${R ? ' stop' : ''}" id="rmGo">${R ? 'Стоп' : 'Начать уроки здесь'}</button>
      <button type="button" class="rm-snd${Ambience.playing() ? ' on' : ''}" id="rmSnd" aria-pressed="${Ambience.playing()}">${SPK}<span>Звук: ${I.snd}</span></button>`;
    const sig = (R ? R.start + R.k + R.with : 'off') + Ambience.playing() + I.id;
    if ($('rmCtrl').dataset.sig !== sig) { $('rmCtrl').dataset.sig = sig; $('rmCtrl').innerHTML = html; }
  }

  function choose(id) {
    if (id === cur()) return;
    Store.set('settings', { ...Store.get('settings', {}), room: id });
    Ambience.set(id);
    U.toast(`Теперь ты в кабинете «${info(id).n}»`);
    Friends.soon();   // друзья увидят, где ты
  }

  function init() {
    $('rmList').addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (b) choose(b.dataset.room); });
    $('rmCtrl').addEventListener('click', e => {
      if (e.target.closest('#rmGo')) { const R = Timer.run(); Timer.start(R ? R.k : 'study'); }
      if (e.target.closest('#rmSnd')) { const was = Ambience.playing(); if (!Ambience.toggle(cur()) && !was) U.toast('Этот браузер не умеет играть звук'); ctrl(); }
    });
    setInterval(() => {
      if (!$('v-rooms').classList.contains('on')) return;
      const R = Timer.run(), el = $('rmClock');
      if (R && el) el.textContent = U.clock((Date.now() - R.start) / 1000);
    }, 1000);
  }

  return { init, render, apply, cur, info, LIST, choose };
})();
