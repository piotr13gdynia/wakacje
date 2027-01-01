// Ekrany, dołączanie graczy, przebieg gry i główna pętla Wyspy Klocków.
globalThis.WY = globalThis.WY || {};

{
  const $ = (id) => document.getElementById(id), HEROES = SZ.HEROES, COLORS = SZ.PLAYER_COLORS, ID = WY.ID, STEP = 1 / 60;
  const key = (k) => `<kbd${String(k).length > 1 ? ' class="long"' : ''}>${k}</kbd>`, short = (h) => h.short || h.name;
  const art = (h) => `assets/cards/${h.id}.webp`, icon = WY.BLOCKS.map((b, i) => (b ? WY.blockIcon(i) : ''));
  const HEART = (on) => `<svg viewBox="0 0 24 22"><path fill="${on ? '#E0293F' : '#DCC9A6'}" d="M12 21 2.6 11.5A6 6 0 0 1 12 4a6 6 0 0 1 9.400 7.500z"/></svg>`;
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  let S = null, view = null, screen = 'title', mode = 'build', paused = false, count = 0, lastCount = '', acc = 0, endIn = 0, resultAt = 0;
  let slot = 1, dirty = false, saveIn = 0, loading = false, saved = true, sure = '', record = null, muted = false, level = 'calm', quarter = 0, night = false, choice = null;
  let newsIn = 0;
  const sig = {}, LEVELS = { none: 'brak', calm: 'spokojna', fierce: 'szybka' };
  const prefs = () => { try { localStorage.setItem('superzoo-wyspa', JSON.stringify({ muted, level, slot })); } catch { /* bez zapisu też się gra */ } };
  try { const p = JSON.parse(localStorage.getItem('superzoo-wyspa') || '{}'); muted = !!p.muted; if (LEVELS[p.level]) level = p.level; if ([1, 2, 3].includes(p.slot)) slot = p.slot; } catch { /* jak wyżej */ }

  SZ.sound.define(({ tone, hiss, tune }) => ({
    place: (e) => { const k = e.b || 1; tone(210 + (k % 7) * 32, 150 + (k % 7) * 20, 0.08, { vol: 0.3 }); hiss(1600, 500, 0.05, { vol: 0.14 }); },
    dig: (e) => { hiss(e.b === ID.stone || e.b === ID.brick ? 2600 : 1300, 260, 0.11, { vol: 0.28 }); tone(170, 90, 0.08, { vol: 0.18 }); },
    nope: () => tone(170, 140, 0.07, { type: 'square', vol: 0.05 }),
    jump: () => tone(300, 560, 0.11, { type: 'sine', vol: 0.15 }),
    land: () => hiss(700, 200, 0.07, { vol: 0.16 }),
    spring: () => { tone(220, 900, 0.24, { type: 'sine', vol: 0.3 }); tone(330, 1350, 0.2, { vol: 0.08, at: 0.03 }); },
    sizzle: () => { hiss(5000, 1800, 0.3, { vol: 0.25, type: 'highpass' }); tone(500, 800, 0.12, { vol: 0.12 }); },
    fuse: () => { for (let i = 0; i < 6; i++) tone(700, 700, 0.04, { at: i * (0.27 - i * 0.02), type: 'square', vol: 0.05 }); },
    warn: () => tune([392, 370], 0.1, { vol: 0.1 }),
    bolt: () => { hiss(6000, 250, 0.4, { vol: 0.5, type: 'bandpass', q: 0.6 }); tone(800, 55, 0.3, { type: 'sawtooth', vol: 0.14 }); },
    stun: () => tone(520, 130, 0.25, { type: 'square', vol: 0.12 }),
    hop: () => { tone(260, 760, 0.16, { type: 'sine', vol: 0.26 }); tone(150, 80, 0.08, { vol: 0.25 }); },
    note: (e) => { const f = 262 * 2 ** ([0, 2, 4, 7, 9][(e.el - 1) % 5] / 12 + Math.floor((e.el - 1) / 5)); tone(f, f, 0.55, { vol: 0.3 }); tone(f * 2, f * 2, 0.3, { type: 'sine', vol: 0.1 }); },
    rocket: () => { tone(500, 1900, 0.8, { type: 'sine', vol: 0.09 }); hiss(1400, 180, 0.6, { vol: 0.4, at: 0.85 }); for (let i = 0; i < 5; i++) hiss(7000, 4000, 0.05, { type: 'highpass', vol: 0.12, at: 1.1 + i * 0.09 }); },
    visit: () => tune([659, 784, 659, 988], 0.1, { type: 'sine', vol: 0.22 }),
    closer: () => tune([784, 988], 0.07, { type: 'sine', vol: 0.16 }),
    moved: () => { tune([523, 659, 784, 1047, 784, 1047], 0.12, { vol: 0.22 }); tune([262, 0, 330, 392, 0, 523], 0.12, { type: 'sine', vol: 0.2 }); },
    arrived: () => tune([659, 880, 1175], 0.09, { vol: 0.2 }),
    hurt: () => tune([440, 330], 0.09, { type: 'square', vol: 0.12 }),
    pop: () => tone(900, 1700, 0.07, { type: 'sine', vol: 0.22 }),
    puff: () => hiss(900, 300, 0.2, { vol: 0.14 }),
    power: () => { tone(200, 900, 0.3, { type: 'sawtooth', vol: 0.1 }); tune([392, 523, 659, 784], 0.06, { vol: 0.16 }); },
    beam: () => tone(1500, 180, 0.35, { type: 'sawtooth', vol: 0.14 }),
    win: () => tune([523, 523, 523, 659, 784, 0, 659, 784, 1047], 0.13, { vol: 0.24 }),
    lost: () => tune([392, 349, 311, 262], 0.16, { vol: 0.2 }),
  }));

  // ---------------------------------------------------------------- scena

  function fit() {
    const k = Math.min(innerWidth / 1600, innerHeight / 900);
    $('stage').style.transform = `scale(${k}) translate(-50%, -50%)`;
    if (view) view.resize(Math.min(2, Math.max(0.5, k * (devicePixelRatio || 1))));
  }
  addEventListener('resize', fit);

  const inGame = () => screen === 'play';
  function show(name) {
    screen = name;
    for (const s of ['title', 'result']) $(s).hidden = s !== name;
    for (const s of ['tools', 'goal', 'ask', 'news', 'track', 'sides', 'seats3d', 'status', 'banner']) $(s).hidden = true;
    for (const k in sig) delete sig[k];
    if (name === 'play') { $('tools').hidden = $('seats3d').hidden = $('sides').hidden = false; drawTools(); }
  }
  // Podmienia treść tylko wtedy, gdy naprawdę się zmieniła.
  const put = (id, html) => { if (sig[id] !== html) { sig[id] = html; $(id).innerHTML = html; } };

  // ---------------------------------------------------------------- wyspy i zapis

  const islands = {}; // wczytane wyspy, żeby nie czekać drugi raz
  async function island(n) {
    if (!islands[n]) { const doc = await WY.store.load(n), world = doc && WY.World.load(doc.world); islands[n] = world ? { world, zoo: doc.zoo } : { world: WY.makeIsland(n * 1000 + 7) }; }
    return islands[n];
  }
  function saveIsland() {
    if (!dirty || !S || S.mode !== 'build' || S.demo) return;
    const zoo = (islands[slot].zoo = WY.saveZoo(S)); dirty = false; saved = WY.store.save(slot, { world: S.world.save(), zoo });
  }
  function newSim(o) { S = WY.createSim(o); view.reset(S); acc = 0; SZ.input.clear(); $('news').hidden = true; return S; }
  const newIsland = ({ world, zoo }) => { newSim({ mode: 'build', world }); WY.startZoo(S, zoo); };

  async function openIsland(n, heroes = []) {
    saveIsland(); loading = true; const land = await island(n); loading = false; slot = n; prefs();
    newIsland(land); for (const h of heroes) seat(h.dev, h.hero, h.slot);
  }

  function demo() { // okładka: bohaterowie spacerują po wyspie
    saveIsland();
    island(slot).then((w) => {
      if (screen !== 'title') return;
      newIsland(w); S.demo = true; view.night = false;
      ['grzmot', 'slon', 'kletron', 'sauros'].forEach((id, n) => { const p = WY.addPlayer(S, { slot: n, hero: HEROES.find((h) => h.id === id) }); WY.confirmPlayer(S, p); p.think = 0; p.walk = -1; });
    });
  }
  function demoThink(p) {
    if ((p.think -= STEP) <= 0) { p.think = 0.5 + Math.random() * 1.4; p.walk = Math.floor(Math.random() * 6) - 1; if (p.walk > 3) p.walk = -1; }
    const d = p.walk, edge = d >= 0 && S.world.top(Math.floor(p.x + WY.DX[d] * 1.5), Math.floor(p.z + WY.DZ[d] * 1.5)) < S.water;
    if (edge) p.walk = (d + 2) % 4;
    const k = p.walk; p.input = { move: k < 0 ? [0, 0] : [WY.DX[k] * 0.7, WY.DZ[k] * 0.7], dir: k, side: k === 1 ? 1 : k === 3 ? -1 : 0, hold: {}, jump: Math.random() < 0.006 };
  }

  // ---------------------------------------------------------------- gracze

  const bySlot = (n) => S.players.find((p) => p.slot === n), taken = (h, me) => S.players.some((p) => p !== me && p.hero === h);
  const started = () => S.mode === 'build' || S.running;
  function seat(dev, hero, want) {
    let n = want ?? ({ k1: 0, k2: 1, k3: 2 }[dev] ?? 3);
    if (bySlot(n)) n = [3, 2, 1, 0].find((i) => !bySlot(i));
    if (n === undefined) return null;
    let h = hero || HEROES[[0, 5, 10, 6][n]]; while (taken(h)) h = HEROES[(HEROES.indexOf(h) + 1) % HEROES.length];
    SZ.sound.play('ok');
    return WY.addPlayer(S, { slot: n, dev, hero: h });
  }
  function pickPress(p, what) {
    if (what === 'dig') { WY.removePlayer(S, p); SZ.sound.play('back'); return; }
    if (what === 'jump' || what === 'build') { WY.confirmPlayer(S, p); SZ.input.clear(); return; }
    const d = { 0: -1, 1: 1, 2: 1, 3: -1, prev: -1, next: 1 }[what];
    if (!d) return;
    let i = HEROES.indexOf(p.hero); do i = (i + d + HEROES.length) % HEROES.length; while (taken(HEROES[i], p));
    p.hero = HEROES[i]; SZ.sound.play('move');
  }
  function cycleBlock(p, d) { const i = WY.PALETTE.indexOf(p.mat); p.mat = WY.PALETTE[(i + d + WY.PALETTE.length) % WY.PALETTE.length]; SZ.sound.play('move'); }

  // ---------------------------------------------------------------- przebieg gry

  async function play(m, devs = []) {
    if (loading) return;
    mode = m; paused = false; $('pause').hidden = true; endIn = 0; count = 0; view.night = m === 'build' && night; view.quarter = m === 'build' ? quarter : 0;
    const keep = devs.filter((d) => d.dev);
    if (m === 'build') await openIsland(slot, keep);
    else { saveIsland(); newSim({ mode: 'climb', seed: Math.floor(Math.random() * 1e9), level }); for (const d of keep) { const p = seat(d.dev, d.hero, d.slot); if (p && d.ready) WY.confirmPlayer(S, p); } }
    show('play');
  }
  const crew = (ready) => S.players.map((p) => ({ dev: p.dev, hero: p.hero, slot: p.slot, ready }));

  // Za co dziękujemy każdej osobie. Każda dostaje co innego, więc nie ma tabeli, kto lepszy.
  const THANKS = { place: [22, 'Postawione klocki'], dig: [14, 'Wykopane klocki'], bolt: [3, 'Moce dla ekipy'], crate: [6, 'Skrzynki dla ekipy'], hop: [3, 'Odbicia od ekipy'] };
  function thanks() {
    const left = new Set(Object.keys(THANKS)), out = new Map(), all = [];
    for (const p of S.players) for (const k in THANKS) all.push([p.stats[k] / THANKS[k][0], p, k]);
    for (const [v, p, k] of all.sort((a, b) => b[0] - a[0])) if (v > 0 && !out.has(p) && left.has(k)) { out.set(p, `${THANKS[k][1]}: <b>${p.stats[k]}</b>`); left.delete(k); }
    return (p) => out.get(p) || 'Dobry duch ekipy';
  }
  function endClimb() {
    const won = S.won, solo = S.players.length === 1, high = Math.max(...S.players.map((p) => p.best)), line = thanks();
    const fresh = won && (!record || S.time < record.time);
    if (fresh) { record = { time: S.time }; WY.store.save('rekord-ekipy', record); }
    const head = won ? (solo ? 'Szczyt zdobyty!' : 'Cała ekipa na szczycie!') : 'Tym razem woda była szybsza';
    const text = won ? `Czas ${clock(S.time)}. ${fresh ? 'To Wasz rekord!' : `Rekord to ${clock(record.time)}.`}` : `Do pucharu zabrakło ${Math.max(1, Math.ceil(WY.SUMMIT - high))} klocków. ${level === 'none' ? '' : 'Możecie też wybrać spokojniejszą wodę albo grać bez niej.'}`;
    $('result').innerHTML = `${won ? '<div class="rays"></div>' : ''}<div class="win team"><div class="heroes">${S.players.map((p) => `<img src="${SZ.HERO_IMAGES[p.hero.id]}" alt="">`).join('')}</div><h2>${head}</h2><p>${text}</p>
      <div class="score">${S.players.map((p) => `<div style="--p:${COLORS[p.slot]}"><span>Gracz ${p.slot + 1}</span><span class="name">${short(p.hero)}</span><span>${line(p)}</span></div>`).join('')}</div>
      <div class="row"><button class="big" data-do="again">Jeszcze raz</button><button data-do="heroes">Zmień bohaterów</button><button data-do="title">Wybór gry</button></div></div>`;
    resultAt = performance.now(); show('result');
  }
  const resultReady = () => performance.now() - resultAt > 1300;

  function drawPause() {
    const b = S.mode === 'build';
    $('pause').innerHTML = `<div class="box"><h2>Pauza</h2><button class="big" data-do="resume">Gramy dalej</button>
      ${b ? `<div class="islands"><span>Wyspa</span>${[1, 2, 3].map((n) => `<button data-island="${n}" class="${n === slot ? 'on' : ''}">${n}</button>`).join('')}</div>` : '<button data-do="again">Nowa wieża od początku</button>'}
      <button data-do="heroes">Zmień bohaterów</button>
      ${b ? `<button data-do="wipe" class="${sure === 'wipe' ? 'sure' : ''}">${sure === 'wipe' ? `Na pewno? Wyspa ${slot} zniknie` : 'Zacznij tę wyspę od zera'}</button>` : ''}
      <button data-do="title">Wybór gry</button>
      <p class="note">${b ? (saved ? 'Wyspa zapisuje się sama.' : 'Ta przeglądarka nie pozwala zapisać wyspy, zniknie po zamknięciu strony.') : 'Puchar czeka na wysokości 64 klocków. Wygrywacie, gdy na szczycie był każdy.'}</p></div>`;
  }
  function pause() { if (inGame() && !paused && !S.over) { paused = true; sure = ''; saveIsland(); drawPause(); $('pause').hidden = false; } }

  const ACTIONS = {
    resume() { paused = false; $('pause').hidden = true; SZ.input.clear(); },
    again() { play('climb', crew(true)); },
    heroes() { play(S.mode, crew(false)); },
    title() { saveIsland(); paused = false; $('pause').hidden = true; view.quarter = 0; show('title'); drawModes(); demo(); },
    wipe() {
      if (sure !== 'wipe') { sure = 'wipe'; drawPause(); return; }
      const c = crew(true); islands[slot] = { world: WY.makeIsland(Math.floor(Math.random() * 1e9)) }; newIsland(islands[slot]);
      for (const d of c) { const p = seat(d.dev, d.hero, d.slot); if (p) WY.confirmPlayer(S, p); } dirty = true; saveIsland(); ACTIONS.resume();
    },
    undo() { if (S.mode === 'build' && inGame()) { if (WY.undo(S)) { touched(); SZ.sound.play('back'); } else SZ.sound.play('nope'); } },
    turn() { if (S.mode === 'build' && inGame()) { view.quarter = quarter = (quarter + 1) % 4; SZ.sound.play('move'); } },
    night() { if (S.mode === 'build' && inGame()) { view.night = night = !night; drawTools(); SZ.sound.play('move'); } },
    level() { if (S.mode === 'climb' && inGame() && !S.running) { const all = Object.keys(LEVELS); S.level = level = all[(all.indexOf(level) + 1) % all.length]; prefs(); drawTools(); SZ.sound.play('move'); } },
    skip() { if (S.mode === 'build' && inGame() && S.players.length) { if (WY.skipAsk(S)) touched(); else SZ.sound.play('nope'); } },
    menu() { pause(); },
  };
  const touched = () => { dirty = true; saveIn = 2; };

  // ---------------------------------------------------------------- napisy i panele

  function drawModes() { document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode)); }
  function drawTools() {
    const t = (act, k, text) => `<button data-do="${act}">${key(k)}<span>${text}</span></button>`;
    $('tools').innerHTML = S.mode === 'build'
      ? t('menu', 'Esc', `Wyspa <b>${slot}</b>`) + t('turn', 'C', 'Obróć') + t('night', 'N', night ? 'Zrób dzień' : 'Zrób noc') + t('undo', '⌫', 'Cofnij')
      : t('menu', 'Esc', 'Pauza') + (S.running ? '' : t('level', '1', `Woda: <b>${LEVELS[level]}</b>`));
  }

  function slotHtml(n) {
    const p = bySlot(n), open = started(), build = S.mode === 'build', css = `style="--p:${COLORS[n]}"`;
    if (!p) {
      if (!build && open) return '<div></div>';
      const d = SZ.DEVICES[['k1', 'k2', 'k3', 'g0'][n]], anyone = S.players.length;
      if (build && S.players.some((q) => q.state === 'play')) return `<div class="slot small" ${css}><div class="in">${d.move ? `Gracz ${n + 1} dołącza klawiszem ${key(d.jump)}` : `Pad dołącza przyciskiem ${key('A')}`}</div></div>`;
      const keys = d.move
        ? `<div class="keys"><div class="cross">${d.move.map(key).join('')}</div><div class="acts"><div>${key(d.jump)} skok</div><div>${key(d.build)} buduj</div><div>${key(d.dig)} kop</div></div></div><span>Naciśnij ${key(d.jump)}, żeby dołączyć.</span>${d.alt ? `<span class="hint">${d.alt}</span>` : ''}`
        : `<span>Podłącz pada i naciśnij ${key('A')}, żeby dołączyć. ${key('X')} buduje, ${key('B')} kopie.</span><span class="hint">Pad może zastąpić klawiaturę każdemu z graczy.</span>`;
      return `<div class="slot" ${css}><header>Gracz ${n + 1}<span>${anyone ? 'Wolne miejsce' : ''}</span></header><div class="in">${keys}</div></div>`;
    }
    const d = SZ.DEVICES[p.dev], h = p.hero;
    if (p.state === 'pick') return `<div class="slot pick" ${css}><header>Gracz ${n + 1}<span>${d.label}</span></header><div class="in"><div class="who"><span class="arrow">‹</span><div><div class="name">${h.name}</div><small>${h.species}</small></div><span class="arrow">›</span></div>
      <p>${build ? 'W budowaniu wszyscy potrafią to samo, wybierz ulubieńca.' : WY.PERKS[h.id]}</p>${build ? '' : `<p><b>Po złapaniu pioruna</b>${WY.POWERS[h.id]}</p>`}<div class="foot">${key(d.jump)} biorę ${key(d.dig)} rezygnuję</div></div></div>`;
    if (!build) return '<div></div>';
    const i = WY.PALETTE.indexOf(p.mat), at = (o) => WY.PALETTE[(i + o + WY.PALETTE.length) % WY.PALETTE.length], b = WY.BLOCKS[p.mat], short3 = { boom: 'rozbij i uciekaj', cloud: '', spring: 'wybija w górę', ice: 'ślizga', ember: 'parzy w łapy', water: 'nalej i pływaj', note: 'wejdź i graj', rocket: 'rozbij i patrz' }[b.id];
    return `<div class="slot bar" ${css}><div class="in"><div class="belt">${key(d.prev)}<div>${[-2, -1, 0, 1, 2].map((o) => `<img src="${icon[at(o)]}" class="${o === 0 ? 'now' : Math.abs(o) === 2 ? 'far' : ''}" alt="">`).join('')}</div>${key(d.next)}</div><div class="label"><b>${b.name}</b>${short3 ? `<span>${short3}</span>` : ''}</div></div></div>`;
  }

  function climberHtml(p) {
    const d = SZ.DEVICES[p.dev], h = p.hero;
    return `<div class="climber s${p.slot}" style="--p:${COLORS[p.slot]};--c:${h.dark}"><div class="art" style="background-image:url(${art(h)})"><b>${p.slot + 1}</b></div><div class="name">${short(h)}</div>
      <div class="stock${p.blocks ? '' : ' none'}"><img src="${icon[p.mat]}" alt="">${p.blocks}</div><div class="legend">${key(d.jump)}<span>skok</span>${key(d.build)}<span>buduj</span>${key(d.dig)}<span>kop</span></div></div>`;
  }

  // Karta z prośbą zwierzaka i rząd portretów: kto już mieszka na wyspie.
  const heroOf = (id) => HEROES.find((h) => h.id === id);
  function askHtml() {
    const Z = S.zoo, a = WY.askNow(S), n = Object.keys(Z.home).length, all = n === HEROES.length;
    const faces = `<div class="faces"><span>Mieszkańcy <b>${n}</b> z ${HEROES.length}</span><div>${HEROES.map((h) => `<i class="${Z.home[h.id] ? 'on' : ''}" style="background-image:url(${SZ.HERO_IMAGES[h.id]})"></i>`).join('')}</div></div>`;
    if (!a) return `<div class="card quiet"><p>${all ? 'Wszyscy już tu mieszkają! Budujcie dalej, co tylko chcecie.' : n ? 'Budujcie, co chcecie. Niedługo przypłynie ktoś nowy.' : 'Rozejrzyjcie się. Zaraz ktoś do Was przypłynie.'}</p></div>${faces}`;
    const h = heroOf(a.id);
    return `<div class="card" style="--c:${h.dark}"><div class="top"><div class="art" style="background-image:url(${art(h)})"></div><div><small>${short(h)} prosi</small><div class="name">${a.title}</div></div></div><p>${a.text}</p>
      <div class="pips">${Array.from({ length: a.need }, (_, i) => `<i class="${i < Z.have ? 'on' : ''}"></i>`).join('')}</div><div class="with"><span>Przyda się</span>${a.blocks.map((b) => `<img src="${icon[ID[b]]}" alt="${WY.BLOCKS[ID[b]].name}" title="${WY.BLOCKS[ID[b]].name}">`).join('')}<button data-do="skip">${key('1')} inna</button></div></div>${faces}`;
  }
  function news(e) {
    const h = heroOf(e.id);
    $('news').innerHTML = `<img src="${SZ.HERO_IMAGES[h.id]}" alt=""><div><div class="name">${short(h)} zostaje na wyspie!</div><p>${e.all ? 'To już cała jedenastka. Zbudowaliście dom dla wszystkich!' : 'Zbudowaliście to razem. Brawo!'}</p></div>`;
    $('news').hidden = false; newsIn = e.all ? 10 : 5;
  }

  function hud() {
    const build = S.mode === 'build', picking = S.players.some((p) => p.state === 'pick');
    put('seats3d', [0, 1, 2, 3].map(slotHtml).join(''));
    put('sides', build ? '' : S.players.filter((p) => p.state !== 'pick').map(climberHtml).join(''));
    let text = '';
    if (!S.players.length) text = build ? 'Każdy dołącza swoim klawiszem skoku' : 'Kto się wspina? Dołączcie klawiszem skoku';
    else if (!build && !S.running) text = picking ? 'Wybierzcie bohaterów' : '';
    $('status').hidden = !text; if (text) put('status', text);
    $('goal').hidden = $('track').hidden = build || !S.running;
    $('ask').hidden = !build || !S.players.some((p) => p.state === 'play'); if (!$('ask').hidden) put('ask', askHtml());
    if (!build && S.running) {
      const last = S.players.filter((p) => !p.up), up = last.length < S.players.length, full = 3 + S.players.length;
      put('goal', `<div class="hearts">${Array.from({ length: Math.max(full, S.hearts) }, (_, i) => HEART(i < S.hearts)).join('')}</div><span>${!last.length ? 'Wszyscy na górze!' : up ? `Na szczyt idzie jeszcze ${last.map((p) => short(p.hero)).join(' i ')}` : `Do pucharu jeszcze ${Math.max(0, Math.ceil(WY.SUMMIT - Math.max(...S.players.map((p) => p.y))))}`}</span>`);
      const at = (y) => Math.max(0, Math.min(1, y / WY.SUMMIT)); document.querySelector('#track .sea').style.transform = `scaleY(${at(S.water).toFixed(3)})`;
      const dots = document.querySelector('#track .dots'); if (dots.children.length !== S.players.length) dots.innerHTML = S.players.map((p) => `<i style="--p:${COLORS[p.slot]}">${p.slot + 1}</i>`).join('');
      S.players.forEach((p, i) => { dots.children[i].style.transform = `translateY(${-at(p.y) * 732}px)`; });
    }
  }
  function floatText(e) {
    const [x, y] = view.project(e.p.x, e.p.y + 1.7, e.p.z), el = document.createElement('span');
    el.textContent = e.text; el.style.cssText = `left:${Math.max(150, Math.min(1450, x))}px;top:${Math.max(60, y)}px;--p:${COLORS[e.p.slot]}`;
    $('floats').append(el); setTimeout(() => el.remove(), 1500);
  }

  // ---------------------------------------------------------------- pętla

  // Kierunki z klawiatury są względem ekranu, a kamera w trybie budowania się obraca.
  function aim(i) {
    i.side = i.dir === 1 ? 1 : i.dir === 3 ? -1 : 0;
    for (let n = 0; n < view.quarter; n++) i.move = [i.move[1], -i.move[0]];
    if (i.dir >= 0) i.dir = (i.dir - view.quarter + 4) % 4;
    return i;
  }

  function gather(p, dt) {
    if (S.demo) return;
    const i = aim(SZ.input.read(p.dev));
    if (p.state !== 'play') { p.input = { move: [0, 0], dir: -1, hold: {} }; return; }
    if (S.mode === 'build') {
      const d = (i.hold.next ? 1 : 0) - (i.hold.prev ? 1 : 0); p.roll = d ? (p.roll || 0) + dt : 0;
      if (p.roll > 0.4) { p.roll -= 0.09; cycleBlock(p, d); }
    } else if (!S.running || S.over) { i.build = i.dig = false; i.hold = {}; if (S.over) { i.move = [0, 0]; i.jump = false; } } // budujemy dopiero po starcie
    p.input = i;
  }

  function startCount(dt) {
    if (S.mode !== 'climb' || S.running) return;
    const ok = S.players.length && S.players.every((p) => p.state === 'play');
    if (!ok) { count = 0; lastCount = ''; $('banner').hidden = true; return; }
    if (!count) count = 4;
    count -= dt; const c = count > 0 ? String(Math.ceil(count)) : 'Start!';
    if (c === lastCount || c === '4') return;
    lastCount = c; $('banner').hidden = false; $('banner').innerHTML = `<div><span style="display:block;text-align:center">${c}</span>${c === 'Start!' ? '' : '<small>Wszyscy razem na górę!</small>'}</div>`; SZ.sound.play(c === 'Start!' ? 'go' : 'tick');
    if (c === 'Start!') { S.running = true; drawTools(); setTimeout(() => { $('banner').hidden = true; }, 650); }
  }

  const EDITS = new Set(['place', 'dig', 'boom', 'rocket', 'visit', 'moved']);
  function tick(dt, real) {
    if (screen === 'play') startCount(dt);
    for (const p of S.players) gather(p, dt);
    acc = Math.min(acc + dt, 0.12);
    while (acc >= STEP) { acc -= STEP; if (S.demo) S.players.forEach(demoThink); WY.updateSim(S, STEP); }
    for (const e of S.ev) {
      if (!S.demo && !(e.p && e.p.npc)) { SZ.sound.play(e.t, e); if (e.t === 'text' || e.t === 'power') floatText(e); if (e.t === 'moved') news(e); }
      if (S.mode === 'build' && !S.demo && EDITS.has(e.t)) touched();
    }
    view.draw(S, dt, real); S.ev.length = 0;
    if (dirty && (saveIn -= dt) <= 0) saveIsland();
    if (screen === 'play') hud();
    if (newsIn > 0 && (newsIn -= dt) <= 0) $('news').hidden = true;
    if (S.over && screen === 'play') { endIn += dt; if (endIn > (S.won ? 3 : 2)) endClimb(); }
  }

  function press({ dev, what }) {
    SZ.sound.start();
    if (screen === 'title') {
      if (what === 1 || what === 3) { mode = mode === 'build' ? 'climb' : 'build'; drawModes(); SZ.sound.play('move'); } else if (['jump', 'build', 'start'].includes(what)) choose(mode, dev);
    } else if (screen === 'result') { if ((what === 'jump' || what === 'start') && resultReady()) ACTIONS.again(); } else if (inGame() && !loading) {
      if (what === 'start') { if (paused) ACTIONS.resume(); else pause(); return; }
      if (paused) return;
      const p = S.players.find((q) => q.dev === dev);
      if (!p) { if ((what === 'jump' || what === 'build') && (S.mode === 'build' || !S.running)) { seat(dev); SZ.input.clear(); } } else if (p.state === 'pick') pickPress(p, what);
      else if (S.mode === 'build' && (what === 'prev' || what === 'next')) cycleBlock(p, what === 'next' ? 1 : -1);
    }
  }
  async function choose(m, dev) {
    if (loading || choice) return;
    choice = m; mode = m; drawModes(); const b = document.querySelector(`[data-mode=${m}] .go`), was = b.textContent; b.textContent = m === 'build' ? 'Wczytuję wyspę...' : 'Już...';
    SZ.sound.play('ok'); await play(m, dev ? [{ dev }] : []); b.textContent = was; choice = null;
  }

  let before = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const real = (t - before) / 1000 || 0, dt = Math.min(0.1, real); before = t;
    for (const p of SZ.input.poll()) press(p);
    if (S && !paused && screen !== 'result') tick(dt, real);
  }

  // ---------------------------------------------------------------- mysz i klawisze menu

  document.addEventListener('click', (e) => {
    SZ.sound.start();
    const b = e.target.closest('button'); if (!b) return;
    b.blur();
    if (b.dataset.mode) choose(b.dataset.mode);
    else if (b.dataset.island) { const c = crew(true), n = +b.dataset.island; if (n !== slot && !loading) openIsland(n, c).then(() => { S.players.forEach((p) => WY.confirmPlayer(S, p)); ACTIONS.resume(); drawTools(); }); } else if (b.dataset.do) ACTIONS[b.dataset.do]();
    else if (b.id === 'sound') toggleSound();
    else if (b.id === 'full') { const on = document.fullscreenElement; (on ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); }
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    SZ.sound.start();
    if (e.code === 'Backspace' && !paused) { e.preventDefault(); ACTIONS.undo(); }
    if (e.repeat) return;
    if (e.code === 'Escape') { if (paused) ACTIONS.resume(); else pause(); }
    if (e.code === 'KeyM') toggleSound();
    if (!paused && e.code === 'KeyC') ACTIONS.turn();
    if (!paused && e.code === 'KeyN') ACTIONS.night();
    if (!paused && e.code === 'Digit1' && S) ACTIONS[S.mode === 'build' ? 'skip' : 'level']();
  });
  $('modes').addEventListener('focusin', (e) => { const b = e.target.closest('button'); if (b) { mode = b.dataset.mode; drawModes(); } });
  addEventListener('blur', () => { pause(); saveIsland(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); saveIsland(); } });
  addEventListener('pagehide', saveIsland);

  function toggleSound() { muted = !muted; SZ.sound.muted = muted; prefs(); drawSound(); }
  function drawSound() { $('sound').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/>${muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`; }

  // ---------------------------------------------------------------- start

  if (self === top) $('other').hidden = false; // w ramce artefaktu druga gra ma osobny adres
  SZ.sound.muted = muted; drawSound(); drawModes(); show('title'); fit();
  const fonts = document.fonts ? Promise.all(['20px Bungee', '700 16px Rubik'].map((f) => document.fonts.load(f, 'Ażź'))).catch(() => {}) : 0;
  Promise.resolve(fonts).then(() => {
    try { view = WY.createView($('arena')); } catch (e) { $('modes').outerHTML = '<p class="note" style="bottom:200px;font-size:24px">Ta przeglądarka nie potrafi wyświetlić grafiki 3D. Spróbuj w aktualnym Chromie, Edge albo Firefoxie.</p>'; console.warn(e); return; }
    view.ready.then(() => { fit(); demo(); WY.store.load('rekord-ekipy').then((r) => { if (r && r.time > 0) record = record && record.time < r.time ? record : r; }); requestAnimationFrame(frame); });
  });

  // Podgląd stanu dla testów w przeglądarce.
  WY.debug = { get S() { return S; }, get screen() { return screen; }, get view() { return view; }, play, actions: ACTIONS };
}
