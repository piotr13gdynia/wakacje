// Prośby zwierzaków w trybie „Nasza wyspa”. Ktoś z kart przypływa i prosi o budowlę, a gdy ekipa ją zbuduje, zamieszkuje na wyspie.
// Nie ma czasu ani punktów. Każda prośba sprawdza sam świat, więc wygląd budowli zależy od dzieci.
globalThis.WY = globalThis.WY || {};

(() => {
  const ID = WY.ID, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const each = (w, fn) => { for (let y = 0, i = 0; y < w.h; y++) for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++, i++) if (w.data[i]) fn(x, y, z, w.data[i]); };
  // best(fn) przechodzi kandydatów i pamięta najlepszego razem z miejscem.
  const best = (run) => { let have = 0, at = null; run((n, x, z, y) => { if (n > have) { have = n; at = y === undefined ? [x + 0.5, z + 0.5] : [x + 0.5, z + 0.5, y]; } }); return { have, at }; };
  const count = (w, b) => { let n = 0, sx = 0, sz = 0; each(w, (x, y, z, k) => { if (k === b) { n++; sx += x; sz += z; } }); return { have: n, at: n ? [sx / n + 0.5, sz / n + 0.5] : null }; };
  // Największa grupa stykających się klocków jednego rodzaju
  const patch = (w, b) => best((vote) => {
    const seen = new Set();
    each(w, (x0, y0, z0, k) => {
      if (k !== b || seen.has(w.i(x0, y0, z0))) return;
      const q = [[x0, y0, z0]]; seen.add(w.i(x0, y0, z0));
      for (let n = 0; n < q.length; n++) { const [x, y, z] = q[n]; for (const [a, c, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (w.get(x + a, y + c, z + d) === b && !seen.has(w.i(x + a, y + c, z + d))) { seen.add(w.i(x + a, y + c, z + d)); q.push([x + a, y + c, z + d]); } }
      vote(q.length, x0, z0, WY.BLOCKS[b].soft ? y0 : y0 + 1);
    });
  });
  const roof = (w, x, y, z) => { for (let k = 1; k <= 5; k++) if (w.solid(x, y + k, z)) return w.get(x, y + k, z); return 0; };
  const floors = (w, fn) => { for (let y = 1; y < w.h - 1; y++) for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) if (!w.solid(x, y, z) && w.solid(x, y - 1, z)) fn(x, y, z); };

  WY.ASKS = [
    { id: 'skunksik', need: 8, blocks: ['flower'], title: 'Pachnący ogródek', text: 'Posadźcie 8 kwiatków. Niech wreszcie coś tu ładnie pachnie!', check: (w) => count(w, ID.flower) },
    { id: 'kletron', need: 7, blocks: ['wood'], title: 'Wielki drapak', text: 'Ustawcie słup z drewna, wysoki na 7 klocków.',
      check: (w) => best((vote) => { for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) for (let y = 0, n = 0; y < w.h; y++) { n = w.get(x, y, z) === ID.wood ? n + 1 : 0; vote(n, x, z, y + 1); } }) },
    { id: 'trampolina', need: 6, blocks: ['spring'], title: 'Plac do skakania', text: 'Potrzebne jest 6 sprężyn. Na różnych wysokościach będzie najweselej!', check: (w) => count(w, ID.spring) },
    { id: 'slizgacz', need: 10, blocks: ['water', 'glass'], title: 'Basen', text: 'Zbudujcie basen i nalejcie do niego 10 klocków wody.', check: (w) => patch(w, ID.water) },
    { id: 'grzmot', need: 12, blocks: ['ice'], title: 'Tor wyścigowy', text: 'Ułóżcie tor z 12 stykających się klocków lodu. Zakręty mile widziane.', check: (w) => patch(w, ID.ice) },
    { id: 'ultrakolec', need: 4, blocks: ['leaf'], title: 'Szałas z liści', text: 'Zróbcie kryjówkę z liści: trzy ścianki i niski daszek.',
      check: (w) => best((vote) => floors(w, (x, y, z) => { const leaf = (a, b, c) => (w.get(x + a, y + b, z + c) === ID.leaf ? 1 : 0), top = leaf(0, 1, 0) || leaf(0, 2, 0); vote(Math.min(3, SIDES.reduce((n, [a, c]) => n + leaf(a, 0, c), 0)) + top, x, z, y); })) },
    { id: 'laser', need: 6, blocks: ['lamp', 'brick'], title: 'Latarnia morska', text: 'Postawcie lampę na bardzo wysokiej wieży, żeby trafić nocą do domu.',
      check: (w) => best((vote) => each(w, (x, y, z, b) => { if (b !== ID.lamp) return; for (let k = y - 1; k >= 0; k--) if (!w.solid(x, k, z)) return; vote(y - 5, x, z); })) },
    { id: 'potykacz', need: 5, blocks: ['stone'], title: 'Długi tunel', text: 'Wąż lubi ciasno: prosty tunel na 5 klocków, ze ścianami i dachem.',
      check: (w) => best((vote) => { for (const [a, c] of [[1, 0], [0, 1]]) floors(w, (x, y, z) => { let n = 0; while (n < 12) { const X = x + a * n, Z = z + c * n; if (!w.inside(X, y, Z) || w.solid(X, y, Z) || !w.solid(X, y - 1, Z) || !w.solid(X, y + 1, Z) || !w.solid(X + c, y, Z + a) || !w.solid(X - c, y, Z - a)) break; n++; } vote(n, x + a * (n >> 1), z + c * (n >> 1), y); }); }) },
    { id: 'zebacz', need: 4, blocks: ['stone', 'ember'], title: 'Mały wulkan', text: 'Usypcie górę z kamienia, a na jej szczycie połóżcie 4 klocki żaru.',
      check: (w) => { let n = 0, sx = 0, sz = 0; each(w, (x, y, z, b) => { if (b === ID.ember && [1, 2, 3].every((k) => w.get(x, y - k, z) === ID.stone)) { n++; sx += x; sz += z; } }); return { have: n, at: n ? [sx / n + 0.5, sz / n + 0.5] : null }; } },
    { id: 'sauros', need: 5, blocks: ['wood', 'leaf'], title: 'Gniazdo w chmurach', text: 'Wysoko, najlepiej na drzewie: podłoga i cztery ścianki. Dachu nie trzeba.',
      check: (w) => best((vote) => floors(w, (x, y, z) => { if (y >= 8 && !roof(w, x, y, z)) vote(1 + SIDES.reduce((n, [a, c]) => n + (w.solid(x + a, y, z + c) ? 1 : 0), 0), x, z, y); })) },
    { id: 'slon', need: 8, blocks: ['brick', 'glass', 'wood'], title: 'Dom dla słonia', text: 'Ściany, dach i wejście. W środku musi zostać co najmniej 8 wolnych pól.',
      check: (w) => best((vote) => {
        const seen = new Set();
        floors(w, (x0, y, z0) => {
          if (seen.has(w.i(x0, y, z0)) || !roof(w, x0, y, z0)) return;
          const q = [[x0, z0]]; let doors = 0; seen.add(w.i(x0, y, z0));
          for (let n = 0; n < q.length; n++) for (const [a, c] of SIDES) {
            const x = q[n][0] + a, z = q[n][1] + c;
            if (w.solid(x, y, z)) continue;
            if (!w.inside(x, y, z) || !w.solid(x, y - 1, z) || !roof(w, x, y, z)) { doors++; continue; }
            if (!seen.has(w.i(x, y, z))) { seen.add(w.i(x, y, z)); q.push([x, z]); }
          }
          const [x, z] = q[q.length >> 1], done = doors <= 3; // sam dach bez ścian to połowa roboty, a korona drzewa się nie liczy
          if (done || roof(w, x0, y, z0) !== ID.leaf) vote(done ? q.length : Math.min(4, q.length >> 1), x, z, y);
        });
      }) },
  ];
  const askOf = (id) => WY.ASKS.find((a) => a.id === id);
  WY.askNow = (S) => S.zoo && S.zoo.ask && askOf(S.zoo.ask);

  const say = (S, t, o) => S.ev.push({ t, ...o });
  const heroOf = (id) => SZ.HEROES.find((h) => h.id === id);
  const plaza = (S) => [S.world.w / 2 + 0.5, S.world.d / 2 + 4.5];
  const LIVES = (S) => Object.keys(S.zoo.home);

  // saved: { home: { id: [x, z] }, ask } z poprzedniej wizyty
  WY.startZoo = function (S, saved) {
    const home = {}; for (const k in (saved && saved.home) || {}) if (askOf(k)) home[k] = saved.home[k];
    S.zoo = { home, ask: saved && askOf(saved.ask) && !home[saved.ask] ? saved.ask : null, next: 5, have: 0, seen: -1, wait: 0 };
    return S.zoo;
  };
  WY.saveZoo = (S) => (S.zoo ? { home: S.zoo.home, ask: S.zoo.ask } : null);

  function pick(S, skip) {
    const Z = S.zoo, left = WY.ASKS.filter((a) => !Z.home[a.id]), played = (a) => S.players.some((p) => p.state !== 'pick' && p.hero.id === a.id);
    if (!left.length) return null;
    // Po kolei, ale najpierw ci, którymi nikt akurat nie gra. Pominięta prośba wraca na końcu.
    const from = skip ? WY.ASKS.findIndex((a) => a.id === skip) + 1 : 0, turn = (a) => (WY.ASKS.indexOf(a) - from + WY.ASKS.length) % WY.ASKS.length;
    return left.sort((a, b) => played(a) - played(b) || turn(a) - turn(b))[0].id;
  }
  function call(S, id) { const Z = S.zoo; Z.ask = id; Z.have = 0; Z.seen = -1; Z.wait = 1; if (id) say(S, 'visit', { id }); }
  WY.skipAsk = function (S) { const Z = S.zoo; if (!Z || !Z.ask) return false; const id = pick(S, Z.ask); if (id === Z.ask) return false; S.guests = S.guests.filter((g) => g.hero.id !== Z.ask); call(S, id); return true; };

  WY.zooTick = function (S, dt) {
    const Z = S.zoo, played = new Set(S.players.filter((p) => p.state !== 'pick').map((p) => p.hero.id));
    // Zwierzak, którym ktoś gra, schodzi ze spaceru. Gdy gracz zmieni bohatera, wraca.
    S.guests = S.guests.filter((g) => !played.has(g.hero.id));
    for (const id of [...LIVES(S), S.demo ? null : Z.ask]) if (id && !played.has(id) && !S.guests.some((g) => g.hero.id === id)) WY.addGuest(S, heroOf(id), Z.home[id] || plaza(S), id === Z.ask);
    if (S.demo || !S.players.some((p) => p.state === 'play')) return;
    if (!Z.ask) { if (LIVES(S).length < WY.ASKS.length && (Z.next -= dt) <= 0) call(S, pick(S)); return; }
    if ((Z.wait -= dt) > 0 || Z.seen === S.edits) return;
    Z.seen = S.edits; Z.wait = 0.35;
    const a = askOf(Z.ask), r = a.check(S.world), old = Z.have; Z.have = Math.max(0, Math.min(a.need, r.have));
    if (Z.have > old && Z.have < a.need) say(S, 'closer', { n: Z.have });
    if (Z.have < a.need) return;
    Z.home[a.id] = r.at || plaza(S); Z.ask = null; Z.next = 9;
    const all = LIVES(S).length === WY.ASKS.length;
    for (const g of S.guests) { g.party = all ? 12 : 5; if (g.hero.id === a.id) { g.home = Z.home[a.id]; WY.sendHome(S, g); } }
    say(S, 'moved', { id: a.id, at: Z.home[a.id], all });
  };
})();
