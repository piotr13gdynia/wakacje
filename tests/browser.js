// Przejście przez prawdziwą stronę w przeglądarce. Wymaga Playwrighta: node tests/browser.js
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('requestfailed', (r) => errs.push('brak pliku ' + r.url()));
  await p.addInitScript(() => localStorage.setItem('superzoo', JSON.stringify({ map: 'wybieg', bots: 0 })));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(500);
  const pos = () => p.evaluate(() => SZ.debug.game.fighters.map((f) => [f.x, f.y]));

  for (const k of ['KeyF', 'Period', 'Numpad0']) await p.keyboard.press(k);
  await p.waitForTimeout(80);
  assert.equal(await p.evaluate(() => SZ.debug.seats.filter(Boolean).length), 3, 'trzech graczy dołączyło');

  // Gracz 2 próbuje wziąć bohatera, którego gracz 1 już potwierdził.
  await p.evaluate(() => { SZ.debug.seats[1].at = SZ.debug.seats[0].at; });
  await p.keyboard.press('KeyF'); await p.keyboard.press('Period'); await p.waitForTimeout(80);
  assert.deepEqual(await p.evaluate(() => SZ.debug.seats.slice(0, 3).map((s) => s.ready)), [true, false, false], 'zajęty bohater jest zablokowany');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Period'); await p.keyboard.press('Numpad0');
  await p.waitForFunction(() => SZ.debug.game && SZ.debug.game.time > 0.05, null, { timeout: 9000 });

  // Trzy osoby trzymają klawisze naraz i każda idzie w swoją stronę.
  const a = await pos();
  await p.keyboard.down('KeyD'); await p.keyboard.down('ArrowLeft'); await p.keyboard.down('Numpad4'); await p.waitForTimeout(260);
  for (const k of ['KeyD', 'ArrowLeft', 'Numpad4']) await p.keyboard.up(k);
  const z = await pos();
  assert.ok(z[0][0] > a[0][0] + 0.4 && z[1][0] < a[1][0] - 0.4 && z[2][0] < a[2][0] - 0.4, 'cała trójka ruszyła: ' + JSON.stringify([a, z]));

  for (const k of ['KeyF', 'Period', 'Numpad0']) await p.keyboard.press(k);
  await p.waitForTimeout(80);
  assert.equal(await p.evaluate(() => SZ.debug.game.charges.length), 3, 'trzy ładunki');

  await p.keyboard.press('Escape'); const t = await p.evaluate(() => SZ.debug.game.time); await p.waitForTimeout(250);
  assert.equal(await p.evaluate(() => SZ.debug.game.time), t, 'pauza zatrzymuje grę');
  await p.click('[data-do=lobby]'); await p.waitForTimeout(80);
  assert.equal(await p.evaluate(() => SZ.debug.screen), 'lobby');
  assert.deepEqual(errs, []);
  console.log('przeglądarka: wszystko działa');
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
