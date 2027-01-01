// Rozgrywa rundy samymi botami i liczy, kto jak często wygrywa. Użycie: node tests/balance.js [liczba rund]
const SZ = require('./load');
const N = +process.argv[2] || 220, card = process.argv.includes('karty');
const ids = SZ.HEROES.map((h) => h.id), won = {}, played = {}, len = [];
const stat = {};
const S = (h) => stat[h] || (stat[h] = { self: 0, charge: 0, special: 0, other: 0, taken: 0, storm: 0 });
let draws = 0, storm = 0, seed = +process.argv[3] || 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (let n = 0; n < N; n++) {
  const pool = ids.slice().sort(() => rnd() - 0.5).slice(0, 4);
  const G = SZ.createGame({ map: SZ.MAPS[n % 3], seed: n + 1, cardMode: card, fighters: pool.map((hero, slot) => ({ hero, slot, bot: 'fierce' })) });
  while (!G.ended && G.time < 200) { for (const f of G.fighters) SZ.botThink(G, f, 1 / 60); SZ.updateGame(G, 1 / 60); 
    for (const e of G.ev) if (e.t === 'hit') {
      S(e.f.hero.id)[e.storm ? 'storm' : e.by === e.f ? 'self' : 'taken'] += e.dmg;
      if (e.by && e.by !== e.f) S(e.by.hero.id)[e.kind || 'other'] += e.dmg;
    }
    G.ev.length = 0;
  }
  if (!G.ended) console.log('runda bez końca', n, pool);
  pool.forEach((h) => (played[h] = (played[h] || 0) + 1));
  if (G.winner) won[G.winner.hero.id] = (won[G.winner.hero.id] || 0) + 1; else draws++;
  len.push(G.time); if (G.ring) storm++;
}
len.sort((a, b) => a - b);
console.log(`rund ${N}, remisy ${draws}, z burzą ${storm}, długość: mediana ${len[N >> 1].toFixed(0)} s, 10% ${len[(N * 0.1) | 0].toFixed(0)} s, 90% ${len[(N * 0.9) | 0].toFixed(0)} s`);
for (const h of ids.sort((a, b) => (won[b] || 0) / played[b] - (won[a] || 0) / played[a])) console.log(h.padEnd(11), `${Math.round(100 * (won[h] || 0) / played[h])}%`.padStart(4), `(${won[h] || 0}/${played[h]})`.padEnd(10), Object.entries(S(h)).map(([k, v]) => `${k} ${(v / played[h]).toFixed(1)}`).join('  '));
