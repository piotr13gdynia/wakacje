// Świat z klocków: przechowywanie, zapis i generowanie wyspy oraz wieży.
globalThis.WY = globalThis.WY || {};

(() => {
  const ID = WY.ID;
  WY.random = function (a) {
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  WY.World = class {
    constructor(w, d, h) { this.w = w; this.d = d; this.h = h; this.data = new Uint8Array(w * d * h); }
    i(x, y, z) { return (y * this.d + z) * this.w + x; }
    inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
    get(x, y, z) { return this.inside(x, y, z) ? this.data[this.i(x, y, z)] : 0; }
    put(x, y, z, b) { if (this.inside(x, y, z)) this.data[this.i(x, y, z)] = b; }
    // Klocek, na którym można stanąć. Woda i kwiatki się nie liczą.
    solid(x, y, z) { const b = this.get(x, y, z); return b !== 0 && !WY.BLOCKS[b].soft; }
    // Najwyższy twardy klocek w kolumnie, licząc w dół od podanej wysokości. Zwraca wysokość powierzchni albo -1.
    top(x, z, from = this.h - 1) { for (let y = Math.min(from, this.h - 1); y >= 0; y--) if (this.solid(x, y, z)) return y + 1; return -1; }
    // Zapis: pary „numer klocka, ile razy z rzędu”.
    save() {
      const out = []; let run = 0, cur = this.data[0];
      for (const b of this.data) { if (b === cur) run++; else { out.push(cur.toString(36) + '.' + run.toString(36)); cur = b; run = 1; } }
      out.push(cur.toString(36) + '.' + run.toString(36));
      return [this.w, this.d, this.h].join('x') + ':' + out.join(',');
    }
    static load(text) {
      try {
        const [size, body] = text.split(':'), [w, d, h] = size.split('x').map(Number), world = new WY.World(w, d, h);
        let n = 0;
        for (const p of body.split(',')) { const [b, r] = p.split('.').map((v) => parseInt(v, 36)); if (!(b < WY.BLOCKS.length)) return null; world.data.fill(b, n, n + r); n += r; }
        return n === w * d * h ? world : null;
      } catch { return null; }
    }
  };

  // ------------------------------------------------------------ wyspa do budowania

  WY.SEA = 2.7;
  WY.makeIsland = function (seed) {
    const r = WY.random(seed), W = 32, D = 22, H = 26, w = new WY.World(W, D, H), p = [r() * 9, r() * 9, r() * 9];
    const height = (x, z) => {
      const u = (x - W / 2 + 0.5) / (W / 2), v = (z - D / 2 + 0.5) / (D / 2), edge = 1 - Math.pow(u * u + v * v, 1.5);
      const hill = Math.max(0, Math.sin(x * 0.27 + p[0]) * Math.cos(z * 0.31 + p[1]) - 0.15) * 3.6 + Math.sin(x * 0.6 + z * 0.4 + p[2]) * 0.3;
      return Math.max(1, Math.round(1 + Math.min(1, Math.max(0, edge) * 2.4) * 2.3 + (v < 0.35 ? hill * Math.max(0, edge) : 0)));
    };
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const h = height(x, z);
      for (let y = 0; y < h; y++) w.put(x, y, z, y === 0 ? ID.base : h <= 3 ? ID.sand : y === h - 1 ? ID.grass : y > h - 3 ? ID.dirt : ID.stone);
    }
    // Drzewa, zawsze z dala od środka, gdzie jest miejsce na budowę
    const trees = [];
    for (let n = 0; n < 200 && trees.length < 7; n++) {
      const x = 4 + Math.floor(r() * (W - 8)), z = 3 + Math.floor(r() * (D - 7)), h = w.top(x, z);
      if (w.get(x, h - 1, z) !== ID.grass || Math.abs(x - W / 2) < 5 || trees.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - z) < 4)) continue;
      const t = 2 + Math.floor(r() * 2), fruit = [ID.leaf, ID.leaf, ID.pink, ID.yellow][Math.floor(r() * 4)];
      for (let y = 0; y < t; y++) w.put(x, h + y, z, ID.wood);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 0; y < 2; y++) if (Math.abs(a) + Math.abs(b) < 2 || y === 0) w.put(x + a, h + t + y, z + b, fruit === ID.leaf || r() > 0.3 ? ID.leaf : fruit);
      trees.push([x, z]);
    }
    // Mały plac z klockami specjalnymi, żeby od razu było co wypróbować
    const cx = W / 2, cz = D / 2 + 3;
    for (let x = cx - 3; x < cx + 3; x++) for (let z = cz - 1; z < cz + 2; z++) { for (let y = 1; y < 4; y++) w.put(x, y, z, ID.stone); w.put(x, 3, z, ID.wood); for (let y = 4; y < H; y++) w.put(x, y, z, 0); }
    w.put(cx - 3, 3, cz - 1, ID.spring); w.put(cx + 2, 3, cz - 1, ID.spring);
    for (const x of [cx - 3, cx + 2]) { w.put(x, 4, cz + 1, ID.wood); w.put(x, 5, cz + 1, ID.lamp); }
    return w;
  };

  // ------------------------------------------------------------ wieża do wspinaczki

  const ZONES = [
    { to: 18, a: ID.grass, b: ID.dirt, deco: ID.leaf },
    { to: 32, a: ID.sand, b: ID.stone, deco: ID.brick },
    { to: 46, a: ID.stone, b: ID.ember, deco: ID.ember },
    { to: 58, a: ID.snow, b: ID.ice, deco: ID.ice },
    { to: 99, a: ID.cloud, b: ID.cloud, deco: ID.gold },
  ];
  WY.zoneAt = (y) => ZONES.findIndex((z) => y < z.to);

  WY.SUMMIT = 64;
  WY.makeTower = function (seed) {
    const r = WY.random(seed), W = 20, D = 6, H = 82, w = new WY.World(W, D, H), items = [], path = [];
    const pick = (a, b) => a + Math.floor(r() * (b - a + 1));
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const h = 3 + (x < 3 || x > W - 4 ? 1 : 0);
      for (let y = 0; y < h; y++) w.put(x, y, z, y === 0 ? ID.base : y === h - 1 ? ID.grass : ID.dirt);
    }
    const island = (cx, y, half, depth, kind) => {
      const z0 = pick(0, D - depth), zone = ZONES[WY.zoneAt(y)];
      const x0 = Math.max(0, cx - half), x1 = Math.min(W - 1, cx + half);
      for (let x = x0; x <= x1; x++) for (let z = z0; z < z0 + depth; z++) {
        const edge = x === x0 || x === x1;
        if (edge && depth > 2 && (z === z0 || z === z0 + depth - 1) && r() < 0.5) continue;
        w.put(x, y, z, kind || zone.a);
        if (!edge && !kind && zone.b !== ID.cloud && r() < 0.75) w.put(x, y - 1, z, zone.b === ID.ice ? ID.snow : zone.b === ID.ember ? ID.stone : zone.b);
      }
      return { x: Math.round((x0 + x1) / 2), y: y + 1, z: z0 + Math.floor(depth / 2), x0, x1, z0, z1: z0 + depth - 1 };
    };
    const put = (p, kind, dx = 0) => items.push({ kind, x: Math.min(p.x1, Math.max(p.x0, p.x + dx)) + 0.5, y: p.y + 0.1, z: p.z + 0.5 });

    let x = W / 2, y = 2, side = r() < 0.5 ? -1 : 1, n = 0;
    while (y < WY.SUMMIT - 4) {
      y += pick(2, 3) + (n > 5 && r() < 0.3 ? 1 : 0);
      if (x + side * 4 < 3 || x + side * 4 > W - 4 || r() < 0.25) side = -side;
      x = Math.min(W - 4, Math.max(3, x + side * pick(4, 6)));
      const p = island(x, y, y < 46 ? pick(1, 2) + 1 : pick(1, 2), pick(3, 5), r() < 0.12 && y > 10 ? ID.cloud : 0);
      path.push(p);
      const roll = r();
      if (roll < 0.17) w.put(p.x, y, p.z, ID.spring);
      else if (roll < 0.32 && y > 8) w.put(p.x0 + 1, y + 1, p.z, ID.boom);
      else if (roll < 0.5) w.put(p.x1, y + 1, p.z0, ZONES[WY.zoneAt(y)].deco);
      const gift = r();
      put(p, gift < 0.42 ? 'crate' : gift < 0.8 ? 'bolt' : gift < 0.9 ? 'heart' : 'crate', roll < 0.17 ? 1 : 0);
      // Boczna wysepka po drugiej stronie: inna droga i dodatkowy bonus
      if (r() < 0.75) { const q = island(x < W / 2 ? pick(13, 17) : pick(2, 6), y + pick(0, 1), 1, pick(2, 3)); put(q, r() < 0.6 ? 'crate' : 'bolt'); }
      n++;
    }
    const top = WY.SUMMIT;
    for (let a = 5; a < W - 5; a++) for (let b = 0; b < D; b++) if (b > 0 || a % 3) w.put(a, top - 1, b, ID.gold);
    for (const a of [5, W - 6]) { w.put(a, top, 1, ID.wood); w.put(a, top + 1, 1, ID.lamp); }
    items.push({ kind: 'trophy', x: W / 2, y: top + 0.1, z: D / 2 });
    return { world: w, items, path };
  };
})();
