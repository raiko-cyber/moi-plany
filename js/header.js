/* header.js — верх приложения: аккаунт (фото, имя, цель по воде), кнопка Claude и смена темы */
window.Header = (() => {
  const $ = U.$;
  let sample = null;  // «спросить Claude» — работает, когда приложение открыто в Claude
  if (Store.inClaude()) window.claude.use('sample').then(s => { sample = s || null; }).catch(() => {});

  const prof = () => Store.get('profile', {});
  const settings = () => Store.get('settings', {});
  const KEYS = ['profile', 'settings', 'tasks', 'water', 'mood', 'time'];

  function greet() {
    const h = new Date().getHours();
    return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  }
  function avatarHTML(p) {
    return p.photo && /^data:image\//.test(p.photo)
      ? `<img src="${U.esc(p.photo)}" alt="">`
      : `<span>${U.esc((p.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
  }

  function applyMode() {
    const m = settings().mode;
    const root = document.documentElement;
    if (m) root.classList.toggle('night', m === 'night');
    const night = root.classList.contains('night');
    $('themeBtn').setAttribute('aria-checked', String(!night));  // огонь горит = светлая тема
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = document.body.classList.contains('home') ? '#1b2836' : (night ? '#17110d' : '#e7d2bc');
  }

  function render() {
    const p = prof();
    $('helloSm').textContent = greet();
    $('helloLv').textContent = 'ур. ' + Level.info().lvl;
    $('helloName').textContent = p.name || 'Аккаунт';
    const ok = p.photo && /^data:image\//.test(p.photo);
    $('accImg').hidden = !ok;
    $('accIni').hidden = !!ok;
    if (ok) $('accImg').src = p.photo;
    else $('accIni').textContent = (p.name || '?').trim().charAt(0).toUpperCase() || '?';
    applyMode();
  }

  function toggleMode() {
    const night = !document.documentElement.classList.contains('night');
    Store.set('settings', { ...settings(), mode: night ? 'night' : 'day' });
    applyMode();
  }

  // уменьшаем фото до 256×256, чтобы оно быстро грузилось и мало весило
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const s = 256, c = document.createElement('canvas');
        c.width = c.height = s;
        const side = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, s, s);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  function openAccount() {
    const p = prof();
    let photo = p.photo || '';
    const goals = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000];
    U.openSheet(`<h3>Аккаунт</h3>
      <div class="accph"><div class="avatar" id="aPrev">${avatarHTML(p)}</div>
        <div class="row"><label class="ghost filebtn">Выбрать фото<input type="file" accept="image/*" id="aFile" hidden></label><button type="button" class="ghost" id="aNoPh">Убрать</button></div></div>
      <label class="fl">Как тебя зовут<input class="inp" id="aName" maxlength="40" autocomplete="given-name"></label>
      <label class="fl">Цель по воде в день<select class="inp" id="aGoal">${goals.map(g => `<option value="${g}">${U.liters(g)} л</option>`).join('')}</select></label>
      <div class="g2"><label class="fl">Уроки в день<select class="inp" id="aStudy">${[30, 60, 90, 120, 150, 180, 240].map(m => `<option value="${m}">${U.dur(m * 60)}</option>`).join('')}</select></label>
      <label class="fl">Тренировки в день<select class="inp" id="aSport">${[15, 20, 30, 45, 60, 90].map(m => `<option value="${m}">${U.dur(m * 60)}</option>`).join('')}</select></label></div>
      ${Store.inClaude() ? '<p class="hint">Данные сохраняются в твоём аккаунте Claude.</p>' : `
      <div class="sw" style="cursor:default"><span>Резервная копия<small>Данные хранятся только на этом устройстве — иногда сохраняй копию.</small></span></div>
      <div class="row"><button type="button" class="ghost" id="aOut">Сохранить копию</button><label class="ghost filebtn">Загрузить копию<input type="file" accept=".json,application/json" id="aIn" hidden></label></div>`}
      <div class="acts"><button type="button" class="ghost" id="aX">Закрыть</button><button type="button" class="btn" id="aSave">Сохранить</button></div>`);
    $('aName').value = p.name || '';
    $('aGoal').value = String(p.waterGoal || 2000);
    $('aStudy').value = String(p.studyGoal || 120);
    $('aSport').value = String(p.sportGoal || 30);
    $('aFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { photo = await shrink(f); $('aPrev').innerHTML = avatarHTML({ photo }); }
      catch (err) { U.toast('Не получилось открыть фото'); }
    });
    $('aNoPh').addEventListener('click', () => { photo = ''; $('aPrev').innerHTML = avatarHTML({ name: $('aName').value }); });
    $('aX').addEventListener('click', U.closeSheet);
    $('aSave').addEventListener('click', () => {
      Store.set('profile', { ...prof(), name: $('aName').value.trim(), photo, ava: photo === prof().photo ? prof().ava : 0, waterGoal: +$('aGoal').value, studyGoal: +$('aStudy').value, sportGoal: +$('aSport').value });
      U.closeSheet();
      U.toast('Сохранено');
    });
    if ($('aOut')) {
      $('aOut').addEventListener('click', () => {
        const all = {}; for (const k of KEYS) all[k] = Store.get(k, null);
        U.download(`moi-plany-${U.today()}.json`, JSON.stringify(all), 'application/json');
      });
      $('aIn').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const v = JSON.parse(await f.text());
          if (!v || typeof v !== 'object' || !('tasks' in v)) throw new Error('bad');
          for (const k of KEYS) if (v[k] !== undefined && v[k] !== null) Store.set(k, v[k]);
          U.closeSheet(); U.toast('Копия загружена');
        } catch (err) { U.toast('Это не файл копии «Мои планы»'); }
      });
    }
  }

  // короткая сводка для Claude, чтобы он отвечал по делу
  function context() {
    const d = U.today();
    const ts = Cal.on(d);
    const t = Timer.totals(d);
    const w = Stats.summary(7);
    const m = Mood.entries(d);
    return [
      `Сегодня ${d}.`,
      `Задачи на сегодня: ${ts.length ? ts.map(x => (x.done ? '[сделано] ' : '') + x.t).join('; ') : 'нет'}.`,
      `Просрочено: ${Cal.overdue().length}. Ближайшие дедлайны: ${Cal.deadlines().slice(0, 3).map(x => x.t + ' (' + x.d + ')').join('; ') || 'нет'}.`,
      `Вода сегодня: ${U.liters(Water.total(d))} л из цели ${U.liters(Water.goal())} л.`,
      `Настроение сегодня: ${m.length ? m.map(x => Mood.byV(x.m).n).join(', ') : 'не отмечено'}.`,
      `Сегодня уроки ${U.dur(t.study)}, тренировки ${U.dur(t.sport)}.`,
      `За 7 дней: уроки ${U.dur(w.study)}, тренировки ${U.dur(w.sport)}, задач сделано ${w.done} из ${w.all}, вода в среднем ${U.liters(w.waterAvg)} л в день.`
    ].join('\n');
  }

  function openClaude() {
    if (!Store.inClaude()) { window.open('https://claude.ai/new', '_blank', 'noopener'); return; }
    if (!sample) {
      U.openSheet(`<h3>Claude</h3><p>Здесь Claude пока недоступен. Можно открыть его отдельно: <a href="https://claude.ai/new" target="_blank" rel="noopener">claude.ai</a></p><div class="acts"><button type="button" class="btn" id="qX">Понятно</button></div>`);
      $('qX').addEventListener('click', U.closeSheet);
      return;
    }
    const Q = {
      plan: 'Составь мне короткий план на завтра по моим задачам и дедлайнам. Не больше трёх главных дел.',
      cheer: 'Поддержи меня и дай один маленький шаг, с которого начать прямо сейчас.',
      week: 'Разбери мою неделю: что получается хорошо и что одно стоит улучшить.'
    };
    U.openSheet(`<h3>Спросить Claude</h3>
      <div class="chips"><button type="button" class="chip" data-q="plan">План на завтра</button><button type="button" class="chip" data-q="cheer">Поддержи меня</button><button type="button" class="chip" data-q="week">Разбери неделю</button></div>
      <form class="ask-f" id="qF"><textarea class="inp" id="qIn" rows="2" maxlength="600" placeholder="Или напиши свой вопрос…"></textarea><button class="btn" type="submit">Спросить</button></form>
      <div class="ask-out" id="qOut" aria-live="polite"></div>
      <div class="acts"><button type="button" class="ghost" id="qX">Закрыть</button></div>`);
    let ctl = null;
    async function ask(q) {
      if (!q) return;
      if (ctl) ctl.abort();
      ctl = new AbortController();
      $('qOut').textContent = 'Думаю…';
      const prompt = 'Ты — тёплый и конкретный помощник в приложении-планере девушки-студентки. Отвечай по-русски, коротко (до 120 слов), без markdown-разметки; если нужен список — строки с дефисом.\n\nДанные из приложения:\n' + context() + '\n\nЗапрос: ' + q;
      try {
        const r = await sample(prompt, { cache: false, signal: ctl.signal, onText: ({ text }) => { if ($('qOut')) $('qOut').textContent = text; } });
        if ($('qOut')) $('qOut').textContent = r.text;
      } catch (e) {
        if (!$('qOut') || (e && e.name === 'AbortError')) return;
        $('qOut').textContent = e && e.code === 'rate_limited' ? 'Слишком много вопросов подряд — попробуй через минуту.' : e && e.code === 'not_granted' ? 'Нужно разрешить приложению спрашивать Claude.' : 'Не получилось получить ответ.';
      }
    }
    $('pane').querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => ask(Q[b.dataset.q])));
    $('qF').addEventListener('submit', e => { e.preventDefault(); ask($('qIn').value.trim()); });
    $('qX').addEventListener('click', () => { if (ctl) ctl.abort(); U.closeSheet(); });
  }

  function init() {
    $('themeBtn').addEventListener('click', toggleMode);
    applyMode();
    requestAnimationFrame(() => requestAnimationFrame(() => $('themeBtn').classList.remove('no-anim')));
    $('accBtn').addEventListener('click', () => App.go('profile'));
    $('claudeBtn').addEventListener('click', openClaude);
  }

  return { init, render, openAccount };
})();
