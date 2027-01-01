// Rysowanie areny na canvasie. Scena ma zawsze 1600 × 900 jednostek i skaluje się do okna.
globalThis.SZ = globalThis.SZ || {};

(() => {
  const { W, H, DX, DY, idx } = SZ;
  const T = 76, OX = 154, OY = 60, RISE = 14, TAU = Math.PI * 2;
  SZ.PLAYER_COLORS = ['#F0384F', '#2F8BF0', '#FFB300', '#E055C8'];
  const NAVY = '#1B1433';

  const EL = SZ.EL = {
    bolt: '#FFD23E', gas: '#A6E160', fire: '#FF7A1E', wind: '#BDEBFA', stone: '#C7B899', lava: '#FF5A20',
    water: '#5CC4F2', laser: '#FF2C54', leaf: '#8ED369', rock: '#9AA4AE', wave: '#4AA8E8',
  };
  const THEMES = {
    wybieg: { floor: ['#93CB6F', '#89C265'], deco: '#7AB457', wall: ['#D9C7A4', '#A48C66'], rim: ['#4D9048', '#356B34'], out: '#2C205E' },
    wulkan: { floor: ['#A06A5E', '#976156'], deco: '#85524A', wall: ['#4A2836', '#2A131C'], rim: ['#3A1E29', '#1F0D14'], out: '#2C205E' },
    zatoka: { floor: ['#F3DDA6', '#EDD498'], deco: '#DDBF7C', wall: ['#3F93C9', '#22618F'], rim: ['#2A74A5', '#174A6E'], out: '#2C205E' },
  };

  const hash = (x, y, n = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
  const blob = (c, x, y, r, r2 = r) => { c.beginPath(); c.ellipse(x, y, r, r2, 0, 0, TAU); c.fill(); };
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const line = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const leafShape = (c, l, w) => { c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -w, l, 0); c.quadraticCurveTo(0, w, -l, 0); c.fill(); };

  // Symbole żywiołów, takie jak w kółkach na kartach. s to promień.
  const ICON = {
    bolt: (c, s) => poly(c, [[s * 0.15, -s * 0.75], [-s * 0.5, s * 0.1], [-s * 0.05, s * 0.1], [-s * 0.2, s * 0.75], [s * 0.5, -s * 0.15], [s * 0.05, -s * 0.15]]),
    gas: (c, s) => { blob(c, -s * 0.32, s * 0.12, s * 0.3); blob(c, s * 0.3, s * 0.12, s * 0.28); blob(c, 0, -s * 0.15, s * 0.36); rr(c, -s * 0.6, s * 0.08, s * 1.2, s * 0.34, s * 0.17); },
    fire: (c, s) => { c.beginPath(); c.moveTo(0, -s * 0.8); c.bezierCurveTo(s * 0.15, -s * 0.25, s * 0.6, -s * 0.1, s * 0.5, s * 0.35); c.bezierCurveTo(s * 0.4, s * 0.8, -s * 0.4, s * 0.8, -s * 0.5, s * 0.35); c.bezierCurveTo(-s * 0.55, 0, -s * 0.1, -s * 0.1, 0, -s * 0.8); c.fill(); },
    wind: (c, s) => { c.save(); c.strokeStyle = c.fillStyle; c.lineWidth = s * 0.17; c.lineCap = 'round'; for (const [y, l] of [[-0.3, 0.35], [0.05, 0.55], [0.4, 0.2]]) { c.beginPath(); c.moveTo(-s * 0.65, s * y); c.lineTo(s * (l - 0.1), s * y); c.arc(s * (l - 0.1), s * (y - 0.16), s * 0.16, Math.PI / 2, -Math.PI, true); c.stroke(); } c.restore(); },
    stone: (c, s) => poly(c, [[-s * 0.5, s * 0.4], [-s * 0.6, -s * 0.05], [-s * 0.15, -s * 0.55], [s * 0.4, -s * 0.4], [s * 0.6, s * 0.1], [s * 0.3, s * 0.5]]),
    water: (c, s) => { c.beginPath(); c.moveTo(0, -s * 0.75); c.bezierCurveTo(s * 0.3, -s * 0.25, s * 0.5, 0, s * 0.48, s * 0.25); c.arc(0, s * 0.22, s * 0.48, 0, Math.PI); c.bezierCurveTo(-s * 0.5, 0, -s * 0.3, -s * 0.25, 0, -s * 0.75); c.fill(); },
    laser: (c, s) => { blob(c, 0, 0, s * 0.26); c.save(); c.strokeStyle = c.fillStyle; c.lineWidth = s * 0.15; c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; line(c, [[Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42], [Math.cos(a) * s * 0.66, Math.sin(a) * s * 0.66]]); } c.restore(); },
    leaf: (c, s) => { c.save(); c.rotate(-Math.PI / 4); leafShape(c, s * 0.75, s * 0.75); c.restore(); },
  };
  ICON.lava = ICON.fire; ICON.rock = ICON.stone; ICON.wave = ICON.water;
  SZ.icon = (c, el, s) => ICON[el](c, s);

  // Bonusy rysujemy na kremowym żetonie, żeby odcinały się od każdej planszy.
  const ITEM = {
    energy: (c) => { c.fillStyle = '#F2A900'; ICON.bolt(c, 21); },
    range: (c) => { c.fillStyle = '#E8384F'; for (let d = 0; d < 4; d++) { c.save(); c.rotate((d * Math.PI) / 2); poly(c, [[0, -17], [8, -7], [3, -7], [3, 0], [-3, 0], [-3, -7], [-8, -7]]); c.restore(); } },
    charge: (c) => { c.fillStyle = '#6B3FC9'; blob(c, 0, 0, 14); c.fillStyle = '#FFF4E2'; rr(c, -8, -2.5, 16, 5, 1); rr(c, -2.5, -8, 5, 16, 1); },
    speed: (c) => { c.fillStyle = '#2F8BF0'; blob(c, 0, 5, 9, 7.5); blob(c, -10, -3, 3.8, 5); blob(c, -3.6, -9, 3.8, 5.2); blob(c, 4, -9, 3.8, 5.2); blob(c, 10.5, -3, 3.8, 5); },
    heal: (c) => { c.fillStyle = '#E0293F'; blob(c, -5, 2, 9.5, 11); blob(c, 5, 2, 9.5, 11); c.fillStyle = '#3EA24C'; c.save(); c.translate(6, -12); c.rotate(-0.5); leafShape(c, 7, 7); c.restore(); c.fillStyle = '#6B492B'; rr(c, -1.5, -15, 3, 8, 1); },
    shield: (c) => { c.fillStyle = '#16A0A8'; c.beginPath(); c.moveTo(0, -15); c.quadraticCurveTo(8, -10, 13, -11); c.quadraticCurveTo(14, 8, 0, 16); c.quadraticCurveTo(-14, 8, -13, -11); c.quadraticCurveTo(-8, -10, 0, -15); c.fill(); c.fillStyle = '#BDF0EE'; rr(c, -2, -8, 4, 16, 1); },
  };
  SZ.drawItem = (c, kind) => ITEM[kind](c);

  SZ.createRenderer = function (canvas, images) {
    const ctx = canvas.getContext('2d');
    let scale = 1, stamps = {}, floorCanvas = null, theme = THEMES.wybieg, sprites = {};
    let parts = [], texts = [], views = [], shake = 0, clock = 0, flashBolt = 0;

    const sheet = (w, h, draw) => {
      const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
      const g = c.getContext('2d'); g.scale(scale, scale); draw(g); return { c, w, h };
    };
    const stamp = (s, x, y) => ctx.drawImage(s.c, x, y, s.w, s.h);

    // ------------------------------------------------------------ klocki

    function block(top, front, extra) {
      return sheet(T, T + RISE, (c) => {
        c.fillStyle = front; rr(c, 0, 10, T, T + RISE - 10, 12);
        c.fillStyle = top; rr(c, 0, 0, T, T, 12);
        if (extra) extra(c);
      });
    }

    function buildStamps(id) {
      const th = theme = THEMES[id];
      const wallDeco = {
        wybieg: (n) => (c) => { c.fillStyle = '#C7B38C'; rr(c, 9, 9, T - 18, T - 18, 8); c.fillStyle = '#D9C7A4'; c.save(); c.translate(T / 2, T / 2 + 2); c.rotate(n * 0.5 - 0.25); blob(c, 0, 6, 11, 9); blob(c, -13, -4, 4.5, 6); blob(c, -4.5, -11, 4.5, 6); blob(c, 5, -11, 4.5, 6); blob(c, 13.5, -4, 4.5, 6); c.restore(); },
        wulkan: (n) => (c) => { c.fillStyle = '#5A3444'; poly(c, [[14, 12], [40, 8], [34, 30], [16, 34]]); c.strokeStyle = '#FF791E'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; line(c, n ? [[12, 56], [30, 46], [40, 54], [62, 40]] : [[50, 10], [44, 28], [58, 38], [52, 64]]); c.strokeStyle = '#FFD23E'; c.lineWidth = 1.5; line(c, n ? [[14, 55], [30, 46], [40, 54], [60, 41]] : [[50, 12], [44, 28], [58, 38], [52, 62]]); },
        zatoka: (n) => (c) => { c.fillStyle = '#5FAEDD'; blob(c, 26, 26, 14, 10); c.fillStyle = n ? '#FF8E7A' : '#FFC06B'; for (const [x, y, r] of [[50, 48, 8], [40, 56, 6], [58, 36, 6]]) blob(c, x, y, r); c.fillStyle = '#2F7DB0'; blob(c, 20, 54, 6, 4); },
      }[id];
      const rim = {
        wybieg: (c) => { c.fillStyle = '#5CA356'; for (const [x, y, r] of [[18, 20, 12], [50, 16, 14], [34, 44, 15], [62, 52, 10], [12, 56, 9]]) blob(c, x, y, r); },
        wulkan: (c) => { c.fillStyle = '#4A2836'; poly(c, [[8, 60], [22, 18], [40, 52]]); poly(c, [[34, 64], [54, 24], [70, 62]]); },
        zatoka: (c) => { c.strokeStyle = '#65ADDD'; c.lineWidth = 4; c.lineCap = 'round'; for (const y of [22, 46]) { c.beginPath(); c.moveTo(10, y); c.bezierCurveTo(26, y - 12, 44, y + 12, 66, y); c.stroke(); } },
      }[id];
      const planks = ({
        wybieg: ['#E0A04A', '#B87A2C', '#F2BC6A'], wulkan: ['#C97A4A', '#8F4F2C', '#E09A68'], zatoka: ['#E8B36A', '#B98340', '#F7CD90'],
      })[id];
      stamps = {
        wall: [0, 1].map((n) => block(th.wall[0], th.wall[1], wallDeco(n))),
        rim: block(th.rim[0], th.rim[1], rim),
        crate: sheet(T, T + RISE, (c) => {
          c.fillStyle = planks[1]; rr(c, 4, 14, T - 8, T + RISE - 17, 9);
          c.fillStyle = planks[0]; rr(c, 4, 6, T - 8, T - 8, 9);
          c.fillStyle = planks[2]; rr(c, 4, 6, T - 8, 12, 6); rr(c, 4, T - 14, T - 8, 12, 6); rr(c, 4, 6, 12, T - 8, 6); rr(c, T - 16, 6, 12, T - 8, 6);
          c.fillStyle = planks[1]; c.save(); c.translate(T / 2, T / 2 + 2); blob(c, 0, 5, 9, 7.5); blob(c, -11, -3, 3.8, 5); blob(c, -4, -9, 3.8, 5); blob(c, 4, -9, 3.8, 5); blob(c, 11, -3, 3.8, 5); c.restore();
        }),
        rock: sheet(T, T + RISE, (c) => {
          c.fillStyle = '#5D666F'; poly(c, [[4, 84], [8, 40], [26, 14], [54, 12], [70, 40], [73, 84], [58, 93], [18, 93]]);
          c.fillStyle = '#8A949E'; poly(c, [[8, 44], [26, 14], [54, 12], [70, 42], [56, 66], [22, 68]]);
          c.fillStyle = '#A9B3BD'; poly(c, [[22, 40], [30, 20], [48, 18], [44, 38]]);
        }),
        bush: sheet(T + 12, T + 12, (c) => {
          c.fillStyle = '#3E7D3C'; for (const [x, y, r] of [[22, 56, 20], [64, 56, 20], [44, 50, 26]]) blob(c, x, y, r);
          c.fillStyle = '#4D9048'; for (const [x, y, r] of [[24, 42, 18], [62, 44, 17], [44, 32, 22]]) blob(c, x, y, r);
          c.fillStyle = '#62AC58'; for (const [x, y, r] of [[36, 24, 10], [56, 34, 8], [20, 38, 7]]) blob(c, x, y, r);
        }),
      };
    }

    function buildFloor(G) {
      floorCanvas = sheet(W * T, H * T, (c) => {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          c.fillStyle = theme.floor[(x + y) % 2]; c.fillRect(x * T, y * T, T + 0.5, T + 0.5);
          const i = idx(x, y), px = x * T, py = y * T;
          if (G.flow[i] >= 0) {
            c.fillStyle = (x + y) % 2 ? '#62BFE6' : '#58B6DE'; c.fillRect(px, py, T + 0.5, T + 0.5);
          } else if (G.map.id === 'wybieg') {
            c.strokeStyle = theme.deco; c.lineWidth = 3; c.lineCap = 'round';
            for (let n = 0; n < 2; n++) { const a = px + 12 + hash(x, y, n) * 50, b = py + 16 + hash(x, y, n + 5) * 48; line(c, [[a, b], [a - 4, b - 8]]); line(c, [[a + 3, b], [a + 5, b - 9]]); }
          } else {
            c.fillStyle = theme.deco;
            for (let n = 0; n < 3; n++) blob(c, px + 10 + hash(x, y, n) * 56, py + 10 + hash(x, y, n + 5) * 56, 2 + hash(x, y, n + 9) * 3, 2 + hash(x, y, n + 9) * 2);
          }
          if (G.floor[i] === 'vent') {
            c.fillStyle = '#5A2F2A'; blob(c, px + T / 2, py + T / 2 + 2, 29, 24); c.fillStyle = '#2A131C'; blob(c, px + T / 2, py + T / 2 + 2, 21, 16); c.fillStyle = '#C43E14'; blob(c, px + T / 2, py + T / 2 + 5, 15, 9);
          }
        }
      });
    }

    function buildSprites(G) {
      sprites = {};
      for (const f of G.fighters) {
        const im = images[f.hero.id], w = f.hero.w * T, h = (w * im.naturalHeight) / im.naturalWidth;
        const base = sheet(w, h, (c) => { c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h); });
        const tint = (color) => sheet(w, h, (c) => { c.drawImage(base.c, 0, 0, w, h); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, w, h); });
        sprites[f.hero.id] = { base, white: tint('#fff'), stone: tint('#8D8A7E') };
      }
    }

    // ------------------------------------------------------------ bohater

    function hero(f, v, x, y, o = {}) {
      const s = sprites[f.hero.id], m = f.hero.motion, w = s.base.w * (o.size || 1), h = s.base.h * (o.size || 1);
      const go = Math.min(1, v.go), ph = v.phase;
      let lift = 0, sx = 1, sy = 1, rot = 0;
      if (m === 'run') { lift = Math.abs(Math.sin(ph * 1.15)) * 9 * go; rot = Math.sin(ph * 1.15 * 2) * 0.05 * go; sy = 1 + Math.sin(clock * 3 + f.n) * 0.015 * (1 - go); }
      if (m === 'bounce') { const k = Math.abs(Math.sin(ph * 0.8 + (1 - go) * clock * 2.4)); lift = k * (8 + 18 * go); sy = 0.93 + k * 0.1; sx = 1.05 - k * 0.07; }
      if (m === 'fly') { lift = 14 + Math.sin(clock * 6 + f.n) * 5; sy = 1 + Math.sin(clock * 14) * 0.05; rot = 0.06 * go; }
      if (m === 'wave') lift = 4;
      if (f.stun > 0 && f.squeeze <= 0) rot += 0.3;
      if (f.squeeze > 0) { sx *= 0.78 + Math.sin(clock * 20) * 0.05; sy *= 1.12; }
      if (f.slip) rot += Math.sin(clock * 22) * 0.35;
      if (f.leap) lift += Math.sin(Math.min(1, f.leap.t / f.leap.d) * Math.PI) * 95;
      if (o.lift) lift += o.lift;
      ctx.save();
      ctx.translate(x, y - lift); ctx.rotate((rot + (o.rot || 0)) * v.face); ctx.scale(v.face * sx, sy);
      ctx.globalAlpha *= o.alpha ?? 1;
      const draw = (img) => {
        if (m !== 'wave') { ctx.drawImage(img.c, -w / 2, -h, w, h); return; }
        // Węże i rekin: rysunek pocięty na paski, które falują od ogona do głowy.
        const N = 26, cw = img.c.width / N, pw = w / N;
        for (let n = 0; n < N; n++) {
          const dy = Math.sin(clock * 5 + ph * 1.1 - n * 0.34) * (1 - n / N) * (3 + 7 * go);
          ctx.drawImage(img.c, n * cw, 0, Math.min(cw + 1, img.c.width - n * cw), img.c.height, -w / 2 + n * pw, -h + dy, pw + 0.8, h);
        }
      };
      draw(s.base);
      if (f.flash > 0) { ctx.globalAlpha *= 0.85; draw(s.white); } else if (f.stone > 0) { ctx.globalAlpha *= 0.55; draw(s.stone); }
      ctx.restore();
      return lift;
    }

    function fighter(G, f, v) {
      const x = OX + (v.x + 0.5) * T, y = OY + (v.y + 0.5) * T, foot = y + 17, color = SZ.PLAYER_COLORS[f.slot];
      if (!f.alive) {
        const t = G.time - f.koAt;
        if (t < 1) { hero(f, v, x, foot, { lift: t * 90 - t * t * 20, rot: t * 7, alpha: 1 - t, size: 1 - t * 0.4 }); return; }
        if (f.bot || !f.ghost) return;
        ctx.save(); ctx.globalAlpha = 0.92;
        const b = Math.sin(clock * 3) * 4;
        ctx.fillStyle = color; for (const [i, j, r] of [[-26, 2, 18], [26, 2, 18], [0, -6, 26], [0, 8, 22]]) blob(ctx, x + i, y + j + b, r + 3.5);
        ctx.fillStyle = '#fff'; for (const [i, j, r] of [[-26, 2, 18], [26, 2, 18], [0, -6, 26], [0, 8, 22]]) blob(ctx, x + i, y + j + b, r);
        hero(f, v, x, y + 4 + b, { size: 0.62 });
        ctx.restore();
        return;
      }
      let alpha = 1;
      const hidden = SZ.isHidden(G, f), seen = G.fighters.some((o) => o.alive && o.hero.id === 'laser' && Math.hypot(o.x - f.x, o.y - f.y) < 3.5);
      if (hidden) alpha = seen ? 0.6 : 0.17 + 0.05 * Math.sin(clock * 4);
      const bush = G.floor[f.tile] === 'bush';
      if (bush) alpha = Math.min(alpha, 0.55);
      if (f.inv > 0 && f.inv < 1.25 && !f.leap && !f.dash && Math.sin(clock * 34) > 0.3) alpha *= 0.5;
      ctx.save();
      ctx.globalAlpha = Math.max(alpha, 0.3) * (hidden && !seen ? 0.5 : 1);
      ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, foot - 1, 31, 12, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(27,20,51,.28)'; blob(ctx, x, foot - 1, 27, 9);
      ctx.globalAlpha = alpha;
      if (f.dash) { ctx.fillStyle = EL.water; for (let n = 1; n < 5; n++) { ctx.globalAlpha = 0.28 / n; blob(ctx, x - DX[f.dash.d] * n * 24, y - DY[f.dash.d] * n * 24, 34 - n * 4, 22); } ctx.globalAlpha = alpha; }
      const lift = hero(f, v, x, foot, { alpha: 1 });
      if (f.squeeze > 0) { ctx.strokeStyle = '#2EB6A6'; ctx.lineWidth = 9; for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.ellipse(x, foot - 12 - n * 17, 36, 11, 0.12, 0, TAU); ctx.stroke(); } }
      if (f.shield) { ctx.strokeStyle = '#7FF0EA'; ctx.lineWidth = 4; ctx.fillStyle = 'rgba(127,240,234,.2)'; ctx.beginPath(); ctx.ellipse(x, y - 4, 50, 46, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      const top = foot - lift - Math.min(sprites[f.hero.id].base.h, 110);
      if (f.stun > 0 || f.dizzy > 0) {
        ctx.fillStyle = f.dizzy > 0 ? '#5CC4F2' : '#FFD23E';
        for (let n = 0; n < 4; n++) { const a = clock * 5 + (n * TAU) / 4; ctx.save(); ctx.translate(x + Math.cos(a) * 32, top + 6 + Math.sin(a) * 9); star(ctx, 8); ctx.restore(); }
      }
      // Żeton z numerem gracza nad głową
      ctx.globalAlpha = hidden && !seen ? 0.22 : bush ? 0.6 : 1;
      ctx.fillStyle = color; blob(ctx, x, top - 15, 14);
      ctx.fillStyle = '#fff'; ctx.font = '17px Bungee, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.bot ? 'K' : f.slot + 1, x, top - 14);
      ctx.restore();
    }

    const star = (c, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); };

    // ------------------------------------------------------------ ładunki i wybuchy

    function disc(el, x, y, r, k = 1) {
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      ctx.fillStyle = NAVY; blob(ctx, 0, 0, r + 4); ctx.fillStyle = EL[el]; blob(ctx, 0, 0, r);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; blob(ctx, -r * 0.35, -r * 0.42, r * 0.28, r * 0.18);
      ctx.fillStyle = NAVY; ICON[el](ctx, r * 0.92);
      ctx.restore();
    }

    function charge(G, c) {
      if (c.wave) return;
      const x = OX + (c.x + 0.5) * T, y = OY + (c.y + 0.5) * T - 7, el = SZ.heroById[c.hero].el;
      if (c.trap) {
        const seen = G.fighters.some((o) => o.alive && o.hero.id === 'laser' && Math.hypot(o.x - c.x, o.y - c.y) < 3.5);
        ctx.save(); ctx.globalAlpha = seen ? 0.95 : Math.max(0.13, 1 - c.age * 1.6);
        disc(el, x, y + 6, 22); ctx.restore();
        return;
      }
      const k = Math.min(1, c.age * 7), pulse = 1 + Math.sin(c.age * (c.t < 0.8 ? 26 : 9)) * 0.06;
      ctx.fillStyle = 'rgba(27,20,51,.25)'; blob(ctx, x, y + 26, 24, 8);
      disc(el, x, y, 24, (0.6 + 0.4 * k) * pulse);
      // Obwódka odmierza czas do wybuchu.
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y, 33, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, c.t / (c.age + c.t))); ctx.stroke();
    }

    function danger(G) {
      for (const c of G.charges) {
        if (c.trap || (c.t > 0.85 && !c.wave)) continue;
        ctx.fillStyle = EL[SZ.heroById[c.hero].el]; ctx.globalAlpha = 0.2 + 0.14 * Math.sin(clock * 24);
        for (const p of SZ.chargeTiles(G, c)) rr(ctx, OX + p.x * T + 5, OY + p.y * T + 5, T - 10, T - 10, 12);
      }
      ctx.globalAlpha = 1;
      for (const m of G.marks) {
        const x = OX + (m.x + 0.5) * T, y = OY + (m.y + 0.5) * T, k = Math.min(1, m.t / 0.8);
        ctx.strokeStyle = EL[m.el]; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, 14 + 26 * k, 0, TAU); ctx.stroke();
        ctx.fillStyle = EL[m.el]; ctx.globalAlpha = 0.3; blob(ctx, x, y, 34); ctx.globalAlpha = 1;
        if (m.el === 'rock') { ctx.save(); ctx.translate(x, y - k * 420); ctx.rotate(k * 4); ctx.fillStyle = '#7C838B'; ICON.rock(ctx, 42); ctx.restore(); }
      }
      for (const v of G.vents) {
        const x = OX + (v.x + 0.5) * T, y = OY + (v.y + 0.5) * T;
        if (v.warn > 0) {
          ctx.fillStyle = '#FF5A20'; ctx.globalAlpha = 0.25 + 0.2 * Math.sin(clock * 20);
          for (let d = -1; d < 4; d++) { const a = v.x + (DX[d] || 0), b = v.y + (DY[d] || 0); if (G.tiles[idx(a, b)] === SZ.FLOOR) rr(ctx, OX + a * T + 5, OY + b * T + 5, T - 10, T - 10, 12); }
          ctx.globalAlpha = 1; ctx.fillStyle = '#FFD23E'; for (let n = 0; n < 3; n++) { const q = (clock * 2 + n / 3) % 1; blob(ctx, x - 10 + n * 10, y + 4 - q * 16, 6 * (1 - q) + 1); }
        } else { ctx.fillStyle = '#FF791E'; const q = (clock * 0.6 + v.x * 0.37) % 1; blob(ctx, x + Math.sin(v.y * 3) * 6, y + 5, 5 * Math.sin(q * Math.PI)); }
      }
    }

    const BLAST = {
      bolt(h, p) {
        const fl = Math.floor(clock * 30), z = (n) => (hash(h.x, h.y, n + fl) - 0.5) * 26;
        const go = (pts) => { ctx.strokeStyle = '#FFD23E'; ctx.lineWidth = 15 * (1 - p * 0.6); line(ctx, pts); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; line(ctx, pts); };
        if (h.strike) { ctx.save(); go([[z(1) - 30, -420], [z(2) + 20, -260], [z(3) - 16, -110], [0, 20]]); ctx.fillStyle = '#FFD23E'; blob(ctx, 0, 18, 42 * (1 - p), 20 * (1 - p)); ctx.restore(); return; }
        if (h.d < 0) { ctx.fillStyle = '#FFD23E'; star(ctx, 46 * (1 - p * 0.5)); ctx.fillStyle = '#fff'; star(ctx, 24); return; }
        ctx.rotate(h.d % 2 ? 0 : Math.PI / 2); go([[-T / 2, 0], [-T / 5, z(1)], [T / 5, z(2)], [T / 2, 0]]);
      },
      laser(h, p) {
        const w = 1 - p * 0.7; ctx.globalCompositeOperation = 'lighter';
        if (h.d < 0) { ctx.fillStyle = '#FF2C54'; blob(ctx, 0, 0, 36 * w); }
        for (const a of h.d < 0 ? [0, Math.PI / 2] : [h.d % 2 ? 0 : Math.PI / 2]) { ctx.save(); ctx.rotate(a); ctx.fillStyle = '#E8183F'; ctx.fillRect(-T / 2 - 1, -15 * w, T + 2, 30 * w); ctx.fillStyle = '#FFD9E0'; ctx.fillRect(-T / 2 - 1, -5 * w, T + 2, 10 * w); ctx.restore(); }
      },
      gas(h, p) {
        const a = Math.min(1, h.age * 6) * (p > 0.75 ? (1 - p) * 4 : 1);
        for (let n = 0; n < 5; n++) { const q = clock * 1.3 + n * 1.3 + h.x; ctx.globalAlpha = a * 0.72; ctx.fillStyle = n % 2 ? '#A6E160' : '#8CCB4C'; blob(ctx, (hash(h.x, h.y, n) - 0.5) * 46 + Math.sin(q) * 6, (hash(h.x, h.y, n + 7) - 0.5) * 46 + Math.cos(q) * 6, 18 + hash(h.x, h.y, n + 3) * 12); }
      },
      fire(h, p) {
        const a = p > 0.8 ? (1 - p) * 5 : 1;
        for (let n = 0; n < 3; n++) { const s = (26 + 9 * Math.sin(clock * 17 + n * 2 + h.x * 3)) * a; ctx.save(); ctx.translate((n - 1) * 20, 16 - (n % 2) * 8); ctx.fillStyle = '#FF5A20'; ICON.fire(ctx, s * 1.15); ctx.translate(0, 5); ctx.fillStyle = '#FFD23E'; ICON.fire(ctx, s * 0.6); ctx.restore(); }
      },
      wind(h, p) {
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        if (h.d < 0) { for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.arc(0, 0, 12 + n * 12 + p * 20, p * 8 + n * 2, p * 8 + n * 2 + 3.6); ctx.stroke(); } return; }
        ctx.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][h.d]); ctx.translate(p * 34 - 14, 0); ctx.fillStyle = 'rgba(189,235,250,.6)'; rr(ctx, -34, -24, 60, 48, 20);
        for (const y of [-15, 2, 18]) { ctx.beginPath(); ctx.moveTo(-30, y); ctx.lineTo(12, y); ctx.arc(12, y - 7, 7, Math.PI / 2, -Math.PI * 0.8, true); ctx.stroke(); }
      },
      stone(h, p) {
        ctx.globalAlpha = 1 - p * p; ctx.fillStyle = '#E8D7B0'; for (let n = 0; n < 4; n++) blob(ctx, (hash(h.x, h.y, n) - 0.5) * 50, (hash(h.x, n, 2) - 0.5) * 44, 15 + p * 14);
        ctx.fillStyle = '#8D8A7E'; for (let n = 0; n < 3; n++) { ctx.save(); ctx.translate((n - 1) * 24, 12 - Math.sin(p * Math.PI) * 34); ctx.rotate(p * 5 + n); ICON.stone(ctx, 15); ctx.restore(); }
      },
      lava(h, p) {
        const k = Math.min(1, h.age * 9) * (p > 0.7 ? (1 - p) * 3.3 : 1);
        ctx.fillStyle = '#D6381A'; rr(ctx, -T / 2 * k, -T / 2 * k, T * k, T * k, 22); ctx.fillStyle = '#FF7A1E'; rr(ctx, -28 * k, -28 * k, 56 * k, 56 * k, 18);
        ctx.fillStyle = '#FFD23E'; for (let n = 0; n < 4; n++) { const q = (clock * 3 + hash(h.x, h.y, n)) % 1; blob(ctx, (hash(h.x, h.y, n + 3) - 0.5) * 46 * k, (hash(h.x, h.y, n + 6) - 0.5) * 42 * k - q * 12, 9 * k * Math.sin(q * Math.PI)); }
      },
      water(h, p) {
        ctx.globalAlpha = 1 - p * p; ctx.fillStyle = '#2FA3DE'; const s = 24 + Math.sin(p * Math.PI) * 14; blob(ctx, 0, 6, s + 4, s * 0.8);
        ctx.fillStyle = '#8FDCFA'; for (let n = 0; n < 5; n++) { const a = (n * TAU) / 5 + h.x; ctx.save(); ctx.translate(Math.cos(a) * (12 + p * 26), Math.sin(a) * (8 + p * 20) - Math.sin(p * Math.PI) * 24); ICON.water(ctx, 13 * (1 - p * 0.5)); ctx.restore(); }
      },
      leaf(h, p) {
        ctx.rotate(h.diag ? Math.atan2(h.diag[1], h.diag[0]) : h.d < 0 ? clock * 12 : [-Math.PI / 2, 0, Math.PI / 2, Math.PI][h.d]);
        ctx.globalAlpha = p > 0.6 ? (1 - p) * 2.5 : 1; if (h.d >= 0) ctx.translate(p * 40 - 20, 0);
        for (const y of h.d < 0 ? [-16, 0, 16] : [-9, 9]) { ctx.save(); ctx.translate(0, y); ctx.fillStyle = y > 0 ? '#3D8B3D' : '#5CB04A'; leafShape(ctx, 32, 20); ctx.strokeStyle = '#2C6A2C'; ctx.lineWidth = 2; line(ctx, [[-26, 0], [24, 0]]); ctx.restore(); }
      },
      rock(h, p) {
        ctx.globalAlpha = 1 - p * p; ctx.fillStyle = '#CDD3D8'; blob(ctx, 0, 8, 28 + p * 16, 20 + p * 12); ctx.fillStyle = '#6D757D';
        for (let n = 0; n < 4; n++) { const a = (n * TAU) / 4 + h.x + h.y; ctx.save(); ctx.translate(Math.cos(a) * (8 + p * 26), Math.sin(a) * (6 + p * 20) - Math.sin(p * Math.PI) * 26); ctx.rotate(p * 6 + n); ICON.rock(ctx, 15); ctx.restore(); }
      },
      wave(h, p) {
        ctx.globalAlpha = p > 0.6 ? (1 - p) * 2.5 : 1;
        if (h.d < 0) { ctx.fillStyle = '#2E7EB6'; blob(ctx, 0, 0, 34); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 20 + p * 12, 0, TAU); ctx.stroke(); return; }
        if (h.d % 2) ctx.scale(h.d === 1 ? 1 : -1, 1); else ctx.rotate(h.d === 2 ? Math.PI / 2 : -Math.PI / 2);
        ctx.translate(p * 24 - 12, 0); ctx.fillStyle = '#2E7EB6'; ctx.beginPath(); ctx.moveTo(-36, 32); ctx.quadraticCurveTo(-30, -34, 12, -32); ctx.quadraticCurveTo(38, -24, 30, 0); ctx.quadraticCurveTo(18, -16, 8, 2); ctx.quadraticCurveTo(4, 24, 30, 32); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-32, 0); ctx.quadraticCurveTo(-22, -32, 12, -32); ctx.quadraticCurveTo(32, -26, 30, -4); ctx.stroke();
      },
    };

    function blasts(G) {
      for (const h of G.hazards) {
        if (h.delay > 0) continue;
        ctx.save(); ctx.translate(OX + (h.x + 0.5) * T, OY + (h.y + 0.5) * T); BLAST[h.el](h, h.age / h.ttl); ctx.restore();
      }
      for (const s of G.shots) { ctx.save(); ctx.translate(OX + (s.x + 0.5) * T, OY + (s.y + 0.5) * T); ctx.rotate(s.a); ctx.fillStyle = NAVY; leafShape(ctx, 31, 27); ctx.fillStyle = '#5CB04A'; leafShape(ctx, 27, 20); ctx.fillStyle = '#FF7A1E'; blob(ctx, -28, 0, 7 + Math.sin(clock * 40) * 3, 4); ctx.restore(); }
    }

    // ------------------------------------------------------------ burza i chmury

    function storm(G) {
      const now = SZ.stormRing(G), soon = SZ.stormRing(G, 2.5);
      if (!soon) return;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const r = SZ.ringOf(x, y);
        if (r > soon) continue;
        const px = OX + x * T, py = OY + y * T;
        if (r > now) { ctx.globalAlpha = 0.18 + 0.16 * Math.sin(clock * 10); ctx.fillStyle = '#4B2E9A'; ctx.fillRect(px, py, T, T); continue; }
        ctx.globalAlpha = 0.58; ctx.fillStyle = '#2B2352'; ctx.fillRect(px, py, T, T);
        ctx.globalAlpha = 0.55; ctx.strokeStyle = '#9FD8EB'; ctx.lineWidth = 2.5;
        for (let n = 0; n < 3; n++) { const q = (clock * 2.6 + hash(x, y, n)) % 1, a = px + 10 + hash(x, y, n + 4) * 56; line(ctx, [[a + 5 - q * 8, py + q * 64], [a - q * 8, py + q * 64 + 13]]); }
        if (hash(x, y, Math.floor(clock * 7)) > 0.985) { ctx.globalAlpha = 1; ctx.fillStyle = '#FFD23E'; ctx.save(); ctx.translate(px + T / 2, py + T / 2); ICON.bolt(ctx, 36); ctx.restore(); }
      }
      ctx.globalAlpha = 1;
    }

    function darkClouds(G) {
      for (const f of G.fighters) {
        if (!f.alive || f.cloud <= 0) continue;
        const v = views[f.n], x = OX + (v.x + 0.5) * T, y = OY + (v.y + 0.5) * T - 10, k = Math.min(1, f.cloud * 2, (5 - f.cloud) * 4);
        ctx.globalAlpha = 0.95 * k;
        for (let n = 0; n < 9; n++) { const a = (n * TAU) / 8 + clock * 0.3, d = n === 8 ? 0 : 74; ctx.fillStyle = n % 2 ? '#6E8EA8' : '#7D9CB4'; blob(ctx, x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * 0.85, n === 8 ? 82 : 52); }
        ctx.globalAlpha = 1;
      }
    }

    // ------------------------------------------------------------ iskry i napisy

    function spray(x, y, n, o) {
      for (let i = 0; i < n && parts.length < 320; i++) {
        const a = Math.random() * TAU, v = (o.v || 160) * (0.4 + Math.random() * 0.8);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g ?? 380, age: 0, life: (o.life || 0.5) * (0.7 + Math.random() * 0.6), s: (o.s || 7) * (0.6 + Math.random() * 0.8), c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c, star: o.star, r: Math.random() * 6 });
      }
    }
    const label = (x, y, text, color, big) => texts.push({ x: Math.max(OX + 130, Math.min(1600 - OX - 130, x)), y, text, color, age: 0, life: big ? 1.5 : 0.9, big });

    function onEvents(G) {
      for (const e of G.ev) {
        const x = OX + ((e.x ?? 0) + 0.5) * T, y = OY + ((e.y ?? 0) + 0.5) * T;
        if (e.t === 'boom') shake = Math.max(shake, e.big ? 9 : 5);
        if (e.t === 'strike' || e.t === 'land') shake = Math.max(shake, 10);
        if (e.t === 'break') spray(x, y, 9, { c: e.rock ? ['#8A949E', '#5D666F'] : ['#E0A04A', '#B87A2C', '#F2BC6A'], up: 120, v: 190 });
        if (e.t === 'hit') { spray(x, y - 20, 8, { c: ['#fff', '#FFD23E'], star: true, v: 220, g: 100 }); if (G.cardMode) label(x, y - 70, '−' + e.dmg.toLocaleString('pl-PL'), '#FF6B7D'); }
        if (e.t === 'pick') { spray(x, y, 7, { c: ['#FFF4E2', '#FFD23E'], star: true, v: 120, g: -60 }); label(x, y - 60, SZ.ITEMS[e.kind].name, '#FFF4E2'); }
        if (e.t === 'special') label(x, y - 95, e.echo ? 'Papuga powtarza!' : e.name + '!', EL[e.el], true);
        if (e.t === 'block') { spray(x, y - 10, 8, { c: '#BDF0EE', star: true, v: 150, g: 0 }); if (e.text) label(x, y - 80, e.text, '#BDF0EE'); }
        if (e.t === 'ko') { spray(x, y, 26, { c: [SZ.PLAYER_COLORS[e.f.slot], '#FFD23E', '#fff'], star: true, v: 320, life: 0.9, s: 11 }); shake = 14; }
        if (e.t === 'slip' || e.t === 'splash') spray(x, y + 10, 9, { c: ['#5CC4F2', '#BEE3F6'], up: 80 });
        if (e.t === 'rock') { spray(x, y + 20, 7, { c: '#CDD3D8', up: 20, v: 110, g: 60 }); shake = Math.max(shake, 4); }
        if (e.t === 'land') spray(x, y + 20, 16, { c: '#fff', v: 260, g: 0 });
        if (e.t === 'poof') spray(x, y, 5, { c: '#8ED369' });
        if (e.t === 'whirl') views[e.f.n].whirl = 1;
        if (e.t === 'storm') { label(800, 430, e.ring === 1 ? 'Burza! Uciekaj do środka!' : 'Burza się zbliża!', '#FFD23E', true); flashBolt = 1; }
      }
    }

    function overlay(dt) {
      for (const p of parts) {
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life); ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.age * 6);
        if (p.star) star(ctx, p.s); else ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.7);
        ctx.restore();
      }
      parts = parts.filter((p) => p.age < p.life);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const t of texts) {
        t.age += dt; const k = t.age / t.life, pop = Math.min(1, t.age * 8);
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.font = `${Math.round((t.big ? 27 : 19) * (0.8 + 0.2 * pop))}px Bungee, sans-serif`;
        ctx.strokeStyle = NAVY; ctx.lineWidth = 8; const y = Math.max(40, t.y) - t.age * 26; ctx.strokeText(t.text, t.x, y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, y);
      }
      texts = texts.filter((t) => t.age < t.life);
      ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------ klatka

    return {
      reset(G) {
        parts = []; texts = []; shake = 0; flashBolt = 0;
        views = G.fighters.map((f) => ({ x: f.x, y: f.y, face: f.face, phase: f.n, go: 0, whirl: 0 }));
        this.game = G; this.rebuild();
      },
      rebuild() { if (this.game) { buildStamps(this.game.map.id); buildFloor(this.game); buildSprites(this.game); } },
      resize(s) { if (canvas.width === Math.round(1600 * s)) return; scale = s; canvas.width = Math.round(1600 * s); canvas.height = Math.round(900 * s); this.rebuild(); },
      draw(G, dt) {
        clock += dt;
        onEvents(G);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, 1600, 900);
        if (shake > 0.3) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= Math.pow(0.0015, dt); }
        stamp(floorCanvas, OX, OY);

        // Strzałki prądu
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = 'round';
        for (let i = 0; i < W * H; i++) {
          const d = G.flow[i]; if (d < 0) continue;
          const q = ((clock * 0.9) % 1) - 0.5;
          ctx.save(); ctx.translate(OX + ((i % W) + 0.5 + DX[d] * q * 0.5) * T, OY + (((i / W) | 0) + 0.5 + DY[d] * q * 0.5) * T); ctx.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][d]);
          ctx.globalAlpha = Math.cos(q * Math.PI); line(ctx, [[-8, -13], [6, 0], [-8, 13]]); ctx.restore();
        }
        for (const p of G.puddles.values()) {
          const k = Math.min(1, (p.until - G.time) * 1.5), x = OX + (p.x + 0.5) * T, y = OY + (p.y + 0.5) * T;
          ctx.globalAlpha = 0.85 * k; ctx.fillStyle = '#4DB9EC'; blob(ctx, x, y + 6, 34, 25); blob(ctx, x - 18, y + 14, 18, 13); ctx.fillStyle = '#A8E4FB'; blob(ctx, x - 8, y - 3, 13, 6); ctx.globalAlpha = 1;
        }
        danger(G);

        for (const f of G.fighters) {
          const v = views[f.n], far = Math.hypot(f.x - v.x, f.y - v.y) > 1.2;
          v.x = f.x; v.y = f.y; if (far) v.go = 0;
          v.go += (Math.min(1, f.moving / 3) - v.go) * Math.min(1, dt * 14); v.phase += f.moving * dt * 2.6;
          v.face += (f.face - v.face) * Math.min(1, dt * 20); if (Math.abs(v.face) < 0.15) v.face = 0.15 * f.face;
          if (v.whirl > 0) {
            v.whirl = Math.max(0, v.whirl - dt * 1.1); ctx.save(); ctx.translate(OX + (f.x + 0.5) * T, OY + (f.y + 0.5) * T); ctx.globalAlpha = Math.min(1, v.whirl * 1.6) * 0.75; ctx.strokeStyle = '#8DE3F5'; ctx.lineWidth = 10;
            for (let n = 0; n < 4; n++) { ctx.beginPath(); ctx.arc(0, 0, (2.9 * T * (n + 1)) / 4 * (1.05 - v.whirl * 0.3), clock * 9 + n, clock * 9 + n + 4.4); ctx.stroke(); }
            ctx.restore();
          }
        }

        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const i = idx(x, y), t = G.tiles[i], px = OX + x * T, py = OY + y * T;
            if (t === SZ.WALL) stamp(SZ.ringOf(x, y) ? stamps.wall[(x + y * 3) % 2] : stamps.rim, px, py - RISE);
            else if (t === SZ.CRATE) stamp(stamps.crate, px, py - RISE);
            else if (t === SZ.ROCK) stamp(stamps.rock, px, py - RISE);
            const it = G.items.get(i);
            if (it) {
              const b = Math.sin(clock * 4 + x) * 3, k = Math.min(1, (G.time - it.born) * 6);
              ctx.save(); ctx.translate(px + T / 2, py + T / 2 - 6 + b); ctx.scale(k, k); ctx.fillStyle = 'rgba(27,20,51,.25)'; blob(ctx, 0, 27 - b, 20, 6); ctx.fillStyle = NAVY; blob(ctx, 0, 0, 26); ctx.fillStyle = '#FFF4E2'; blob(ctx, 0, 0, 22.5); ITEM[it.kind](ctx); ctx.restore();
            }
          }
          for (const c of G.charges) if (c.y === y) charge(G, c);
          for (const f of G.fighters.slice().sort((a, b) => a.y - b.y)) if (Math.round(f.y) === y && !f.leap && (f.alive || G.time - f.koAt < 1)) fighter(G, f, views[f.n]);
          for (let x = 0; x < W; x++) if (G.floor[idx(x, y)] === 'bush') { ctx.globalAlpha = G.fighters.some((f) => f.alive && f.tile === idx(x, y)) ? 0.8 : 1; stamp(stamps.bush, OX + x * T - 6, OY + y * T - 8); ctx.globalAlpha = 1; }
        }
        blasts(G);
        storm(G);
        for (const f of G.fighters) if (f.leap || (!f.alive && G.time - f.koAt >= 1)) fighter(G, f, views[f.n]);
        darkClouds(G);
        overlay(dt);
        if (flashBolt > 0) { ctx.globalAlpha = flashBolt * 0.45; ctx.fillStyle = '#fff'; ctx.fillRect(OX, OY - RISE, W * T, H * T + RISE); ctx.globalAlpha = 1; flashBolt -= dt * 3; }
      },
    };
  };
})();
