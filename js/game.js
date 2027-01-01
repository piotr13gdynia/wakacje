// Ekrany, wybór bohaterów, przebieg meczu i główna pętla.
globalThis.SZ = globalThis.SZ || {};

{
  const $ = (id) => document.getElementById(id);
  const HEROES = SZ.HEROES, RANDOM = HEROES.length, COLS = 6, CELLS = HEROES.length + 1, WINS = 3, STEP = 1 / 60;
  const COLORS = SZ.PLAYER_COLORS;
  const art = (h) => `assets/cards/${h.id}.webp`;
  const pic = (h) => `assets/heroes/${h.id}.webp`;
  const STAR = (on) => `<svg viewBox="-12 -12 24 24"><path fill="${on ? '#F2A900' : '#DCC9A6'}" d="M0-11 3.2-3.9 11-3.2 5 2 6.9 9.6 0 5.5-6.9 9.6-5 2-11-3.2-3.2-3.9z"/></svg>`;
  const BOLT = (on) => `<svg viewBox="-12 -12 24 24"><circle r="11.5" fill="${on ? '#2C205E' : '#D9C6A2'}"/><path fill="${on ? '#FFD23E' : '#F2E0C0'}" d="M1.500-8-5 1h4.500L-2 8 5-1.500H.5z"/></svg>`;
  const HEART = (k) => `<svg viewBox="0 0 24 22"><path id="" fill="#DCC9A6" d="M12 21 2.600 11.500A6 6 0 0 1 12 4a6 6 0 0 1 9.400 7.500z"/>${k ? `<path fill="#E0293F" d="${k === 2 ? 'M12 21 2.600 11.500A6 6 0 0 1 12 4a6 6 0 0 1 9.400 7.500z' : 'M12 21 2.600 11.500A6 6 0 0 1 12 4z'}"/>` : ''}</svg>`.replace(' id=""', '');
  const key = (k) => `<kbd${String(k).length > 1 ? ' class="long"' : ''}>${k}</kbd>`;
  const esc = (d) => SZ.DEVICES[d];

  const OPTIONS = [
    { id: 'map', label: 'Plansza', values: [...SZ.MAPS.map((m) => [m.id, m.name]), ['any', 'Losowa']] },
    { id: 'bots', label: 'Komputery', values: [[0, '0'], [1, '1'], [2, '2'], [3, '3']] },
    { id: 'level', label: 'Poziom', values: [['calm', 'Spokojny'], ['fierce', 'Bojowy']] },
    { id: 'mode', label: 'Tryb', values: [['normal', 'Zwykły'], ['card', 'Kartowy']] },
  ];
  const opt = { map: 'any', bots: 1, level: 'calm', mode: 'normal' };
  let muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem('superzoo') || '{}');
    for (const o of OPTIONS) if (o.values.some(([v]) => v === saved[o.id])) opt[o.id] = saved[o.id];
    muted = !!saved.muted;
  } catch { /* bez zapisu też się gra */ }
  const save = () => { try { localStorage.setItem('superzoo', JSON.stringify({ ...opt, muted })); } catch { /* trudno */ } };

  const images = {};
  let screen = 'title', G = null, renderer = null, match = null, count = 0, lastCount = '', paused = false, launch = 0, resultAt = 0, acc = 0, sig = '';
  const seats = [null, null, null, null]; // { dev, at, ready }

  // ---------------------------------------------------------------- skala sceny

  function fit() {
    const k = Math.min(innerWidth / 1600, innerHeight / 900);
    $('stage').style.transform = `scale(${k}) translate(-50%, -50%)`;
    if (renderer) renderer.resize(Math.min(2.5, Math.max(0.5, k * (devicePixelRatio || 1))));
  }
  addEventListener('resize', fit);

  function show(name) {
    screen = name;
    for (const s of ['title', 'lobby', 'result']) $(s).hidden = s !== name;
    $('hud').hidden = !['play', 'result'].includes(name);
    $('arena').style.visibility = $('hud').hidden ? 'hidden' : 'visible';
    if (name !== 'play') $('banner').hidden = true;
  }

  // ---------------------------------------------------------------- okładka

  // x środka, dół, szerokość
  const PARADE = { slon: [1225, 728, 350], trampolina: [805, 728, 310], sauros: [1010, 560, 235], skunksik: [320, 738, 275], grzmot: [560, 628, 350], laser: [1440, 505, 270], zebacz: [1345, 795, 390], kletron: [1010, 785, 250], ultrakolec: [130, 790, 235], potykacz: [400, 792, 300], slizgacz: [700, 792, 330] };
  $('parade').innerHTML = Object.entries(PARADE).map(([id, [x, y, w]], i) => `<img src="${pic({ id })}" alt="" style="left:${x - w / 2}px;bottom:${900 - y}px;width:${w}px;animation-delay:${-i * 0.37}s">`).join('');

  // ---------------------------------------------------------------- wybór bohaterów

  const humans = () => seats.filter(Boolean).length;
  const botSeats = () => {
    const freeSeats = [3, 2, 1, 0].filter((i) => !seats[i]);
    return new Set(freeSeats.slice(0, Math.min(opt.bots, 4 - humans())));
  };
  const takenBy = (at) => (at === RANDOM ? -1 : seats.findIndex((s) => s && s.ready && s.at === at));

  function drawOptions() {
    $('options').innerHTML = OPTIONS.map((o, i) => `<button data-opt="${i}">${key(i + 1)}<span>${o.label}: <b>${o.values.find(([v]) => v === opt[o.id])[1]}</b></span></button>`).join('');
  }
  function cycle(i) {
    const o = OPTIONS[i], n = o.values.findIndex(([v]) => v === opt[o.id]);
    opt[o.id] = o.values[(n + 1) % o.values.length][0];
    save(); drawOptions(); drawLobby(); SZ.sound.play('move');
  }

  const DICE = '<svg viewBox="0 0 48 48"><path d="M10 4h28a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6zm4 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm20 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM24 20a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM14 30a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm20 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill-rule="evenodd"/></svg>';
  $('grid').innerHTML = [...HEROES, null].map((h, i) => `<div class="tile" data-at="${i}" style="--c:${h ? h.dark : '#6b3fc9'}"><div class="art ${h ? '' : 'dice'}" ${h ? `style="background-image:url(${art(h)})"` : ''}>${h ? '' : DICE}</div><div class="name">${h ? SZ.shortName(h) : 'Los'}</div></div>`).join('');

  function drawLobby() {
    document.querySelectorAll('.tile').forEach((el, at) => {
      const here = seats.map((s, n) => (s && s.at === at ? n : -1)).filter((n) => n >= 0);
      el.className = `tile${here.length ? ' on' : ''}${takenBy(at) >= 0 ? ' taken' : ''}`;
      el.querySelectorAll('i').forEach((i) => i.remove());
      el.insertAdjacentHTML('beforeend', here.map((n, k) => `<i class="n${k}" style="--p:${COLORS[n]};--x:${8 + n * 44 - k * 6}px;--y:${-14 - k * 6}px"><b>${n + 1}</b></i>`).join(''));
    });
    const bots = botSeats();
    $('seats').innerHTML = seats.map((s, n) => {
      const head = (right) => `<header>Gracz ${n + 1}<span>${right}</span></header>`;
      if (!s) {
        const d = SZ.DEVICES[['k1', 'k2', 'k3', 'g0'][n]];
        const bot = bots.has(n) ? 'Na razie gra komputer' : 'Wolne miejsce';
        const keys = d.move
          ? `<div class="keys"><div class="cross">${d.move.map(key).join('')}</div><div class="acts"><div>${key(d.a)} ładunek</div><div>${key(d.b)} atak specjalny</div></div></div><p>Naciśnij ${key(d.a)}, żeby dołączyć.</p>${d.alt ? `<p class="hint">${d.alt}</p>` : ''}`
          : `<p>Podłącz pada i naciśnij ${key('A')}, żeby dołączyć.</p><p class="hint">Pad może też zastąpić klawiaturę każdemu z graczy. Im mniej osób na jednej klawiaturze, tym rzadziej gubi ona klawisze.</p>`;
        return `<div class="seat" style="--p:${COLORS[n]}">${head(bot)}<div class="in">${keys}</div></div>`;
      }
      const d = esc(s.dev), h = HEROES[s.at];
      const who = h
        ? `<div class="who"><img src="${pic(h)}" alt=""><div><div class="name">${h.name}</div><small>${h.species}</small></div></div>
           <p><b>${h.charge.name} ${key(d.a)}</b>${h.charge.text}</p><p><b>${h.special.name} ${key(d.b)}</b>${h.special.text}</p><p><b>${h.power.name}</b>${h.power.text}</p>`
        : '<div class="who"><div class="name">Niespodzianka</div></div><p>Bohatera wylosuje komputer. W każdej rundzie będzie ten sam.</p>';
      const foot = s.ready ? 'Gotowy!' : takenBy(s.at) >= 0 ? 'Zajęty, wybierz innego' : `${key(d.a)} biorę ${key(d.b)} rezygnuję`;
      return `<div class="seat joined${s.ready ? ' ready' : ''}" style="--p:${COLORS[n]}">${head(d.label)}<div class="in">${who}<div class="foot">${foot}</div></div></div>`;
    }).join('');
    drawStatus();
  }

  function drawStatus() {
    const n = humans(), all = n && seats.every((s) => !s || s.ready), enough = n + botSeats().size >= 2;
    $('status').textContent = !n ? 'Każdy gracz naciska swój pierwszy przycisk, żeby dołączyć'
      : !enough ? 'Potrzebny jest jeszcze jeden gracz albo komputer'
        : all ? 'Zaczynamy!' : 'Wybierzcie bohaterów i potwierdźcie';
    launch = all && enough ? launch || 1.1 : 0;
  }

  function lobbyPress({ dev, what }) {
    let n = seats.findIndex((s) => s && s.dev === dev);
    if (n < 0) {
      if (what !== 'a') return;
      const want = { k1: 0, k2: 1, k3: 2 }[dev] ?? 3;
      n = !seats[want] ? want : [3, 2, 1, 0].find((i) => !seats[i]);
      if (n === undefined) return;
      let at = [0, 5, 10, 6][n];
      while (seats.some((s) => s && s.at === at)) at = (at + 1) % CELLS;
      seats[n] = { dev, at, ready: false };
      SZ.sound.play('ok'); drawLobby(); return;
    }
    const s = seats[n];
    if (what === 'b') {
      if (s.ready) s.ready = false; else seats[n] = null;
      SZ.sound.play('back');
    } else if (what === 'a') {
      if (s.ready) return;
      if (takenBy(s.at) >= 0) { SZ.sound.play('empty'); return; }
      s.ready = true; SZ.sound.play('ok');
    } else if (typeof what === 'number' && !s.ready) {
      const x = s.at % COLS, y = (s.at / COLS) | 0;
      if (what === 1) s.at = y * COLS + ((x + 1) % COLS);
      if (what === 3) s.at = y * COLS + ((x + COLS - 1) % COLS);
      if (what === 0 || what === 2) s.at = (1 - y) * COLS + x;
      SZ.sound.play('move');
    }
    drawLobby();
  }

  // ---------------------------------------------------------------- mecz

  function startMatch() {
    const used = new Set(seats.filter((s) => s && s.at !== RANDOM).map((s) => s.at));
    const draw = () => { const left = HEROES.map((_, i) => i).filter((i) => !used.has(i)), i = left[Math.floor(Math.random() * left.length)]; used.add(i); return HEROES[i].id; };
    const bots = botSeats(), who = [];
    seats.forEach((s, slot) => {
      if (s) who.push({ slot, dev: s.dev, hero: s.at === RANDOM ? draw() : HEROES[s.at].id, wins: 0 });
      else if (bots.has(slot)) who.push({ slot, bot: opt.level, hero: draw(), wins: 0 });
    });
    match = { who, map: Math.floor(Math.random() * SZ.MAPS.length), round: 0 };
    startRound();
  }

  function startRound(again) {
    if (!again) { match.round++; if (opt.map === 'any') match.map = (match.map + 1) % SZ.MAPS.length; }
    const map = opt.map === 'any' ? SZ.MAPS[match.map] : SZ.MAPS.find((m) => m.id === opt.map);
    G = SZ.createGame({ map, fighters: match.who, cardMode: opt.mode === 'card', seed: Math.floor(Math.random() * 1e9) });
    G.fighters.forEach((f, i) => { f.dev = match.who[i].dev; });
    count = 3.2; lastCount = ''; acc = 0; sig = ''; paused = false; $('pause').hidden = true;
    renderer.reset(G); SZ.input.clear(); buildPanels(); show('play');
  }

  function endRound() {
    const w = G.winner && match.who[G.winner.n];
    if (w) w.wins++;
    const last = w && w.wins >= WINS, h = w && SZ.heroById[w.hero];
    const score = `<div class="score">${match.who.map((p) => `<div style="--p:${COLORS[p.slot]}"><span>${p.bot ? 'Komputer' : 'Gracz ' + (p.slot + 1)}</span><span class="name">${SZ.shortName(SZ.heroById[p.hero])}</span><span>${Array.from({ length: WINS }, (_, i) => STAR(i < p.wins)).join('')}</span></div>`).join('')}</div>`;
    $('result').innerHTML = `${last ? '<div class="rays"></div>' : ''}<div class="win" style="--p:${w ? COLORS[w.slot] : '#fff'}">
      ${w ? `<img class="hero" src="${pic(h)}" alt=""><h2>${last ? 'Mistrz areny: ' : ''}<em>${h.name}</em>${last ? '' : ' wygrywa!'}</h2>` : '<h2>Remis!</h2><p>Burza zabrała wszystkich naraz.</p>'}
      ${score}<div class="row">${last ? '<button class="big" data-do="rematch">Rewanż</button><button data-do="lobby">Zmień bohaterów</button>' : `<button class="big" data-do="next">Runda ${match.round + 1}</button>`}</div></div>`;
    resultAt = performance.now(); match.done = last;
    show('result'); SZ.sound.play(last ? 'fanfare' : 'over');
  }

  // Chwila przerwy, żeby nikt nie przeskoczył wyniku, bo akurat wciskał klawisz ataku.
  const resultReady = () => performance.now() - resultAt > (match.done ? 2200 : 1200);

  const ACTIONS = {
    resume() { paused = false; $('pause').hidden = true; SZ.input.clear(); },
    restart() { startRound(true); },
    lobby() { paused = false; $('pause').hidden = true; seats.forEach((s) => { if (s) s.ready = false; }); show('lobby'); drawOptions(); drawLobby(); },
    next() { startRound(); },
    rematch() { match.who.forEach((p) => { p.wins = 0; }); match.round = 0; startRound(); },
  };
  const pause = () => { if (screen === 'play' && !paused && G && !G.over) { paused = true; $('pause').hidden = false; } };

  // ---------------------------------------------------------------- panele graczy

  const ICONS = {};
  function itemIcon(kind) {
    if (!ICONS[kind]) { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); g.translate(24, 24); g.scale(1.3, 1.3); SZ.drawItem(g, kind); ICONS[kind] = c.toDataURL(); }
    return `<img src="${ICONS[kind]}" width="20" height="20" alt="">`;
  }
  function buildPanels() {
    $('panels').innerHTML = G.fighters.map((f, i) => `<div class="panel s${f.slot}" style="--p:${COLORS[f.slot]};--c:${f.hero.dark}"><div class="art" style="background-image:url(${art(f.hero)})"><b>${f.bot ? 'Komp.' : f.slot + 1}</b></div><div class="name">${SZ.shortName(f.hero)}</div><div class="life"></div><div class="energy"></div><div class="stats"></div><div class="wins">${Array.from({ length: WINS }, (_, k) => STAR(k < match.who[i].wins)).join('')}</div></div>`).join('');
  }
  function updateHud() {
    const now = G.fighters.map((f) => [f.hp, f.energy, f.range, f.maxCharges, f.speedUps, f.alive, f.echoUsed, !!G.lastSpecial && G.lastSpecialBy !== f].join()).join('|');
    if (now !== sig) {
      sig = now;
      document.querySelectorAll('.panel').forEach((el, i) => {
        const f = G.fighters[i], d = f.dev && SZ.DEVICES[f.dev], full = f.energy >= SZ.RULES.maxEnergy;
        const echo = f.hero.id === 'sauros' && !f.echoUsed && G.lastSpecial && G.lastSpecialBy !== f && !full;
        el.classList.toggle('out', !f.alive);
        el.querySelector('.life').innerHTML = G.cardMode
          ? `<div class="hp"><i style="transform:scaleX(${Math.max(0, f.hp / f.maxHp)})"></i><b>${Math.max(0, f.hp).toLocaleString('pl-PL')}</b></div>`
          : `<div class="hearts ${f.maxHp > 12 ? 'seven' : f.maxHp > 10 ? 'six' : ''}">${Array.from({ length: f.maxHp / 2 }, (_, k) => HEART(Math.max(0, Math.min(2, f.hp - k * 2)))).join('')}</div>`;
        const en = el.querySelector('.energy');
        en.className = `energy${f.alive && (full || echo) ? ' full' : ''}`;
        en.innerHTML = !f.alive && d ? `${key(d.a)}<small>kałuża</small>` : [0, 1, 2].map((k) => BOLT(k < f.energy)).join('') + (d && (full || echo) ? key(d.b) : '');
        el.querySelector('.stats').innerHTML = [['range', f.range], ['charge', f.maxCharges], ['speed', f.speedUps]].map(([k, v]) => `<span>${itemIcon(k)}${v}</span>`).join('');
      });
    }
    const left = Math.max(0, Math.ceil(SZ.RULES.roundTime - G.time)), text = left ? `${(left / 60) | 0}:${String(left % 60).padStart(2, '0')}` : 'Burza!';
    if ($('clock').textContent !== text) { $('clock').textContent = text; $('clock').className = left <= 15 ? 'low' : ''; }
  }

  // ---------------------------------------------------------------- pętla

  function playFrame(dt) {
    if (count > 0) {
      count -= dt;
      const c = count > 0.2 ? String(Math.ceil(count - 0.2)) : 'Start!';
      if (c !== lastCount) {
        lastCount = c; $('banner').hidden = false;
        $('banner').innerHTML = `<div><span style="display:block;text-align:center">${c}</span>${c === 'Start!' ? '' : `<small>${G.map.name}. ${G.map.hint}</small>`}</div>`;
        SZ.sound.play(c === 'Start!' ? 'go' : 'tick');
        if (c === 'Start!') { count = 0; setTimeout(() => { if (count <= 0) $('banner').hidden = true; }, 650); }
      }
      for (const f of G.fighters) if (f.dev) SZ.input.read(f.dev);
    } else {
      // Gdy zostały same komputery, runda przyspiesza, żeby nikt się nie nudził.
      const rush = !G.over && match.who.some((p) => p.dev) && !G.fighters.some((f) => f.alive && f.dev) ? 2.5 : 1;
      acc = Math.min(acc + dt * rush, 0.15);
      let first = true;
      while (acc >= STEP) {
        acc -= STEP;
        for (const f of G.fighters) {
          if (f.bot) SZ.botThink(G, f, STEP);
          else { const i = first ? SZ.input.read(f.dev) : { dir: f.input.dir, a: false, b: false }; f.input = i; }
        }
        first = false;
        SZ.updateGame(G, STEP);
      }
    }
    for (const e of G.ev) SZ.sound.play(e.t, e);
    renderer.draw(G, dt);
    G.ev.length = 0;
    updateHud();
    if (G.ended) endRound();
  }

  function onPress(p) {
    SZ.sound.start();
    if (screen === 'title') { if (p.what === 'a' || p.what === 'start') { ACTIONS.lobby(); lobbyPress({ dev: p.dev, what: 'a' }); } }
    else if (screen === 'lobby') lobbyPress(p);
    else if (screen === 'play') { if (p.what === 'start') (paused ? ACTIONS.resume : pause)(); else if (paused && p.what === 'a') ACTIONS.resume(); }
    else if (screen === 'result' && p.what === 'a' && resultReady()) ACTIONS[match.done ? 'rematch' : 'next']();
  }

  let before = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - before) / 1000 || 0); before = t;
    for (const p of SZ.input.poll()) onPress(p);
    if (screen === 'lobby' && launch) { launch -= dt; if (launch <= 0) { launch = 0; startMatch(); } }
    if (screen === 'play' && !paused) playFrame(dt);
  }

  // ---------------------------------------------------------------- mysz i klawisze menu

  document.addEventListener('click', (e) => {
    SZ.sound.start();
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    if (b.dataset.do) ACTIONS[b.dataset.do]();
    else if (b.dataset.opt) cycle(+b.dataset.opt);
    else if (b.id === 'play') { ACTIONS.lobby(); SZ.sound.play('ok'); }
    else if (b.id === 'sound') toggleSound();
    else if (b.id === 'full') {
      const on = document.fullscreenElement;
      (on ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
    }
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    SZ.sound.start();
    if (e.code === 'Escape') { if (paused) ACTIONS.resume(); else pause(); }
    if (e.code === 'KeyM') toggleSound();
    if (screen === 'lobby' && /^Digit[1-4]$/.test(e.code)) cycle(+e.code[5] - 1);
    if (e.code === 'Space' || e.code === 'Enter') {
      if (e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      if (screen === 'title') ACTIONS.lobby();
      else if (screen === 'result' && resultReady()) ACTIONS[match.done ? 'rematch' : 'next']();
    }
  });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function toggleSound() { muted = !muted; SZ.sound.muted = muted; save(); drawSound(); }
  function drawSound() { $('sound').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/>${muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`; }

  // ---------------------------------------------------------------- start

  if (self === top) $('other').hidden = false; // w ramce artefaktu druga gra ma osobny adres
  SZ.sound.muted = muted; drawSound(); show('title'); fit();
  Promise.all([
    ...HEROES.map((h) => new Promise((ok) => { const im = new Image(); im.onload = im.onerror = ok; im.src = pic(h); images[h.id] = im; })),
    document.fonts ? Promise.all(['20px Bungee', '700 16px Rubik'].map((f) => document.fonts.load(f, 'Ażź'))).catch(() => {}) : 0,
  ]).then(() => { renderer = SZ.createRenderer($('arena'), images); fit(); requestAnimationFrame(frame); });

  // Podgląd stanu dla testów w przeglądarce.
  SZ.debug = { get game() { return G; }, get screen() { return screen; }, seats, opt };
}
