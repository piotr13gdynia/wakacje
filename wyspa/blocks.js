// Klocki. Kolejność w BLOCKS to numer zapisany w świecie, więc nowe dopisuj na końcu listy (zmieszczą się 32).
// clear: widać przez niego, soft: da się przez niego przejść, plant: rysowany jak roślina, hard: nie do wykopania
globalThis.WY = globalThis.WY || {};

(() => {
  const B = (id, name, color, o = {}) => ({ id, name, color, ...o });
  WY.BLOCKS = [
    null,
    B('grass', 'Trawa', '#6DBB4F', { side: '#9B6B3F', motif: 'grass' }),
    B('dirt', 'Ziemia', '#9B6B3F', { motif: 'dots' }),
    B('stone', 'Kamień', '#98A2AC', { motif: 'stone' }),
    B('sand', 'Piasek', '#F2D998', { motif: 'dots' }),
    B('wood', 'Drewno', '#C98B45', { motif: 'planks' }),
    B('leaf', 'Liście', '#4D9A46', { motif: 'leaves' }),
    B('brick', 'Cegła', '#D0603F', { motif: 'bricks' }),
    B('snow', 'Śnieg', '#F4F8FF', { motif: 'plain' }),
    B('red', 'Czerwony', '#F0384F', { motif: 'paw' }),
    B('blue', 'Niebieski', '#2F8BF0', { motif: 'paw' }),
    B('yellow', 'Żółty', '#FFB300', { motif: 'paw' }),
    B('pink', 'Różowy', '#E055C8', { motif: 'paw' }),
    B('violet', 'Fioletowy', '#7A4FD8', { motif: 'paw' }),
    B('gold', 'Złoto', '#FFD23E', { motif: 'star' }),
    B('glass', 'Szyba', '#BDEBFA', { motif: 'glass', clear: true }),
    B('lamp', 'Lampa', '#FFE78A', { motif: 'sun', glow: true }),
    B('spring', 'Sprężyna', '#35C2B4', { motif: 'spring', hint: 'wybija w górę' }),
    B('ice', 'Lód', '#A9E4FA', { motif: 'ice', hint: 'ślizga' }),
    B('ember', 'Żar', '#FF5A20', { motif: 'flame', glow: true, hint: 'parzy w łapy' }),
    B('boom', 'Grzmotka', '#3A2D78', { motif: 'bolt', hint: 'rozbij ją i uciekaj' }),
    B('cloud', 'Chmurka', '#FFFFFF', { motif: 'cloud', hint: 'znika pod nogami w trybie Na szczyt!' }),
    B('base', 'Skała', '#3D4450', { motif: 'stone', hard: true }),
    B('water', 'Woda', '#3FA4F0', { motif: 'water', clear: true, soft: true, hint: 'da się w niej pływać' }),
    B('flower', 'Kwiatki', '#FF7BB0', { motif: 'flower', clear: true, soft: true, plant: true }),
    B('note', 'Nutka', '#35206E', { motif: 'note', hint: 'gra, gdy na nią wejdziesz' }),
    B('rocket', 'Fajerwerk', '#E0293F', { motif: 'rocket', hint: 'rozbij i patrz w niebo' }),
  ];
  WY.ID = Object.fromEntries(WY.BLOCKS.map((b, i) => [b ? b.id : 'air', i]));
  WY.PALETTE = WY.BLOCKS.map((b, i) => i).filter((i) => i && !WY.BLOCKS[i].hard);

  // ------------------------------------------------------------ rysunki klocków
  // Każdy klocek wygląda jak mała karta: kolorowe tło, jaśniejsze pole w środku i prosty symbol.

  const mix = (hex, to, k) => {
    const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return '#' + [1, 3, 5].map((i) => Math.round(p(hex, i) + (p(to, i) - p(hex, i)) * k).toString(16).padStart(2, '0')).join('');
  };
  const hash = (n) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
  const ball = (c, x, y, r, q = r) => { c.beginPath(); c.ellipse(x, y, r, q, 0, 0, 7); c.fill(); };
  const shape = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

  const petals = (c, x, y, r, color) => { c.strokeStyle = '#3E8E3A'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, 126); c.stroke(); c.fillStyle = color; for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; ball(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72); } c.fillStyle = '#FFD23E'; ball(c, x, y, r * 0.6); };
  const MOTIF = {
    water: (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = 'rgba(52,150,235,.72)'; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(214,242,255,.85)'; c.lineWidth = 7; c.lineCap = 'round'; for (const [x, y] of [[16, 34], [66, 62], [22, 96]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 11, y - 12, x + 22, y); c.quadraticCurveTo(x + 33, y + 12, x + 44, y); c.stroke(); } },
    flower: (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#4FA548'; for (const [x, k] of [[24, -12], [52, 10], [84, -8], [108, 12]]) { c.beginPath(); c.moveTo(x - 7, 128); c.quadraticCurveTo(x + k, 100, x + k, 84); c.quadraticCurveTo(x + k + 8, 104, x + 7, 128); c.fill(); } petals(c, 34, 62, 13, '#FF7BB0'); petals(c, 72, 32, 15, '#FFF4E2'); petals(c, 100, 70, 12, '#B58CFF'); },
    note: (c) => { c.fillStyle = '#4B3596'; box(c, 12, 12, 104, 104, 18); c.fillStyle = '#FF8AC2'; ball(c, 44, 88, 15, 12); ball(c, 86, 78, 15, 12); box(c, 51, 34, 8, 56, 3); box(c, 93, 24, 8, 56, 3); shape(c, [[51, 32], [101, 20], [101, 38], [51, 50]]); },
    rocket: (c) => { c.fillStyle = '#FFF4E2'; box(c, 12, 12, 104, 104, 18); c.fillStyle = '#E0293F'; for (let i = 0; i < 8; i++) { c.save(); c.translate(64, 64); c.rotate((i * Math.PI) / 4); box(c, 22, -5, 22, 10, 5); c.restore(); } c.fillStyle = '#FFB300'; ball(c, 64, 64, 13); },
    plain: () => {},
    dots: (c, d) => { c.fillStyle = d; for (let n = 0; n < 9; n++) ball(c, 20 + hash(n) * 88, 20 + hash(n + 20) * 88, 4 + hash(n + 40) * 4, 3 + hash(n + 40) * 3); },
    grass: (c, d, l) => { c.fillStyle = l; for (let n = 0; n < 7; n++) ball(c, 20 + hash(n + 3) * 88, 22 + hash(n + 23) * 84, 9 + hash(n) * 7); c.strokeStyle = d; c.lineWidth = 5; c.lineCap = 'round'; for (let n = 0; n < 5; n++) { const x = 24 + hash(n + 60) * 80, y = 34 + hash(n + 70) * 70; c.beginPath(); c.moveTo(x - 5, y - 10); c.lineTo(x, y); c.lineTo(x + 6, y - 11); c.stroke(); } },
    stone: (c, d, l) => { c.fillStyle = l; shape(c, [[16, 18], [66, 14], [72, 50], [22, 58]]); shape(c, [[84, 56], [114, 44], [112, 92], [80, 96]]); c.fillStyle = d; shape(c, [[24, 74], [62, 68], [66, 108], [30, 112]]); },
    planks: (c, d, l) => { c.fillStyle = l; for (const y of [12, 50, 88]) box(c, 10, y, 108, 28, 6); c.fillStyle = d; for (const [x, y] of [[20, 26], [106, 26], [20, 64], [106, 64], [20, 102], [106, 102]]) ball(c, x, y, 3.5); },
    leaves: (c, d, l) => { for (let n = 0; n < 12; n++) { c.fillStyle = n % 2 ? l : d; c.save(); c.translate(18 + hash(n + 5) * 92, 18 + hash(n + 15) * 92); c.rotate(hash(n) * 6); c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(0, -15, 16, 0); c.quadraticCurveTo(0, 15, -16, 0); c.fill(); c.restore(); } },
    bricks: (c, d, l) => { c.fillStyle = l; for (const [x, y, w] of [[8, 10, 50], [64, 10, 56], [8, 48, 26], [40, 48, 50], [96, 48, 24], [8, 86, 50], [64, 86, 56]]) box(c, x, y, w, 32, 5); },
    paw: (c, d, l) => { c.fillStyle = l; box(c, 12, 12, 104, 104, 16); c.fillStyle = d; ball(c, 64, 76, 19, 16); ball(c, 38, 58, 8, 11); ball(c, 54, 42, 8, 11); ball(c, 74, 42, 8, 11); ball(c, 90, 58, 8, 11); },
    star: (c, d, l) => { c.fillStyle = l; box(c, 12, 12, 104, 104, 16); c.fillStyle = d; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 17 : 38; c.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } c.fill(); },
    glass: (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = 'rgba(189,235,250,.34)'; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 12; c.strokeRect(4, 4, 120, 120); c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(30, 58); c.lineTo(58, 30); c.moveTo(34, 84); c.lineTo(84, 34); c.stroke(); },
    sun: (c) => { c.fillStyle = '#FFF6CF'; box(c, 12, 12, 104, 104, 20); c.fillStyle = '#FFC93A'; ball(c, 64, 64, 22); for (let i = 0; i < 8; i++) { c.save(); c.translate(64, 64); c.rotate((i * Math.PI) / 4); box(c, 29, -5, 14, 10, 5); c.restore(); } },
    spring: (c, d) => { c.fillStyle = '#E9FFFB'; box(c, 12, 12, 104, 104, 20); c.fillStyle = d; shape(c, [[64, 20], [98, 58], [78, 58], [78, 70], [50, 70], [50, 58], [30, 58]]); box(c, 36, 80, 56, 9, 4); box(c, 36, 96, 56, 9, 4); },
    ice: (c, d, l) => { c.fillStyle = l; box(c, 8, 8, 112, 112, 14); c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round'; for (const [a, b, e, f] of [[26, 54, 54, 26], [30, 88, 88, 30], [74, 102, 102, 74]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); } },
    flame: (c) => { c.fillStyle = '#B9301A'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#FF7A1E'; for (const [x, y, r] of [[36, 40, 26], [90, 52, 30], [50, 94, 28]]) ball(c, x, y, r); c.fillStyle = '#FFD23E'; for (const [x, y, r] of [[38, 42, 13], [90, 54, 16], [50, 94, 14]]) ball(c, x, y, r); },
    bolt: (c) => { c.fillStyle = '#5443A8'; box(c, 12, 12, 104, 104, 18); c.fillStyle = '#FFD23E'; shape(c, [[72, 18], [36, 70], [60, 70], [50, 112], [92, 54], [68, 54]]); },
    cloud: (c) => { c.fillStyle = '#DCEBFA'; ball(c, 38, 76, 20); ball(c, 90, 76, 19); ball(c, 64, 58, 27); box(c, 22, 72, 86, 24, 12); },
  };

  WY.drawBlock = function (c, i, side) {
    const b = WY.BLOCKS[i], color = side && b.side ? b.side : b.color, light = mix(color, '#ffffff', 0.22), dark = mix(color, '#1b1433', 0.24);
    c.save(); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
    c.fillStyle = color; c.fillRect(0, 0, 128, 128);
    if (!b.clear && !b.glow) { c.fillStyle = mix(color, '#1b1433', 0.1); c.fillRect(0, 0, 128, 128); c.fillStyle = color; box(c, 5, 5, 118, 118, 16); }
    if (side && b.id === 'grass') {
      MOTIF.dots(c, dark);
      c.fillStyle = b.color; c.fillRect(0, 0, 128, 30); for (let n = 0; n < 6; n++) ball(c, 10 + n * 22, 30, 12, 10 + hash(n) * 10);
      c.fillStyle = mix(b.color, '#ffffff', 0.22); c.fillRect(0, 0, 128, 9);
    } else MOTIF[b.motif](c, dark, light);
    c.restore();
  };

  // Atlas: 8 × 8 pól po 128 pikseli. Pole 2i to góra klocka, 2i + 1 bok.
  WY.ATLAS = 8;
  WY.makeAtlas = function () {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const c = cv.getContext('2d');
    WY.BLOCKS.forEach((b, i) => {
      if (!b) return;
      for (const s of [0, 1]) { const n = i * 2 + s; c.save(); c.translate((n % 8) * 128, Math.floor(n / 8) * 128); WY.drawBlock(c, i, s); c.restore(); }
    });
    return cv;
  };
  WY.blockIcon = function (i) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'); c.beginPath(); c.roundRect(0, 0, 64, 64, 14); c.clip(); c.scale(0.5, 0.5); WY.drawBlock(c, i, WY.BLOCKS[i].id === 'grass'); if (WY.BLOCKS[i].plant) { c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#CFF0C2'; c.fillRect(0, 0, 128, 128); }
    return cv.toDataURL();
  };
})();
