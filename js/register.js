/* register.js — регистрация при первом входе: придумай никнейм.
   Как в рилсе: поле разлетается на плитки-буквы, проверяет ник и снова собирается в одно зелёное поле. */
window.Register = (() => {
  const $ = U.$;
  const RE = /^[a-z0-9_.]{3,20}$/;
  let timer = null, done = null, busy = false, ava = 0;

  const account = () => Store.get('account', null);
  const need = () => !account();

  function hint(text, cls) { const h = $('regHint'); h.textContent = text; h.className = 'reg-hint' + (cls ? ' ' + cls : ''); }

  function check() {
    const v = $('regNick').value.trim().toLowerCase();
    $('regGo').disabled = !RE.test(v);
    clearTimeout(timer);
    if (!v) { hint('3–20 символов: латиница, цифры, _ и .'); return; }
    if (!RE.test(v)) { hint('Только латиница, цифры, _ и . — от 3 до 20 символов', 'bad'); return; }
    if (!Cloud.ok()) { hint('Красивый ник!', 'good'); return; }
    hint('Проверяю…');
    timer = setTimeout(async () => {
      try {
        const free = await Cloud.rpc('mp_nick_free', { p_nick: v });
        if ($('regNick').value.trim().toLowerCase() !== v) return;
        hint(free ? `@${v} свободен` : `@${v} уже занят — попробуй другой`, free ? 'good' : 'bad');
        $('regGo').disabled = !free;
      } catch (e) { hint('Нет связи с сервером — ник проверю позже'); }
    }, 450);
  }

  // плитки с буквами ника
  function tiles(v) {
    $('nickTiles').innerHTML = ('@' + v).split('').map((ch, i) => `<i style="--i:${i}">${U.esc(ch)}</i>`).join('');
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const nick = $('regNick').value.trim().toLowerCase(), name = $('regName').value.trim();
    if (!RE.test(nick)) return;
    busy = true;
    const box = $('nickBox'), btn = $('regGo');
    tiles(nick);
    box.className = 'nick split';
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span>Проверяю ник';
    let acc = null;
    try {
      if (Cloud.ok()) {
        const sec = Cloud.secret();
        const r = await Cloud.rpc('mp_register', { p_nick: nick, p_name: name, p_secret: sec });
        acc = { id: r.id, nick: r.nick, name, secret: sec };
      } else {
        acc = { id: '', nick, name, secret: '', local: true };
      }
    } catch (err) {
      const taken = /nick_taken|duplicate|unique/i.test(err.message || '');
      if (taken) {
        busy = false;
        box.className = 'nick split shake';
        hint(`@${nick} уже занят — попробуй другой`, 'bad');
        btn.innerHTML = 'Продолжить';
        setTimeout(() => { box.className = 'nick'; btn.disabled = false; $('regNick').focus(); }, 700);
        return;
      }
      // сервер друзей недоступен — не держим у входа: ник сохраняем и подключим позже сами
      acc = { id: '', nick, name, secret: '', local: true };
    }
    await new Promise(r => setTimeout(r, 650));
    box.className = 'nick ok';                // плитки собираются в одно зелёное поле
    $('nickOk').textContent = '@' + nick;
    hint(acc.local && Cloud.ok() ? 'Ник сохранён — с друзьями подключу, когда сервер ответит' : 'Ник твой!', 'good');
    btn.innerHTML = '<span class="spin"></span>Входим';
    Store.set('account', acc);
    if (name) Store.set('profile', { ...Store.get('profile', {}), name });
    if (ava) Avatars.pick(ava).catch(() => {});
    setTimeout(() => {
      $('reg').classList.add('out');
      setTimeout(() => { $('reg').hidden = true; $('reg').classList.remove('out'); busy = false; if (done) done(); }, 450);
    }, 1100);
  }

  function open(onDone) {
    done = onDone;
    $('reg').hidden = false;
    $('regName').value = Store.get('profile', {}).name || '';
    $('regNick').value = '';
    ava = Store.get('profile', {}).ava || 0;
    $('regAvas').innerHTML = Avatars.grid(ava);
    $('nickBox').className = 'nick';
    $('regGo').innerHTML = 'Продолжить';
    check();
    setTimeout(() => $('regNick').focus(), 300);
  }

  // старый ник на сайте без связи: дозарегистрировать, когда появится интернет
  let finishing = false;
  async function finishLocal() {
    const a = account();
    if (!a || !a.local || !Cloud.ok() || finishing) return;
    finishing = true;
    try {
      const sec = Cloud.secret();
      const r = await Cloud.rpc('mp_register', { p_nick: a.nick, p_name: a.name || '', p_secret: sec });
      Store.set('account', { id: r.id, nick: r.nick, name: a.name || '', secret: sec });
    } catch (e) {
      if (/nick_taken|duplicate|unique/i.test(e.message || '')) { Store.set('account', null); open(() => Friends.start()); }
    }
    finishing = false;
  }

  function init() {
    $('regNick').addEventListener('input', () => {
      const v = $('regNick').value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
      if (v !== $('regNick').value) $('regNick').value = v;
      check();
    });
    $('regForm').addEventListener('submit', submit);
    $('regAvas').addEventListener('click', e => {
      const b = e.target.closest('[data-ava]'); if (!b) return;
      ava = +b.dataset.ava;
      $('regAvas').querySelectorAll('.ava-o').forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
    });
  }

  return { init, open, need, finishLocal };
})();
