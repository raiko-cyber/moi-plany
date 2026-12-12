/* level.js — уровень и опыт (XP).
   Опыт считается из того, что ты уже сделала, поэтому его нельзя «потерять»:
   задача +10, день в приложении +5, цель по воде +15, настроение за день +5,
   уроки +1 за каждые 5 минут, тренировки +1 за каждые 3 минуты. */
window.Level = (() => {
  const TITLES = ['Новичок', 'Ученица', 'Старательная', 'Упорная', 'Целеустремлённая', 'Мастер фокуса', 'Звезда', 'Чемпионка', 'Легенда', 'Великая'];
  const need = n => 100 + 50 * (n - 1);  // сколько опыта нужно с уровня n на n+1

  function counts() {
    const tasks = Object.values(Store.get('tasks', {})).filter(t => t && t.done).length;
    const g = Water.goal();
    let waterDays = 0, moodDays = 0, moods = 0, study = 0, sport = 0;
    for (const a of Object.values(Store.get('water', {}))) if ((a || []).reduce((s, x) => s + (+x || 0), 0) >= g) waterDays++;
    for (const a of Object.values(Store.get('mood', {}))) if (a && a.length) { moodDays++; moods += a.length; }
    for (const a of Object.values(Store.get('time', {}))) for (const s of a || []) { if (s.k === 'study') study += s.sec || 0; else if (s.k === 'sport') sport += s.sec || 0; }
    const S = Streak.stats();
    return { tasks, waterDays, moodDays, moods, study, sport, days: S.total, best: S.best, cur: S.cur };
  }

  const RULES = [
    { k: 'tasks', n: 'Выполненная задача', xp: '+10', calc: c => c.tasks * 10 },
    { k: 'days', n: 'День в приложении', xp: '+5', calc: c => c.days * 5 },
    { k: 'water', n: 'Цель по воде за день', xp: '+15', calc: c => c.waterDays * 15 },
    { k: 'mood', n: 'Настроение за день', xp: '+5', calc: c => c.moodDays * 5 },
    { k: 'study', n: 'Уроки, каждые 5 минут', xp: '+1', calc: c => Math.floor(c.study / 300) },
    { k: 'sport', n: 'Тренировки, каждые 3 минуты', xp: '+1', calc: c => Math.floor(c.sport / 180) }
  ];

  function info() {
    const c = counts();
    const parts = RULES.map(r => ({ ...r, got: r.calc(c) }));
    const total = parts.reduce((s, p) => s + p.got, 0);
    let lvl = 1, into = total;
    while (into >= need(lvl)) { into -= need(lvl); lvl++; }
    const title = lvl <= TITLES.length ? TITLES[lvl - 1] : `${TITLES[TITLES.length - 1]} ${lvl - TITLES.length + 1}`;
    return { c, parts, total, lvl, into, need: need(lvl), title };
  }

  // достижения: v — сколько есть, goal — сколько нужно
  const BADGES = [
    { n: 'Первый шаг', d: 'Выполни первую задачу', ic: 'tasks', goal: 1, v: c => c.tasks },
    { n: 'Неделя огня', d: '7 дней подряд в приложении', ic: 'fire', goal: 7, v: c => c.best },
    { n: 'Водный баланс', d: 'Цель по воде 7 дней', ic: 'water', goal: 7, v: c => c.waterDays },
    { n: 'Банка радости', d: '30 записей настроения', ic: 'mood', goal: 30, v: c => c.moods },
    { n: '10 часов учёбы', d: 'Уроки за всё время', ic: 'study', goal: 10, v: c => Math.floor(c.study / 3600) },
    { n: 'Спортсменка', d: '5 часов тренировок', ic: 'sport', goal: 5, v: c => Math.floor(c.sport / 3600) },
    { n: 'Мастер задач', d: '50 выполненных задач', ic: 'tasks', goal: 50, v: c => c.tasks },
    { n: 'Месяц огня', d: '30 дней подряд', ic: 'fire', goal: 30, v: c => c.best }
  ];
  function badges(I) {
    const c = (I || info()).c;
    return BADGES.map(b => { const v = Math.min(b.v(c), b.goal); return { ...b, have: v, ok: v >= b.goal }; });
  }

  return { info, badges, need, TITLES };
})();
