/* home.js — главная: только мотивация на красивом фото и живой огонь серии дней */
window.Home = (() => {
  const $ = U.$;

  function render() {
    const d = U.today(), dd = U.parse(d);
    $('hDate').textContent = `${U.cap(U.WF[dd.getDay()])}, ${dd.getDate()} ${U.MG[dd.getMonth()]}`;
    $('qText').textContent = Quotes.today();

    const S = Streak.stats();
    const mon = U.monday(d), week = [];
    for (let i = 0; i < 7; i++) week.push(S.set.has(U.addDays(mon, i)));
    $('stN').textContent = S.cur;
    $('stWord').textContent = U.plural(S.cur, ['день подряд', 'дня подряд', 'дней подряд']);
    $('stTier').textContent = S.tier.n;
    $('stTier').style.setProperty('--tc', S.tier.c[2]);
    $('stMeta').textContent = `Рекорд ${U.days(S.best)} · всего ${U.days(S.total)}`;
    $('stWeek').innerHTML = week.map((on, i) => {
      const k = U.addDays(mon, i);
      return `<span class="${on ? 'on' : ''}${k === d ? ' now' : ''}" style="--tc:${S.tier.c[1]}">${U.WD[U.parse(k).getDay()]}</span>`;
    }).join('');
    $('streakBtn').setAttribute('aria-label', `Огонь: ${S.cur} ${U.plural(S.cur, ['день', 'дня', 'дней'])} подряд, ${S.tier.n}`);
    Streak.start($('fireCv'), S, week);
    Friends.render();
  }

  // окно «как работает огонь»: уровни пламени и последние 28 дней
  function openInfo() {
    const S = Streak.stats(), t = U.today();
    let cells = '';
    for (let i = 27; i >= 0; i--) {
      const k = U.addDays(t, -i);
      cells += `<i class="${S.set.has(k) ? 'on' : ''}" title="${k}" style="--tc:${S.tier.c[2]}"></i>`;
    }
    U.openSheet(`<h3>Огонь серии</h3>
      <p class="mute" style="margin:-6px 0 14px">Заходи каждый день — огонь растёт и меняет цвет. Пропустишь день — серия начнётся заново.</p>
      <div class="tiers">${Streak.TIERS.slice(1).map(x => `<div class="${S.best >= x.min ? 'got' : ''}"><i style="background:radial-gradient(circle at 50% 70%, ${x.c[0]}, ${x.c[1]} 35%, ${x.c[2]} 65%, ${x.c[3]})"></i><b>${x.n}</b><span>от ${U.days(x.min)}</span></div>`).join('')}</div>
      <h3 style="margin-top:16px">Последние 4 недели</h3>
      <div class="days28">${cells}</div>
      <div class="acts"><button type="button" class="btn" id="stX">Понятно</button></div>`);
    U.$('stX').addEventListener('click', U.closeSheet);
  }

  function init() {
    $('streakBtn').addEventListener('click', openInfo);
  }

  return { init, render };
})();
