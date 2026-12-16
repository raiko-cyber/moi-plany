/* push.js — напоминания: вода, уроки, тренировка, настроение и задачи приходят уведомлением,
   даже когда приложение закрыто. Расписание хранится на телефоне и отправляется в базу (supabase/push.sql).
   На iPhone уведомления работают, только если приложение добавлено на экран «Домой». */
window.Push = (() => {
  const $ = U.$;
  const ALL = [1, 2, 3, 4, 5, 6, 7], WDN = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  // расписание по умолчанию — меняется в окне «Напоминания»
  const DEF = {
    on: false,
    water: { on: true, from: '10:00', to: '20:00', every: 2 },
    study: { on: true, t: '17:00', days: [1, 2, 3, 4, 5] },
    sport: { on: true, t: '19:00', days: [1, 3, 5] },
    mood: { on: true, t: '21:00' },
    tasks: { on: true, t: '09:00' }
  };
  // в приложении для Android напоминания ставит сам телефон (без интернета и сервера)
  const NATIVE = window.AndroidApp || null;
  const conf = () => { const s = Store.get('remind', {}), o = { on: !!s.on, hide: !!s.hide }; for (const k of ['water', 'study', 'sport', 'mood', 'tasks']) o[k] = { ...DEF[k], ...(s[k] || {}) }; return o; };
  const isOn = () => conf().on && (NATIVE ? NATIVE.notifyState() === 'granted' : 'Notification' in window && Notification.permission === 'granted');

  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const can = () => !!NATIVE || Cloud.ok() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  // что и когда напоминать
  function items() {
    const c = conf(), out = [];
    const add = (item, kind, at_time, days, title, body) => out.push({ item, kind, at_time, days, title, body });
    if (c.water.on) {
      const min = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
      const step = Math.max(1, +c.water.every || 2) * 60;
      for (let m = min(c.water.from); m <= min(c.water.to); m += step) {
        const t = `${U.pad(Math.floor(m / 60))}:${U.pad(m % 60)}`;
        add('water-' + t, 'water', t, ALL, 'Время попить воды', 'Выпей стакан и отметь его в приложении');
      }
    }
    if (c.study.on && c.study.days.length) add('study', 'study', c.study.t, c.study.days, 'Пора за уроки', 'Нажми «Старт» — и время пойдёт');
    if (c.sport.on && c.sport.days.length) add('sport', 'sport', c.sport.t, c.sport.days, 'Время тренировки', 'Даже 15 минут считаются');
    if (c.mood.on) add('mood', 'mood', c.mood.t, ALL, 'Как прошёл день?', 'Отметь настроение — добавится сердечко в банку');
    if (c.tasks.on) add('tasks', 'tasks', c.tasks.t, ALL, 'План на сегодня', 'Загляни в календарь и выбери главное');
    // задачи с галочкой «Напомнить» — за 10 минут
    const now = Date.now();
    Object.entries(Store.get('tasks', {}))
      .filter(([, t]) => t && t.cal === 'push' && t.tm && !t.done)
      .map(([id, t]) => { const [h, m] = t.tm.split(':').map(Number), d = U.parse(t.d); d.setHours(h, m, 0, 0); return { id, t, at: d.getTime() - 600000 }; })
      .filter(x => x.at > now).sort((a, b) => a.at - b.at).slice(0, 40)
      .forEach(x => out.push({ item: 'task-' + x.id, kind: 'task', at_ts: new Date(x.at).toISOString(), title: x.t.t.slice(0, 110), body: `Через 10 минут, в ${x.t.tm}` }));
    return out;
  }
  // что сегодня уже выполнено — об этом не напоминаем
  function done() {
    const d = U.today(), t = Timer.totals(d), r = [];
    if (Water.total(d) >= Water.goal()) r.push('water');
    if (t.study >= Timer.goal('study')) r.push('study');
    if (t.sport >= Timer.goal('sport')) r.push('sport');
    if (Mood.entries(d).length) r.push('mood');
    return r;
  }

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  async function subscription(create) {
    if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register('sw.js');
    const reg = await navigator.serviceWorker.ready;
    let s = await reg.pushManager.getSubscription();
    if (!s && create) {
      const key = await Cloud.rpc('mp_push_key');
      s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(key) });
    }
    return s;
  }

  let last = '', timer = 0, line = Promise.resolve();
  // строго по очереди: два одновременных вызова создали бы две подписки и двойные уведомления
  const send = () => { const r = line.then(push); line = r.catch(() => {}); return r; };
  async function push() {
    if (NATIVE) { NATIVE.schedule(JSON.stringify({ items: items(), done: done(), day: U.today() })); return null; }
    const s = await subscription(true);
    const p = {
      p_endpoint: s.endpoint, p_p256dh: b64(s.getKey('p256dh')), p_auth: b64(s.getKey('auth')),
      p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_items: items(), p_day: U.today(), p_done: done()
    };
    const sig = JSON.stringify(p);
    if (sig !== last) { await Cloud.rpc('mp_push_save', p); last = sig; }
    return s;
  }
  // изменились задачи, вода или время — обновляем расписание на сервере
  function soon() {
    if (!can() || !isOn()) return;
    clearTimeout(timer);
    timer = setTimeout(() => { if (isOn()) send().catch(() => {}); }, 1500);
  }

  async function enable() {
    // если браузер спрятал вопрос в адресную строку — подскажем, где его искать
    const tip = setTimeout(() => U.toast('Нажми «Разрешить» — вопрос вверху экрана или значок у адреса сайта'), 2500);
    const perm = NATIVE ? await new Promise(res => { window.__mpNotify = res; NATIVE.requestNotify(); }) : await Notification.requestPermission();
    clearTimeout(tip);
    if (perm !== 'granted') throw new Error('denied');
    if (NATIVE && !NATIVE.canExact()) NATIVE.askExact();   // чтобы напоминания приходили минута в минуту
    Store.set('remind', { ...conf(), on: true });
    try { await send(); } catch (e) { Store.set('remind', { ...conf(), on: false }); throw e; }
  }
  async function test() {
    if (NATIVE) { NATIVE.test(); return 'ok'; }
    const s = await send();
    return Cloud.rpc('mp_push_test', { p_endpoint: s.endpoint, p_auth: b64(s.getKey('auth')) });
  }
  async function disable() {
    Store.set('remind', { ...conf(), on: false });
    clearTimeout(timer);
    await line;
    last = '';
    if (NATIVE) { NATIVE.cancelAll(); return; }
    const s = await subscription(false);
    if (!s) return;
    const auth = b64(s.getKey('auth')), endpoint = s.endpoint;
    await s.unsubscribe();   // даже без интернета уведомления больше не придут
    await Cloud.rpc('mp_push_off', { p_endpoint: endpoint, p_auth: auth });
  }

  function open() {
    const c = conf();
    const head = '<h3>Напоминания</h3>', foot = '<div class="acts"><button type="button" class="ghost" id="rmX">Закрыть</button></div>';
    let msg = '';
    if (NATIVE && NATIVE.notifyState() === 'denied') msg = '<p>Уведомления запрещены. Открой Настройки → Приложения → «Мои планы» → Уведомления и включи их.</p>';
    else if (NATIVE) msg = '';
    else if (iOS && !installed()) msg = '<p>На iPhone уведомления приходят, только если приложение стоит на экране «Домой»:</p><ol class="rm-steps"><li>Открой этот сайт в Safari</li><li>Нажми «Поделиться» (квадрат со стрелкой)</li><li>Выбери «На экран Домой»</li><li>Открой «Планы» с экрана и нажми на колокольчик</li></ol>';
    else if (!can()) msg = '<p>Этот браузер не умеет присылать уведомления. Открой сайт в Chrome или Safari.</p>';
    else if (Notification.permission === 'denied') msg = '<p>Уведомления запрещены. Разреши их для этого сайта в настройках телефона или браузера и открой это окно снова.</p>';
    if (msg) { U.openSheet(head + msg + foot); $('rmX').addEventListener('click', U.closeSheet); return; }

    const days = k => `<div class="rm-days" data-days="${k}">${WDN.map((n, i) => `<button type="button" data-d="${i + 1}" class="${c[k].days.includes(i + 1) ? 'on' : ''}" aria-pressed="${c[k].days.includes(i + 1)}">${n}</button>`).join('')}</div>`;
    const row = (k, n, extra) => `<div class="rm-row"><label class="rm-h">${U.icon(k)}<b>${n}</b><input type="checkbox" class="rm-sw" data-on="${k}" ${c[k].on ? 'checked' : ''}></label><div class="rm-x">${extra}</div></div>`;
    const time = (k, f, v, l) => `<input type="time" class="inp" data-t="${k}.${f}" value="${v}" aria-label="${l}">`;
    U.openSheet(`${head}
      <p class="hint" style="margin:-6px 0 12px">Приходят, даже когда приложение закрыто. Если цель на сегодня выполнена — не беспокоим.</p>
      ${row('water', 'Вода', `<div class="rm-in">с ${time('water', 'from', c.water.from, 'Вода: с')} до ${time('water', 'to', c.water.to, 'Вода: до')}<select class="inp" id="rmEvery" aria-label="Как часто">${[1, 2, 3, 4].map(n => `<option value="${n}"${+c.water.every === n ? ' selected' : ''}>каждые ${n} ч</option>`).join('')}</select></div>`)}
      ${row('study', 'Уроки', `<div class="rm-in">в ${time('study', 't', c.study.t, 'Уроки: время')}</div>${days('study')}`)}
      ${row('sport', 'Тренировка', `<div class="rm-in">в ${time('sport', 't', c.sport.t, 'Тренировка: время')}</div>${days('sport')}`)}
      ${row('mood', 'Настроение', `<div class="rm-in">каждый день в ${time('mood', 't', c.mood.t, 'Настроение: время')}</div>`)}
      ${row('tasks', 'План на день', `<div class="rm-in">каждый день в ${time('tasks', 't', c.tasks.t, 'План: время')}</div>`)}
      <p class="hint">О задаче со временем напомню за 10 минут — поставь в ней галочку «Напомнить».</p>
      <div class="acts">${c.on ? '<button type="button" class="ghost danger" id="rmOff">Выключить</button><button type="button" class="ghost" id="rmTest">Проверить</button>' : '<button type="button" class="ghost" id="rmX">Закрыть</button>'}<button type="button" class="btn" id="rmSave">${c.on ? 'Сохранить' : 'Включить'}</button></div>`);

    const pane = $('pane');
    pane.querySelectorAll('[data-days] button').forEach(b => b.addEventListener('click', () => { const on = b.classList.toggle('on'); b.setAttribute('aria-pressed', on); }));
    const read = () => {
      const n = conf();
      pane.querySelectorAll('[data-on]').forEach(i => { n[i.dataset.on].on = i.checked; });
      pane.querySelectorAll('[data-t]').forEach(i => { const [k, f] = i.dataset.t.split('.'); if (i.value) n[k][f] = i.value.slice(0, 5); });
      pane.querySelectorAll('[data-days]').forEach(g => { n[g.dataset.days].days = [...g.querySelectorAll('.on')].map(b => +b.dataset.d); });
      n.water.every = +$('rmEvery').value;
      return n;
    };
    if ($('rmX')) $('rmX').addEventListener('click', U.closeSheet);
    $('rmSave').addEventListener('click', async () => {
      const btn = $('rmSave'), was = c.on;
      Store.set('remind', read());
      btn.disabled = true; btn.textContent = 'Сохраняю…';
      try {
        if (was && isOn()) await send(); else await enable();
        U.closeSheet(); U.toast(was ? 'Расписание сохранено' : 'Готово! Сейчас придёт пробное уведомление');
        if (!was) test().catch(() => {});
      } catch (e) {
        btn.disabled = false; btn.textContent = was ? 'Сохранить' : 'Включить';
        const brave = !!navigator.brave;
        if (e.message === 'denied') U.toast('Уведомления не разрешены. Нажми на значок слева от адреса сайта → Уведомления → Разрешить');
        else if (e.name === 'AbortError') U.toast(brave ? 'Brave блокирует: Настройки → Конфиденциальность → «Использовать сервисы Google для push-сообщений»' : 'Браузер не смог подключиться к уведомлениям — попробуй ещё раз');
        else U.toast('Не получилось — проверь интернет');
      }
      App.render();
    });
    if ($('rmOff')) $('rmOff').addEventListener('click', async () => { U.closeSheet(); try { await disable(); } catch (e) {} U.toast('Напоминания выключены'); App.render(); });
    if ($('rmTest')) $('rmTest').addEventListener('click', async () => {
      try {
        const r = await test();
        U.toast(r === 'wait' ? 'Подожди 20 секунд и попробуй снова' : 'Сейчас придёт пробное уведомление');
      } catch (e) { U.toast('Не получилось — проверь интернет'); }
    });
  }

  function render() {
    $('rmBan').hidden = isOn() || Store.inClaude() || !!Store.get('remind', {}).hide;
    $('bellBtn').classList.toggle('on', isOn());
    $('bellBtn').setAttribute('aria-label', isOn() ? 'Напоминания включены' : 'Включить напоминания');
  }

  function init() {
    $('bellBtn').addEventListener('click', open);
    $('rmBanGo').addEventListener('click', open);
    $('rmBanX').addEventListener('click', () => { Store.set('remind', { ...conf(), hide: true }); U.toast('Напоминания всегда можно включить колокольчиком наверху'); });
    Store.onChange(soon);
    soon();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
    // нажали на уведомление, а приложение уже открыто
    if ('serviceWorker' in navigator && !NATIVE) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) App.go(e.data.go); });
  }

  return { init, render, open, isOn, items, done };
})();
