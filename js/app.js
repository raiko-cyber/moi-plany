/* app.js — запуск приложения и переходы между экранами */
window.App = (() => {
  const $ = U.$;
  const views = { home: Home, cal: Cal, water: Water, mood: Mood, time: Timer, stats: Stats, profile: Profile, friends: { render: () => Friends.renderView() }, rooms: Rooms };
  let view = 'home';
  let day = U.today();

  function go(v) {
    view = v;
    document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
    document.body.classList.toggle('home', v === 'home');  // фото и тёмное стекло — только на главной
    if (v !== 'home') Streak.stop();
    Nav.set(v);  // шарик перетекает к нужной вкладке
    $('main').scrollTop = 0;
    render();
  }

  function render() {
    Rooms.apply();   // тема = выбранный кабинет
    Header.render(); Push.render();
    Profile.applyBg();
    views[view].render();
  }

  function start() {
    U.initUI();
    Nav.init();
    Header.init(); Cal.init(); Water.init(); Mood.init(); Timer.init(); Stats.init(); Home.init(); Profile.init(); Register.init(); Friends.init(); Rooms.init(); Push.init();
    Nav.set(view, true);

    // переход по плиткам, кнопкам панели и «‹ назад»
    document.addEventListener('click', e => {
      if (e.target.closest('#pane')) return;
      const el = e.target.closest('button, [data-go]');
      if (!el) return;
      if (el.hasAttribute('data-home')) go('home');
      else if (el.dataset.go) go(el.dataset.go);
    });
    document.addEventListener('keydown', e => {
      const t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.classList && t.classList.contains('tile')) { e.preventDefault(); go(t.dataset.go); }
    });

    // открыли по уведомлению: ./#water, ./#time …
    const h = location.hash.slice(1);
    if (views[h]) { history.replaceState(null, '', location.pathname); setTimeout(() => go(h)); }

    Store.onChange(k => { render(); if (k === 'timer') Friends.soon(); });  // таймер — сразу сообщаем друзьям
    render();

    // внутри Claude — подключаем сохранение в аккаунт
    Store.connect().then(ok => {
      if (!ok && Store.inClaude()) U.toast('Нет связи — изменения пока только на этом устройстве');
      Streak.markVisit();  // отмечаем, что сегодня ты зашла (для огня серии)
      render();
      // первый вход — регистрация с ником, потом друзья
      if (Register.need()) Register.open(() => { render(); Friends.start(); });
      else Friends.start();
    });

    // офлайн-режим для версии на GitHub Pages
    if ('serviceWorker' in navigator && !Store.inClaude() && !window.AndroidApp && location.protocol.startsWith('http')) {
      const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {});
      // вышла новая версия — обновляемся сами (если не открыто окно с формой)
      let had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (had && !$('sheet').classList.contains('on') && $('reg').hidden) location.reload();
        had = true;
      });
      if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);  // не мешаем первой загрузке
    }

    // в полночь всё переключается на новый день
    setInterval(() => { const t = U.today(); if (t !== day) { day = t; Streak.markVisit(); render(); } }, 30000);
  }

  start();
  return { go, render, view: () => view };
})();
