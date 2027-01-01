// Zasady Wyspy Klocków: fizyka bohaterów, budowanie, kopanie, woda, pioruny i supermoce.
// Nic tu nie rysuje, więc wszystko da się sprawdzić testami w Node.
globalThis.WY = globalThis.WY || {};

(() => {
  const ID = WY.ID, DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
  WY.DX = DX; WY.DZ = DZ;
  const HALF = 0.3, TALL = 0.9, GRAVITY = 26, MAX = 30; // MAX: najwięcej klocków w zapasie
  const COLORS = [ID.red, ID.blue, ID.yellow, ID.pink]; // w trybie Na szczyt! każdy buduje swoim kolorem

  // Co bohater potrafi na stałe. Supermoc z kart odpala się po złapaniu pioruna.
  WY.PERKS = {
    grzmot: 'Biega najszybciej i nie boi się piorunów.',
    skunksik: 'Po piorunie startuje jak rakieta na zielonej chmurze.',
    kletron: 'Pierwsza kąpiel w wodzie nic go nie kosztuje.',
    trampolina: 'Skacze na dwa klocki w górę.',
    potykacz: 'Nikt go nie przewróci, skacząc mu na głowę.',
    zebacz: 'Jednym kłapnięciem zjada dwa klocki.',
    slizgacz: 'Woda go wyrzuca i nie zabiera serca.',
    laser: 'Kopie na dwa klocki w głąb.',
    ultrakolec: 'Kto mu skoczy na głowę, sam się przewraca.',
    sauros: 'Trzymaj skok, a będzie szybował.',
    slon: 'Zaczyna z większym zapasem klocków.',
  };
  WY.POWERS = {
    grzmot: 'Biegnie jak błyskawica i razi najbliższego rywala.',
    skunksik: 'Wystrzeliwuje w górę i zostawia chmurę, która spowalnia.',
    kletron: 'Przez chwilę nic go nie rusza.',
    trampolina: 'Ogromny skok.',
    potykacz: 'Przewraca wszystkich, którzy stoją na ziemi.',
    zebacz: 'Zjada wielki kawał ściany i zabiera klocki.',
    slizgacz: 'Chwilę pływa i mknie jak po maśle.',
    laser: 'Wycina tunel przez całą planszę.',
    ultrakolec: 'Dwa kolce trafiają dwóch rywali.',
    sauros: 'Stawia kamienne schody w górę.',
    slon: 'Wciąga wodę trąbą i sam wyskakuje na fali.',
  };

  WY.createSim = function ({ mode, seed = 1, world, level = 'calm' }) {
    const tower = mode === 'climb' ? WY.makeTower(seed) : null;
    const S = {
      mode, level, seed, rng: WY.random(seed + 7), time: 0, running: mode === 'build',
      world: tower ? tower.world : world || WY.makeIsland(seed), path: tower ? tower.path : [],
      items: (tower ? tower.items : []).map((o, n) => ({ ...o, n })), nextItem: 1000,
      players: [], water: mode === 'climb' ? 0.4 : WY.SEA, camY: 4, fuses: new Map(), crumbs: new Map(), strikes: [], clouds: [],
      strikeTimer: 9, dropTimer: 6, ev: [], dirty: true, history: [], group: null, winner: null, over: false,
    };
    return S;
  };

  const say = (S, t, o) => S.ev.push({ t, ...o });
  const solid = (S, x, y, z) => S.world.get(x, y, z) !== 0;

  // ------------------------------------------------------------ klocki

  // Zmiany robione przez graczy w trybie budowania trafiają do historii, żeby działało „Cofnij”.
  const begin = (S) => { S.group = S.mode === 'build' ? [] : null; };
  const commit = (S) => { if (S.group && S.group.length) { S.history.push(S.group); if (S.history.length > 300) S.history.shift(); } S.group = null; };
  function set(S, x, y, z, b) {
    const w = S.world;
    if (!w.inside(x, y, z)) return false;
    const i = w.i(x, y, z), old = w.data[i];
    if (old === b || (old && WY.BLOCKS[old].hard)) return false;
    if (S.group) S.group.push([i, old]);
    w.data[i] = b; S.dirty = true; S.fuses.delete(i); S.crumbs.delete(i);
    return true;
  }
  WY.undo = function (S) {
    const g = S.history.pop();
    if (!g) return false;
    for (const [i, old] of g.reverse()) S.world.data[i] = old;
    S.dirty = true;
    return true;
  };

  const overlaps = (p, x, y, z) => p.x + HALF > x && p.x - HALF < x + 1 && p.z + HALF > z && p.z - HALF < z + 1 && p.y + TALL > y + 0.02 && p.y < y + 0.98;
  const blocked = (S, x, y, z) => S.players.some((p) => p.state === 'play' && overlaps(p, x, y, z));

  function placeAt(S, x, y, z, b) {
    if (!S.world.inside(x, y, z) || solid(S, x, y, z) || blocked(S, x, y, z)) return false;
    begin(S); const ok = set(S, x, y, z, b); commit(S);
    if (ok) say(S, 'place', { x, y, z, b });
    return ok;
  }
  WY.placeAt = placeAt;

  function digAt(S, x, y, z, quiet) {
    const b = S.world.get(x, y, z);
    if (!b || WY.BLOCKS[b].hard) return 0;
    if (b === ID.boom && !quiet) { light(S, x, y, z); return 0; }
    begin(S); const ok = set(S, x, y, z, 0); commit(S);
    if (ok) say(S, 'dig', { x, y, z, b });
    return ok ? b : 0;
  }
  WY.digAt = digAt;

  function light(S, x, y, z, t = 1.5) {
    const i = S.world.i(x, y, z);
    if (!S.fuses.has(i)) { S.fuses.set(i, t); say(S, 'fuse', { x, y, z }); }
  }

  function explode(S, x, y, z) {
    const R = 2.3; begin(S); set(S, x, y, z, 0);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) {
      const k = S.world.get(x + a, y + b, z + c);
      if (!k || Math.hypot(a, b, c) > R) continue;
      if (k === ID.boom) light(S, x + a, y + b, z + c, 0.15 + S.rng() * 0.25); else set(S, x + a, y + b, z + c, 0);
    }
    commit(S);
    for (const p of S.players) {
      const dx = p.x - x - 0.5, dy = p.y + 0.4 - y - 0.5, dz = p.z - z - 0.5, d = Math.hypot(dx, dy, dz) || 1;
      if (p.state !== 'play' || d > 4.2) continue;
      const k = (1 - d / 5.5) * 15; p.vx += (dx / d) * k; p.vz += (dz / d) * k; p.vy = Math.max(p.vy, 5 + k * 0.5);
      if (S.mode === 'climb') stun(S, p, 0.6);
    }
    say(S, 'boom', { x: x + 0.5, y: y + 0.5, z: z + 0.5 });
  }

  // Gdzie trafi klocek i co zostanie wykopane. Ta sama funkcja rysuje podpowiedź na ekranie.
  WY.targets = function (S, p) {
    const cx = Math.floor(p.x), cz = Math.floor(p.z), fy = Math.floor(p.y + 0.05), fx = cx + DX[p.dir], fz = cz + DZ[p.dir];
    let build = null, dig = null;
    const empty = (x, y, z) => S.world.inside(x, y, z) && !solid(S, x, y, z) && !blocked(S, x, y, z);
    if (!p.ground && p.air > 0.07) { const y = Math.floor(p.y + 0.001) - 1; if (empty(cx, y, cz)) build = [cx, y, cz]; } // w locie: pod siebie
    else for (let y = fy - 1; y <= fy + 2; y++) if (empty(fx, y, fz)) { build = [fx, y, fz]; break; }
    // Kolejno: przed sobą, wyżej, sufit nad głową, próg przed nogami i na końcu pod siebie.
    for (const [x, y, z] of [[fx, fy, fz], [fx, fy + 1, fz], [cx, fy + 1, cz], [cx, fy + 2, cz], [fx, fy - 1, fz], [cx, fy - 1, cz]]) {
      const b = S.world.get(x, y, z);
      if (b && !WY.BLOCKS[b].hard) { dig = [x, y, z]; break; }
    }
    return { build, dig };
  };

  // ------------------------------------------------------------ gracze

  WY.addPlayer = function (S, { slot, hero, dev }) {
    const p = {
      slot, hero, dev, state: 'pick', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dir: 2, face: 1, ground: false, air: 0, go: 0,
      mat: S.mode === 'climb' ? COLORS[slot] : WY.PALETTE[slot + 8], blocks: 12, hearts: 3, stun: 0, slow: 0, fast: 0, shield: 0, swim: 0, safe: 0,
      jumpBuf: 0, buildCd: 0, digCd: 0, bubble: 0, catUsed: false, flash: 0, best: 0, hot: 0, input: { move: [0, 0], dir: -1, hold: {} },
    };
    S.players.push(p);
    if (S.mode === 'climb') { // na trawie u podnóża, tam gdzie żadna wysepka nie wisi nad głową ani nie zasłania widoku
      let best = null, cost = 1e9;
      for (let x = 1; x < S.world.w - 1; x++) for (let z = 1; z < S.world.d; z++) {
        if (S.players.some((o) => Math.abs(o.x - x - 0.5) < 1.6)) continue;
        let c = Math.abs(x - 3 - slot * 4) + Math.abs(z - 4) * 0.4;
        for (let v = z; v < S.world.d; v++) if (S.world.top(x, v, 10) > 4) c += v === z ? 100 : 12;
        if (c < cost) { cost = c; best = [x, z]; }
      }
      p.x = best[0] + 0.5; p.z = best[1] + 0.5; p.y = S.world.top(best[0], best[1], 3);
    } else {
      const x = S.world.w / 2 - 3 + slot * 2, z = S.world.d / 2 + 3;
      p.x = x + 0.5; p.z = z + 0.5; p.y = S.world.top(x, z);
    }
    return p;
  };
  WY.confirmPlayer = function (S, p) { p.state = 'play'; p.vy = 0; p.safe = 1.5; p.blocks = S.mode === 'climb' && p.hero.id === 'slon' ? 20 : 12; say(S, 'pop', { p }); };
  WY.removePlayer = (S, p) => { S.players.splice(S.players.indexOf(p), 1); };

  const playing = (S) => S.players.filter((p) => p.state === 'play');
  const alive = WY.alive = (S) => S.players.filter((p) => p.state !== 'out');
  const rivals = (S, p) => playing(S).filter((o) => o !== p);

  function stun(S, p, t, by) {
    if (p.shield > 0 || p.safe > 0 || p.stun > 0) return false;
    p.stun = t; say(S, 'stun', { p, by });
    return true;
  }

  // Bańka niesie gracza na bezpieczną wysepkę blisko najwyższego kolegi.
  function toBubble(S, p, t = 1.3) {
    const lead = playing(S).filter((o) => o !== p).sort((a, b) => b.y - a.y)[0], want = lead ? lead.y : p.best;
    const limit = S.mode === 'climb' ? S.water + 2 : S.water + 0.4;
    let best = null, cost = 1e9;
    for (let x = 0; x < S.world.w; x++) for (let z = 0; z < S.world.d; z++) for (let y = 1; y < S.world.h - 3; y++) {
      if (!solid(S, x, y - 1, z) || solid(S, x, y, z) || solid(S, x, y + 1, z) || y < limit) continue;
      const c = (S.mode === 'climb' ? Math.abs(y - want + (lead ? 1 : 0)) * 2.5 + (y > want + 1 ? 12 : 0) : Math.abs(y - p.y) * 0.3) + Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) * 0.6;
      if (c < cost) { cost = c; best = [x + 0.5, y, z + 0.5]; }
    }
    if (!best) { // nie ma już suchego miejsca: własna chmurka tuż nad wodą
      const x = Math.floor(p.x), z = Math.floor(p.z), y = Math.ceil(S.water + 2);
      for (let a = 0; a < 2; a++) if (S.world.inside(x + a, y, z) && !solid(S, x + a, y, z)) S.world.put(x + a, y, z, ID.cloud);
      S.dirty = true; best = [x + 0.5, y + 1, z + 0.5];
    }
    p.state = 'bubble'; p.bubble = { t: 0, d: t, from: [p.x, p.y, p.z], to: [best[0], best[1] + 1.2, best[2]] };
    p.vx = p.vy = p.vz = 0; p.stun = 0;
  }

  function splash(S, p) {
    say(S, 'splash', { x: p.x, y: S.water, z: p.z });
    if (p.swim > 0 || p.hero.id === 'slizgacz' || p.shield > 0) { p.vy = 15; p.y = Math.max(p.y, S.water); return; }
    if (p.hero.id === 'kletron' && !p.catUsed) { p.catUsed = true; p.vy = 16; p.y = Math.max(p.y, S.water); say(S, 'text', { p, text: 'Kocie lądowanie!' }); return; }
    p.hearts--; p.flash = 0.25; say(S, 'hurt', { p });
    if (p.hearts <= 0) { p.state = 'out'; say(S, 'out', { p }); } else toBubble(S, p);
  }

  // ------------------------------------------------------------ supermoce po złapaniu pioruna

  const POWER = {
    grzmot(S, p) { p.fast = 7; const o = nearest(S, p)[0]; if (o) { say(S, 'bolt', { x: o.x, y: o.y, z: o.z }); stun(S, o, 1.1, p); } },
    skunksik(S, p) { S.clouds.push({ x: p.x, y: p.y + 0.3, z: p.z, t: 5, owner: p }); p.vy = 15; },
    kletron(S, p) { p.shield = 10; },
    trampolina(S, p) { p.vy = 20; },
    potykacz(S, p) { for (const o of rivals(S, p)) if (o.ground && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 12) stun(S, o, 1.6, p); },
    zebacz(S, p) {
      for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) for (let y = 0; y < 3; y++) {
        const x = Math.floor(p.x) + DX[p.dir] * k + DZ[p.dir] * s, z = Math.floor(p.z) + DZ[p.dir] * k + DX[p.dir] * s;
        if (digAt(S, x, Math.floor(p.y + 0.05) + y, z, true)) p.blocks++;
      }
      p.blocks += 8;
    },
    slizgacz(S, p) { p.swim = 9; p.fast = 6; },
    laser(S, p) {
      const y = Math.floor(p.y + 0.05); say(S, 'beam', { x: p.x, y: p.y + 0.5, z: p.z, dir: p.dir });
      for (let k = 1; k < 20; k++) for (let j = 0; j < 2; j++) if (digAt(S, Math.floor(p.x) + DX[p.dir] * k, y + j, Math.floor(p.z) + DZ[p.dir] * k, true)) p.blocks++;
      for (const o of rivals(S, p)) { const a = (o.x - p.x) * DX[p.dir] + (o.z - p.z) * DZ[p.dir], off = Math.abs((o.x - p.x) * DZ[p.dir]) + Math.abs((o.z - p.z) * DX[p.dir]); if (a > 0 && off < 0.9 && Math.abs(o.y - p.y) < 1.5) stun(S, o, 1.2, p); }
      p.blocks += 4;
    },
    ultrakolec(S, p) { for (const o of nearest(S, p).slice(0, 2)) { say(S, 'spike', { from: p, to: o }); stun(S, o, 1.2, p); } p.blocks += 4; },
    sauros(S, p) {
      const y = Math.floor(p.y + 0.05); let dir = p.dir;
      if (!S.world.inside(Math.floor(p.x) + DX[dir] * 4, y, Math.floor(p.z) + DZ[dir] * 4)) dir = p.x < S.world.w / 2 ? 1 : 3;
      for (let k = 1; k <= 5; k++) { const x = Math.floor(p.x) + DX[dir] * k, z = Math.floor(p.z) + DZ[dir] * k; if (S.world.inside(x, y + k - 1, z) && !solid(S, x, y + k - 1, z) && !blocked(S, x, y + k - 1, z)) { set(S, x, y + k - 1, z, ID.stone); say(S, 'place', { x, y: y + k - 1, z, b: ID.stone }); } }
    },
    slon(S, p) { S.water = Math.max(0.4, S.water - 3); p.vy = 14; for (const o of rivals(S, p)) { const d = Math.hypot(o.x - p.x, o.z - p.z) || 1; if (d < 6 && Math.abs(o.y - p.y) < 3) { o.vx += ((o.x - p.x) / d) * 9; o.vz += ((o.z - p.z) / d) * 9; } } },
  };
  const nearest = (S, p) => rivals(S, p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));

  function collect(S, p, it) {
    if (it.kind === 'crate' && p.blocks >= MAX) return; // pełny plecak, skrzynka czeka na kogoś innego
    S.items.splice(S.items.indexOf(it), 1);
    say(S, 'pick', { kind: it.kind, x: it.x, y: it.y, z: it.z, p });
    if (it.kind === 'crate') p.blocks = Math.min(MAX, p.blocks + 5);
    if (it.kind === 'heart') p.hearts = Math.min(5, p.hearts + 1);
    if (it.kind === 'bolt') { say(S, 'power', { p, text: p.hero.special.name }); POWER[p.hero.id](S, p); p.blocks = Math.min(MAX, p.blocks); }
    if (it.kind === 'trophy') finish(S, p);
  }
  function finish(S, p) { if (S.over) return; S.over = true; S.winner = p; say(S, 'win', { p }); }

  // ------------------------------------------------------------ fizyka

  const hits = (S, x, y, z) => {
    for (let a = Math.floor(x - HALF); a <= Math.floor(x + HALF - 1e-6); a++) for (let c = Math.floor(z - HALF); c <= Math.floor(z + HALF - 1e-6); c++) for (let b = Math.floor(y); b <= Math.floor(y + TALL - 1e-6); b++) if (solid(S, a, b, c)) return true;
    return false;
  };
  const clampX = (S, v) => Math.min(S.world.w - HALF, Math.max(HALF, v)), clampZ = (S, v) => Math.min(S.world.d - HALF, Math.max(HALF, v));

  // Klocek bezpośrednio pod nogami: ten, na którym bohater stoi środkiem, albo dowolny pod krawędzią.
  function under(S, p) {
    const y = Math.floor(p.y - 0.05), mid = S.world.get(Math.floor(p.x), y, Math.floor(p.z));
    if (mid) return [mid, Math.floor(p.x), y, Math.floor(p.z)];
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = Math.floor(p.x + a * 0.29), z = Math.floor(p.z + c * 0.29), b = S.world.get(x, y, z); if (b) return [b, x, y, z]; }
    return [0, 0, 0, 0];
  }

  function control(S, p, dt) {
    const inp = p.input, h = inp.hold || {}, free = p.stun <= 0;
    let [mx, mz] = inp.move; const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    if (!free) mx = mz = 0;
    if (free && inp.dir >= 0) { p.dir = inp.dir; if (inp.side) p.face = inp.side; }

    const feet = p.ground ? under(S, p)[0] : 0, ice = feet === ID.ice && p.hero.id !== 'slizgacz';
    const speed = 4.5 * (p.hero.speed / 3.6) * (p.fast > 0 ? 1.6 : 1) * (p.slow > 0 ? 0.5 : 1) * (p.wet ? 0.65 : 1), grip = Math.min(1, dt * (ice ? 1.6 : p.ground ? 16 : 7));
    p.vx += (mx * speed - p.vx) * grip; p.vz += (mz * speed - p.vz) * grip;

    if (inp.jump) p.jumpBuf = 0.14;
    p.jumpBuf -= dt;
    if (free && p.jumpBuf > 0 && (p.ground || p.air < 0.1 || p.wet)) {
      p.vy = p.hero.id === 'trampolina' ? 11.4 : 9.3; p.ground = false; p.air = 1; p.jumpBuf = 0; say(S, 'jump', { p });
    }

    p.buildCd -= dt; p.digCd -= dt;
    if (!free) return;
    if ((inp.build || (h.build && p.buildCd <= 0))) {
      p.buildCd = inp.build ? 0.3 : 0.15;
      const t = WY.targets(S, p).build;
      if (t && S.mode === 'climb' && p.blocks <= 0) { if (inp.build) say(S, 'text', { p, text: 'Brak klocków, kop!' }); }
      else if (t && placeAt(S, ...t, p.mat)) { if (S.mode === 'climb') p.blocks--; }
      else if (inp.build) say(S, 'nope', { p });
    }
    if ((inp.dig || (h.dig && p.digCd <= 0))) {
      p.digCd = inp.dig ? 0.32 : 0.2;
      const t = WY.targets(S, p).dig;
      if (t) {
        const [x, y, z] = t, extra = S.mode === 'climb' ? (p.hero.id === 'zebacz' ? [x, y + 1, z] : p.hero.id === 'laser' ? [x + DX[p.dir], y, z + DZ[p.dir]] : null) : null;
        for (const c of extra ? [t, extra] : [t]) if (digAt(S, ...c)) p.blocks = Math.min(MAX, p.blocks + 1);
      } else if (inp.dig) say(S, 'nope', { p });
    }
  }

  function physics(S, p, dt) {
    for (const k of ['stun', 'slow', 'fast', 'shield', 'swim', 'safe', 'flash', 'hot']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    p.wet = S.mode === 'build' && p.y < S.water - 0.25;
    control(S, p, dt);

    p.vy -= GRAVITY * dt;
    if (p.wet) { p.vy += (GRAVITY + 16) * Math.min(1, (S.water - p.y) * 1.4) * dt; p.vy *= 1 - 3 * dt; }
    if (p.hero.id === 'sauros' && (p.input.hold || {}).jump && p.vy < -2.2) p.vy = -2.2;
    p.vy = Math.max(-24, p.vy);

    const wasY = p.y, x1 = clampX(S, p.x + p.vx * dt), z1 = clampZ(S, p.z + p.vz * dt);
    let bump = false;
    if (!hits(S, x1, p.y, p.z)) p.x = x1; else { bump = Math.abs(p.vx) > 0.5; p.vx = 0; }
    if (!hits(S, p.x, p.y, z1)) p.z = z1; else { bump = bump || Math.abs(p.vz) > 0.5; p.vz = 0; }
    // Próg na jeden klocek bohater pokonuje sam, bez wciskania skoku.
    if (bump && (p.ground || p.wet) && p.stun <= 0 && p.vy <= 0.01) {
      const a = p.x + DX[p.dir] * 0.5, c = p.z + DZ[p.dir] * 0.5, y = Math.floor(p.y + 0.05);
      if (!solid(S, Math.floor(a), y + 1, Math.floor(c)) && !solid(S, Math.floor(p.x), y + 1, Math.floor(p.z))) { p.vy = 7.9; p.ground = false; p.air = 1; }
    }

    const y1 = p.y + p.vy * dt;
    if (!hits(S, p.x, y1, p.z)) { p.y = y1; p.ground = false; p.air += dt; }
    else if (p.vy <= 0) {
      const speed = -p.vy; p.y = Math.floor(y1) + 1; if (hits(S, p.x, p.y, p.z)) p.y = Math.ceil(wasY - 1e-6);
      if (!p.ground && speed > 6) say(S, 'land', { p, speed });
      p.vy = 0; p.ground = true; p.air = 0;
      step(S, p);
    } else {
      // Zahaczenie głową o sam róg klocka: odsuwamy bohatera w bok i skok trwa dalej.
      const free = [0.1, 0.2, 0.32].flatMap((d) => [[d, 0], [-d, 0], [0, d], [0, -d]]).find(([a, c]) => !hits(S, clampX(S, p.x + a), y1, clampZ(S, p.z + c)));
      if (free) { p.x = clampX(S, p.x + free[0]); p.z = clampZ(S, p.z + free[1]); p.y = y1; } else p.vy = 0;
      p.ground = false; p.air += dt;
    }

    // Gdyby ktoś postawił klocek dokładnie na bohaterze, wypychamy go w górę.
    for (let n = 0; n < 4 && hits(S, p.x, p.y, p.z); n++) p.y = Math.floor(p.y) + 1;
    p.go = Math.hypot(p.vx, p.vz);
    if (p.ground) p.best = Math.max(p.best, p.y);
    if (S.mode === 'climb' && p.y < S.water - 0.35) splash(S, p);
    if (S.mode === 'build' && p.y < -2) toBubble(S, p);
  }

  function step(S, p) {
    const [b, x, y, z] = under(S, p);
    if (b === ID.spring) { p.vy = 16.5; p.ground = false; p.air = 1; say(S, 'spring', { x, y, z }); }
    if (b === ID.ember && p.hot <= 0) { p.vy = 8.5; p.hot = 0.5; p.ground = false; p.air = 1; say(S, 'sizzle', { p }); }
    if (b === ID.cloud && S.mode === 'climb') { const i = S.world.i(x, y, z); if (!S.crumbs.has(i)) S.crumbs.set(i, 1.6); }
  }

  function meet(S) {
    const all = playing(S);
    for (const a of all) for (const b of all) {
      if (a === b) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), dy = a.y - b.y;
      if (d > 0.68 || Math.abs(dy) > 0.95) continue;
      if (S.mode === 'climb' && a.vy < -3 && dy > 0.45) { // skok na głowę
        a.vy = 9; say(S, 'stomp', { a, b });
        if (b.hero.id === 'ultrakolec') stun(S, a, 0.8, b); else if (b.hero.id !== 'potykacz') stun(S, b, 0.8, a);
      } else if (dy > -0.45 && dy < 0.45) { const k = ((0.68 - d) * 0.5) / (d || 1), x = clampX(S, b.x + (d ? dx : 0.1) * k), z = clampZ(S, b.z + dz * k); if (!hits(S, x, b.y, b.z)) b.x = x; if (!hits(S, b.x, b.y, z)) b.z = z; }
    }
  }

  // ------------------------------------------------------------ świat

  function hazards(S, dt) {
    // Woda przyspiesza z czasem i dogania, gdy wszyscy są daleko.
    const k = S.level === 'calm' ? 0.72 : 1.15, low = Math.min(...alive(S).map((p) => (p.state === 'bubble' ? p.bubble.to[1] : p.y)), 999);
    const rate = S.time < 8 ? 0 : k * Math.min(0.55, 0.17 + S.time * 0.0016) * (low - S.water > 11 ? 2.2 : 1);
    S.water = Math.min(WY.SUMMIT - 2.5, S.water + rate * dt);

    S.strikeTimer -= dt;
    const all = playing(S);
    if (S.strikeTimer <= 0 && all.length) {
      S.strikeTimer = (S.level === 'calm' ? 7 : 4.5) + S.rng() * 3;
      const p = all[Math.floor(S.rng() * all.length)], x = Math.min(S.world.w - 1, Math.max(0, Math.floor(p.x + (S.rng() - 0.5) * 5))), z = Math.min(S.world.d - 1, Math.max(0, Math.floor(p.z + (S.rng() - 0.5) * 3)));
      const y = S.world.top(x, z, Math.floor(p.y) + 5);
      if (y > S.water) { S.strikes.push({ x, y, z, t: 1.5 }); say(S, 'warn', { x, y, z }); }
    }
    for (const s of S.strikes.slice()) {
      if ((s.t -= dt) > 0) continue;
      S.strikes.splice(S.strikes.indexOf(s), 1); say(S, 'bolt', { x: s.x + 0.5, y: s.y, z: s.z + 0.5, hit: true });
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (Math.abs(a) + Math.abs(c) < 2 && s.y < WY.SUMMIT) {
        if (S.world.get(s.x + a, s.y - 1, s.z + c) === ID.boom) light(S, s.x + a, s.y - 1, s.z + c, 0.2); else if (digAt(S, s.x + a, s.y - 1, s.z + c)) { /* klocek zniknął */ }
      }
      for (const p of playing(S)) if (p.hero.id !== 'grzmot' && Math.hypot(p.x - s.x - 0.5, p.z - s.z - 0.5) < 1.7 && Math.abs(p.y - s.y) < 2) { p.vy = 7; stun(S, p, 0.9); }
    }

    // Od czasu do czasu coś spada z nieba blisko graczy.
    S.dropTimer -= dt;
    if (S.dropTimer <= 0 && all.length) {
      S.dropTimer = 5 + S.rng() * 3;
      const p = all[Math.floor(S.rng() * all.length)], x = Math.floor(Math.min(S.world.w - 1, Math.max(0, p.x + (S.rng() - 0.5) * 8))), z = Math.floor(S.rng() * S.world.d);
      S.items.push({ n: S.nextItem++, kind: S.rng() < 0.65 ? 'crate' : S.rng() < 0.8 ? 'bolt' : 'heart', x: x + 0.5, y: Math.min(S.world.h - 2, p.y + 9), z: z + 0.5, fall: true });
    }
    for (const it of S.items.slice()) {
      if (it.fall) { it.y -= 3.2 * dt; if (solid(S, Math.floor(it.x), Math.floor(it.y - 0.05), Math.floor(it.z))) { it.y = Math.floor(it.y - 0.05) + 1.1; it.fall = false; } }
      else if (it.kind !== 'trophy' && !solid(S, Math.floor(it.x), Math.floor(it.y - 0.3), Math.floor(it.z))) it.fall = true;
      if (it.y < S.water - 0.5) S.items.splice(S.items.indexOf(it), 1);
    }

    // Kamera idzie za czołówką. Kto zostanie daleko w tyle, leci bańką do kolegów.
    if (all.length) {
      const hi = Math.max(...all.map((p) => p.y)), lo = Math.min(...all.map((p) => p.y)), want = Math.max(4, hi - Math.min(hi - lo, 7) * 0.5 + 0.8);
      S.camY += (want - S.camY) * Math.min(1, dt * 2.2);
      for (const p of all) if (p.y < S.camY - 8.2 && all.length > 1 && hi - p.y > 9) { say(S, 'text', { p, text: 'Bańka ratunkowa!' }); toBubble(S, p, 1.6); }
    }
  }

  WY.updateSim = function (S, dt) {
    if (S.running) S.time += dt;
    for (const p of S.players.slice()) {
      if (p.state === 'play') physics(S, p, dt);
      if (p.state === 'bubble') {
        const b = p.bubble; b.t += dt; const k = Math.min(1, b.t / b.d), e = k * k * (3 - 2 * k);
        // Gdy woda w międzyczasie się podniosła, bańka kończy lot odpowiednio wyżej.
        if (S.mode === 'climb') b.to[1] = Math.max(b.to[1], S.water + 2.2);
        p.x = b.from[0] + (b.to[0] - b.from[0]) * e; p.y = b.from[1] + (b.to[1] - b.from[1]) * e + Math.sin(k * Math.PI) * 1.5; p.z = b.from[2] + (b.to[2] - b.from[2]) * e;
        if (k >= 1) { p.state = 'play'; p.safe = 2; p.vy = 0; say(S, 'pop', { p }); for (let n = 0; n < 6 && hits(S, p.x, p.y, p.z); n++) p.y = Math.floor(p.y) + 1; }
      }
      p.input.jump = p.input.build = p.input.dig = false;
    }
    meet(S);

    for (const [i, t] of [...S.fuses]) {
      if (t - dt > 0) { S.fuses.set(i, t - dt); continue; }
      S.fuses.delete(i);
      const w = S.world, x = i % w.w, z = Math.floor(i / w.w) % w.d, y = Math.floor(i / (w.w * w.d));
      if (w.get(x, y, z) === ID.boom) explode(S, x, y, z);
    }
    for (const [i, t] of [...S.crumbs]) {
      if (t - dt > 0) { S.crumbs.set(i, t - dt); continue; }
      S.crumbs.delete(i); const w = S.world, x = i % w.w, z = Math.floor(i / w.w) % w.d, y = Math.floor(i / (w.w * w.d));
      if (w.data[i] === ID.cloud) { set(S, x, y, z, 0); say(S, 'puff', { x, y, z }); }
    }
    for (const c of S.clouds.slice()) { c.t -= dt; if (c.t <= 0) S.clouds.splice(S.clouds.indexOf(c), 1); else for (const o of rivals(S, c.owner)) if (o.hero.id !== 'skunksik' && Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z) < 2.4) o.slow = 0.6; }

    for (const p of playing(S)) for (const it of S.items.slice()) if (Math.hypot(p.x - it.x, p.z - it.z) < 0.85 && Math.abs(p.y + 0.3 - it.y) < 1) collect(S, p, it);

    if (S.mode !== 'climb' || !S.running || S.over) return;
    hazards(S, dt);
    const left = alive(S);
    if (!left.length) { S.over = true; say(S, 'lost', {}); }
    else if (left.length === 1 && S.players.length > 1) finish(S, left[0]);
  };
})();
