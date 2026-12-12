/* calendar.js — календарь на месяц: нажми на день и пиши задачи на него */
window.Cal = (() => {
  const $ = U.$;
  let month = U.today().slice(0, 7);  // 'ГГГГ-ММ'
  let sel = U.today();                // выбранный день

  // задачи хранятся так: { id: { t, d, tm, star, dl, note, done, at, cal } }
  const all = () => Store.get('tasks', {});
  const list = () => Object.entries(all()).map(([id, t]) => ({ id, ...t }));
  const cmpTime = (a, b) => (a.tm || '99') < (b.tm || '99') ? -1 : (a.tm || '99') > (b.tm || '99') ? 1 : 0;
  const sortT = a => a.sort((x, y) => (!!x.done - !!y.done) || cmpTime(x, y) || (!!y.star - !!x.star) || ((x.at || 0) - (y.at || 0)));
  const on = day => sortT(list().filter(t => t.d === day));
  const overdue = () => sortT(list().filter(t => !t.done && t.d < U.today()));
  const deadlines = () => list().filter(t => t.dl && !t.done && t.d >= U.today()).sort((a, b) => a.d < b.d ? -1 : 1);

  function save(id, t) {
    const m = { ...all() };
    if (t) m[id] = t; else delete m[id];
    Store.set('tasks', m);
  }
  function toggle(id) { const t = all()[id]; if (t) save(id, { ...t, done: !t.done }); }
  function remove(id) {
    const t = all()[id]; if (!t) return;
    if (t.cal) Rem.remove(t.cal);
    save(id, null);
    U.toast('Задача удалена', () => save(id, { ...t, cal: '' }));
  }

  // одна строка задачи
  function row(t, opt = {}) {
    const b = [];
    if (t.tm) b.push(`<span class="bd">${U.esc(t.tm)}</span>`);
    if (opt.date) { const d = U.parse(t.d); b.push(`<span class="bd">${d.getDate()} ${U.MSH[d.getMonth()]}</span>`); }
    if (t.star) b.push('<span class="bd st">★ Главное</span>');
    if (t.dl) b.push('<span class="bd dl">Дедлайн</span>');
    if (t.cal) b.push('<span class="bd rm">Напоминание</span>');
    if (t.note) b.push(`<span class="bd">${U.esc(t.note.length > 40 ? t.note.slice(0, 40) + '…' : t.note)}</span>`);
    const id = U.esc(t.id);
    return `<li class="task${t.done ? ' done' : ''}">
      <button type="button" class="ck" data-tck="${id}" aria-pressed="${!!t.done}" aria-label="Выполнено: ${U.esc(t.t)}"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg></button>
      <button type="button" class="tx" data-ted="${id}"><span class="tt">${U.esc(t.t)}</span>${b.length ? `<span class="meta">${b.join('')}</span>` : ''}</button>
      ${opt.move ? `<button type="button" class="mv" data-tmv="${id}">Сегодня</button>` : ''}</li>`;
  }

  function render() {
    const [y, m] = month.split('-').map(Number);
    $('cTitle').textContent = `${U.MN[m - 1]} ${y}`;
    const first = new Date(y, m - 1, 1);
    const start = U.addDays(U.key(first), -((first.getDay() + 6) % 7));
    const t = U.today();
    const byDay = {};
    for (const x of list()) (byDay[x.d] = byDay[x.d] || []).push(x);

    let h = '';
    for (let i = 0; i < 42; i++) {
      const k = U.addDays(start, i), d = U.parse(k);
      if (i === 35 && d.getMonth() !== m - 1) break;  // лишняя шестая неделя не нужна
      const ts = byDay[k] || [];
      const dots = ts.slice(0, 3).map(x => `<i class="${x.done ? 'ok' : ''}"></i>`).join('');
      const cls = ['day', d.getMonth() !== m - 1 && 'out', k === t && 'now', k === sel && 'sel', ts.some(x => x.dl && !x.done) && 'dl'].filter(Boolean).join(' ');
      h += `<button type="button" class="${cls}" data-cday="${k}" aria-pressed="${k === sel}" aria-label="${d.getDate()} ${U.MG[d.getMonth()]}${ts.length ? ', задач: ' + ts.length : ''}"><span>${d.getDate()}</span><span class="dots">${dots}</span></button>`;
    }
    $('cGrid').innerHTML = h;

    const sd = U.parse(sel);
    $('cDayT').textContent = (sel === t ? 'Сегодня' : U.cap(U.WF[sd.getDay()])) + `, ${sd.getDate()} ${U.MG[sd.getMonth()]}`;
    $('cToday').hidden = sel === t;

    const od = sel === t ? overdue() : [];
    $('cOver').innerHTML = od.length
      ? `<div class="over"><h3>Не успела раньше</h3><ul class="tasks">${od.map(x => row(x, { date: 1, move: 1 })).join('')}</ul><button type="button" class="ghost" id="cMoveAll">Всё на сегодня</button></div>`
      : '';
    const ts = on(sel);
    $('cList').innerHTML = ts.length ? ts.map(x => row(x)).join('') : '<li class="empty">Пока пусто. Напиши задачу выше.</li>';
  }

  // окно задачи: название, день, время, главное, дедлайн, напоминание, заметка
  function openEdit(id, day) {
    const t = id ? all()[id] : null;
    U.openSheet(`<form id="tf"><h3>${t ? 'Задача' : 'Новая задача'}</h3>
      <label class="fl">Что сделать<input class="inp" id="fT" maxlength="200" autocomplete="off"${t ? '' : ' autofocus'}></label>
      <div class="g2"><label class="fl">День<input class="inp" type="date" id="fD"></label><label class="fl">Время<input class="inp" type="time" id="fTm"></label></div>
      <label class="sw"><input type="checkbox" id="fSt"><span>Главное на день<small>Лучше не больше трёх в день</small></span></label>
      <label class="sw"><input type="checkbox" id="fDl"><span>Это дедлайн<small>Покажу отсчёт дней на главной</small></span></label>
      <label class="sw" id="fRemL"><input type="checkbox" id="fRem"><span>Напомнить<small id="fRemH"></small></span></label>
      <label class="fl" style="margin-top:8px">Заметка<textarea class="inp" id="fN" rows="2" maxlength="500"></textarea></label>
      <div class="acts">${t ? '<button type="button" class="ghost danger" id="fDel">Удалить</button>' : ''}<button type="button" class="ghost" id="fX">Отмена</button><button type="submit" class="btn">Сохранить</button></div></form>`);
    $('fT').value = t ? t.t : '';
    $('fD').value = t ? t.d : (day || sel);
    $('fTm').value = t ? t.tm || '' : '';
    $('fSt').checked = !!(t && t.star);
    $('fDl').checked = !!(t && t.dl);
    $('fRem').checked = !!(t && t.cal);
    $('fN').value = t ? t.note || '' : '';
    const hint = () => {
      const ok = !!$('fTm').value;
      $('fRem').disabled = !ok;
      $('fRemL').classList.toggle('off', !ok);
      if (!ok) $('fRem').checked = false;
      $('fRemH').textContent = ok ? Rem.hint() : 'Сначала укажи время';
    };
    hint();
    $('fTm').addEventListener('input', hint);
    $('fX').addEventListener('click', U.closeSheet);
    if (t) $('fDel').addEventListener('click', () => { U.closeSheet(); remove(id); });
    $('tf').addEventListener('submit', async e => {
      e.preventDefault();
      const title = $('fT').value.trim();
      if (!title) { $('fT').focus(); return; }
      const old = id ? all()[id] : null, tid = id || U.uid('t');
      const o = { t: title, d: $('fD').value || sel, tm: $('fTm').value || '', star: $('fSt').checked, dl: $('fDl').checked, note: $('fN').value.trim(), done: old ? !!old.done : false, at: old && old.at ? old.at : Date.now(), cal: old && old.cal ? old.cal : '' };
      const want = $('fRem').checked && !!o.tm;
      const changed = !old || old.t !== o.t || old.d !== o.d || old.tm !== o.tm;
      if (o.cal && (!want || changed)) { Rem.remove(o.cal); o.cal = ''; }
      U.closeSheet();
      save(tid, o);
      if (want && !o.cal) {
        const c = await Rem.add(o);
        const cur = all()[tid];
        if (c && cur) save(tid, { ...cur, cal: c });
      }
    });
  }

  function shiftMonth(n) {
    const [y, m] = month.split('-').map(Number);
    month = U.key(new Date(y, m - 1 + n, 1)).slice(0, 7);
    render();
  }

  function init() {
    $('cPrev').addEventListener('click', () => shiftMonth(-1));
    $('cNext').addEventListener('click', () => shiftMonth(1));
    $('cToday').addEventListener('click', () => { sel = U.today(); month = sel.slice(0, 7); render(); });
    $('cGrid').addEventListener('click', e => {
      const b = e.target.closest('[data-cday]'); if (!b) return;
      sel = b.dataset.cday;
      if (sel.slice(0, 7) !== month) month = sel.slice(0, 7);
      render();
    });
    $('cQuick').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('cQuickIn').value.trim(); if (!v) return;
      save(U.uid('t'), { t: v, d: sel, tm: '', star: false, dl: false, note: '', done: false, at: Date.now(), cal: '' });
      $('cQuickIn').value = '';
    });
    // кнопки задач работают везде: и в календаре, и на главной
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-tck],[data-ted],[data-tmv],#cMoveAll');
      if (!b || b.closest('#pane')) return;
      if (b.dataset.tck) toggle(b.dataset.tck);
      else if (b.dataset.ted) openEdit(b.dataset.ted);
      else if (b.dataset.tmv) { const t = all()[b.dataset.tmv]; if (t) save(b.dataset.tmv, { ...t, d: U.today() }); }
      else if (b.id === 'cMoveAll') {
        const m = { ...all() }, t = U.today();
        for (const x of overdue()) m[x.id] = { ...m[x.id], d: t };
        Store.set('tasks', m);
      }
    });
  }

  return { init, render, on, list, overdue, deadlines, openEdit, toggle };
})();
