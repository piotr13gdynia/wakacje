// node --test tests/
const { test } = require('node:test');
const assert = require('node:assert/strict');
const SZ = require('./load');
const { W, H, idx } = SZ, DT = 1 / 60;

// Pusta plansza z samą obwódką, żeby testy nie zależały od układu ścian.
const EMPTY = { id: 'wybieg', crates: 0, quarter: ['#########', '#        ', '#        ', '#        ', '#        ', '#        '] };
function duel(a, b, { at = [[5, 5], [8, 5]], card, third } = {}) {
  const G = SZ.createGame({ map: EMPTY, seed: 3, cardMode: card, fighters: [{ hero: a }, { hero: b }, { hero: third || 'grzmot' }] });
  if (a === 'grzmot' || b === 'grzmot') G.fighters[2].hero = SZ.heroById.ultrakolec;
  G.fighters.forEach((f, n) => { [f.x, f.y] = at[n] || [15, 9]; f.inv = 0; f.tile = idx(f.x, f.y); f.dir = n ? 3 : 1; });
  return G;
}
const run = (G, t, each) => { for (let n = 0; n < t / DT; n++) { if (each) each(G); SZ.updateGame(G, DT); } };
const press = (f, k) => { f.input[k] = true; };

test('plansze: wszystkie pola są połączone, a narożniki wolne', () => {
  for (const m of SZ.MAPS) {
    const rows = SZ.expandMap(m);
    assert.equal(rows.length, H); rows.forEach((r) => assert.equal(r.length, W, m.id));
    const open = []; rows.forEach((r, y) => [...r].forEach((c, x) => c !== '#' && open.push(idx(x, y))));
    const seen = new Set([idx(1, 1)]), q = [idx(1, 1)];
    while (q.length) { const i = q.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (rows[(j / W) | 0][j % W] !== '#' && !seen.has(j)) { seen.add(j); q.push(j); } }
    assert.equal(seen.size, open.length, m.id);
    for (const [x, y] of SZ.SPAWNS) assert.equal(rows[y][x], ' ', `${m.id} ${x},${y}`);
  }
});

test('każdy bohater rozbija ładunkiem sąsiednią skrzynię', () => {
  for (const h of SZ.HEROES) {
    const G = duel(h.id, h.id === 'kletron' ? 'laser' : 'kletron', { at: [[5, 5], [14, 2]] });
    G.tiles[idx(6, 5)] = SZ.CRATE;
    press(G.fighters[0], 'a'); run(G, 3.4);
    assert.equal(G.tiles[idx(6, 5)], SZ.FLOOR, h.id);
  }
});

test('każdy ładunek rani rywala w zasięgu, a własny boli o połowę mniej', () => {
  for (const h of SZ.HEROES) {
    const G = duel(h.id, 'laser', { at: [[5, 5], [6, 5]] }), [me, foe] = G.fighters;
    if (h.id === 'laser') foe.hero = SZ.heroById.sauros;
    if (h.id === 'potykacz') { me.x = 2; G.charges.push({ id: 9, x: 5, y: 5, r: 3, t: 0.1, age: 1, owner: me, hero: 'potykacz' }); } else press(me, 'a');
    me.inv = 99;
    run(G, 2.9);
    assert.ok(foe.hp < foe.maxHp, h.id);
  }
  const G = duel('grzmot', 'laser', { at: [[5, 5], [14, 2]] }); press(G.fighters[0], 'a'); run(G, 2.3);
  assert.equal(G.fighters[0].hp, 9);
});

test('ataki specjalne działają', () => {
  const near = { at: [[5, 5], [7, 5]] };
  const hit = { grzmot: 1.2, skunksik: 1, kletron: 0.5, trampolina: 1, zebacz: 0.5, slizgacz: 0.6, laser: 0.3, ultrakolec: 2.5, sauros: 1.2, slon: 0.2 };
  for (const id in hit) {
    const G = duel(id, 'potykacz', near), [me, foe] = G.fighters;
    me.energy = 3; press(me, 'b'); run(G, hit[id]);
    assert.ok(foe.hp < foe.maxHp, `${id}: rywal bez szwanku`);
    assert.equal(me.energy, 0, id);
    if (id === 'slizgacz') assert.ok(foe.stun > 1, 'duszenie unieruchamia');
    if (id === 'laser') assert.ok(foe.dizzy > 2);
    if (id === 'slon') assert.ok(foe.cloud > 4);
    if (id === 'sauros') { run(G, 1); assert.ok([...G.tiles].includes(SZ.ROCK), 'głazy zostają'); }
  }
  const G = duel('potykacz', 'slon', near), [me, foe] = G.fighters;
  me.energy = 3; press(me, 'b'); run(G, 0.1); me.x = 7; run(G, 0.1);
  assert.ok(foe.stun > 1 && foe.hp < foe.maxHp, 'dotyk kamiennych łusek przewraca');
});

test('bez energii atak specjalny nie działa', () => {
  const G = duel('zebacz', 'laser', { at: [[5, 5], [6, 5]] }), f = G.fighters[0];
  f.hero = SZ.heroById.kletron; f.energy = 2; press(f, 'b'); run(G, 0.5);
  assert.equal(G.fighters[1].hp, 10); assert.equal(f.energy, 2);
});

test('supermoce z kart', () => {
  const blast = (G, foe, hero = 'grzmot', extra) => { G.charges.push({ id: 50, x: Math.round(foe.x) - 1, y: Math.round(foe.y), r: 2, t: 0.01, age: 1, owner: G.fighters[0], hero, ...extra }); };
  let G = duel('grzmot', 'kletron'), foe = G.fighters[1];
  blast(G, foe); run(G, 0.3); assert.equal(foe.hp, 10, 'Kocie lądowanie'); foe.inv = 0; blast(G, foe); run(G, 0.3); assert.equal(foe.hp, 8);

  G = duel('laser', 'skunksik'); foe = G.fighters[1]; blast(G, foe, 'skunksik'); run(G, 1); assert.equal(foe.hp, foe.maxHp, 'Nos ze stali');
  G = duel('grzmot', 'trampolina'); foe = G.fighters[1]; blast(G, foe); run(G, 0.2); assert.equal(foe.hp, 8); assert.equal(foe.stun, 0, 'Sprężyny w nogach');
  G = duel('grzmot', 'slizgacz'); foe = G.fighters[1]; blast(G, foe, 'trampolina'); run(G, 0.5); assert.equal(foe.hp, 8); assert.equal(foe.x, 8, 'Nie do złapania');
  G = duel('grzmot', 'ultrakolec'); foe = G.fighters[1]; foe.hp = 5; run(G, 8.2); assert.equal(foe.hp, 6, 'Kolce odrastają');
  G = duel('grzmot', 'zebacz'); G.fighters[0].x = 7.5; run(G, 0.1); assert.equal(G.fighters[0].hp, 9, 'Gorąca skóra');

  for (const [who, safe] of [['laser', true], ['slon', false]]) {
    G = duel('potykacz', who); foe = G.fighters[1]; press(G.fighters[0], 'a'); run(G, 1);
    assert.ok(G.charges[0].trap); G.fighters[0].x = 2; foe.x = 5; run(G, 0.4);
    assert.equal(foe.hp === foe.maxHp, safe, `pułapka i ${who}`);
  }

  G = duel('potykacz', 'laser', { at: [[5, 5], [14, 2]] }); assert.ok(SZ.isHidden(G, G.fighters[0]));
  press(G.fighters[0], 'a'); run(G, 1); assert.ok(!SZ.isHidden(G, G.fighters[0])); run(G, 5); assert.ok(SZ.isHidden(G, G.fighters[0]), 'Cichy jak kamień');

  G = duel('sauros', 'zebacz', { at: [[5, 5], [8, 5]] }); const [papuga, z] = G.fighters;
  z.energy = 3; press(z, 'b'); run(G, 1); papuga.energy = 0; z.x = 7; z.inv = 0;
  press(papuga, 'b'); run(G, 0.5); assert.ok(z.hp <= 6, 'Papuga powtarza'); const hp = z.hp; z.inv = 0;
  press(papuga, 'b'); run(G, 0.5); assert.equal(z.hp, hp, 'tylko raz na rundę');

  const withS = SZ.createGame({ map: EMPTY, fighters: [{ hero: 'slon' }, { hero: 'sauros' }] }), without = SZ.createGame({ map: EMPTY, fighters: [{ hero: 'slon' }, { hero: 'laser' }] });
  assert.ok(withS.fighters[0].hp > without.fighters[0].hp, 'Zawsze większy');
});

test('kałuża porywa rywala, ale nie właściciela', () => {
  const G = duel('slizgacz', 'slon', { at: [[3, 5], [8, 5]] }), [me, foe] = G.fighters;
  G.puddles.set(idx(7, 5), { x: 7, y: 5, until: 99, owner: me });
  foe.input.dir = 3; run(G, 0.3, () => { foe.input.dir = 3; }); assert.ok(foe.slip || foe.x < 6.5);
});

test('tryb kartowy bierze siłę i obrażenia z kart', () => {
  const G = duel('grzmot', 'slizgacz', { card: true }), foe = G.fighters[1];
  assert.equal(foe.hp, 5000000); assert.equal(G.fighters[0].hp, 120);
  G.charges.push({ id: 5, x: 7, y: 5, r: 2, t: 0.01, age: 1, owner: G.fighters[0], hero: 'grzmot' }); run(G, 0.3);
  assert.equal(foe.hp, 5000000 - 30);
});

test('burza zawsze kończy rundę, także w trybie kartowym', () => {
  for (const card of [false, true]) {
    const G = duel('slizgacz', 'laser', { card }); run(G, 155);
    assert.ok(G.ended, card ? 'kartowy' : 'zwykły');
  }
});

test('odpadnięty gracz jako chmurka zostawia kałużę', () => {
  const G = duel('grzmot', 'laser', { third: 'slon' }), f = G.fighters[0];
  f.hp = 1; G.charges.push({ id: 5, x: 5, y: 5, r: 2, t: 0.01, age: 1, owner: G.fighters[1], hero: 'laser' }); run(G, 3);
  assert.ok(!f.alive && f.ghost && !G.over); press(f, 'a'); run(G, 0.1); assert.equal(G.puddles.size, 1);
});

test('losowe wciskanie klawiszy niczego nie psuje', () => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let n = 0; n < 40; n++) {
    const heroes = SZ.HEROES.map((h) => h.id).sort(() => rnd() - 0.5).slice(0, 4);
    const G = SZ.createGame({ map: SZ.MAPS[n % 3], seed: n + 1, cardMode: n % 5 === 0, fighters: heroes.map((hero, slot) => ({ hero, slot, bot: slot === 3 ? 'fierce' : null })) });
    const dirs = [-1, -1, -1];
    while (!G.ended && G.time < 170) {
      G.fighters.forEach((f, i) => {
        if (f.bot) return SZ.botThink(G, f, DT);
        if (rnd() < 0.06) dirs[i] = Math.floor(rnd() * 5) - 1;
        f.energy = Math.max(f.energy, rnd() < 0.002 ? 3 : 0);
        f.input = { dir: dirs[i], a: rnd() < 0.02, b: rnd() < 0.02 };
      });
      SZ.updateGame(G, DT); G.ev.length = 0;
      for (const f of G.fighters) {
        assert.ok(Number.isFinite(f.x + f.y + f.hp), heroes.join());
        const x = Math.round(f.x), y = Math.round(f.y);
        assert.ok(x > 0 && y > 0 && x < W - 1 && y < H - 1, `${f.hero.id} poza planszą`);
        if (f.alive) { assert.ok(f.leap || G.tiles[idx(x, y)] !== SZ.WALL, `${f.hero.id} w ścianie`); assert.ok(f.hp <= f.maxHp && f.hp > 0); }
      }
    }
    assert.ok(G.ended, `runda ${n} bez końca`);
  }
});
