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

test('serca są wspólne: kąpiel odsyła bańką do kolegów, a koniec jest dopiero po ostatnim sercu', () => {
  const [S, p, q] = setup('climb', ['trampolina', 'laser']); run(S, 0.5); put(q, 10.5, 12, 3.5); S.world.put(10, 11, 3, ID.stone); assert.equal(S.hearts, 5);
  for (let n = 4; n >= 0; n--) { assert.ok(!S.over); S.water = 3; p.safe = 0; put(p, 4.5, 1, 3.5); S.world.put(4, 1, 3, 0); S.world.put(4, 2, 3, 0); run(S, 0.05); assert.equal(S.hearts, n); if (n) { assert.equal(p.state, 'bubble'); run(S, 2); assert.equal(p.state, 'play'); assert.ok(p.y > S.water); } }
  assert.ok(S.over && !S.won); assert.ok(S.ev.some((e) => e.t === 'lost'));
});

test('puchar jest dla całej ekipy: wygrana dopiero, gdy na górze są wszyscy', () => {
  const [S, p, q, r] = setup('climb', ['grzmot', 'kletron', 'laser']), top = (o, x) => put(o, x, WY.SUMMIT + 0.1, 3.5); S.level = 'none';
  top(p, 7.5); top(q, 9.5); put(r, 11.5, 60, 3.5); S.world.put(11, 59, 3, ID.stone); run(S, 1); assert.ok(!S.over, 'dwie osoby to za mało');
  S.level = 'fierce'; S.time = 60; const w = S.water; put(p, 7.5, 50, 3.5); S.world.put(7, 49, 3, ID.stone); run(S, 2); assert.equal(S.water, w, 'woda czeka na resztę'); assert.deepEqual([p.up, q.up, !!r.up], [true, true, false]);
  top(r, 11.5); run(S, 0.5); assert.ok(S.over && S.won);
});

test('kto został daleko w tyle, leci bańką do ekipy, a tryb bez wody nie podnosi wody', () => {
  const [S, p, q] = setup('climb', ['grzmot', 'kletron'], { level: 'none' }); S.world.put(10, 29, 3, ID.stone); run(S, 15, () => { if (p.y < 29) put(p, 10.5, 30, 3.5); });
  assert.ok(q.y > 24, 'kolega dogonił: ' + q.y); assert.equal(S.water, 0.4); assert.equal(S.hearts, 5);
});

test('moce i skrzynki pomagają wszystkim, nikt nikomu nie szkodzi', () => {
  for (const h of SZ.HEROES) {
    const ids = [h.id, ...['grzmot', 'kletron', 'laser'].filter((k) => k !== h.id).slice(0, 2)], [S, p, ...rest] = setup('climb', ids, { level: 'none' }); run(S, 2); S.items = []; S.dropTimer = 99; S.strikeTimer = 99;
    const was = rest.map((o) => o.blocks); S.items.push({ n: 999, kind: 'bolt', x: p.x, y: p.y + 0.2, z: p.z }); run(S, 1);
    rest.forEach((o, i) => assert.ok(o.stun === 0 && o.blocks >= was[i] && S.hearts === 6, h.id));
  }
  const [S, p, q] = setup('climb', ['grzmot', 'kletron'], { level: 'none' }); run(S, 0.2); S.items = [{ n: 1, kind: 'crate', x: p.x, y: p.y + 0.2, z: p.z }]; run(S, 0.1); assert.deepEqual([p.blocks, q.blocks], [17, 14]);
});

test('woda i kwiatki są miękkie, basen unosi, kolega działa jak trampolina', () => {
  let [S, p, q] = setup('build', ['kletron', 'grzmot']); put(q, 15.5, 5, 9.5);
  for (let x = 3; x < 8; x++) for (let z = 3; z < 8; z++) for (let y = 2; y < 5; y++) S.world.put(x, y, z, ID.water);
  put(p, 5.5, 6, 5.5); run(S, 2); assert.ok(p.wet && p.y > 3.5 && p.y < 5, 'pływa: ' + p.y); run(S, 2, () => drive(p, 1)); assert.ok(p.x > 8 && p.y >= 5, 'wychodzi na brzeg ' + p.x + ' ' + p.y);
  put(p, 12.5, 5, 3.5); run(S, 0.1); p.dir = 1; p.mat = ID.flower; p.input = { move: [0, 0], dir: -1, hold: {}, build: true }; run(S, 0.05); assert.equal(S.world.get(13, 5, 3), ID.flower);
  run(S, 0.4, () => drive(p, 1)); assert.ok(p.x > 13.3, 'przez kwiatki się przechodzi'); p.input = { move: [0, 0], dir: -1, hold: {}, dig: true }; put(p, 13.5, 5, 3.5); run(S, 0.05); assert.equal(S.world.get(13, 5, 3), 0, 'można zerwać');
  put(p, 15.5, 8, 9.5); let top = 0; run(S, 1.5, (n) => { if (n > 50) top = Math.max(top, p.y); }); assert.ok(top > 7, 'odbicie od kolegi: ' + top); assert.equal(q.stun, 0);
});

test('nutki grają po kolei, a fajerwerki odpalają się nawzajem', () => {
  const [S, p] = setup('build', ['kletron']); for (let x = 3; x < 9; x++) S.world.put(x, 4, 6, ID.note); put(p, 2.5, 5, 6.5); run(S, 2, () => drive(p, 1));
  const n = S.ev.filter((e) => e.t === 'note').map((e) => e.el); assert.equal(n.length, 6); assert.ok(n.every((v, i) => v >= 1 && v <= 15 && (!i || Math.abs(v - n[i - 1]) === 1)), n.join());
  for (let x = 3; x < 8; x++) S.world.put(x, 5, 2, ID.rocket); WY.digAt(S, 3, 5, 2); run(S, 4); assert.equal(S.ev.filter((e) => e.t === 'rocket').length, 5); assert.equal(S.world.get(5, 4, 2), ID.dirt, 'fajerwerk nic nie psuje');
});

// Przykładowa budowla do każdej prośby. Ostatnia pozycja to klocek, bez którego prośba nie jest spełniona.
const PLANS = {
  skunksik: (b) => { for (let x = 0; x < 8; x++) b(x, 0, 0, ID.flower); },
  kletron: (b) => { for (let y = 0; y < 7; y++) b(0, y, 0, ID.wood); },
  trampolina: (b) => { for (let x = 0; x < 6; x++) b(x, 0, 0, ID.spring); },
  slizgacz: (b) => { for (let x = 0; x < 10; x++) b(x % 5, 0, x > 4 ? 1 : 0, ID.water); },
  grzmot: (b) => { for (let x = 0; x < 12; x++) b(x % 6, 0, x > 5 ? 1 : 0, ID.ice); },
  ultrakolec: (b) => { b(0, 0, 1, ID.leaf); b(2, 0, 1, ID.leaf); b(1, 0, 0, ID.leaf); b(1, 1, 1, ID.leaf); },
  laser: (b) => { for (let y = 0; y < 8; y++) b(0, y, 0, ID.brick); b(0, 8, 0, ID.lamp); },
  potykacz: (b) => { for (let x = 0; x < 5; x++) { b(x, 0, 0, ID.stone); b(x, 0, 2, ID.stone); b(x, 1, 1, ID.stone); } },
  zebacz: (b) => { for (let x = 0; x < 2; x++) for (let z = 0; z < 2; z++) { for (let y = 0; y < 3; y++) b(x, y, z, ID.stone); b(x, 3, z, ID.ember); } },
  sauros: (b) => { for (let y = 0; y < 6; y++) b(1, y, 1, ID.wood); b(0, 6, 1, ID.leaf); b(2, 6, 1, ID.leaf); b(1, 6, 0, ID.leaf); b(1, 6, 2, ID.leaf); },
  slon: (b) => { for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) { if ((x % 4 === 0 || z % 4 === 0) && !(x === 2 && z === 4)) { b(x, 0, z, ID.brick); b(x, 1, z, ID.brick); } b(x, 2, z, ID.wood); } },
};
// Plac pod budowę: wyrównany teren na środku zwykłej wyspy.
const site = (seed) => { const w = WY.makeIsland(seed); for (let x = 10; x < 23; x++) for (let z = 6; z < 14; z++) for (let y = 1; y < w.h; y++) w.put(x, y, z, y < 4 ? ID.dirt : 0); return w; };

test('prośby zwierzaków: świeża wyspa nic nie spełnia, budowla z przykładu tak, a bez ostatniego klocka nie', () => {
  for (let seed = 1; seed <= 60; seed++) { const w = WY.makeIsland(seed); for (const a of WY.ASKS) assert.ok(a.check(w).have < a.need, `${a.id} na wyspie ${seed}`); }
  assert.deepEqual(WY.ASKS.map((a) => a.id).sort(), SZ.HEROES.map((h) => h.id).sort(), 'każdy bohater ma prośbę');
  for (const a of WY.ASKS) {
    const w = site(3); let last; PLANS[a.id]((x, y, z, b) => { w.put(12 + x, 4 + y, 8 + z, b); last = [12 + x, 4 + y, 8 + z]; });
    const r = a.check(w); assert.ok(r.have >= a.need, `${a.id}: ${r.have} z ${a.need}`); assert.ok(r.at && r.at.every(Number.isFinite), a.id); assert.ok(a.blocks.every((b) => ID[b]), a.id);
    if (a.id !== 'slon') { w.put(...last, 0); assert.ok(a.check(w).have < a.need, a.id + ' bez ostatniego klocka'); } else { for (let z = 0; z < 5; z++) w.put(12, 4, 8 + z, 0); assert.ok(a.check(w).have < a.need, 'dom bez ściany'); }
  }
});

test('zwierzaki przypływają, dostają swoje miejsce i zamieszkują wyspę na stałe', () => {
  const [S, p] = setup('build', ['kletron'], { world: site(5) }); WY.startZoo(S); let safe = 0;
  run(S, 7); assert.equal(S.zoo.ask, 'skunksik'); assert.ok(S.guests.length === 1 && S.ev.some((e) => e.t === 'visit'));
  WY.skipAsk(S); assert.equal(S.zoo.ask, 'trampolina', 'Kletronem ktoś gra, więc prosi następny'); run(S, 4); assert.deepEqual(S.guests.map((g) => g.hero.id), ['trampolina']);
  while (Object.keys(S.zoo.home).length < 11 && safe++ < 40) {
    if (S.zoo.ask) { const id = S.zoo.ask; for (let x = 10; x < 23; x++) for (let z = 6; z < 14; z++) for (let y = 4; y < S.world.h; y++) S.world.put(x, y, z, 0); PLANS[id]((x, y, z, b) => S.world.put(12 + x, 4 + y, 8 + z, b)); S.edits++; run(S, 2); assert.ok(S.zoo.home[id], id + ' mieszka'); }
    run(S, 5);
  }
  assert.equal(Object.keys(S.zoo.home).length, 11); assert.ok(S.ev.some((e) => e.t === 'moved' && e.all)); assert.equal(S.guests.length, 10, 'wszyscy poza bohaterem gracza'); run(S, 20); assert.equal(S.zoo.ask, null);
  for (const g of S.guests) assert.ok([g.x, g.y, g.z].every(Number.isFinite) && g.y > 1 && g.x > 0 && g.x < 32, `${g.hero.id} ${g.state} ${g.x} ${g.y} ${g.z}`);
  const again = setup('build', ['laser'], { world: S.world })[0]; WY.startZoo(again, JSON.parse(JSON.stringify(WY.saveZoo(S)))); run(again, 1); assert.equal(again.guests.length, 10); assert.ok(again.guests.every((g) => g.state === 'play'));
  WY.startZoo(again, { home: { nikt: [1, 2] }, ask: 'nikt' }); assert.deepEqual(WY.saveZoo(again), { home: {}, ask: null }, 'zepsuty zapis nie szkodzi');
});

test('zmiana gracza, nic nie ucieka poza świat przy losowym wciskaniu', () => {
  const r = WY.random(99);
  for (let g = 0; g < 24; g++) {
    const mode = g % 2 ? 'climb' : 'build', ids = [0, 1, 2].map((k) => SZ.HEROES[(g + k * 4) % 11].id), [S, ...ps] = setup(mode, ids, { seed: g + 1, world: WY.makeIsland(g + 1), level: 'fierce' }); if (mode === 'build') WY.startZoo(S);
    run(S, 25, () => { for (const p of ps) { if (r() < 0.06) { const d = Math.floor(r() * 5) - 1; p.keep = d; p.mat = mode === 'build' ? WY.PALETTE[Math.floor(r() * WY.PALETTE.length)] : p.mat; } drive(p, p.keep, { jump: r() < 0.05, build: r() < 0.05, dig: r() < 0.05, hold: { build: r() < 0.2, dig: r() < 0.2, jump: r() < 0.5 } }); } if (mode === 'build' && r() < 0.01) WY.undo(S); });
    for (const p of ps.concat(S.guests)) { if (p.state === 'bubble') continue; assert.ok(p.x >= 0.29 && p.x <= S.world.w - 0.29 && p.z >= 0.29 && p.z <= S.world.d - 0.29 && p.y > -3 && p.y < 200, `${mode} ${p.hero.id} ${p.x} ${p.y} ${p.z}`); }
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
      if (S.won) { best = Math.round(S.time); break; }
    }
    if (best) times.push(best); else failed.push(seed);
  }
  t.diagnostic(`czasy wejścia: ${times.join(' ')}, niezdobyte wieże: ${failed.join(' ') || 'brak'}`);
  assert.deepEqual(failed, []);
});

test('trzy boty wchodzą na szczyt jako ekipa', (t) => {
  const times = [];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const [S, ...ps] = setup('climb', ['laser', 'kletron', 'slon'], { seed }), think = ps.map((p) => climber(S, p));
    for (let n = 0; n < 60 * 400 && !S.over; n++) { think.forEach((f) => f()); WY.updateSim(S, DT); S.ev.length = 0; }
    times.push(S.won ? Math.round(S.time) + 's' : `przegrana na ${Math.round(Math.max(...ps.map((p) => p.best)))}`);
  }
  t.diagnostic('ekipa: ' + times.join(' ')); assert.ok(times.filter((v) => v.endsWith('s')).length >= 4, times.join(' '));
});
