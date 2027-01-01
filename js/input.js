// Sterowanie: trzy zestawy klawiszy na jednej klawiaturze i do czterech padów.
// Klawisze rozpoznajemy po położeniu (event.code), więc Num Lock i język klawiatury nie mają znaczenia.
// Ctrl, Shift i Alt są pominięte celowo: Ctrl+W zamyka kartę, a Shift psuje klawiaturę numeryczną.
//
// Gra może przed wczytaniem tego pliku ustawić SZ.CONTROLS, żeby dołożyć własne przyciski.
globalThis.SZ = globalThis.SZ || {};

(() => {
  const MOVES = {
    k1: { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 },
    k2: { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 },
    k3: { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad2: 2, Numpad4: 3, KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 },
  };
  const C = SZ.CONTROLS || {
    acts: {
      k1: { a: ['KeyF'], b: ['KeyG'] },
      k2: { a: ['Period'], b: ['Slash'] },
      k3: { a: ['Numpad0', 'KeyO'], b: ['NumpadEnter', 'KeyP'] },
    },
    pad: { a: [0, 2], b: [1, 3], start: [9] },
    labels: { k1: { a: 'F', b: 'G' }, k2: { a: '.', b: '/' }, k3: { a: '0', b: 'Enter', alt: 'Bez niej: I J K L oraz O i P' }, pad: { a: 'A', b: 'B' } },
  };
  SZ.DEVICES = {
    k1: { label: 'Litery', move: ['W', 'A', 'S', 'D'], ...C.labels.k1 },
    k2: { label: 'Strzałki', move: ['↑', '←', '↓', '→'], ...C.labels.k2 },
    k3: { label: 'Klawiatura numeryczna', move: ['8', '4', '5', '6'], ...C.labels.k3 },
  };
  for (let n = 0; n < 4; n++) SZ.DEVICES['g' + n] = { label: 'Pad ' + (n + 1), move: null, ...C.labels.pad };

  const ACTS = Object.keys(C.acts.k1), none = () => Object.fromEntries(ACTS.map((a) => [a, false]));
  const byCode = {}, state = {};
  for (const dev in SZ.DEVICES) state[dev] = { held: [], tap: none(), hold: none(), dir: -1, stick: null };
  for (const dev in MOVES) {
    for (const c in MOVES[dev]) byCode[c] = { dev, dir: MOVES[dev][c] };
    for (const act of ACTS) for (const c of C.acts[dev][act]) byCode[c] = { dev, act };
  }

  // Pojedyncze naciśnięcia trafiają do kolejki, żeby żadne nie zginęło między klatkami.
  const presses = [];
  const press = (dev, what) => { presses.push({ dev, what }); if (what in state[dev].tap) state[dev].tap[what] = true; };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = byCode[e.code];
    if (!k) return;
    if (/^(Space|Enter|NumpadEnter)$/.test(e.code) && e.target.closest && e.target.closest('button, a')) return; // menu obsługiwane z klawiatury
    e.preventDefault();
    if (e.repeat) return;
    const s = state[k.dev];
    if (k.act) { s.hold[k.act] = true; press(k.dev, k.act); }
    else { s.held = s.held.filter((c) => c !== e.code); s.held.push(e.code); press(k.dev, k.dir); }
  });
  addEventListener('keyup', (e) => {
    const k = byCode[e.code];
    if (!k) return;
    if (k.act) state[k.dev].hold[k.act] = false;
    else state[k.dev].held = state[k.dev].held.filter((c) => c !== e.code);
  });
  addEventListener('blur', () => { for (const d in state) Object.assign(state[d], { held: [], tap: none(), hold: none() }); });

  const pads = [{}, {}, {}, {}];
  function pollPads() {
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch { return; } // ramka bez zgody na pady
    for (let n = 0; n < 4; n++) {
      const g = list[n], dev = 'g' + n, was = pads[n], s = state[dev];
      if (!g) { s.dir = -1; s.stick = null; continue; }
      const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      let dir = -1;
      if (b(12)) dir = 0; else if (b(15)) dir = 1; else if (b(13)) dir = 2; else if (b(14)) dir = 3;
      else if (Math.hypot(ax, ay) > 0.45) dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
      const now = { dir };
      for (const act in C.pad) now[act] = C.pad[act].some(b);
      if (dir >= 0 && dir !== was.dir) press(dev, dir);
      for (const act in C.pad) { if (now[act] && !was[act]) press(dev, act); if (act in s.hold) s.hold[act] = now[act]; }
      s.dir = dir; s.stick = Math.hypot(ax, ay) > 0.25 ? [ax, ay] : null;
      pads[n] = now;
    }
  }

  const VX = [0, 1, 0, -1], VY = [-1, 0, 1, 0];
  SZ.input = {
    poll() { pollPads(); return presses.splice(0); },
    // dir: ostatnio wciśnięty kierunek, który nadal jest trzymany. move: wektor ze wszystkich trzymanych naraz.
    // Przyciski: { a: true } oznacza nowe naciśnięcie, hold.a trzymanie.
    read(dev) {
      const s = state[dev], last = s.held[s.held.length - 1], dir = last ? byCode[last].dir : s.dir;
      let move = s.stick || [0, 0];
      if (s.held.length) move = s.held.reduce(([x, y], c) => [x + VX[byCode[c].dir], y + VY[byCode[c].dir]], [0, 0]);
      else if (!s.stick && dir >= 0) move = [VX[dir], VY[dir]];
      const out = { dir, move, hold: { ...s.hold }, ...s.tap };
      s.tap = none();
      return out;
    },
    clear() { presses.length = 0; for (const d in state) state[d].tap = none(); },
  };
})();
