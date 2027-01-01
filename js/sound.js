// Dźwięki liczone na żywo w Web Audio, bez żadnych plików.
globalThis.SZ = globalThis.SZ || {};

(() => {
  let ac = null, out = null, noise = null, muted = false;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch { return; }
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(g, t, peak, len) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); }
  function tone(f0, f1, len, { type = 'triangle', vol = 0.3, at = 0 } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    env(g, t, vol, len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(f0, f1, len, { q = 1, vol = 0.4, at = 0, type = 'lowpass' } = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
    env(g, t, vol, len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }
  const tune = (notes, step, o) => notes.forEach((n, i) => n && tone(n, n, step * 1.6, { at: i * step, vol: 0.22, ...o }));

  const BOOM = {
    bolt: () => { hiss(6000, 300, 0.35, { vol: 0.5, type: 'bandpass', q: 0.6 }); tone(900, 60, 0.25, { type: 'sawtooth', vol: 0.16 }); },
    gas: () => { tone(130, 62, 0.34, { type: 'sawtooth', vol: 0.3 }); tone(118, 70, 0.3, { type: 'square', vol: 0.1, at: 0.05 }); hiss(500, 200, 0.5, { vol: 0.15 }); },
    fire: () => { hiss(1800, 250, 0.5, { vol: 0.5 }); tone(240, 60, 0.3, { vol: 0.25 }); },
    wind: () => { hiss(500, 2600, 0.4, { type: 'bandpass', q: 2.5, vol: 0.7 }); },
    stone: () => { hiss(900, 120, 0.3, { vol: 0.5 }); tone(160, 50, 0.2, { vol: 0.4 }); },
    lava: () => { hiss(900, 60, 0.7, { vol: 0.7 }); tone(120, 35, 0.5, { vol: 0.5 }); },
    water: () => { hiss(2400, 500, 0.4, { type: 'bandpass', q: 1.2, vol: 0.6 }); tone(300, 700, 0.14, { vol: 0.12, type: 'sine' }); },
    laser: () => { tone(1500, 180, 0.3, { type: 'sawtooth', vol: 0.16 }); tone(2100, 260, 0.26, { type: 'square', vol: 0.06 }); },
    leaf: () => { hiss(4200, 1500, 0.22, { type: 'highpass', vol: 0.3 }); tone(620, 320, 0.14, { vol: 0.2 }); },
    rock: () => { hiss(600, 90, 0.4, { vol: 0.7 }); tone(110, 45, 0.28, { vol: 0.5 }); },
    wave: () => { hiss(700, 1900, 0.3, { type: 'bandpass', q: 0.8, vol: 0.5 }); hiss(1700, 300, 0.5, { at: 0.25, vol: 0.35 }); },
  };
  const S = {
    drop: () => tone(420, 250, 0.1, { vol: 0.25 }),
    boom: (e) => (BOOM[e.el] || BOOM.fire)(),
    strike: (e) => (BOOM[e.el] || BOOM.bolt)(),
    break: () => hiss(1400, 300, 0.13, { vol: 0.25 }),
    rock: () => tone(150, 70, 0.12, { vol: 0.3 }),
    hit: () => { tone(520, 140, 0.2, { type: 'square', vol: 0.15 }); },
    block: () => { tone(900, 1300, 0.12, { vol: 0.2 }); tone(1350, 1800, 0.14, { vol: 0.12, at: 0.05 }); },
    pick: () => tune([660, 880, 1180], 0.055),
    regen: () => tune([520, 780], 0.08, { vol: 0.12 }),
    empty: () => tone(180, 140, 0.09, { type: 'square', vol: 0.08 }),
    special: () => { tone(200, 900, 0.28, { type: 'sawtooth', vol: 0.12 }); tune([392, 523, 784], 0.06, { vol: 0.16 }); },
    slip: () => tone(500, 1300, 0.22, { type: 'sine', vol: 0.2 }),
    splash: () => BOOM.water(),
    land: () => { tone(120, 40, 0.3, { vol: 0.6 }); hiss(700, 100, 0.25, { vol: 0.4 }); },
    bump: () => tone(200, 80, 0.14, { type: 'square', vol: 0.2 }),
    whirl: () => hiss(400, 1800, 0.7, { type: 'bandpass', q: 3, vol: 0.6 }),
    poof: () => hiss(2500, 800, 0.1, { vol: 0.15 }),
    ko: () => { tune([523, 415, 311, 208], 0.09, { type: 'square', vol: 0.13 }); },
    storm: () => { hiss(250, 60, 1.3, { vol: 0.9 }); hiss(5000, 200, 0.4, { vol: 0.3, at: 0.1 }); },
    over: () => tune([523, 659, 784, 0, 1047], 0.11),
    move: () => tone(560, 560, 0.05, { vol: 0.1 }),
    ok: () => tune([587, 880], 0.07, { vol: 0.18 }),
    back: () => tone(400, 250, 0.1, { vol: 0.14 }),
    tick: () => tone(440, 440, 0.12, { vol: 0.25 }),
    go: () => { tone(880, 880, 0.35, { vol: 0.3 }); tone(1320, 1320, 0.35, { vol: 0.15 }); },
    fanfare: () => { tune([523, 523, 523, 659, 784, 0, 659, 784, 1047], 0.13, { type: 'square', vol: 0.1 }); tune([262, 0, 262, 330, 392, 0, 330, 392, 523], 0.13, { vol: 0.25 }); },
  };
  const last = {};
  SZ.sound = {
    start,
    // Kolejna gra może dołożyć własne dźwięki: define(({ tone, hiss, tune }) => ({ nazwa: () => ... }))
    define(make) { Object.assign(S, make({ tone, hiss, tune, BOOM })); },
    play(name, e) {
      if (!ac || muted || !S[name]) return;
      const key = name + (e && e.el ? e.el : ''); // ten sam dźwięk najwyżej raz na 40 ms
      if (ac.currentTime - (last[key] ?? -1) < 0.04) return;
      last[key] = ac.currentTime;
      S[name](e || {});
    },
    get muted() { return muted; },
    set muted(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.5; },
  };
})();
