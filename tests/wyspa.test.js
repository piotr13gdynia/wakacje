// Zasady Wyspy Klocków: node --test tests/wyspa.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const { WY, SZ } = require('./load-wyspa');
const climber = require('./wyspa-bot');
const ID = WY.ID, DT = 1 / 60, hero = (id) => SZ.HEROES.find((h) => h.id === id);

const flat = () => { const w = new WY.World(20, 12, 20); for (let x = 0; x < 20; x++) for (let z = 0; z < 12; z++) for (let y = 0; y < 5; y++) w.put(x, y, z, y ? ID.dirt : ID.base); return w; };
function setup(mode, heroes, o = {}) {
  const S = WY.createSim({ mode, seed: o.seed || 1, world: mode === 'build' ? o.world || flat() : undefined, level: o.level });
  const ps = heroes.map((h, slot) => WY.addPlayer(S, { slot, hero: hero(h) }));
  ps.forEach((p) => WY.confirmPlayer(S, p)); S.running = true;
  return [S, ...ps];
}
const run = (S, sec, each) => { for (let n = 0; n < sec * 60; n++) { if (each) each(n); WY.updateSim(S, DT); } };
const drive = (p, dir, more = {}) => { p.input = { move: [WY.DX[dir] || 0, WY.DZ[dir] || 0], dir: dir ?? -1, hold: {}, ...more }; };
const idle = (p) => { p.input = { move: [0, 0], dir: -1, hold: {} }; };
const put = (p, x, y, z) => { Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0 }); };

test('świat zapisuje się i wczytuje bez zmian, a zepsuty zapis jest odrzucany', () => {
  const w = WY.makeIsland(7), t = w.save(), v = WY.World.load(t);
  assert.deepEqual(v.data, w.data); assert.ok(t.length < 40000, 'zapis jest mały: ' + t.length);
  for (const bad of ['', 'abc', '3x3x3:1.5', t.slice(0, -4), null, '2x2x2:zz.8']) assert.equal(WY.World.load(bad), null, String(bad));
});

test('chodzenie, wchodzenie na próg, skok i ściana na dwa klocki', () => {
  const [S, p] = setup('build', ['kletron']); put(p, 4.5, 5, 6.5); run(S, 0.2); assert.equal(p.y, 5); assert.ok(p.ground);
  S.world.put(7, 5, 6, ID.stone); S.world.put(11, 5, 6, ID.stone); S.world.put(11, 6, 6, ID.stone);
  run(S, 3, () => drive(p, 1));
  assert.ok(p.x > 10 && p.x < 11, 'próg pokonany, wysoka ściana zatrzymała: ' + p.x);
});

test('budowanie przed sobą, pod sobą w skoku, kopanie i cofanie', () => {
  const [S, p] = setup('build', ['kletron']); put(p, 5.5, 5, 6.5); p.dir = 1; p.mat = ID.red; run(S, 0.2);
  const before = S.world.save();
  p.input = { move: [0, 0], dir: -1, hold: {}, build: true }; run(S, 0.05); assert.equal(S.world.get(6, 5, 6), ID.red);
  p.input.dig = true; run(S, 0.05); assert.equal(S.world.get(6, 5, 6), 0);
  p.input.jump = true; run(S, 1, (n) => { idle(p); p.input.jump = n === 0; p.input.build = p.vy < 1 && p.y > 6.05; });
  assert.equal(S.world.get(5, 5, 6), ID.red, 'klocek pod nogami'); assert.equal(p.y, 6);
  while (WY.undo(S));
  assert.equal(S.world.save(), before, 'cofnięcie wszystkiego przywraca świat');
});

test('w trybie Na szczyt! wszyscy startują na trawie u podnóża', () => {
  for (let seed = 1; seed <= 200; seed++) { const [, ...ps] = setup('climb', ['grzmot', 'kletron', 'laser', 'slon'], { seed }); for (const p of ps) assert.ok(p.y <= 4, `wieża ${seed}, gracz ${p.slot}: ${p.y}`); }
});

test('klocek nie powstaje w środku bohatera, a skały nie da się wykopać', () => {
  const [S, p, q] = setup('build', ['kletron', 'grzmot']); put(p, 5.5, 5, 6.5); put(q, 6.5, 5, 6.5); run(S, 0.1);
  assert.equal(WY.placeAt(S, 6, 5, 6, ID.red), false); assert.equal(WY.digAt(S, 5, 0, 5), 0);
});

test('sprężyna, lód, żar, szyba i grzmotka robią swoje', () => {
  let [S, p] = setup('build', ['kletron']); S.world.put(5, 4, 6, ID.spring); put(p, 5.5, 5.5, 6.5); let top = 0; run(S, 1, () => { top = Math.max(top, p.y); }); assert.ok(top > 9, 'sprężyna: ' + top);
  const slide = (b) => { [S, p] = setup('build', ['kletron']); for (let x = 0; x < 20; x++) S.world.put(x, 4, 6, b); put(p, 3.5, 5, 6.5); run(S, 0.8, () => drive(p, 1)); const x = p.x; run(S, 1, () => idle(p)); return p.x - x; };
  assert.ok(slide(ID.ice) > slide(ID.dirt) + 0.8, 'lód ślizga');
  [S, p] = setup('build', ['kletron']); put(p, 3.5, 5, 6.5); S.world.put(9, 4, 6, ID.boom); WY.digAt(S, 9, 4, 6); assert.equal(S.world.get(9, 4, 6), ID.boom); run(S, 2);
  assert.equal(S.world.get(9, 4, 6), 0); assert.equal(S.world.get(10, 4, 6), 0, 'grzmotka wybiła dziurę'); assert.equal(S.world.get(10, 0, 6), ID.base);
});

test('każdy bohater odpala supermoc bez błędu, a świat zostaje cały', () => {
  for (const h of SZ.HEROES) {
    const [S, p, q] = setup('climb', [h.id, h.id === 'kletron' ? 'grzmot' : 'kletron', 'laser']);
    assert.ok(WY.PERKS[h.id] && WY.POWERS[h.id], 'opis ' + h.id);
    run(S, 2); S.items.push({ n: 999, kind: 'bolt', x: p.x, y: p.y + 0.2, z: p.z }); run(S, 3);
    assert.ok(S.ev.some((e) => e.t === 'power'), h.id);
    for (const o of [p, q]) assert.ok([o.x, o.y, o.z, o.vx, o.vy, o.vz].every(Number.isFinite), h.id);
  }
});

test('woda zabiera serce i odsyła bańką, trzecia kąpiel kończy grę', () => {
  const [S, p, q] = setup('climb', ['trampolina', 'laser']); run(S, 0.5); put(q, 10.5, 12, 3.5); S.world.put(10, 11, 3, ID.stone);
  for (let n = 2; n >= 0; n--) { S.water = 3; p.safe = 0; put(p, 4.5, 1, 3.5); S.world.put(4, 1, 3, 0); S.world.put(4, 2, 3, 0); run(S, 0.05); assert.equal(p.hearts, n); if (n) { assert.equal(p.state, 'bubble'); run(S, 2); assert.equal(p.state, 'play'); assert.ok(p.y > S.water); } }
  assert.equal(p.state, 'out'); run(S, 0.1); assert.equal(S.winner, q);
});

test('zmiana gracza, nic nie ucieka poza świat przy losowym wciskaniu', () => {
  const r = WY.random(99);
  for (let g = 0; g < 24; g++) {
    const mode = g % 2 ? 'climb' : 'build', ids = [0, 1, 2].map((k) => SZ.HEROES[(g + k * 4) % 11].id), [S, ...ps] = setup(mode, ids, { seed: g + 1, world: WY.makeIsland(g + 1), level: 'fierce' });
    run(S, 25, () => { for (const p of ps) { if (r() < 0.06) { const d = Math.floor(r() * 5) - 1; p.keep = d; p.mat = mode === 'build' ? WY.PALETTE[Math.floor(r() * WY.PALETTE.length)] : p.mat; } drive(p, p.keep, { jump: r() < 0.05, build: r() < 0.05, dig: r() < 0.05, hold: { build: r() < 0.2, dig: r() < 0.2, jump: r() < 0.5 } }); } if (mode === 'build' && r() < 0.01) WY.undo(S); });
    for (const p of ps) { if (p.state === 'out') continue; assert.ok(p.x >= 0.29 && p.x <= S.world.w - 0.29 && p.z >= 0.29 && p.z <= S.world.d - 0.29 && p.y > -3 && p.y < 200, `${mode} ${p.hero.id} ${p.x} ${p.y} ${p.z}`); }
    for (let x = 0; x < S.world.w; x++) for (let z = 0; z < S.world.d; z++) assert.equal(S.world.get(x, 0, z), ID.base);
  }
});

test('zapis: wygrywa nowsza wersja, a bez odczytu z chmury nic się w niej nie nadpisuje', async () => {
  const vm = require('node:vm'), fs = require('node:fs'), src = fs.readFileSync(require('node:path').join(__dirname, '../wyspa/store.js'), 'utf8');
  const make = ({ here, there, broken, blocked }) => {
    const local = new Map(Object.entries(here || {}).map(([k, v]) => ['superzoo-wyspa-' + k, JSON.stringify(v)])), cloud = new Map(Object.entries(there || {}).map(([k, v]) => ['wyspa-' + k, v])), writes = [];
    const doc = (n) => ({ get: async () => { if (broken) throw { code: 'unavailable' }; return { exists: cloud.has(n), data: () => cloud.get(n), metadata: { fromCache: false } }; }, set: async (v) => { writes.push([n, v]); cloud.set(n, v); } });
    const c = { setTimeout: (f) => setTimeout(f, 5), Promise, JSON, Date, localStorage: { getItem: (k) => { if (blocked) throw Error('x'); return local.has(k) ? local.get(k) : null; }, setItem: (k, v) => { if (blocked) throw Error('x'); local.set(k, v); } } };
    if (there || broken) c.claude = { use: async (n) => (n === 'db' ? { collection: (p) => { assert.equal(p, 'data/users/u1'); return { doc }; } } : { id: async () => 'u1' }) };
    c.globalThis = c; vm.runInNewContext(src, c); return { store: c.WY.store, writes, cloud, local };
  };
  let m = make({ here: { 1: { world: 'stara', t: 5 } }, there: { 1: { world: 'nowa', t: 9 } } }); assert.equal((await m.store.load(1)).world, 'nowa');
  assert.equal(m.store.save(1, { world: 'x' }), true); await new Promise((r) => setTimeout(r, 30)); assert.equal(m.cloud.get('wyspa-1').world, 'x');
  m = make({ here: { 1: { world: 'świeża', t: 20 } }, there: { 1: { world: 'dawna', t: 9 } } }); assert.equal((await m.store.load(1)).world, 'świeża');
  m = make({ broken: true, here: { 1: { world: 'moja', t: 1 } } }); assert.equal((await m.store.load(1)).world, 'moja'); m.store.save(1, { world: 'y' }); await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(m.writes, [], 'chmura nietknięta');
  m = make({ blocked: true }); assert.equal(await m.store.load(1), null); assert.equal(m.store.save(1, { world: 'z' }), false, 'gra wie, że nie da się zapisać');
});

test('każda wieża jest do przejścia: wchodzi na nią choć jeden z kilku botów', (t) => {
  const failed = [], times = [];
  for (let seed = 1; seed <= 40; seed++) {
    let best = 0;
    for (const id of ['laser', 'kletron', 'grzmot', 'trampolina', 'sauros', 'slon']) {
      const [S, p] = setup('climb', [id], { seed, level: 'calm' }), think = climber(S, p);
      for (let n = 0; n < 60 * 300 && !S.over; n++) { think(); WY.updateSim(S, DT); S.ev.length = 0; }
      if (S.winner) { best = Math.round(S.time); break; }
    }
    if (best) times.push(best); else failed.push(seed);
  }
  t.diagnostic(`czasy wejścia: ${times.join(' ')}, niezdobyte wieże: ${failed.join(' ') || 'brak'}`);
  assert.deepEqual(failed, []);
});
