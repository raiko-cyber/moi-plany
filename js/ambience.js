/* ambience.js — тихие звуки кабинетов, собранные из шума прямо в браузере (без файлов):
   библиотека — дождь и часы, лаборатория — гул приборов и пузырьки,
   кафешка — гул голосов и звон чашек, дом — потрескивание камина.
   На iPhone звук не слышно, если включён беззвучный режим (переключатель сбоку). */
window.Ambience = (() => {
  let ac = null, out = null, room = '', nodes = [], timers = [], on = false;

  function noise(kind) {  // 2 секунды белого или «коричневого» шума по кругу
    const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start();
    nodes.push(s);
    return s;
  }
  function chain(src, ...list) { let n = src; for (const x of list) { n.connect(x); n = x; nodes.push(x); } n.connect(out); }
  const filt = (type, f, q = 0.7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  function lfo(param, rate, depth) { const o = ac.createOscillator(), g = gain(depth); o.frequency.value = rate; o.connect(g); g.connect(param); o.start(); nodes.push(o, g); }
  function every(min, max, fn) { const t = () => { if (!on) return; fn(); timers.push(setTimeout(t, min + Math.random() * (max - min))); }; timers.push(setTimeout(t, min)); }

  function blip(f1, f2, dur, vol, type = 'sine') {  // короткий звук: пузырёк, звон, тиканье
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function crack(vol) {  // щелчок полена
    const len = Math.floor(ac.sampleRate * 0.03), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = ac.createBufferSource(), f = filt('highpass', 1500 + Math.random() * 2500), g = gain(vol);
    s.buffer = b; s.connect(f); f.connect(g); g.connect(out); s.start();
  }

  const BUILD = {
    library() {
      const g = gain(0.22); chain(noise('white'), filt('bandpass', 1400, 0.5), filt('lowpass', 5000), g); lfo(g.gain, 0.07, 0.06);
      chain(noise('brown'), filt('lowpass', 400), gain(0.12));
      every(1000, 1000, () => blip(2600, 2400, 0.03, 0.025, 'triangle'));
    },
    lab() {
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.frequency.value = 100; o2.frequency.value = 200.6; o1.start(); o2.start();
      const h = gain(0.025); o1.connect(h); o2.connect(h); h.connect(out); nodes.push(o1, o2, h);
      chain(noise('white'), filt('lowpass', 900), gain(0.05));
      every(250, 1400, () => blip(300 + Math.random() * 300, 900 + Math.random() * 500, 0.07, 0.05));
    },
    cafe() {
      const g = gain(0.3); chain(noise('brown'), filt('bandpass', 420, 0.6), g); lfo(g.gain, 0.23, 0.1);
      chain(noise('white'), filt('bandpass', 2200, 1.2), gain(0.012));
      every(1800, 6000, () => { const f = 2600 + Math.random() * 1400; blip(f, f * 0.98, 0.5, 0.03); blip(f * 2.7, f * 2.6, 0.3, 0.012); });
    },
    home() {
      const g = gain(0.35); chain(noise('brown'), filt('lowpass', 600), g); lfo(g.gain, 0.4, 0.08);
      every(60, 700, () => crack(0.05 + Math.random() * 0.12));
    }
  };

  function stopAll() {
    timers.forEach(clearTimeout); timers = [];
    nodes.forEach(n => { try { n.stop && n.stop(); } catch (e) { } try { n.disconnect(); } catch (e) { } });
    nodes = [];
  }
  function start(id) {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return false;
      ac = new A(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    stopAll(); on = true; room = id;
    (BUILD[id] || BUILD.home)();
    return true;
  }
  function stop() { on = false; stopAll(); }
  function toggle(id) { if (on) { stop(); return false; } return start(id); }
  function set(id) { if (on && id !== room) start(id); }

  return { toggle, set, stop, playing: () => on };
})();
