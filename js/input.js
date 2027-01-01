// Sterowanie: trzy zestawy klawiszy na jednej klawiaturze i do czterech padów.
// Klawisze rozpoznajemy po położeniu (event.code), więc Num Lock i język klawiatury nie mają znaczenia.
// Ctrl, Shift i Alt są pominięte celowo: Ctrl+W zamyka kartę, a Shift psuje klawiaturę numeryczną.
globalThis.SZ = globalThis.SZ || {};

(() => {
  const KEYS = {
    k1: { dirs: { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }, a: ['KeyF'], b: ['KeyG'] },
    k2: { dirs: { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, a: ['Period'], b: ['Slash'] },
    k3: {
      dirs: { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad2: 2, Numpad4: 3, KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 },
      a: ['Numpad0', 'KeyO'], b: ['NumpadEnter', 'KeyP'],
    },
  };
  SZ.DEVICES = {
    k1: { label: 'Litery', move: ['W', 'A', 'S', 'D'], a: 'F', b: 'G' },
    k2: { label: 'Strzałki', move: ['↑', '←', '↓', '→'], a: '.', b: '/' },
    k3: { label: 'Klawiatura numeryczna', move: ['8', '4', '5', '6'], a: '0', b: 'Enter', alt: 'Bez niej: I J K L oraz O i P' },
  };
  for (let n = 0; n < 4; n++) SZ.DEVICES['g' + n] = { label: 'Pad ' + (n + 1), move: null, a: 'A', b: 'B' };

  const byCode = {};
  const state = {};
  for (const dev in SZ.DEVICES) state[dev] = { held: [], a: false, b: false, dir: -1 };
  for (const dev in KEYS) {
    for (const c in KEYS[dev].dirs) byCode[c] = { dev, dir: KEYS[dev].dirs[c] };
    for (const c of KEYS[dev].a) byCode[c] = { dev, act: 'a' };
    for (const c of KEYS[dev].b) byCode[c] = { dev, act: 'b' };
  }

  // Pojedyncze naciśnięcia trafiają do kolejki, żeby żadne nie zginęło między klatkami.
  const presses = [];
  const press = (dev, what) => { presses.push({ dev, what }); if (what === 'a' || what === 'b') state[dev][what] = true; };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = byCode[e.code];
    if (!k) return;
    e.preventDefault();
    if (e.repeat) return;
    const s = state[k.dev];
    if (k.act) press(k.dev, k.act);
    else { s.held = s.held.filter((c) => c !== e.code); s.held.push(e.code); press(k.dev, k.dir); }
  });
  addEventListener('keyup', (e) => {
    const k = byCode[e.code];
    if (k && !k.act) state[k.dev].held = state[k.dev].held.filter((c) => c !== e.code);
  });
  const release = () => { for (const d in state) { state[d].held = []; state[d].a = state[d].b = false; } };
  addEventListener('blur', release);

  const pads = [{}, {}, {}, {}];
  function pollPads() {
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch { return; } // ramka bez zgody na pady
    for (let n = 0; n < 4; n++) {
      const g = list[n], dev = 'g' + n, was = pads[n];
      if (!g) { state[dev].dir = -1; continue; }
      const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      let dir = -1;
      if (b(12)) dir = 0; else if (b(15)) dir = 1; else if (b(13)) dir = 2; else if (b(14)) dir = 3;
      else if (Math.hypot(ax, ay) > 0.45) dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
      const now = { a: b(0) || b(2), b: b(1) || b(3), start: b(9), dir };
      if (dir >= 0 && dir !== was.dir) press(dev, dir);
      for (const k of ['a', 'b', 'start']) if (now[k] && !was[k]) press(dev, k);
      state[dev].dir = dir;
      pads[n] = now;
    }
  }

  SZ.input = {
    poll() { pollPads(); return presses.splice(0); },
    // Kierunek to ostatnio wciśnięty klawisz, który nadal jest trzymany.
    read(dev) {
      const s = state[dev], last = s.held[s.held.length - 1];
      const out = { dir: last ? byCode[last].dir : s.dir, a: s.a, b: s.b };
      s.a = s.b = false;
      return out;
    },
    clear() { presses.length = 0; for (const d in state) state[d].a = state[d].b = false; },
  };
})();
