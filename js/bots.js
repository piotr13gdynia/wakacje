// Komputerowi przeciwnicy. Bot widzi to samo co gracz: unika pól, które zaraz wybuchną,
// rozbija skrzynie, zbiera bonusy i poluje na rywali.
globalThis.SZ = globalThis.SZ || {};

(() => {
  const { W, H, DX, DY, idx } = SZ;
  const LEVELS = {
    calm: { think: 0.34, wait: 2.6, hunt: 0.35, aim: 0.5 },
    fierce: { think: 0.12, wait: 0.5, hunt: 0.75, aim: 0.95 },
  };
  const at = (f) => [Math.round(f.x), Math.round(f.y)];

  // Dla każdego pola: za ile sekund zrobi się tam niebezpiecznie (i do kiedy potrwa).
  function dangerMap(G, me, extra) {
    const from = new Float32Array(W * H).fill(99), to = new Float32Array(W * H).fill(0);
    const add = (i, a, b) => { if (a < from[i]) from[i] = a; if (b > to[i]) to[i] = b; };
    const list = G.charges.filter((c) => !c.trap || c.owner === me || me.hero.id === 'laser').concat(extra || [])
      .map((c) => ({ c, t: c.trap ? 0 : c.t, tiles: SZ.chargeTiles(G, c) }));
    // Jeden wybuch odpala sąsiednie ładunki.
    for (let n = 0; n < 3; n++) for (const a of list) for (const b of list) {
      if (a !== b && !a.c.trap && b.t > a.t && a.tiles.some((p) => p.x === b.c.x && p.y === b.c.y)) b.t = a.t;
    }
    for (const { c, t, tiles } of list) {
      if (c.trap) { if (c.owner !== me) add(idx(c.x, c.y), 0, 30); continue; }
      const s = SZ.chargeSpec(c.hero);
      if (c.hero === 'skunksik' && me.hero.id === 'skunksik') continue;
      const all = c.hero === 'slon' && !c.wave ? SZ.chargeTiles(G, { ...c, wave: true }) : tiles;
      for (const p of all) add(idx(p.x, p.y), t, t + (s.ttl || 0.45) + p.k * s.step + (c.hero === 'slon' ? 0.7 : 0));
    }
    for (const h of G.hazards) {
      if ((h.notOwner && h.owner === me) || (h.el === 'gas' && me.hero.id === 'skunksik')) continue;
      add(idx(h.x, h.y), h.delay, h.delay + h.ttl - h.age);
    }
    for (const m of G.marks) if (m.owner !== me) add(idx(m.x, m.y), m.t, m.t + 0.5);
    for (const v of G.vents) if (v.warn > 0) for (let d = -1; d < 4; d++) add(idx(v.x + (DX[d] || 0), v.y + (DY[d] || 0)), v.warn, v.warn + 0.8);
    const ring = SZ.stormRing(G, 2.5);
    if (ring) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (SZ.ringOf(x, y) <= ring) add(idx(x, y), 0.5, 99);
    return { from, to };
  }

  // Przeszukiwanie wszerz po wolnych polach, z pominięciem tych, które wybuchną w chwili przejścia.
  function reach(G, me, danger, escaping) {
    const [sx, sy] = at(me), start = idx(sx, sy), step = 1 / SZ.speedOf(me);
    const prev = new Int16Array(W * H).fill(-1), dist = new Int16Array(W * H).fill(-1), order = [start];
    dist[start] = 0;
    for (let n = 0; n < order.length; n++) {
      const i = order[n], x = i % W, y = (i / W) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d], j = idx(nx, ny);
        if (dist[j] >= 0 || !SZ.free(G, nx, ny)) continue;
        const t = (dist[i] + 1) * step;
        if (danger.from[j] < t + step + 0.15 && danger.to[j] > t - 0.1 && !(escaping && danger.from[j] > t + 0.05)) continue;
        dist[j] = dist[i] + 1; prev[j] = i; order.push(j);
      }
    }
    return { start, prev, dist, order };
  }

  const pathTo = (r, goal) => { const p = []; for (let i = goal; i !== r.start && i >= 0; i = r.prev[i]) p.unshift(i); return p; };
  const safe = (danger, i) => danger.from[i] > 90;

  function visible(G, me, o) {
    const near = Math.hypot(o.x - me.x, o.y - me.y) < 2.6;
    if (SZ.isHidden(G, o) && me.hero.id !== 'laser') return near;
    return G.floor[o.tile] !== 'bush' || near;
  }

  // Czy teraz warto użyć ataku specjalnego?
  function specialPays(G, me, foes, id) {
    if (!foes.length) return false;
    const dist = Math.min(...foes.map((o) => Math.hypot(o.x - me.x, o.y - me.y)));
    const ahead = (len, side) => foes.some((o) => {
      const dx = o.x - me.x, dy = o.y - me.y, along = dx * DX[me.dir] + dy * DY[me.dir], off = Math.abs(dx * DY[me.dir]) + Math.abs(dy * DX[me.dir]);
      return along > 0.3 && along < len && off < side;
    });
    switch (id) {
      case 'skunksik': return dist < 3.5;
      case 'kletron': return ahead(5.5, 0.5);
      case 'trampolina': return ahead(4, 1.3);
      case 'potykacz': return dist < 2.5;
      case 'zebacz': return ahead(2.4, 1.3);
      case 'slizgacz': return ahead(4.8, 0.5);
      case 'laser': return dist < 2.7;
      default: return dist < 9;
    }
  }

  SZ.botThink = function (G, f, dt) {
    const L = LEVELS[f.bot], m = f.mind || (f.mind = { t: 0, path: [], wait: 1, mood: 0 });
    m.t -= dt; m.wait -= dt;
    if (!f.alive || f.leap || f.dash || f.stun > 0) { f.input.dir = -1; return; }

    // Idź po wyznaczonej ścieżce.
    const steer = () => {
      while (m.path.length) {
        const gx = m.path[0] % W, gy = (m.path[0] / W) | 0, dx = gx - f.x, dy = gy - f.y;
        if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) { m.path.shift(); continue; }
        let d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        if (f.dizzy > 0) d = G.rng() < L.aim * 0.6 ? (d + 2) % 4 : Math.floor(G.rng() * 4);
        f.input.dir = d;
        return;
      }
      f.input.dir = -1;
    };

    if (m.t > 0) { steer(); return; }
    m.t = L.think * (0.8 + G.rng() * 0.4);

    const danger = dangerMap(G, f), here = f.tile;
    let r = reach(G, f, danger, !safe(danger, here));

    if (!safe(danger, here)) {
      // Uciekaj na najbliższe bezpieczne pole.
      let goal = r.order.find((i) => safe(danger, i));
      if (goal === undefined) goal = r.order.reduce((a, b) => (danger.from[b] > danger.from[a] ? b : a), r.start);
      m.path = pathTo(r, goal);
      steer();
      return;
    }

    const foes = SZ.rivals(G, f).filter((o) => visible(G, f, o));
    if (f.cloud > 0 && G.rng() < 0.7) foes.length = 0;

    const own = f.energy >= SZ.RULES.maxEnergy;
    if (own || (f.hero.id === 'sauros' && !f.echoUsed && G.lastSpecial && G.lastSpecialBy !== f)) {
      if (G.rng() < L.aim && specialPays(G, f, foes, own ? f.hero.id : G.lastSpecial)) f.input.b = true;
    }

    // Połóż ładunek, jeśli coś trafi i da się potem uciec.
    const mine = G.charges.filter((c) => c.owner === f && !c.wave).length;
    if (m.wait <= 0 && mine < f.maxCharges && !G.charges.some((c) => idx(c.x, c.y) === here)) {
      const fuse = f.hero.fuse || SZ.RULES.fuse, [x, y] = at(f), c = { x, y, r: f.range, t: fuse, hero: f.hero.id, owner: f };
      const tiles = SZ.chargeTiles(G, c);
      const crates = tiles.filter((p) => G.tiles[idx(p.x, p.y)] === SZ.CRATE).length;
      const target = foes.some((o) => tiles.some((p) => Math.abs(p.x - o.x) < 0.8 && Math.abs(p.y - o.y) < 0.8));
      const trap = f.hero.id === 'potykacz' && !crates && foes.some((o) => Math.hypot(o.x - f.x, o.y - f.y) < 5) && G.rng() < 0.25;
      if (trap) { f.input.a = true; m.wait = L.wait + 1.5; } else if (crates || (target && G.rng() < L.aim)) {
        const d2 = dangerMap(G, f, [c]), r2 = reach(G, f, d2, true);
        const exit = r2.order.find((i) => safe(d2, i) && r2.dist[i] / SZ.speedOf(f) < fuse - 0.7);
        if (exit !== undefined) {
          f.input.a = true; m.wait = L.wait * (0.7 + G.rng() * 0.6); m.path = pathTo(r2, exit); m.t = Math.max(m.t, 0.15);
          steer();
          return;
        }
      }
    }

    if (m.path.length && m.path.every((i) => safe(danger, i) && SZ.free(G, i % W, (i / W) | 0)) && G.rng() < 0.8) { steer(); return; }

    // Nowy cel: bonus, rywal albo skrzynia. Liczy się wartość podzielona przez odległość.
    let best = null, top = 0;
    const hunt = L.hunt + (G.time > 60 ? 0.3 : 0);
    for (const i of r.order) {
      if (!safe(danger, i)) continue;
      const x = i % W, y = (i / W) | 0;
      let v = 0.02 + G.rng() * 0.05;
      if (G.items.has(i)) v += 3;
      for (let d = 0; d < 4; d++) if (G.tiles[idx(x + DX[d], y + DY[d])] === SZ.CRATE) v += 0.9;
      for (const o of foes) { const k = Math.abs(o.x - x) + Math.abs(o.y - y); if (k < 3.2) v += hunt * (4 - k); }
      if (G.puddles.has(i) && G.puddles.get(i).owner !== f) v -= 1;
      v += SZ.ringOf(x, y) * (G.time > SZ.RULES.roundTime - 12 ? 1.5 : 0.01);
      v /= 2 + r.dist[i];
      if (v > top) { top = v; best = i; }
    }
    m.path = best === null ? [] : pathTo(r, best);
    steer();
  };
})();
