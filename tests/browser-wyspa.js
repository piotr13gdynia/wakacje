// Przejście przez Wyspę Klocków w prawdziwej przeglądarce. Wymaga Playwrighta: node tests/browser-wyspa.js
const path = require('path'), assert = require('node:assert/strict'), { chromium } = require('playwright');
const url = 'file://' + path.join(__dirname, '..', 'wyspa.html');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const open = async (ctx) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('requestfailed', (r) => errs.push('brak pliku ' + r.url().slice(0, 100)));
    await p.goto(url); await p.waitForFunction(() => globalThis.WY && WY.debug && WY.debug.S); return p;
  };
  const S = (p, f, a) => p.evaluate(f, a), three = ['Space', 'Slash', 'Numpad0'], all = async (p, ks) => { for (const k of ks) await p.keyboard.press(k); await p.waitForTimeout(150); };

  const building = async () => {
    const ctx = await b.newContext({ viewport: { width: 800, height: 450 } }); let p = await open(ctx);
    await p.click('[data-mode=build]'); await p.waitForFunction(() => WY.debug.screen === 'play');
    await all(p, three); assert.deepEqual(await S(p, () => WY.debug.S.players.map((q) => q.state)), ['pick', 'pick', 'pick']);
    const was = await S(p, () => WY.debug.S.players[1].hero.id); await all(p, ['ArrowRight']); assert.notEqual(await S(p, () => WY.debug.S.players[1].hero.id), was, 'zmiana bohatera');
    await all(p, three); await p.waitForFunction(() => WY.debug.S.players.every((q) => q.state === 'play' && q.ground));

    // Trzy osoby trzymają klawisze naraz i każda idzie w swoją stronę.
    const pos = () => S(p, () => WY.debug.S.players.map((q) => [q.x, q.z])), a = await pos(), hold = ['KeyA', 'ArrowDown', 'Numpad6'];
    for (const k of hold) await p.keyboard.down(k); await p.waitForTimeout(700); for (const k of hold) await p.keyboard.up(k); const z = await pos();
    assert.ok(z[0][0] < a[0][0] - 0.3 && z[1][1] > a[1][1] + 0.3 && z[2][0] > a[2][0] + 0.1, 'cała trójka ruszyła ' + JSON.stringify([a, z]));

    // Budowanie, wybór klocka, cofanie i obrót kamery
    const count = () => S(p, () => WY.debug.S.world.data.reduce((n, v) => n + (v ? 1 : 0), 0)), n = await count();
    await all(p, ['KeyE', 'KeyF']); await p.waitForTimeout(200); assert.equal(await count(), n + 1, 'nowy klocek'); await all(p, ['Backspace']); assert.equal(await count(), n, 'cofnięty');
    await all(p, ['KeyF']); await p.waitForTimeout(200); await all(p, ['KeyC']); const c = await pos(); await p.keyboard.down('KeyD'); await p.waitForTimeout(500); await p.keyboard.up('KeyD'); const d = await pos();
    assert.ok(d[0][1] < c[0][1] - 0.2, 'po obrocie kamery prawo oznacza inną stronę świata ' + JSON.stringify([c[0], d[0]]));

    // Prośba zwierzaka: przypływa, ekipa buduje, zwierzak zamieszkuje, a kolejną prośbę można zamienić.
    await p.waitForFunction(() => WY.debug.S.zoo.ask); assert.match(await p.textContent('#ask'), /prosi/); const ask = await S(p, () => WY.debug.S.zoo.ask); await all(p, ['Digit1']); assert.notEqual(await S(p, () => WY.debug.S.zoo.ask), ask, 'inna prośba');
    await S(p, () => { const s = WY.debug.S; s.zoo.ask = 'skunksik'; s.zoo.wait = 0; for (let x = 12; x < 20; x++) s.world.put(x, 6, 12, WY.ID.flower); s.edits++; s.dirty = true; });
    await p.waitForSelector('#news:not([hidden])'); assert.match(await p.textContent('#news'), /Skunksik zostaje/); assert.match(await p.textContent('.faces'), /1 z 11/);

    // Zapis: po zamknięciu i otwarciu strony wyspa jest taka sama, a druga wyspa jest osobna.
    await all(p, ['Escape']); const mine = await S(p, () => WY.debug.S.world.save()); await p.close(); p = await open(ctx); await p.click('[data-mode=build]'); await p.waitForFunction(() => WY.debug.screen === 'play');
    assert.equal(await S(p, () => WY.debug.S.world.save()), mine, 'wyspa wróciła'); assert.deepEqual(await S(p, () => Object.keys(WY.debug.S.zoo.home)), ['skunksik'], 'mieszkaniec wrócił');
    await all(p, ['Escape']); await p.click('[data-island="2"]'); await p.waitForTimeout(300); assert.notEqual(await S(p, () => WY.debug.S.world.save()), mine);
    await all(p, ['Escape']); await p.click('[data-island="1"]'); await p.waitForTimeout(300); assert.equal(await S(p, () => WY.debug.S.world.save()), mine, 'powrót na pierwszą');
    await ctx.close();
  };

  const climbing = async () => {
    const ctx = await b.newContext({ viewport: { width: 800, height: 450 } }), p = await open(ctx);
    await all(p, ['ArrowRight', 'Slash']); await p.waitForFunction(() => WY.debug.screen === 'play'); assert.equal(await S(p, () => WY.debug.S.mode + WY.debug.S.players.length), 'climb1', 'wybór gry klawiaturą');
    await all(p, ['Space']); await all(p, ['Space', 'Slash']); await p.waitForFunction(() => WY.debug.S.running);
    await all(p, ['Numpad0']); assert.equal(await S(p, () => WY.debug.S.players.length), 2, 'po starcie nikt nie dołącza');
    await all(p, ['Escape']); const t = await S(p, () => WY.debug.S.time); await p.waitForTimeout(300); assert.equal(await S(p, () => WY.debug.S.time), t, 'pauza'); await all(p, ['Escape']);
    const lift = (n) => S(p, (i) => { const q = WY.debug.S.players[i]; q.state = 'play'; q.x = 8 + i * 2; q.z = 3.5; q.vy = 0; q.y = WY.SUMMIT + 0.2; }, n);
    await lift(0); await p.waitForFunction(() => WY.debug.S.waiting); await p.waitForTimeout(300); assert.ok(!(await S(p, () => WY.debug.S.over)), 'czekamy na całą ekipę'); assert.match(await p.textContent('#goal'), /Na szczyt idzie jeszcze/);
    await lift(1); await p.waitForFunction(() => WY.debug.screen === 'result'); assert.match(await p.textContent('#result h2'), /Cała ekipa na szczycie/);
    await p.waitForTimeout(1400); await all(p, ['Space']); await p.waitForFunction(() => WY.debug.screen === 'play' && !WY.debug.S.running); assert.deepEqual(await S(p, () => WY.debug.S.players.map((q) => q.state)), ['play', 'play'], 'rewanż tą samą ekipą');
    await p.waitForFunction(() => WY.debug.S.running); await S(p, () => { WY.debug.S.hearts = 1; WY.debug.S.players.forEach((q) => { q.safe = 0; q.hero = SZ.HEROES[1]; }); WY.debug.S.water = 9; });
    await p.waitForFunction(() => WY.debug.screen === 'result'); assert.match(await p.textContent('#result h2'), /woda była szybsza/); await p.click('[data-do=title]'); await p.waitForTimeout(300); assert.equal(await S(p, () => WY.debug.screen), 'title'); await ctx.close();
  };
  await Promise.all([building(), climbing()]);
  assert.deepEqual(errs, []); console.log('wyspa w przeglądarce: wszystko działa'); await b.close();
})().catch((e) => { console.error(e.message, (e.stack || '').split('\n').find((l) => l.includes('browser-wyspa')) || ''); process.exit(1); });
