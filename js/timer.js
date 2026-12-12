/* timer.js — время: секундомер для уроков и тренировок (как в YPT) с кольцом дневной цели.
   Нажала «Старт» — время идёт, даже если закрыть приложение. Нажала «Стоп» — сессия сохранилась. */
window.Timer = (() => {
  const $ = U.$;
  const K = {
    study: { n: 'Уроки', c: 'var(--c-study)', goal: 'studyGoal', def: 120 },
    sport: { n: 'Тренировки', c: 'var(--c-sport)', goal: 'sportGoal', def: 30 }
  };
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>';
  const STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';

  // данные: { 'ГГГГ-ММ-ДД': [ { k: 'study'|'sport', sec, s: '14:05' } ] }, идущий таймер: { k, start }
  const data = () => Store.get('time', {});
  const run = () => Store.get('timer', null);
  const sessions = day => data()[day] || [];
  const goal = k => (Store.get('profile', {})[K[k].goal] || K[k].def) * 60;  // в секундах

  function totals(day) {
    const r = { study: 0, sport: 0 };
    for (const s of sessions(day)) if (s.k in r) r[s.k] += s.sec || 0;
    const R = run();
    if (R && U.key(new Date(R.start)) === day) r[R.k] += Math.max(0, (Date.now() - R.start) / 1000);
    return r;
  }

  function push(day, s) { Store.set('time', { ...data(), [day]: [...sessions(day), s] }); }

  function start(k, withNick) {
    const R = run();
    if (R && R.k === k && !withNick) { stop(false); return; }   // повторное нажатие — стоп
    if (R) stop(true);                                          // переключение — старое сохраняем
    Store.set('timer', { k, start: Date.now(), with: withNick || '' });
    U.toast(withNick ? `Занимаешься вместе с @${withNick}` : `${K[k].n}: время пошло`);
  }
  function stop(silent) {
    const R = run(); if (!R) return;
    const sec = Math.round((Date.now() - R.start) / 1000);
    Store.set('timer', null);
    if (sec < 10) { if (!silent) U.toast('Слишком коротко — не сохранено'); return; }
    const st = new Date(R.start);
    push(U.key(st), { k: R.k, sec, s: `${U.pad(st.getHours())}:${U.pad(st.getMinutes())}` });
    if (sec > 6 * 3600) U.toast('Похоже, таймер забыли выключить — удали лишнюю сессию');
    else if (!silent) U.toast(`${K[R.k].n}: +${U.dur(sec)}`);
  }

  // кольцо цели: процент в центре
  function ringHTML(k, sec, size) {
    const p = sec / goal(k);
    return U.ring(p, K[k].c, size, size > 100 ? 12 : 9, `<b>${Math.round(p * 100)}%</b><small>цели</small>`);
  }
  // кнопка старт/стоп
  function btnHTML(k, on, attr) {
    return `<button type="button" class="pill play${on ? ' on' : ''}" ${attr}="${k}" aria-label="${on ? 'Стоп' : 'Старт'}: ${K[k].n}">${on ? STOP + 'Стоп' : PLAY + 'Старт'}</button>`;
  }

  function render() {
    const d = U.today(), t = totals(d), R = run(), all = t.study + t.sport;
    $('tTotal').textContent = U.clock(all);
    $('tSplit').innerHTML = all ? `<i style="width:${t.study / all * 100}%;background:${K.study.c}"></i><i style="width:${t.sport / all * 100}%;background:${K.sport.c}"></i>` : '';
    $('tNow').textContent = R ? `Идёт: ${K[R.k].n}${R.with ? ' · вместе с @' + R.with : ''}` : '';
    $('tSubjs').innerHTML = Object.keys(K).map(k => {
      const on = !!(R && R.k === k);
      return `<div class="subj glass">
        <div class="th">${U.icon(k)}<span class="tag">цель ${U.dur(goal(k))}</span></div>
        <div id="tr-${k}">${ringHTML(k, t[k], 118)}</div>
        <span class="name">${K[k].n}</span>
        <span class="sub" id="ts-${k}">${on ? U.clock(t[k]) : U.dur(t[k])}</span>
        ${btnHTML(k, on, 'data-k')}
      </div>`;
    }).join('');
    const list = sessions(d).map((s, i) => ({ ...s, i })).reverse();
    $('tLog').innerHTML = list.length
      ? list.map(s => `<li><i style="background:${(K[s.k] || K.study).c}"></i>${(K[s.k] || K.study).n}<span class="when">${U.esc(s.s || '')}</span><span class="d">${U.dur(s.sec)}</span><button type="button" class="x" data-tdel="${s.i}" aria-label="Удалить сессию">×</button></li>`).join('')
      : '<li class="empty">Нажми «Старт» у уроков или тренировок, чтобы начать.</li>';
  }

  // каждую секунду обновляем только цифры и кольцо, а не весь экран
  function tick() {
    const R = run(); if (!R) return;
    const t = totals(U.today()), k = R.k;
    if (App.view() === 'time') {
      $('tTotal').textContent = U.clock(t.study + t.sport);
      if ($('ts-' + k)) $('ts-' + k).textContent = U.clock(t[k]);
      if ($('tr-' + k)) $('tr-' + k).innerHTML = ringHTML(k, t[k], 118);
    }
    if (App.view() === 'home') {
      if ($('hs-' + k)) $('hs-' + k).textContent = U.clock(t[k]);
      if ($('hr-' + k)) $('hr-' + k).innerHTML = ringHTML(k, t[k], 86);
    }
  }

  function openManual() {
    U.openSheet(`<form id="mf"><h3>Добавить время</h3>
      <div class="chips" id="mfK"><button type="button" class="chip on" data-k="study">Уроки</button><button type="button" class="chip" data-k="sport">Тренировки</button></div>
      <div class="g2" style="margin-top:12px"><label class="fl">Минут<input class="inp" type="number" id="mfMin" min="1" max="600" value="30" inputmode="numeric"></label><label class="fl">День<input class="inp" type="date" id="mfD"></label></div>
      <div class="acts"><button type="button" class="ghost" id="mfX">Отмена</button><button class="btn" type="submit">Добавить</button></div></form>`);
    let k = 'study';
    $('mfD').value = U.today();
    $('mfK').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; k = b.dataset.k; $('mfK').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); });
    $('mfX').addEventListener('click', U.closeSheet);
    $('mf').addEventListener('submit', e => {
      e.preventDefault();
      const min = Math.round(+$('mfMin').value);
      if (!(min > 0 && min <= 600)) { $('mfMin').focus(); return; }
      push($('mfD').value || U.today(), { k, sec: min * 60, s: 'вручную' });
      U.closeSheet();
      U.toast(`${K[k].n}: +${U.dur(min * 60)}`);
    });
  }

  function init() {
    $('tSubjs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) start(b.dataset.k); });
    $('tManual').addEventListener('click', openManual);
    $('tLog').addEventListener('click', e => {
      const b = e.target.closest('[data-tdel]'); if (!b) return;
      const d = U.today(), a = [...sessions(d)], [s] = a.splice(+b.dataset.tdel, 1);
      Store.set('time', { ...data(), [d]: a });
      U.toast('Сессия удалена', () => push(d, s));
    });
    setInterval(tick, 1000);
  }

  return { init, render, totals, start, run, sessions, goal, ringHTML, btnHTML, K };
})();
