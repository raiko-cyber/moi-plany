/* profile.js — профиль: фото, имя, уровень и опыт, статистика, достижения, фото для главной */
window.Profile = (() => {
  const $ = U.$;
  const PHOTOS = [
    { id: 'forest', n: 'Зимний лес', src: 'img/forest.jpg', th: 'img/forest-s.jpg' },
    { id: 'mountains', n: 'Горы на рассвете', src: 'img/mountains.jpg', th: 'img/mountains-s.jpg' },
    { id: 'aurora', n: 'Северное сияние', src: 'img/aurora.jpg', th: 'img/aurora-s.jpg' }
  ];
  const BADGE_IC = {
    fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.6 2.3-4.8.4 1.6 1.2 2.3 2 2.6C11 8.4 11 6 12 3z"/>'
  };
  const icon = k => BADGE_IC[k] ? `<span class="chip-ic ic-sport"><svg viewBox="0 0 24 24" aria-hidden="true">${BADGE_IC[k]}</svg></span>` : U.icon(k);

  // фон главной: одно из своих фото или загруженное
  function applyBg() {
    const s = Store.get('settings', {}), own = Store.get('bgphoto', '');
    let url;
    if (s.bg === 'custom' && /^data:image\//.test(own)) url = own;
    else url = new URL((PHOTOS.find(p => p.id === s.bg) || PHOTOS[0]).src, document.baseURI).href;
    if (document.body.dataset.bgUrl !== url) {
      document.body.dataset.bgUrl = url;
      document.body.style.setProperty('--photo', `url("${url}")`);
    }
  }

  // уменьшаем своё фото, чтобы оно поместилось в хранилище
  function shrinkBg(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 760 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let q = 0.78, out = c.toDataURL('image/jpeg', q);
        while (out.length > 230000 && q > 0.4) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        resolve(out);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // шестиугольный значок уровня
  function hex(lvl) {
    return `<svg class="hex" viewBox="0 0 60 66" aria-hidden="true"><defs><linearGradient id="hexg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".55" stop-color="#f26b2c"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
      <path d="M30 2 56 17v32L30 64 4 49V17z" fill="url(#hexg)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
      <text x="30" y="40" text-anchor="middle">${lvl}</text></svg>`;
  }

  function render() {
    const p = Store.get('profile', {}), I = Level.info(), S = Streak.stats();
    const pct = I.into / I.need;
    const ava = p.photo && /^data:image\//.test(p.photo) ? `<img src="${U.esc(p.photo)}" alt="">` : `<span>${U.esc((p.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
    $('pfHead').innerHTML = `
      <div class="pf-ava">${U.ring(pct, 'var(--accent)', 124, 6, '')}<div class="pf-img">${ava}</div>${hex(I.lvl)}</div>
      <h2 class="pf-name">${U.esc(p.name || 'Твоё имя')}</h2>
      <p class="pf-title">Уровень ${I.lvl} · ${U.esc(I.title)}</p>
      <div class="pf-xp"><div class="prog"><i style="width:${(pct * 100).toFixed(1)}%"></i></div><span>${I.into} / ${I.need} опыта до уровня ${I.lvl + 1} · всего ${I.total}</span></div>
      <button type="button" class="ghost" id="pfEdit">Изменить профиль</button>`;
    $('pfEdit').addEventListener('click', Header.openAccount);

    $('pfAvas').innerHTML = Avatars.grid(p.ava || 0);

    $('pfStats').innerHTML = [
      [S.cur, U.plural(S.cur, ['день подряд', 'дня подряд', 'дней подряд']), 'fire'],
      [S.total, U.plural(S.total, ['день в приложении', 'дня в приложении', 'дней в приложении']), 'stats'],
      [I.c.tasks, U.plural(I.c.tasks, ['задача сделана', 'задачи сделано', 'задач сделано']), 'tasks'],
      [U.durShort(I.c.study + I.c.sport), 'учёбы и спорта', 'study']
    ].map(([v, n, k]) => `<div class="glass pf-st">${icon(k)}<b>${v}</b><span>${n}</span></div>`).join('');

    const B = Level.badges(I);
    $('pfBadgeN').textContent = `${B.filter(b => b.ok).length} из ${B.length}`;
    $('pfBadges').innerHTML = B.map(b => `<div class="glass bdg${b.ok ? ' ok' : ''}">
      <div class="bdg-ic">${icon(b.ic)}${b.ok ? '' : '<i class="lock"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></i>'}</div>
      <b>${b.n}</b><span>${b.d}</span>
      <div class="prog"><i style="width:${b.have / b.goal * 100}%"></i></div><small>${b.have} / ${b.goal}</small></div>`).join('');

    const s = Store.get('settings', {}), cur = s.bg || 'forest', own = Store.get('bgphoto', '');
    $('pfBgs').innerHTML = PHOTOS.map(ph => `<button type="button" class="bgc${cur === ph.id ? ' on' : ''}" data-bg="${ph.id}" aria-pressed="${cur === ph.id}"><img src="${ph.th}" alt=""><span>${ph.n}</span></button>`).join('')
      + `<label class="bgc own${cur === 'custom' ? ' on' : ''}">${/^data:image\//.test(own) ? `<img src="${U.esc(own)}" alt="">` : '<span class="plus">+</span>'}<span>Своё фото</span><input type="file" accept="image/*" id="pfBgIn" hidden></label>`;

    $('pfXp').innerHTML = I.parts.map(r => `<div class="xr"><span>${r.n}</span><b>${r.xp}</b><small>${r.got} XP</small></div>`).join('');
  }

  function init() {
    $('pfAvas').addEventListener('click', async e => {
      const b = e.target.closest('[data-ava]'); if (!b) return;
      try { await Avatars.pick(+b.dataset.ava); U.toast('Аватарка обновлена'); Friends.soon(); } catch (err) { U.toast('Не получилось открыть картинку'); }
    });
    $('pfBgs').addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      Store.set('settings', { ...Store.get('settings', {}), bg: b.dataset.bg });
      U.toast('Фото на главной обновлено');
    });
    $('pfBgs').addEventListener('change', async e => {
      if (e.target.id !== 'pfBgIn') return;
      const f = e.target.files[0]; if (!f) return;
      try {
        const data = await shrinkBg(f);
        Store.set('bgphoto', data);
        Store.set('settings', { ...Store.get('settings', {}), bg: 'custom' });
        U.toast('Твоё фото теперь на главной');
      } catch (err) { U.toast('Не получилось открыть фото'); }
    });
  }

  return { init, render, applyBg, PHOTOS };
})();
