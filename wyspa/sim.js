// Zasady Wyspy Klocków: fizyka bohaterów, budowanie, kopanie, woda, pioruny i supermoce.
// Nic tu nie rysuje, więc wszystko da się sprawdzić testami w Node.
globalThis.WY = globalThis.WY || {};

(() => {
  const ID = WY.ID, DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
  WY.DX = DX; WY.DZ = DZ;
  const HALF = 0.3, TALL = 0.9, GRAVITY = 26, MAX = 30; // MAX: najwięcej klocków w zapasie
  const COLORS = [ID.red, ID.blue, ID.yellow, ID.pink]; // w trybie Na szczyt! każdy buduje swoim kolorem

  // Co bohater potrafi na stałe. Supermoc odpala się po złapaniu pioruna i zawsze pomaga całej ekipie.
  WY.PERKS = {
    grzmot: 'Biega najszybciej i nie boi się piorunów.',
    skunksik: 'Skacze trochę wyżej na własnym gazie.',
    kletron: 'Jego pierwsza kąpiel nic ekipy nie kosztuje.',
    trampolina: 'Skacze na dwa klocki w górę.',
    potykacz: 'Kto skoczy mu na grzbiet, wybija się bardzo wysoko.',
    zebacz: 'Jednym kłapnięciem zjada dwa klocki.',
    slizgacz: 'Woda go wyrzuca i nie zabiera serca.',
    laser: 'Kopie na dwa klocki w głąb.',
    ultrakolec: 'Skrzynka daje mu dwa razy więcej klocków.',
    sauros: 'Trzymaj skok, a będzie szybował.',
    slon: 'Zaczyna z większym zapasem klocków.',
  };
  WY.POWERS = {
    grzmot: 'Cała ekipa biega jak błyskawica.',
    skunksik: 'Zielona chmura unosi wszystkich dookoła.',
    kletron: 'Przez chwilę nic nie rusza całej ekipy.',
    trampolina: 'Ogromny skok i dwie sprężyny dla ekipy.',
    potykacz: 'Układa się w długi kamienny most.',
    zebacz: 'Zjada kawał ściany i dzieli się klockami.',
    slizgacz: 'Cała ekipa przez chwilę pływa bez strat.',
    laser: 'Wycina tunel i rozdaje klocki.',
    ultrakolec: 'Każdy w ekipie dostaje 8 klocków.',
    sauros: 'Stawia kamienne schody w górę.',
    slon: 'Wciąga trąbą dużo wody.',
  };

  WY.createSim = function ({ mode, seed = 1, world, level = 'calm' }) {
    const tower = mode === 'climb' ? WY.makeTower(seed) : null;
    const S = {
      mode, level, seed, rng: WY.random(seed + 7), time: 0, running: mode === 'build',
      world: tower ? tower.world : world || WY.makeIsland(seed), path: tower ? tower.path : [],
      items: (tower ? tower.items : []).map((o, n) => ({ ...o, n })), nextItem: 1000,
      players: [], guests: [], zoo: null, edits: 0, hearts: 3, water: mode === 'climb' ? 0.4 : WY.SEA, camY: 4, fuses: new Map(), crumbs: new Map(), strikes: [], clouds: [],
      strikeTimer: 9, dropTimer: 6, ev: [], dirty: true, history: [], group: null, won: false, over: false, waiting: false,
    };
    return S;
  };

  const say = (S, t, o) => S.ev.push({ t, ...o });
  const solid = (S, x, y, z) => S.world.solid(x, y, z);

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
    w.data[i] = b; S.dirty = true; S.edits++; S.fuses.delete(i); S.crumbs.delete(i);
    return true;
  }
  WY.undo = function (S) {
    const g = S.history.pop();
    if (!g) return false;
    for (const [i, old] of g.reverse()) S.world.data[i] = old;
    S.dirty = true; S.edits++;
    return true;
  };

  const overlaps = (p, x, y, z) => p.x + HALF > x && p.x - HALF < x + 1 && p.z + HALF > z && p.z - HALF < z + 1 && p.y + TALL > y + 0.02 && p.y < y + 0.98;
  const blocked = (S, x, y, z) => S.players.some((p) => p.state === 'play' && overlaps(p, x, y, z));

  function placeAt(S, x, y, z, b) {
    if (!S.world.inside(x, y, z) || solid(S, x, y, z) || (!WY.BLOCKS[b].soft && blocked(S, x, y, z))) return false;
    begin(S); const ok = set(S, x, y, z, b); commit(S);
    if (ok) say(S, 'place', { x, y, z, b });
    return ok;
  }
  WY.placeAt = placeAt;

  function digAt(S, x, y, z, quiet) {
    const b = S.world.get(x, y, z);
    if (!b || WY.BLOCKS[b].hard) return 0;
    if ((b === ID.boom || b === ID.rocket) && !quiet) { light(S, x, y, z, b === ID.boom ? 1.5 : 0.7); return 0; }
    begin(S); const ok = set(S, x, y, z, 0); commit(S);
    if (ok) say(S, 'dig', { x, y, z, b });
    return ok ? b : 0;
  }
  WY.digAt = digAt;

  function light(S, x, y, z, t = 1.5) {
    const i = S.world.i(x, y, z);
    if (!S.fuses.has(i)) { S.fuses.set(i, t); say(S, 'fuse', { x, y, z }); }
  }

  // Fajerwerk leci w niebo i zapala sąsiednie, więc ich rząd robi cały pokaz.
  function launch(S, x, y, z) {
    begin(S); set(S, x, y, z, 0); commit(S);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (S.world.get(x + a, y + b, z + c) === ID.rocket) light(S, x + a, y + b, z + c, 0.45);
    say(S, 'rocket', { x: x + 0.5, y: y + 0.5, z: z + 0.5, n: Math.floor(S.rng() * 5) });
  }

  function explode(S, x, y, z) {
    const R = 2.3; begin(S); set(S, x, y, z, 0);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) {
      const k = S.world.get(x + a, y + b, z + c);
      if (!k || Math.hypot(a, b, c) > R) continue;
      if (k === ID.boom || k === ID.rocket) light(S, x + a, y + b, z + c, 0.15 + S.rng() * 0.25); else set(S, x + a, y + b, z + c, 0);
    }
    commit(S);
    for (const p of S.players.concat(S.guests)) {
      const dx = p.x - x - 0.5, dy = p.y + 0.4 - y - 0.5, dz = p.z - z - 0.5, d = Math.hypot(dx, dy, dz) || 1;
      if (p.state !== 'play' || d > 4.2) continue;
      const k = (1 - d / 5.5) * 15; p.vx += (dx / d) * k; p.vz += (dz / d) * k; p.vy = Math.max(p.vy, 5 + k * 0.5);
    }
    say(S, 'boom', { x: x + 0.5, y: y + 0.5, z: z + 0.5 });
  }

  // Gdzie trafi klocek i co zostanie wykopane. Ta sama funkcja rysuje podpowiedź na ekranie.
  WY.targets = function (S, p) {
    const cx = Math.floor(p.x), cz = Math.floor(p.z), fy = Math.floor(p.y + 0.05), fx = cx + DX[p.dir], fz = cz + DZ[p.dir];
    let build = null, dig = null;
    const soft = WY.BLOCKS[p.mat].soft, empty = (x, y, z) => S.world.inside(x, y, z) && !solid(S, x, y, z) && S.world.get(x, y, z) !== p.mat && (soft || !blocked(S, x, y, z));
    if (!p.ground && p.air > 0.07) { const y = Math.floor(p.y + 0.001) - 1; if (empty(cx, y, cz)) build = [cx, y, cz]; } // w locie: pod siebie
    else for (let y = fy - 1; y <= fy + 2; y++) if (empty(fx, y, fz)) { build = [fx, y, fz]; break; }
    // Kolejno: przed sobą, woda albo kwiatki, w których stoi, wyżej, sufit nad głową, próg przed nogami i na końcu pod siebie.
    for (const [x, y, z] of [[fx, fy, fz], [cx, fy, cz], [fx, fy + 1, fz], [cx, fy + 1, cz], [cx, fy + 2, cz], [fx, fy - 1, fz], [cx, fy - 1, cz]]) {
      const b = S.world.get(x, y, z);
      if (b && !WY.BLOCKS[b].hard) { dig = [x, y, z]; break; }
    }
    return { build, dig };
  };

  // ------------------------------------------------------------ gracze

  const body = (hero, o) => ({
    hero, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dir: 2, face: 1, ground: false, air: 0, go: 0, blocks: 12, stun: 0, fast: 0, shield: 0, swim: 0, safe: 0,
    jumpBuf: 0, buildCd: 0, digCd: 0, bubble: 0, catUsed: false, flash: 0, best: 0, hot: 0, tune: -1, stats: { place: 0, dig: 0, bolt: 0, crate: 0, hop: 0 }, input: { move: [0, 0], dir: -1, hold: {} }, ...o,
  });

  WY.addPlayer = function (S, { slot, hero, dev }) {
    const p = body(hero, { slot, dev, state: 'pick', mat: S.mode === 'climb' ? COLORS[slot] : WY.PALETTE[slot + 8] });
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
  WY.confirmPlayer = function (S, p) { p.state = 'play'; p.vy = 0; p.safe = 1.5; p.blocks = S.mode === 'climb' && p.hero.id === 'slon' ? 20 : 12; S.hearts = 3 + playing(S).length; say(S, 'pop', { p }); };
  WY.removePlayer = (S, p) => { S.players.splice(S.players.indexOf(p), 1); };

  const playing = (S) => S.players.filter((p) => p.state === 'play');

  // Wolne miejsce nad podłogą: zapamiętane piętro, a jeśli już go nie ma, najniższe suche w tej kolumnie.
  function stand(S, [x, z, y]) {
    const a = Math.floor(x), c = Math.floor(z), ok = (v) => v > 0 && !solid(S, a, v, c) && solid(S, a, v - 1, c);
    if (ok(y)) return [x, z, y];
    for (let v = Math.ceil(S.water); v < S.world.h; v++) if (ok(v)) return [x, z, v];
    const px = S.world.w / 2 + 0.5, pz = S.world.d / 2 + 4.5; return [px, pz, S.world.top(Math.floor(px), Math.floor(pz))];
  }
  const fly = (S, g, from, d) => { const [x, z, y] = stand(S, g.home); g.state = 'bubble'; g.bubble = { t: 0, d, from, to: [x, y + 0.02, z] }; };
  WY.sendHome = (S, g) => fly(S, g, [g.x, g.y, g.z], 2);

  // Zwierzak, który mieszka na wyspie albo przypłynął z prośbą. Spaceruje w okolicy swojego miejsca.
  WY.addGuest = function (S, hero, spot, arrives) {
    const g = body(hero, { npc: true, slot: 0, state: 'play', mat: ID.leaf, home: spot, think: S.rng() * 2, walk: -1, party: 0 });
    [g.x, g.z, g.y] = stand(S, spot);
    if (arrives) fly(S, g, [S.world.w + 6, 9, g.z + 2], 3.2);
    S.guests.push(g);
    return g;
  };
  function stroll(S, g, dt) {
    const far = Math.hypot(g.home[0] - g.x, g.home[1] - g.z);
    if ((g.think -= dt) <= 0) {
      g.think = 0.5 + S.rng() * 1.6; g.walk = Math.floor(S.rng() * 6) - 2;
      if (far > 4 && S.rng() < 0.8) { const dx = g.home[0] - g.x, dz = g.home[1] - g.z; g.walk = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; }
    }
    if (g.walk >= 0 && !g.wet) { const t = S.world.top(Math.floor(g.x + DX[g.walk] * 0.9), Math.floor(g.z + DZ[g.walk] * 0.9), Math.floor(g.y) + 2); if (t < S.water || t < g.y - 2.5) g.walk = -1; }
    const k = g.party > 0 ? -1 : g.walk; g.party = Math.max(0, g.party - dt);
    g.input = { move: k < 0 ? [0, 0] : [DX[k] * 0.55, DZ[k] * 0.55], dir: k, side: k === 1 ? 1 : k === 3 ? -1 : 0, hold: {}, jump: g.party > 0 ? g.ground : S.rng() < 0.004 };
  }

  function stun(S, p, t) {
    if (p.shield > 0 || p.safe > 0 || p.stun > 0) return;
    p.stun = t; say(S, 'stun', { p });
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
    if (S.over || p.swim > 0 || p.hero.id === 'slizgacz' || p.shield > 0) { p.vy = 15; p.y = Math.max(p.y, S.water); return; }
    if (p.hero.id === 'kletron' && !p.catUsed) { p.catUsed = true; p.vy = 16; p.y = Math.max(p.y, S.water); say(S, 'text', { p, text: 'Kocie lądowanie!' }); return; }
    if (S.waiting) { toBubble(S, p); return; } // ktoś już jest na szczycie, więc reszta może próbować do skutku
    S.hearts--; p.flash = 0.25; say(S, 'hurt', { p });
    if (S.hearts <= 0) { S.over = true; say(S, 'lost', {}); } else toBubble(S, p);
  }

  // ------------------------------------------------------------ supermoce po złapaniu pioruna

  const give = (S, n) => { for (const o of playing(S)) o.blocks = Math.min(MAX, o.blocks + n); };
  const lay = (S, x, y, z, b) => { if (S.world.inside(x, y, z) && !solid(S, x, y, z) && !blocked(S, x, y, z) && set(S, x, y, z, b)) say(S, 'place', { x, y, z, b }); };
  // Kierunek, w którym jest miejsce na most albo schody.
  const roomy = (S, p, n) => (S.world.inside(Math.floor(p.x) + DX[p.dir] * n, 0, Math.floor(p.z) + DZ[p.dir] * n) ? p.dir : p.x < S.world.w / 2 ? 1 : 3);
  const POWER = {
    grzmot(S) { for (const o of playing(S)) o.fast = 7; },
    skunksik(S, p) { S.clouds.push({ x: p.x, y: p.y + 0.3, z: p.z, t: 3 }); for (const o of playing(S)) if (Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 6) { o.vy = 15; o.ground = false; } },
    kletron(S) { for (const o of playing(S)) o.shield = 10; },
    trampolina(S, p) { const x = Math.floor(p.x), y = Math.floor(p.y + 0.05) - 1, z = Math.floor(p.z); for (const a of [-1, 1]) if (solid(S, x + a, y, z) && !solid(S, x + a, y + 1, z)) set(S, x + a, y, z, ID.spring); p.vy = 20; },
    potykacz(S, p) { const d = roomy(S, p, 5), y = Math.floor(p.y + 0.05) - 1; for (let k = 1; k <= 7; k++) lay(S, Math.floor(p.x) + DX[d] * k, y, Math.floor(p.z) + DZ[d] * k, ID.stone); },
    zebacz(S, p) {
      for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) for (let y = 0; y < 3; y++) digAt(S, Math.floor(p.x) + DX[p.dir] * k + DZ[p.dir] * s, Math.floor(p.y + 0.05) + y, Math.floor(p.z) + DZ[p.dir] * k + DX[p.dir] * s, true);
      give(S, 5);
    },
    slizgacz(S) { for (const o of playing(S)) o.swim = 9; },
    laser(S, p) {
      const y = Math.floor(p.y + 0.05); say(S, 'beam', { x: p.x, y: p.y + 0.5, z: p.z, dir: p.dir });
      for (let k = 1; k < 20; k++) for (let j = 0; j < 2; j++) digAt(S, Math.floor(p.x) + DX[p.dir] * k, y + j, Math.floor(p.z) + DZ[p.dir] * k, true);
      give(S, 5);
    },
    ultrakolec(S, p) { for (const o of playing(S)) if (o !== p) say(S, 'spike', { from: p, to: o }); give(S, 8); },
    sauros(S, p) { const d = roomy(S, p, 4), y = Math.floor(p.y + 0.05); for (let k = 1; k <= 5; k++) lay(S, Math.floor(p.x) + DX[d] * k, y + k - 1, Math.floor(p.z) + DZ[d] * k, ID.stone); },
    slon(S, p) { S.water = Math.max(0.4, S.water - 4); p.vy = 14; },
  };

  function collect(S, p, it) {
    if (it.kind === 'trophy' || (it.kind === 'crate' && p.blocks >= MAX)) return; // puchar czeka na całą ekipę, a skrzynka na kogoś z miejscem w plecaku
    S.items.splice(S.items.indexOf(it), 1);
    say(S, 'pick', { kind: it.kind, x: it.x, y: it.y, z: it.z, p });
    if (it.kind in p.stats) p.stats[it.kind]++;
    if (it.kind === 'crate') { const n = p.hero.id === 'ultrakolec' ? 10 : 5; give(S, 2); p.blocks = Math.min(MAX, p.blocks + n - 2); } // znalazca bierze więcej, reszta po trochu
    if (it.kind === 'heart') S.hearts = Math.min(8, S.hearts + 1);
    if (it.kind === 'bolt') { say(S, 'power', { p, text: p.hero.special.name }); POWER[p.hero.id](S, p); p.blocks = Math.min(MAX, p.blocks); }
  }

  // ------------------------------------------------------------ fizyka

  const hits = (S, x, y, z) => {
    for (let a = Math.floor(x - HALF); a <= Math.floor(x + HALF - 1e-6); a++) for (let c = Math.floor(z - HALF); c <= Math.floor(z + HALF - 1e-6); c++) for (let b = Math.floor(y); b <= Math.floor(y + TALL - 1e-6); b++) if (solid(S, a, b, c)) return true;
    return false;
  };
  const clampX = (S, v) => Math.min(S.world.w - HALF, Math.max(HALF, v)), clampZ = (S, v) => Math.min(S.world.d - HALF, Math.max(HALF, v));

  // Klocek bezpośrednio pod nogami: ten, na którym bohater stoi środkiem, albo dowolny pod krawędzią.
  function under(S, p) {
    const y = Math.floor(p.y - 0.05), mid = S.world.get(Math.floor(p.x), y, Math.floor(p.z));
    if (solid(S, Math.floor(p.x), y, Math.floor(p.z))) return [mid, Math.floor(p.x), y, Math.floor(p.z)];
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = Math.floor(p.x + a * 0.29), z = Math.floor(p.z + c * 0.29), b = S.world.get(x, y, z); if (solid(S, x, y, z)) return [b, x, y, z]; }
    return [0, 0, 0, 0];
  }

  function control(S, p, dt) {
    const inp = p.input, h = inp.hold || {}, free = p.stun <= 0;
    let [mx, mz] = inp.move; const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    if (!free) mx = mz = 0;
    if (free && inp.dir >= 0) { p.dir = inp.dir; if (inp.side) p.face = inp.side; }

    const feet = p.ground ? under(S, p)[0] : 0, ice = feet === ID.ice && p.hero.id !== 'slizgacz';
    const speed = 4.5 * (p.hero.speed / 3.6) * (p.fast > 0 ? 1.6 : 1) * (p.wet ? 0.65 : 1), grip = Math.min(1, dt * (ice ? 1.6 : p.ground ? 16 : 7));
    p.vx += (mx * speed - p.vx) * grip; p.vz += (mz * speed - p.vz) * grip;

    if (inp.jump) p.jumpBuf = 0.14;
    p.jumpBuf -= dt;
    if (free && p.jumpBuf > 0 && (p.ground || p.air < 0.1 || p.wet)) {
      p.vy = p.hero.id === 'trampolina' ? 11.4 : p.hero.id === 'skunksik' ? 9.9 : 9.3; p.ground = false; p.air = 1; p.jumpBuf = 0; say(S, 'jump', { p });
    }

    p.buildCd -= dt; p.digCd -= dt;
    if (!free) return;
    if ((inp.build || (h.build && p.buildCd <= 0))) {
      p.buildCd = inp.build ? 0.3 : 0.15;
      const t = WY.targets(S, p).build;
      if (t && S.mode === 'climb' && p.blocks <= 0) { if (inp.build) say(S, 'text', { p, text: 'Brak klocków, kop!' }); }
      else if (t && placeAt(S, ...t, p.mat)) { p.stats.place++; if (S.mode === 'climb') p.blocks--; }
      else if (inp.build) say(S, 'nope', { p });
    }
    if ((inp.dig || (h.dig && p.digCd <= 0))) {
      p.digCd = inp.dig ? 0.32 : 0.2;
      const t = WY.targets(S, p).dig;
      if (t) {
        const [x, y, z] = t, extra = S.mode === 'climb' ? (p.hero.id === 'zebacz' ? [x, y + 1, z] : p.hero.id === 'laser' ? [x + DX[p.dir], y, z + DZ[p.dir]] : null) : null;
        for (const c of extra ? [t, extra] : [t]) if (digAt(S, ...c)) { p.stats.dig++; p.blocks = Math.min(MAX, p.blocks + 1); }
      } else if (inp.dig) say(S, 'nope', { p });
    }
  }

  function physics(S, p, dt) {
    for (const k of ['stun', 'fast', 'shield', 'swim', 'safe', 'flash', 'hot']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    // Powierzchnia wody, w której stoi bohater: morze albo basen zbudowany z klocków.
    let sea = S.mode === 'build' ? S.water : -99; const px = Math.floor(p.x), pz = Math.floor(p.z); let py = Math.floor(p.y + 0.3);
    if (S.world.get(px, py, pz) === ID.water) { while (S.world.get(px, py + 1, pz) === ID.water) py++; sea = Math.max(sea, py + 0.9); }
    p.wet = p.y < sea - 0.25;
    control(S, p, dt);

    p.vy -= GRAVITY * dt;
    if (p.wet) { p.vy += (GRAVITY + 16) * Math.min(1, (sea - p.y) * 1.4) * dt; p.vy *= 1 - 3 * dt; }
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
      if (!p.ground) { p.tune = -1; if (speed > 6) say(S, 'land', { p, speed }); }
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
    if (b === ID.ember && p.hot <= 0 && !p.npc) { p.vy = 8.5; p.hot = 0.5; p.ground = false; p.air = 1; say(S, 'sizzle', { p }); }
    const at = b === ID.note ? x + y * 99 + z * 9999 : -1; // każdy klocek w rzędzie gra kolejny dźwięk
    if (at >= 0 && at !== p.tune && !p.npc) say(S, 'note', { x, y, z, el: 1 + Math.min((x + y + z) % 28, 28 - ((x + y + z) % 28)) }); // w górę skali i z powrotem
    p.tune = at;
    if (b === ID.cloud && S.mode === 'climb') { const i = S.world.i(x, y, z); if (!S.crumbs.has(i)) S.crumbs.set(i, 1.6); }
  }

  function meet(S) { // zwierzaki nie przepychają graczy, ale można po nich skakać
    const all = playing(S).concat(S.guests.filter((g) => g.state === 'play'));
    for (const a of all) for (const b of all) {
      if (a === b || (a.npc && !b.npc)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), dy = a.y - b.y;
      if (d > 0.68 || Math.abs(dy) > 0.95) continue;
      if (a.vy < -3 && dy > 0.45) { a.vy = b.hero.id === 'potykacz' ? 15 : 12; a.air = 1; a.stats.hop++; say(S, 'hop', { a, b }); } // kolega zamiast trampoliny
      else if (dy > -0.45 && dy < 0.45) { const k = ((0.68 - d) * 0.5) / (d || 1), x = clampX(S, b.x + (d ? dx : 0.1) * k), z = clampZ(S, b.z + dz * k); if (!hits(S, x, b.y, b.z)) b.x = x; if (!hits(S, b.x, b.y, z)) b.z = z; }
    }
  }

  // ------------------------------------------------------------ świat

  function hazards(S, dt) {
    // Woda przyspiesza z czasem i dogania, gdy wszyscy są daleko. Zatrzymuje się, gdy ktoś stanie na szczycie.
    const k = { none: 0, calm: 0.72, fierce: 1.15 }[S.level], low = Math.min(...S.players.map((p) => (p.state === 'bubble' ? p.bubble.to[1] : p.y)), 999);
    const rate = S.time < 8 || S.waiting ? 0 : k * Math.min(0.55, 0.17 + S.time * 0.0016) * (low - S.water > 11 ? 2.2 : 1);
    S.water = Math.min(WY.SUMMIT - 2.5, S.water + rate * dt);

    S.strikeTimer -= dt;
    const all = playing(S);
    if (S.strikeTimer <= 0 && all.length) {
      S.strikeTimer = (S.level === 'fierce' ? 4.5 : 7) + S.rng() * 3;
      const p = all[Math.floor(S.rng() * all.length)], x = Math.min(S.world.w - 1, Math.max(0, Math.floor(p.x + (S.rng() - 0.5) * 5))), z = Math.min(S.world.d - 1, Math.max(0, Math.floor(p.z + (S.rng() - 0.5) * 3)));
      const y = S.world.top(x, z, Math.floor(p.y) + 5);
      if (y > S.water) { S.strikes.push({ x, y, z, t: 1.5 }); say(S, 'warn', { x, y, z }); }
    }
    for (const s of S.strikes.slice()) {
      if ((s.t -= dt) > 0) continue;
      S.strikes.splice(S.strikes.indexOf(s), 1); say(S, 'bolt', { x: s.x + 0.5, y: s.y, z: s.z + 0.5, hit: true });
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (Math.abs(a) + Math.abs(c) < 2 && s.y < WY.SUMMIT) {
        if (S.world.get(s.x + a, s.y - 1, s.z + c) === ID.boom) light(S, s.x + a, s.y - 1, s.z + c, 0.2); else digAt(S, s.x + a, s.y - 1, s.z + c);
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
    for (const g of S.guests) stroll(S, g, dt);
    for (const p of S.players.concat(S.guests)) {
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
      const b = w.get(x, y, z); if (b === ID.boom) explode(S, x, y, z); if (b === ID.rocket) launch(S, x, y, z);
    }
    for (const [i, t] of [...S.crumbs]) {
      if (t - dt > 0) { S.crumbs.set(i, t - dt); continue; }
      S.crumbs.delete(i); const w = S.world, x = i % w.w, z = Math.floor(i / w.w) % w.d, y = Math.floor(i / (w.w * w.d));
      if (w.data[i] === ID.cloud) { set(S, x, y, z, 0); say(S, 'puff', { x, y, z }); }
    }
    for (const c of S.clouds.slice()) if ((c.t -= dt) <= 0) S.clouds.splice(S.clouds.indexOf(c), 1);

    for (const p of playing(S)) for (const it of S.items.slice()) if (Math.hypot(p.x - it.x, p.z - it.z) < 0.85 && Math.abs(p.y + 0.3 - it.y) < 1) collect(S, p, it);

    if (S.zoo) WY.zooTick(S, dt);
    if (S.mode !== 'climb' || !S.running || S.over) return;
    hazards(S, dt);
    if (S.over) return;
    // Wygrywa cała ekipa: każdy musi choć raz stanąć na złotej platformie. Kto tam był, ma już zaliczone.
    for (const p of playing(S)) {
      if (p.up || !p.ground || p.y < WY.SUMMIT - 0.05) continue;
      p.up = true; say(S, 'arrived', { p });
      if (S.players.every((o) => o.up)) { S.over = S.won = true; say(S, 'win', { all: S.players }); return; }
      if (!S.waiting) { S.waiting = true; say(S, 'text', { p, text: 'Woda stoi, czekamy na resztę!' }); }
    }
  };
})();
