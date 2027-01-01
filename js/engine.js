// Silnik rundy: ruch, ładunki, obrażenia, bonusy, burza. Nic tu nie rysuje i nie czyta klawiatury,
// dlatego całą rundę da się rozegrać w testach bez przeglądarki.
globalThis.SZ = globalThis.SZ || {};

(() => {
  const { W, H } = SZ;
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const FLOOR = 0, WALL = 1, CRATE = 2, ROCK = 3;
  Object.assign(SZ, { DX, DY, FLOOR, WALL, CRATE, ROCK });

  // Liczby do strojenia rozgrywki.
  const RULES = SZ.RULES = {
    hp: 10,            // pół serca to 1 punkt
    fuse: 2.4,         // sekundy do wybuchu
    roundTime: 120,    // po tym czasie nadciąga burza
    stormStep: 5,      // co ile sekund burza zabiera kolejny pierścień
    startCharges: 2, maxCharges: 5,
    startRange: 2, maxRange: 6,
    maxSpeedUps: 3, speedUp: 0.3,
    maxEnergy: 3, energyEvery: 9,
    dropChance: 0.45,
    invulnerable: 1.3,
    knockdown: 0.45,
  };

  const idx = SZ.idx = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  function mulberry(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- start

  SZ.createGame = function ({ map, fighters, cardMode = false, seed = 1 }) {
    const G = {
      map, cardMode, rng: mulberry(seed), time: 0,
      tiles: new Uint8Array(W * H), floor: new Array(W * H).fill(''), flow: new Int8Array(W * H).fill(-1),
      charges: [], hazards: [], shots: [], marks: [], items: new Map(), puddles: new Map(), later: [],
      vents: [], ventTimer: 5, ring: 0, lastSpecial: null, lastSpecialBy: null,
      ev: [], winner: null, over: false, ended: false, overTimer: 0, nextId: 1,
    };
    const rows = SZ.expandMap(map);
    for (const [x1, y1, x2, y2, d] of map.currents || []) {
      for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) G.flow[idx(x, y)] = d;
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = rows[y][x], i = idx(x, y);
        if (c === '#') G.tiles[i] = WALL;
        else if (c === 'o') G.floor[i] = 'bush';
        else if (c === 'v') { G.floor[i] = 'vent'; G.vents.push({ x, y, warn: 0 }); }
        else if (c === '.' && G.flow[i] < 0 && G.rng() < map.crates) G.tiles[i] = CRATE;
      }
    }
    const saurosPlays = fighters.some((f) => f.hero === 'sauros');
    G.fighters = fighters.map((o, n) => {
      const hero = SZ.heroById[o.hero];
      const [x, y] = SZ.SPAWNS[o.slot ?? n];
      const bonus = hero.id === 'slon' && saurosPlays;
      const hp = cardMode ? hero.strength + (bonus ? 30 : 0) : (hero.hp || RULES.hp) + (bonus ? 2 : 0);
      return {
        n, slot: o.slot ?? n, hero, bot: o.bot || null, bonus, x, y, dir: x < 8 ? 1 : 3, face: x < 8 ? 1 : -1, moving: 0,
        hp, maxHp: hp, alive: true, koAt: -1, ghost: false, kos: 0,
        range: RULES.startRange, maxCharges: hero.charges || RULES.startCharges, speedUps: 0,
        energy: 1, energyTimer: 0, shield: !!hero.shield, regen: 0,
        inv: 1.5, stun: 0, slow: 0, dizzy: 0, cloud: 0, stone: 0, squeeze: 0, burn: 0, burnBy: null,
        push: null, slip: null, slipCd: 0, leap: null, dash: null, stormTick: 0, ghostCd: 0,
        lastAttack: -99, lastHitBy: 0, catUsed: false, echoUsed: false, flash: 0, tile: idx(x, y),
        input: { dir: -1, a: false, b: false },
      };
    });
    return G;
  };

  const say = (G, t, o) => G.ev.push({ t, ...o });
  const rivals = SZ.rivals = (G, f) => G.fighters.filter((o) => o.alive && o !== f);
  const tx = (f) => Math.round(f.x), ty = (f) => Math.round(f.y);
  const chargeAt = (G, x, y) => G.charges.find((c) => c.x === x && c.y === y && !c.wave);
  const free = SZ.free = (G, x, y) => {
    if (!inside(x, y) || G.tiles[idx(x, y)] !== FLOOR) return false;
    const c = chargeAt(G, x, y);
    return !c || c.trap;
  };
  const someoneAt = (G, x, y) => G.fighters.some((f) => f.alive && tx(f) === x && ty(f) === y);
  const isHidden = SZ.isHidden = (G, f) => f.hero.id === 'potykacz' && f.alive && G.time - f.lastAttack > 5;

  // ---------------------------------------------------------------- zasięg ładunków

  function cross(G, x, y, r, pierce) {
    const out = [{ x, y, k: 0, d: -1 }];
    for (let d = 0; d < 4; d++) {
      for (let k = 1; k <= r; k++) {
        const nx = x + DX[d] * k, ny = y + DY[d] * k;
        if (!inside(nx, ny)) break;
        const t = G.tiles[idx(nx, ny)];
        if (t === WALL) { if (pierce && nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1) continue; break; }
        out.push({ x: nx, y: ny, k, d });
        if (t !== FLOOR && !pierce) break;
      }
    }
    return out;
  }

  function square(G, x, y, r) {
    const out = [];
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const nx = x + i, ny = y + j;
      if (!inside(nx, ny) || G.tiles[idx(nx, ny)] === WALL) continue;
      const d = !i && !j ? -1 : Math.abs(i) >= Math.abs(j) ? (i > 0 ? 1 : 3) : (j > 0 ? 2 : 0);
      out.push({ x: nx, y: ny, k: Math.max(Math.abs(i), Math.abs(j)), d });
    }
    return out;
  }

  // Chmura rozlewa się po wolnych polach, więc skręca za rogi.
  function cloud(G, x, y, r) {
    const out = [{ x, y, k: 0, d: -1 }], seen = new Set([idx(x, y)]);
    for (let n = 0; n < out.length; n++) {
      const c = out[n];
      if (c.k >= r || (c.k && G.tiles[idx(c.x, c.y)] !== FLOOR)) continue;
      for (let d = 0; d < 4; d++) {
        const nx = c.x + DX[d], ny = c.y + DY[d], i = idx(nx, ny);
        if (seen.has(i) || G.tiles[i] === WALL) continue;
        seen.add(i); out.push({ x: nx, y: ny, k: c.k + 1, d });
      }
    }
    return out;
  }

  function spikes(G, x, y, r) {
    const out = cross(G, x, y, 1);
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let k = 1; k <= r; k++) {
        const nx = x + i * k, ny = y + j * k;
        if (!inside(nx, ny)) break;
        const t = G.tiles[idx(nx, ny)];
        if (t === WALL) continue;
        out.push({ x: nx, y: ny, k, d: i > 0 ? 1 : 3, diag: [i, j] });
        if (t !== FLOOR) break;
      }
    }
    return out;
  }

  // Każdy bohater: pola rażenia i to, co się z nimi dzieje.
  const CHARGES = {
    grzmot: { dmg: 2, step: 0.02, tiles: (G, c) => cross(G, c.x, c.y, c.r + 2) },
    skunksik: { dmg: 1, step: 0.09, ttl: 1.3, tiles: (G, c) => cloud(G, c.x, c.y, Math.min(c.r, 4)).slice(0, 12) },
    kletron: { dmg: 2, step: 0.03, ttl: 1.8, fx: { burn: 1 }, tiles: (G, c) => cross(G, c.x, c.y, c.r + 1) },
    trampolina: { dmg: 2, step: 0.04, fx: { push: 3 }, tiles: (G, c) => cross(G, c.x, c.y, c.r + 1) },
    potykacz: { dmg: 2, step: 0.04, fx: { stun: 1.7 }, tiles: (G, c) => cross(G, c.x, c.y, Math.max(1, c.r - 1)) },
    zebacz: { dmg: 4, step: 0.05, ttl: 0.7, tiles: (G, c) => square(G, c.x, c.y, c.r >= 4 ? 2 : 1) },
    slizgacz: { dmg: 2, step: 0.04, puddle: 6, tiles: (G, c) => cross(G, c.x, c.y, c.r) },
    laser: { dmg: 2, step: 0, ttl: 0.5, tiles: (G, c) => cross(G, c.x, c.y, c.r + 1, true) },
    ultrakolec: { dmg: 2, step: 0.06, tiles: (G, c) => spikes(G, c.x, c.y, c.r + 1) },
    sauros: { dmg: 3, step: 0.04, breakShield: true, tiles: (G, c) => cross(G, c.x, c.y, c.r + 1) },
    slon: { dmg: 2, step: 0.05, fx: { push: 1 }, tiles: (G, c) => cross(G, c.x, c.y, c.r + (c.wave ? 1 : 0)) },
  };
  SZ.chargeTiles = (G, c) => CHARGES[c.hero].tiles(G, c);
  SZ.chargeSpec = (hero) => CHARGES[hero];

  function dropCharge(G, f) {
    const x = tx(f), y = ty(f);
    const mine = G.charges.filter((c) => c.owner === f && !c.wave).length;
    if (mine >= f.maxCharges || chargeAt(G, x, y) || G.tiles[idx(x, y)] !== FLOOR) return false;
    const c = { id: G.nextId++, x, y, r: f.range, t: f.hero.fuse || RULES.fuse, age: 0, owner: f, hero: f.hero.id, trap: false };
    if (f.hero.id === 'potykacz') {
      const nearCrate = [0, 1, 2, 3].some((d) => [CRATE, ROCK].includes(G.tiles[idx(x + DX[d], y + DY[d])]));
      if (!nearCrate) { c.trap = true; c.t = 25; }
    }
    G.charges.push(c);
    f.lastAttack = G.time;
    say(G, 'drop', { x, y, el: f.hero.el });
    return true;
  }

  function detonate(G, c) {
    G.charges.splice(G.charges.indexOf(c), 1);
    const s = CHARGES[c.hero], tiles = s.tiles(G, c), el = SZ.heroById[c.hero].el;
    for (const p of tiles) {
      G.hazards.push({
        x: p.x, y: p.y, d: p.d, k: p.k, diag: p.diag, delay: p.k * s.step, age: 0, ttl: s.ttl || 0.42, dmg: s.dmg, kind: 'charge',
        owner: c.owner, el, fx: s.fx, puddle: s.puddle, breakShield: s.breakShield, cid: c.id, wave: c.wave, breaks: true,
      });
    }
    if (c.hero === 'slon' && !c.wave) G.charges.push({ ...c, wave: true, t: 0.6 });
    if (c.hero === 'sauros') {
      for (let d = 0; d < 4; d++) {
        const end = tiles.filter((p) => p.d === d).pop();
        // Głaz staje tylko na wolnym polu. W miejscu rozbitej skrzyni zagradzałby drogę samemu Saurosowi.
        if (end && end.k > 1 && G.tiles[idx(end.x, end.y)] === FLOOR) G.later.push({ t: 0.5, run: () => putRock(G, end.x, end.y) });
      }
    }
    say(G, 'boom', { x: c.x, y: c.y, el, big: c.hero === 'zebacz' });
  }

  function putRock(G, x, y) {
    const i = idx(x, y);
    if (G.tiles[i] !== FLOOR || someoneAt(G, x, y) || chargeAt(G, x, y) || G.items.has(i) || G.floor[i] === 'vent') return;
    G.tiles[i] = ROCK;
    say(G, 'rock', { x, y });
  }

  function breakTile(G, x, y) {
    const i = idx(x, y), t = G.tiles[i];
    if (t !== CRATE && t !== ROCK) return;
    G.tiles[i] = FLOOR;
    say(G, 'break', { x, y, rock: t === ROCK });
    if (t === CRATE && G.rng() < RULES.dropChance) {
      let n = G.rng() * Object.values(SZ.ITEMS).reduce((a, b) => a + b.weight, 0);
      for (const k in SZ.ITEMS) { n -= SZ.ITEMS[k].weight; if (n <= 0) { G.items.set(i, { kind: k, x, y, born: G.time }); break; } }
    }
  }

  // ---------------------------------------------------------------- obrażenia

  function hurt(G, f, dmg, src = {}) {
    const by = src.owner || null;
    if (!f.alive || G.over || f.leap || f.dash) return false;
    const secondWave = src.wave && f.lastHitBy === src.cid;
    if (f.inv > 0 && !secondWave) return false;
    if (src.el === 'gas' && f.hero.id === 'skunksik') return false;
    if (f.stone > 0) { f.inv = 0.5; say(G, 'block', { x: f.x, y: f.y }); return false; }
    if (f.hero.id === 'kletron' && !f.catUsed) {
      f.catUsed = true; f.inv = 1.2; say(G, 'block', { x: f.x, y: f.y, text: 'Kocie lądowanie!' }); return false;
    }
    if (f.shield) {
      f.shield = false;
      if (!src.breakShield) { f.inv = 1; say(G, 'block', { x: f.x, y: f.y, text: 'Tarcza!' }); return false; }
    }
    if (G.cardMode) dmg = src.card || (by ? by.hero.card[src.kind] || 10 : dmg * 10);
    else if (by && by !== f && by.bonus) dmg += 1;
    if (by === f) dmg = Math.ceil(dmg / 2);
    f.hp -= dmg; f.inv = RULES.invulnerable; f.flash = 0.18; f.lastHitBy = src.cid || 0;
    if (f.hero.id === 'potykacz') f.lastAttack = G.time;
    say(G, 'hit', { x: f.x, y: f.y, f, dmg, by, kind: src.kind, el: src.el });
    if (f.hp <= 0) { knockOut(G, f, by); return true; }
    const fx = src.fx || {}, tough = f.hero.id === 'slizgacz';
    if (f.hero.id !== 'trampolina' && !tough) f.stun = Math.max(f.stun, by === f ? 0.25 : fx.stun || RULES.knockdown);
    if (fx.slow && !tough) f.slow = 2;
    if (fx.burn && by !== f) { f.burn = 1.6; f.burnBy = by; }
    if (fx.squeeze && !tough) { f.squeeze = fx.squeeze; f.stun = fx.squeeze; }
    if (fx.push && !tough && by !== f && src.d >= 0) f.push = { d: src.d, left: fx.push };
    return true;
  }

  function knockOut(G, f, by) {
    f.hp = 0; f.alive = false; f.koAt = G.time; f.stun = f.burn = f.squeeze = f.cloud = f.dizzy = 0; f.push = f.slip = null;
    if (by && by !== f) by.kos++;
    say(G, 'ko', { x: f.x, y: f.y, f, by });
    // To, co zebrał, częściowo wraca na planszę.
    let give = Math.min(2, f.range - RULES.startRange + Math.max(0, f.maxCharges - RULES.startCharges) + f.speedUps);
    const cx = tx(f), cy = ty(f);
    for (const p of cloud(G, cx, cy, 2)) {
      const i = idx(p.x, p.y);
      if (!give) break;
      if (G.tiles[i] !== FLOOR || G.items.has(i) || someoneAt(G, p.x, p.y)) continue;
      G.items.set(i, { kind: ['range', 'charge', 'speed'][Math.floor(G.rng() * 3)], x: p.x, y: p.y, born: G.time }); give--;
    }
  }

  // ---------------------------------------------------------------- ataki specjalne

  const mark = (G, f, x, y, o) => G.marks.push({ x, y, t: 0.75, owner: f, ...o });
  const burst = (G, f, tiles, o) => tiles.forEach((p) => G.hazards.push({
    x: p.x, y: p.y, d: p.d, k: p.k, delay: p.k * (o.step ?? 0.04), age: 0, ttl: o.ttl || 0.45, owner: f, cid: G.nextId, kind: 'special',
    notOwner: true, ...o,
  })) || G.nextId++;

  const SPECIALS = {
    grzmot(G, f) {
      for (let n = 0; n < 3; n++) G.later.push({ t: 0.05 + n * 0.7, run: () => f.alive && rivals(G, f).forEach((o) => mark(G, f, tx(o), ty(o), { el: 'bolt', dmg: 2, t: 0.55 })) });
    },
    skunksik(G, f) { burst(G, f, cloud(G, tx(f), ty(f), 4), { el: 'gas', dmg: 1, ttl: 2.2, step: 0.08, fx: { slow: 1 } }); },
    kletron(G, f) {
      const tiles = [];
      for (let k = 1; k <= 7; k++) {
        const x = tx(f) + DX[f.dir] * k, y = ty(f) + DY[f.dir] * k;
        if (!inside(x, y) || G.tiles[idx(x, y)] === WALL) break;
        tiles.push({ x, y, k, d: f.dir });
        if (G.tiles[idx(x, y)] !== FLOOR) break;
      }
      burst(G, f, tiles, { el: 'fire', dmg: 2, ttl: 2.2, step: 0.04, fx: { burn: 1 }, breaks: true });
    },
    trampolina(G, f) {
      let k = 3;
      while (k && !free(G, tx(f) + DX[f.dir] * k, ty(f) + DY[f.dir] * k)) k--;
      f.leap = { x0: f.x, y0: f.y, x1: tx(f) + DX[f.dir] * k, y1: ty(f) + DY[f.dir] * k, t: 0, d: 0.55 };
      f.slip = f.push = null;
    },
    potykacz(G, f) { f.stone = 4.5; },
    zebacz(G, f) {
      const tiles = [], s = (f.dir + 1) % 4;
      for (let k = 1; k <= 2; k++) for (let j = -1; j <= 1; j++) {
        const x = tx(f) + DX[f.dir] * k + DX[s] * j, y = ty(f) + DY[f.dir] * k + DY[s] * j;
        if (inside(x, y) && G.tiles[idx(x, y)] !== WALL) tiles.push({ x, y, k, d: f.dir });
      }
      tiles.push({ x: tx(f), y: ty(f), k: 0, d: f.dir });
      burst(G, f, tiles, { el: 'lava', dmg: 4, step: 0.05, breaks: true });
    },
    slizgacz(G, f) { f.dash = { d: f.dir, left: 5, hit: false }; f.slip = f.push = null; },
    laser(G, f) {
      say(G, 'whirl', { f });
      for (const o of rivals(G, f)) {
        if (Math.hypot(o.x - f.x, o.y - f.y) > 2.9) continue;
        hurt(G, o, 2, { owner: f, kind: 'special', el: 'water' });
        if (o.hero.id !== 'slizgacz') o.dizzy = 3.5;
      }
    },
    ultrakolec(G, f) {
      const near = rivals(G, f).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
      for (let n = 0; n < 2; n++) {
        const target = near[n] || near[0];
        if (target) G.shots.push({ x: f.x, y: f.y, a: Math.atan2(target.y - f.y, target.x - f.x) + (n ? 1 : -1), target, owner: f, t: 2.7, el: 'leaf', dmg: 2 });
      }
    },
    sauros(G, f) {
      const spots = new Map();
      for (const o of rivals(G, f)) {
        spots.set(idx(tx(o), ty(o)), [tx(o), ty(o)]);
        for (let n = 0; n < 2; n++) {
          const x = tx(o) + Math.floor(G.rng() * 5) - 2, y = ty(o) + Math.floor(G.rng() * 5) - 2;
          if (inside(x, y) && G.tiles[idx(x, y)] !== WALL) spots.set(idx(x, y), [x, y]);
        }
      }
      for (const [x, y] of spots.values()) mark(G, f, x, y, { el: 'rock', dmg: 3, t: 0.8, rock: true });
    },
    slon(G, f) {
      for (const o of rivals(G, f)) {
        if (o.hero.id === 'laser' || o.hero.id === 'skunksik') continue;
        o.cloud = 5; if (o.hero.id !== 'slizgacz') o.slow = Math.max(o.slow, 2.5);
        hurt(G, o, 1, { owner: f, kind: 'special', el: 'wind' });
      }
    },
  };

  function useSpecial(G, f) {
    let id = f.hero.id, echo = false;
    if (f.energy < RULES.maxEnergy) {
      if (id !== 'sauros' || f.echoUsed || !G.lastSpecial || G.lastSpecialBy === f) { say(G, 'empty', { x: f.x, y: f.y, f }); return false; }
      id = G.lastSpecial; f.echoUsed = echo = true;
    } else f.energy = 0;
    f.energyTimer = 0; f.lastAttack = G.time;
    if (!echo) { G.lastSpecial = id; G.lastSpecialBy = f; }
    say(G, 'special', { f, x: f.x, y: f.y, id, echo, name: SZ.heroById[id].special.name, el: SZ.heroById[id].special.el || SZ.heroById[id].el });
    SPECIALS[id](G, f);
    return true;
  }

  // ---------------------------------------------------------------- ruch

  // Jeden krok w danym kierunku. Zwraca przebytą drogę. Przy skrętach sam dociąga do środka pola,
  // a przy rogu ściany delikatnie omija ją bokiem.
  function travel(G, f, d, dist) {
    const dx = DX[d], dy = DY[d], cx = tx(f), cy = ty(f), horizontal = dx !== 0;
    const off = horizontal ? f.y - cy : f.x - cx;
    let moved = 0;
    if (free(G, cx + dx, cy + dy)) {
      if (Math.abs(off) > 1e-3) {
        const k = Math.min(Math.abs(off), dist) * Math.sign(off);
        if (horizontal) f.y -= k; else f.x -= k;
        dist -= Math.abs(k); moved += Math.abs(k);
      }
      f.x += dx * dist; f.y += dy * dist;
      return moved + dist;
    }
    const along = horizontal ? (f.x - cx) * dx : (f.y - cy) * dy;
    if (along < -1e-3) {
      const k = Math.min(-along, dist);
      f.x += dx * k; f.y += dy * k;
      return k;
    }
    if (Math.abs(off) > 0.15) {
      const s = Math.sign(off), sx = horizontal ? 0 : s, sy = horizontal ? s : 0;
      if (free(G, cx + sx, cy + sy) && free(G, cx + sx + dx, cy + sy + dy)) {
        f.x += sx * dist; f.y += sy * dist;
        return dist;
      }
    }
    return 0;
  }

  SZ.speedOf = (f) => (f.hero.speed + f.speedUps * RULES.speedUp) * (f.slow > 0 ? 0.6 : 1) * (f.bot === 'calm' ? 0.88 : 1);

  function pickUp(G, f, i) {
    const it = G.items.get(i);
    if (!it) return;
    G.items.delete(i);
    if (it.kind === 'energy') f.energy = Math.min(RULES.maxEnergy, f.energy + 1);
    if (it.kind === 'range') f.range = Math.min(RULES.maxRange, f.range + 1);
    if (it.kind === 'charge') f.maxCharges = Math.min(RULES.maxCharges, f.maxCharges + 1);
    if (it.kind === 'speed') f.speedUps = Math.min(RULES.maxSpeedUps, f.speedUps + 1);
    if (it.kind === 'heal') f.hp = Math.min(f.maxHp, f.hp + (G.cardMode ? Math.ceil(f.maxHp * 0.2) : 2));
    if (it.kind === 'shield') f.shield = true;
    say(G, 'pick', { x: it.x, y: it.y, kind: it.kind, f });
  }

  function updateFighter(G, f, dt) {
    for (const k of ['inv', 'stun', 'slow', 'dizzy', 'cloud', 'stone', 'squeeze', 'flash', 'slipCd', 'ghostCd']) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
    const inp = f.input, a = inp.a, b = inp.b;
    inp.a = inp.b = false;
    if (!f.alive) { updateGhost(G, f, dt, a); return; }

    f.energyTimer += dt;
    if (f.energyTimer >= RULES.energyEvery) { f.energyTimer = 0; f.energy = Math.min(RULES.maxEnergy, f.energy + 1); }
    if (f.hero.id === 'ultrakolec' && f.hp < f.maxHp) {
      f.regen += dt;
      if (f.regen >= 8) { f.regen = 0; f.hp = Math.min(f.maxHp, f.hp + (G.cardMode ? 10 : 1)); say(G, 'regen', { x: f.x, y: f.y }); }
    }
    if (f.burn > 0) {
      f.burn -= dt;
      if (f.burn <= 0) { f.burn = 0; f.inv = 0; hurt(G, f, 1, { owner: f.burnBy, card: 10, el: 'fire' }); if (!f.alive) return; }
    }

    const was = f.tile, ox = f.x, oy = f.y;
    if (f.leap) {
      const l = f.leap; l.t += dt;
      const k = Math.min(1, l.t / l.d);
      f.x = l.x0 + (l.x1 - l.x0) * k; f.y = l.y0 + (l.y1 - l.y0) * k;
      if (k >= 1) {
        f.leap = null; f.inv = Math.max(f.inv, 0.6);
        burst(G, f, square(G, tx(f), ty(f), 1), { el: 'wind', dmg: 3, step: 0.05, fx: { push: 2 }, breaks: true });
        say(G, 'land', { x: f.x, y: f.y });
      }
    } else if (f.dash) {
      const s = f.dash, went = travel(G, f, s.d, 13 * dt); s.left -= went;
      const caught = rivals(G, f).find((o) => Math.hypot(o.x - f.x, o.y - f.y) < 0.8);
      if (caught) { f.dash = null; hurt(G, caught, 3, { owner: f, kind: 'special', el: 'water', fx: { squeeze: 2.2 } }); f.inv = Math.max(f.inv, 0.8); }
      else if (s.left <= 0 || went < 0.01) { f.dash = null; f.inv = Math.max(f.inv, 0.3); }
    } else if (f.push) {
      const went = travel(G, f, f.push.d, 9 * dt); f.push.left -= went;
      if (went < 0.01 && f.push.left > 0.2) { f.stun = Math.max(f.stun, 0.8); say(G, 'bump', { x: f.x, y: f.y }); } // rąbnął w ścianę
      if (f.push.left <= 0 || went < 0.01) f.push = null;
    } else if (f.slip) {
      const went = travel(G, f, f.slip.d, 7 * dt); f.slip.left -= went;
      if (f.slip.left <= 0 || went < 0.01) { f.slip = null; f.slipCd = 0.8; f.stun = Math.max(f.stun, 0.25); }
    } else if (f.stun <= 0) {
      const flow = G.flow[f.tile];
      if (flow >= 0 && f.hero.id !== 'slizgacz') travel(G, f, flow, 1.3 * dt);
      if (inp.dir >= 0) {
        const d = f.dizzy > 0 ? (inp.dir + 2) % 4 : inp.dir;
        f.dir = d;
        if (DX[d]) f.face = DX[d];
        travel(G, f, d, SZ.speedOf(f) * dt);
      }
      if (a) dropCharge(G, f);
      if (b) useSpecial(G, f);
    }
    f.moving = Math.hypot(f.x - ox, f.y - oy) / dt;
    f.tile = idx(tx(f), ty(f));
    if (f.leap) return;
    pickUp(G, f, f.tile);
    const p = G.puddles.get(f.tile);
    if (p && p.owner !== f && f.tile !== was && f.hero.id !== 'slizgacz' && !f.slip && !f.dash && f.slipCd <= 0) {
      f.slip = { d: f.dir, left: 3 }; say(G, 'slip', { x: f.x, y: f.y });
    }
    const trap = G.charges.find((c) => c.trap && c.owner !== f && c.age > 0.5 && idx(c.x, c.y) === f.tile);
    if (trap && f.hero.id !== 'laser' && !f.dash) trap.t = 0;
  }

  // Kto odpadł, zostaje na planszy jako chmurka i może rozlewać kałuże.
  function updateGhost(G, f, dt, a) {
    if (!f.ghost && G.time - f.koAt > 1) { f.ghost = true; f.ghostCd = 1.5; }
    if (!f.ghost || f.bot) return;
    const d = f.input.dir;
    if (d >= 0) {
      f.x = Math.min(W - 2, Math.max(1, f.x + DX[d] * 5 * dt));
      f.y = Math.min(H - 2, Math.max(1, f.y + DY[d] * 5 * dt));
      if (DX[d]) f.face = DX[d];
    }
    const i = idx(tx(f), ty(f));
    if (a && f.ghostCd <= 0 && G.tiles[i] === FLOOR) {
      f.ghostCd = 4; G.puddles.set(i, { x: tx(f), y: ty(f), until: G.time + 6, owner: f });
      say(G, 'splash', { x: tx(f), y: ty(f) });
    }
  }

  // ---------------------------------------------------------------- świat

  SZ.ringOf = (x, y) => Math.min(x, y, W - 1 - x, H - 1 - y);
  SZ.stormRing = (G, ahead = 0) => {
    const t = G.time + ahead - RULES.roundTime;
    return t < 0 ? 0 : Math.min(5, 1 + Math.floor(t / RULES.stormStep));
  };

  function updateVents(G, dt) {
    if (!G.vents.length) return;
    G.ventTimer -= dt;
    if (G.ventTimer <= 0) {
      G.ventTimer = 4.5;
      const idle = G.vents.filter((v) => v.warn <= 0);
      for (let n = 0; n < 3 && idle.length; n++) idle.splice(Math.floor(G.rng() * idle.length), 1)[0].warn = 1.5;
    }
    for (const v of G.vents) {
      if (v.warn <= 0) continue;
      v.warn -= dt;
      if (v.warn <= 0) {
        for (const p of cross(G, v.x, v.y, 1)) if (!p.k || G.tiles[idx(p.x, p.y)] === FLOOR) G.hazards.push({ x: p.x, y: p.y, d: p.d, k: p.k, delay: p.k * 0.08, age: 0, ttl: 0.6, dmg: 2, owner: null, el: 'lava', cid: G.nextId });
        G.nextId++; say(G, 'boom', { x: v.x, y: v.y, el: 'lava' });
      }
    }
  }

  function updateStorm(G, dt) {
    const ring = SZ.stormRing(G);
    if (ring > G.ring) { G.ring = ring; say(G, 'storm', { ring }); }
    if (!ring) return;
    for (const f of G.fighters) {
      if (!f.alive || SZ.ringOf(tx(f), ty(f)) > ring) { f.stormTick = 0; continue; }
      f.stormTick += dt;
      if (f.stormTick < 0.8 || G.over) continue;
      f.stormTick = 0;
      const dmg = G.cardMode ? Math.ceil(f.maxHp / 4) : 2;
      f.hp -= dmg; f.flash = 0.18; say(G, 'hit', { x: f.x, y: f.y, f, dmg, storm: true });
      if (f.hp <= 0) knockOut(G, f, null);
    }
  }

  SZ.updateGame = function (G, dt) {
    G.time += dt;
    for (const f of G.fighters) updateFighter(G, f, dt);

    // Gorąca skóra i kamienne łuski działają przez dotyk.
    for (const f of G.fighters) {
      if (!f.alive || (f.hero.id !== 'zebacz' && f.stone <= 0)) continue;
      for (const o of rivals(G, f)) {
        if (Math.hypot(o.x - f.x, o.y - f.y) > 0.7) continue;
        if (f.stone > 0) hurt(G, o, 1, { owner: f, kind: 'special', el: 'stone', fx: { stun: 1.3 } });
        else hurt(G, o, 1, { owner: f, card: 10, el: 'fire' });
      }
    }

    for (const l of G.later.slice()) if ((l.t -= dt) <= 0) { G.later.splice(G.later.indexOf(l), 1); l.run(); }

    for (const c of G.charges.slice()) { c.age += dt; c.t -= dt; if (c.t <= 0 && G.charges.includes(c)) detonate(G, c); }

    for (const m of G.marks.slice()) {
      if ((m.t -= dt) > 0) continue;
      G.marks.splice(G.marks.indexOf(m), 1);
      G.hazards.push({ x: m.x, y: m.y, d: -1, k: 0, delay: 0, age: 0, ttl: 0.35, dmg: m.dmg, owner: m.owner, el: m.el, kind: 'special', notOwner: true, strike: true, cid: G.nextId++, breaks: true });
      say(G, 'strike', { x: m.x, y: m.y, el: m.el });
      if (m.rock) G.later.push({ t: 0.4, run: () => putRock(G, m.x, m.y) });
    }

    for (const h of G.hazards.slice()) {
      if (h.delay > 0) { h.delay -= dt; continue; }
      if (!h.on) {
        h.on = true;
        if (h.breaks) {
          breakTile(G, h.x, h.y);
          const c = chargeAt(G, h.x, h.y);
          if (c) c.t = Math.min(c.t, 0.07);
        }
        if (h.puddle && G.tiles[idx(h.x, h.y)] === FLOOR) G.puddles.set(idx(h.x, h.y), { x: h.x, y: h.y, until: G.time + h.puddle, owner: h.owner });
      }
      h.age += dt;
      if (h.age > h.ttl) { G.hazards.splice(G.hazards.indexOf(h), 1); continue; }
      if (h.ttl - h.age < 0.1) continue;
      for (const f of G.fighters) {
        if (f.alive && tx(f) === h.x && ty(f) === h.y && !(h.notOwner && h.owner === f)) hurt(G, f, h.dmg, h);
      }
    }

    for (const s of G.shots.slice()) {
      s.t -= dt;
      if (s.target.alive) {
        let da = Math.atan2(s.target.y - s.y, s.target.x - s.x) - s.a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const turn = (2 + (2.7 - s.t) * 2.2) * dt; // z czasem skręca ostrzej, żeby nie krążyć bez końca
        s.a += Math.max(-turn, Math.min(turn, da));
      }
      s.x += Math.cos(s.a) * 5.4 * dt; s.y += Math.sin(s.a) * 5.4 * dt;
      const hit = rivals(G, s.owner).find((o) => Math.hypot(o.x - s.x, o.y - s.y) < 0.5);
      if (hit) hurt(G, hit, s.dmg, { owner: s.owner, kind: 'special', el: 'leaf' });
      if (hit || s.t <= 0) { G.shots.splice(G.shots.indexOf(s), 1); say(G, 'poof', { x: s.x, y: s.y }); }
    }

    for (const [i, p] of G.puddles) if (G.time > p.until || G.tiles[i] !== FLOOR) G.puddles.delete(i);
    updateVents(G, dt);
    updateStorm(G, dt);

    if (!G.over) {
      const left = G.fighters.filter((f) => f.alive);
      if (left.length <= 1) { G.over = true; G.winner = left[0] || null; G.overTimer = 1.8; say(G, 'over', { f: G.winner }); }
    } else if ((G.overTimer -= dt) <= 0) G.ended = true;
  };
})();
