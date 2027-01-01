// Obraz 3D Wyspy Klocków (three.js). Czyta stan z sim.js i nic w nim nie zmienia.
globalThis.WY = globalThis.WY || {};

(() => {
  const T = THREE, ID = WY.ID;
  const COLORS = SZ.PLAYER_COLORS;
  const lerp = (a, b, k) => a + (b - a) * k;

  // ------------------------------------------------------------ siatka świata

  // Ściany klocka: normalna, cztery rogi i dwa kierunki potrzebne do cieniowania kątów.
  const FACES = [
    { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], k: 1 },
    { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], k: 0.93 },
    { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], k: 0.86 },
    { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], k: 0.86 },
    { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], k: 0.93 },
    { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], k: 0.7 },
  ];
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], AO = [0.5, 0.68, 0.84, 1];

  // Światło lamp i żaru rozlewa się po pustych polach, po jednym stopniu na klocek.
  function lampLight(w) {
    const L = new Uint8Array(w.data.length), q = [], R = 7;
    for (let i = 0; i < w.data.length; i++) if (w.data[i] === ID.lamp || w.data[i] === ID.ember) { L[i] = w.data[i] === ID.lamp ? R : 4; q.push(i); }
    for (let n = 0; n < q.length; n++) {
      const i = q[n], v = L[i] - 1; if (v <= 0) continue;
      const x = i % w.w, z = Math.floor(i / w.w) % w.d, y = Math.floor(i / (w.w * w.d));
      for (const { n: [a, b, c] } of FACES) {
        if (!w.inside(x + a, y + b, z + c)) continue;
        const j = w.i(x + a, y + b, z + c), k = w.data[j];
        if ((k && !WY.BLOCKS[k].clear) || L[j] >= v) continue;
        L[j] = v; q.push(j);
      }
    }
    return L;
  }

  function buildGeometry(w, island) {
    const out = { solid: [[], [], [], [], [], []], glow: [[], [], [], [], [], []], clear: [[], [], [], [], [], []] }; // pozycje, normalne, uv, kolory, lampy, indeksy
    const clear = (b) => !b || WY.BLOCKS[b].clear, occ = (x, y, z) => (clear(w.get(x, y, z)) ? 0 : 1);
    const light = lampLight(w), pad = 1.5 / 128;
    for (let y = 0; y < w.h; y++) for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) {
      const b = w.data[w.i(x, y, z)];
      if (!b || (island && b === ID.base)) continue; // dno wyspy i tak przykrywa woda
      const B = WY.BLOCKS[b], [P, N, U, C, G, I] = out[B.clear ? 'clear' : B.glow ? 'glow' : 'solid'];
      if (B.plant) { // dwa skrzyżowane obrazki, widoczne z obu stron
        const tile = b * 2, tx = tile % 8, ty = Math.floor(tile / 8), lit = light[w.i(x, y, z)] / 7;
        for (const [[x0, z0], [x1, z1]] of [[[0.08, 0.2], [0.92, 0.8]], [[0.92, 0.2], [0.08, 0.8]]]) {
          const at = P.length / 3;
          [[x0, 0, z0], [x1, 0, z1], [x1, 0.95, z1], [x0, 0.95, z0]].forEach((p, v) => { P.push(x + p[0], y + p[1], z + p[2]); N.push(0, 1, 0); C.push(1, 1, 1); G.push(lit); U.push((tx + pad + UV[v][0] * (1 - 2 * pad)) / 8, 1 - (ty + 1 - pad - UV[v][1] * (1 - 2 * pad)) / 8); });
          I.push(at, at + 1, at + 2, at, at + 2, at + 3, at + 2, at + 1, at, at + 3, at + 2, at);
        }
        continue;
      }
      const low = B.id === 'water' && w.get(x, y + 1, z) !== b ? 0.12 : 0; // tafla basenu jest trochę niżej niż brzeg
      for (let f = 0; f < 6; f++) {
        const { n, c, k } = FACES[f], id = w.get(x + n[0], y + n[1], z + n[2]), near = id && WY.BLOCKS[id].plant ? 0 : id;
        if (B.clear ? near && !(low && f === 0) : !clear(near)) continue;
        if (f === 5 && y === 0) continue;
        const tile = b * 2 + (f === 0 || f === 5 ? 0 : 1), tx = tile % 8, ty = Math.floor(tile / 8), at = P.length / 3, ao = [];
        const lit = w.inside(x + n[0], y + n[1], z + n[2]) ? light[w.i(x + n[0], y + n[1], z + n[2])] / 7 : 0;
        for (let v = 0; v < 4; v++) {
          const p = c[v], d = [p[0] * 2 - 1, p[1] * 2 - 1, p[2] * 2 - 1], ax = n.findIndex((q) => q !== 0), [u1, u2] = [0, 1, 2].filter((q) => q !== ax);
          const s1 = [n[0], n[1], n[2]], s2 = [n[0], n[1], n[2]], s3 = [n[0], n[1], n[2]];
          s1[u1] += d[u1]; s2[u2] += d[u2]; s3[u1] += d[u1]; s3[u2] += d[u2];
          const a = occ(x + s1[0], y + s1[1], z + s1[2]), e = occ(x + s2[0], y + s2[1], z + s2[2]), g = occ(x + s3[0], y + s3[1], z + s3[2]);
          const o = a && e ? 0 : 3 - a - e - g, m = B.clear || B.glow ? 1 : AO[o] * k;
          ao.push(o); P.push(x + p[0], y + p[1] - p[1] * low, z + p[2]); N.push(...n); C.push(m, m, m); G.push(lit);
          U.push((tx + pad + UV[v][0] * (1 - 2 * pad)) / 8, 1 - (ty + 1 - pad - UV[v][1] * (1 - 2 * pad)) / 8);
        }
        if (ao[0] + ao[2] > ao[1] + ao[3]) I.push(at, at + 1, at + 2, at, at + 2, at + 3); else I.push(at + 1, at + 2, at + 3, at + 1, at + 3, at);
      }
    }
    return Object.fromEntries(Object.entries(out).map(([name, [P, N, U, C, G, I]]) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('lamp', new T.Float32BufferAttribute(G, 1));
      g.setIndex(I);
      return [name, g];
    }));
  }

  // ------------------------------------------------------------ rysunki dwuwymiarowe

  function paint(w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); fn(c); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  const path = (c, p, fill) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); };
  const starPath = (c, x, y, R, r, fill) => path(c, Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), fill);

  const ART = {
    crate: (c) => { c.fillStyle = '#1b1433'; c.beginPath(); c.roundRect(12, 12, 104, 104, 20); c.fill(); c.fillStyle = '#C98B45'; c.beginPath(); c.roundRect(20, 20, 88, 88, 13); c.fill(); c.fillStyle = '#E3A95E'; c.fillRect(20, 30, 88, 15); c.fillRect(20, 84, 88, 15); c.font = '46px Bungee, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = '#1b1433'; c.strokeText('+5', 63, 68); c.fillStyle = '#FFF4E2'; c.fillText('+5', 63, 68); },
    bolt: (c) => { c.fillStyle = '#1b1433'; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill(); c.fillStyle = '#453889'; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); path(c, [[74, 24], [36, 70], [60, 70], [50, 106], [92, 56], [67, 56]], '#FFD23E'); },
    heart: (c) => { for (const [s, f] of [[1, '#1b1433'], [0.82, '#E0293F']]) { c.save(); c.translate(64, 66); c.scale(s, s); c.fillStyle = f; c.beginPath(); c.moveTo(0, 52); c.bezierCurveTo(-72, 4, -52, -50, -20, -46); c.bezierCurveTo(-6, -44, 0, -34, 0, -28); c.bezierCurveTo(0, -34, 6, -44, 20, -46); c.bezierCurveTo(52, -50, 72, 4, 0, 52); c.fill(); c.restore(); } },
    trophy: (c) => { c.lineWidth = 9; c.strokeStyle = '#E39A00'; c.beginPath(); c.arc(36, 46, 17, 0, 7); c.stroke(); c.beginPath(); c.arc(92, 46, 17, 0, 7); c.stroke(); path(c, [[32, 20], [96, 20], [88, 66], [72, 78], [72, 94], [90, 100], [90, 112], [38, 112], [38, 100], [56, 94], [56, 78], [40, 66]], '#FFD23E'); starPath(c, 64, 46, 17, 7, '#FFF4E2'); },
    ask: (c) => { c.fillStyle = '#1b1433'; c.beginPath(); c.roundRect(14, 8, 100, 88, 30); c.fill(); path(c, [[44, 90], [84, 90], [64, 122]], '#1b1433'); c.fillStyle = '#FFF4E2'; c.beginPath(); c.roundRect(22, 16, 84, 72, 24); c.fill(); path(c, [[52, 84], [76, 84], [64, 106]], '#FFF4E2'); c.fillStyle = '#F0384F'; c.beginPath(); c.roundRect(56, 24, 16, 36, 8); c.fill(); c.beginPath(); c.arc(64, 73, 9, 0, 7); c.fill(); },
    note: (c) => { for (const [o, f] of [[10, '#1b1433'], [0, '#FFF4E2']]) { c.strokeStyle = c.fillStyle = f; c.lineJoin = c.lineCap = 'round'; c.lineWidth = 9 + o; c.beginPath(); c.moveTo(54, 92); c.lineTo(54, 30); c.lineTo(94, 22); c.lineTo(94, 82); c.stroke(); for (const [x, y] of [[41, 94], [81, 84]]) { c.beginPath(); c.ellipse(x, y, 16 + o / 2, 12 + o / 2, -0.3, 0, 7); c.fill(); } } },
    warn: (c) => { c.strokeStyle = '#FFD23E'; c.lineWidth = 12; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.stroke(); path(c, [[74, 26], [40, 70], [60, 70], [52, 104], [90, 56], [68, 56]], '#FFD23E'); },
    stars: (c) => { starPath(c, 24, 70, 17, 7, '#FFD23E'); starPath(c, 64, 48, 21, 9, '#FFD23E'); starPath(c, 104, 70, 17, 7, '#FFD23E'); },
    bubble: (c) => { const g = c.createRadialGradient(64, 64, 30, 64, 64, 60); g.addColorStop(0, 'rgba(210,240,255,.12)'); g.addColorStop(0.85, 'rgba(190,232,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(42, 36, 13, 8, -0.7, 0, 7); c.fill(); },
    smoke: (c) => { c.fillStyle = 'rgba(166,225,96,.9)'; for (const [x, y, r] of [[40, 74, 28], [88, 76, 26], [64, 50, 32], [64, 86, 24]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
    shade: (c) => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(20,12,50,.6)'); g.addColorStop(0.6, 'rgba(20,12,50,.4)'); g.addColorStop(1, 'rgba(20,12,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); },
  };

  const SKIES = { day: ['#3FA9F5', '#BDE9FF'], night: ['#1B1340', '#4A3C96'], climb: [['#4AAEF2', '#CDEFFF'], ['#F28A4B', '#FFE3B0'], ['#7A2E5D', '#F07A4A'], ['#5C86D6', '#E2F0FF'], ['#1B1340', '#6A4FC4']] };

  // ------------------------------------------------------------ widok

  WY.createView = function (canvas) {
    const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor(0, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 16 / 9, 0.5, 200);
    const sun = new T.DirectionalLight(0xfff1d8, 2.1), sky = new T.HemisphereLight(0xe4f3ff, 0xb9a0d8, 1.75);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
    scene.add(sun, sun.target, sky);
    const uni = { uNight: { value: 0 }, uTime: { value: 0 }, uYaw: { value: 0 } };

    const atlas = new T.CanvasTexture(WY.makeAtlas());
    atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const lampGlow = (m) => { m.onBeforeCompile = (s) => {
      s.uniforms.uNight = uni.uNight;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp; varying float vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = lamp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying float vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, .78, .42) * vLamp * vLamp * (.12 + uNight * 1.3);');
    }; return m; };
    const mats = {
      solid: lampGlow(new T.MeshLambertMaterial({ map: atlas, vertexColors: true })),
      glow: new T.MeshBasicMaterial({ map: atlas }),
      clear: lampGlow(new T.MeshLambertMaterial({ map: atlas, transparent: true, depthWrite: false })),
    };
    const land = {};
    for (const k in mats) { land[k] = new T.Mesh(new T.BufferGeometry(), mats[k]); land[k].castShadow = k !== 'clear'; land[k].receiveShadow = k === 'solid'; land[k].frustumCulled = false; scene.add(land[k]); }
    land.clear.renderOrder = 3;

    // Woda: duża płaszczyzna z falami narysowanymi w cieniowaniu, w stylu płaskich kart.
    const seaMat = new T.ShaderMaterial({
      transparent: true, uniforms: { uTime: uni.uTime, uNight: uni.uNight, uYaw: uni.uYaw },
      vertexShader: 'varying vec3 w; uniform float uTime; void main(){ vec4 p = modelMatrix * vec4(position,1.); p.y += sin(p.x*.7+uTime*1.4)*.05 + sin(p.z*.9+uTime*1.1)*.05; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w; uniform float uTime, uNight, uYaw;
        float wave(vec2 p, float s){ float row = floor(p.y*s); float x = p.x*.55 + row*2.37 + uTime*(mod(row,2.)<1. ? .22 : -.17); float seg = fract(x*.33 + sin(row*12.9)*3.); float y = fract(p.y*s) - .5 - sin(x*6.28)*.14; return step(abs(y), .085) * step(.25, seg) * step(seg, .72); }
        void main(){ vec3 c = mix(vec3(.10,.47,.86), vec3(.16,.60,.94), .5+.5*sin(w.x*.25+w.z*.4+uTime*.4)); c = mix(c, vec3(.72,.92,1.), wave(mat2(cos(uYaw), sin(uYaw), -sin(uYaw), cos(uYaw)) * w.xz, .95)*.7); c = mix(c, c*vec3(.30,.27,.52), uNight*.8); gl_FragColor = vec4(c, .86); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include'),
    });
    const sea = new T.Mesh(new T.PlaneGeometry(160, 120, 80, 60), seaMat); sea.rotation.x = -Math.PI / 2; sea.renderOrder = 2; scene.add(sea);

    // Obrazki zawsze zwrócone do kamery. Są rysowane tak, jakby stały trochę bliżej, żeby nie chowały się w sąsiednich klockach.
    const plane = new T.PlaneGeometry(1, 1); plane.translate(0, 0.5, 0);
    const flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const nearer = (m, by) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvec4 nq = mvPosition; nq.z += ${by.toFixed(2)}; vec4 nc = projectionMatrix * nq; gl_Position.z = nc.z / nc.w * gl_Position.w;`); }; m.customProgramCacheKey = () => 'n' + by; return m; };
    const art = {}; for (const k in ART) art[k] = paint(128, 128, ART[k]);
    const spriteMat = (map, { by = 0.8, ...o } = {}) => nearer(new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false, side: T.DoubleSide, ...o }), by);
    const ground = (map, color = 0xffffff, opacity = 1) => { const m = new T.Mesh(flat, new T.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.renderOrder = 4; return m; };

    // Grafiki bohaterów wczytujemy raz. Proporcje bierzemy z samych obrazków.
    const heroTex = {}, ready = Promise.all(SZ.HEROES.map((h) => new Promise((ok) => { const im = new Image(); im.onload = () => { const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; heroTex[h.id] = { t, k: im.height / im.width }; ok(); }; im.onerror = ok; im.src = SZ.HERO_IMAGES[h.id]; })));

    const edges = new T.EdgesGeometry(new T.BoxGeometry(1.02, 1.02, 1.02));
    const pinTex = COLORS.map((color, n) => paint(96, 120, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(48, 46, 44, 0, 7); c.fill(); path(c, [[28, 82], [68, 82], [48, 116]], '#fff'); c.fillStyle = color; c.beginPath(); c.arc(48, 46, 36, 0, 7); c.fill(); path(c, [[36, 78], [60, 78], [48, 102]], color); c.fillStyle = '#fff'; c.font = '52px Bungee, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n + 1, 48, 50); }));

    const people = new Map(); // gracz -> zestaw obiektów
    function person(p) {
      const g = new T.Group(), h = heroTex[p.hero.id] || { t: null, k: 1 }, color = new T.Color(p.npc ? p.hero.color : COLORS[p.slot]);
      const body = new T.Mesh(plane, spriteMat(h.t, { by: 0.9 })); body.renderOrder = 6;
      // Ta sama postać w kolorze gracza, widoczna tylko tam, gdzie coś ją zasłania.
      const ghost = new T.Mesh(plane, nearer(new T.MeshBasicMaterial({ map: h.t, transparent: true, alphaTest: 0.3, depthWrite: false, depthFunc: T.GreaterDepth, opacity: 0.55, side: T.DoubleSide }), 0.9)); ghost.renderOrder = 5;
      const was = ghost.material.onBeforeCompile; ghost.material.onBeforeCompile = (s) => { was(s); s.uniforms.uC = { value: color }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uC;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = uC;'); }; ghost.material.customProgramCacheKey = () => 'ghost';
      const pin = new T.Mesh(plane, spriteMat(p.npc ? art.ask : pinTex[p.slot], { depthTest: false })); pin.renderOrder = 9; if (p.npc) pin.scale.set(0.95, 0.95, 1); else pin.scale.set(0.5, 0.62, 1);
      const bubble = new T.Mesh(plane, spriteMat(art.bubble, { by: 1.2 })); bubble.renderOrder = 8; bubble.scale.set(2, 2, 1);
      const stars = new T.Mesh(plane, spriteMat(art.stars, { by: 1.3 })); stars.renderOrder = 8; stars.scale.set(1, 1, 1);
      const shade = ground(art.shade), ring = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 28 }, (_, i) => new T.Vector3(Math.cos(i / 28 * 6.283) * 0.46, 0, Math.sin(i / 28 * 6.283) * 0.46))), new T.LineBasicMaterial({ color }));
      const build = new T.LineSegments(edges, new T.LineBasicMaterial({ color, transparent: true, depthTest: false })); build.renderOrder = 5;
      const fill = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false })); fill.renderOrder = 5;
      const dig = new T.LineSegments(edges, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); dig.renderOrder = 7;
      g.add(body, ghost, pin, bubble, stars); scene.add(g, shade, ring, build, fill, dig);
      const o = { hero: p.hero.id, k: h.k, g, body, ghost, pin, bubble, stars, shade, ring, build, fill, dig, sy: 1, face: 1, phase: 0, roll: 0, all: [g, shade, ring, build, fill, dig] };
      people.set(p, o);
      return o;
    }
    const dropPerson = (p) => { const o = people.get(p); if (o) { o.all.forEach((m) => scene.remove(m)); people.delete(p); } };

    // Bonusy na planszy
    const things = new Map();
    function thing(it) { const big = it.kind === 'trophy', m = new T.Mesh(plane, spriteMat(art[it.kind], { by: 0.6 })); m.renderOrder = 6; m.scale.setScalar(big ? 1.9 : 0.85); const s = ground(art.shade); s.scale.setScalar(0.9); scene.add(m, s); const o = { m, s, big }; things.set(it, o); return o; }

    // Okruchy: małe sześciany w kolorze klocka. Iskry fajerwerków (lit) świecą także nocą.
    const MAX = 900, bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), MAX), sparks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), MAX), bit = [], M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), SC = new T.Vector3(), COL = new T.Color();
    for (const m of [bits, sparks]) { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.setColorAt(0, COL); scene.add(m); } sparks.renderOrder = 7;
    function burst(x, y, z, color, n, { v = 3.5, up = 3, size = 0.16, life = 0.7, spread = 0.4, g = 16, lit = false } = {}) {
      for (let i = 0; i < n && bit.length < MAX; i++) { const a = Math.random() * 6.283, r = Math.random(); bit.push({ x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread * 2, z: z + (Math.random() - 0.5) * spread * 2, vx: Math.cos(a) * r * v, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * r * v, s: size * (0.6 + Math.random() * 0.8), t: 0, d: life * (0.6 + Math.random() * 0.6), c: Array.isArray(color) ? color[i % color.length] : color, g, lit }); }
    }

    // Błyski: pioruny, promienie i kule wybuchów, które szybko znikają
    const fx = [];
    const addFx = (m, d, step, end) => { scene.add(m); fx.push({ m, t: 0, d, step, end }); };
    const glowMat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });
    function bolt(x, y, z) {
      const pts = [], n = 9; for (let i = 0; i <= n; i++) pts.push([x + (i && i < n ? (Math.random() - 0.5) * 1.3 : i ? 1 : 0), y + (i / n) * 13]);
      const P = []; for (let i = 0; i < n; i++) { const w = 0.1 + 0.16 * (1 - i / n), [a, b] = [pts[i], pts[i + 1]]; P.push(a[0] - w, a[1], z, a[0] + w, a[1], z, b[0] + w, b[1], z, a[0] - w, a[1], z, b[0] + w, b[1], z, b[0] - w, b[1], z); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); const m = new T.Mesh(g, glowMat('#FFE45C')); m.renderOrder = 9;
      addFx(m, 0.35, (o, k) => { o.material.opacity = k < 0.2 || (k > 0.35 && k < 0.6) ? 1 : 0.35 * (1 - k); });
    }
    const ballGeo = new T.SphereGeometry(1, 20, 14), PARTY = [['#FFD23E', '#FFF4E2'], ['#F0384F', '#FF9AB0'], ['#35C26B', '#D8FF9A'], ['#2F8BF0', '#BFEAFF'], ['#E055C8', '#FFD23E']];
    // Fajerwerk: świecąca kulka leci w górę i rozkwita kulą albo pierścieniem iskier.
    function firework(x, y, z, n = Math.floor(Math.random() * 5), up = 4.6) {
      const m = new T.Mesh(ballGeo, glowMat('#FFF4E2')); m.scale.setScalar(0.13); m.renderOrder = 8; m.position.set(x, y, z);
      addFx(m, 0.85, (o, k) => { o.position.set(x + Math.sin(k * 20) * 0.08, y + up * (1 - (1 - k) ** 2), z); burst(o.position.x, o.position.y, o.position.z, '#FFB300', 1, { v: 0.6, up: -0.5, size: 0.1, life: 0.4, spread: 0.05, g: 2, lit: true }); }, () => {
        const c = PARTY[n], ring = n % 2; puffBall(x, y + up, z, '#FFF4E2', 0.6, 0.18);
        for (let i = 0; i < 70 && bit.length < MAX; i++) { const a = i * 2.39996, h = ring ? (i % 7) * 0.05 - 0.15 : 1 - (2 * (i + 0.5)) / 70, r = Math.sqrt(Math.max(0, 1 - h * h)), v = 5.2 + (i % 3) * 0.5; bit.push({ x, y: y + up, z, vx: Math.cos(a) * r * v, vy: h * v + 1, vz: Math.sin(a) * r * v, s: 0.12, t: 0, d: 1 + Math.random() * 0.5, c: c[i % 2], g: 3.4, drag: 1.7, lit: true }); }
      });
    }
    const puffBall = (x, y, z, color, R, d = 0.35) => { const m = new T.Mesh(ballGeo, glowMat(color, 0.9)); m.position.set(x, y, z); m.renderOrder = 8; addFx(m, d, (o, k) => { o.scale.setScalar(R * (0.35 + 0.65 * (1 - (1 - k) ** 3))); o.material.opacity = 0.85 * (1 - k); }); };

    const shadeOf = (i) => { const b = WY.BLOCKS[i]; return [b.color, b.side || b.color, '#' + new T.Color(b.color).multiplyScalar(0.7).getHexString()]; };
    const EVENTS = {
      place: (e) => burst(e.x + 0.5, e.y + 0.5, e.z + 0.5, shadeOf(e.b), 5, { v: 2.4, up: 1.6, size: 0.1, life: 0.4, spread: 0.55 }),
      dig: (e) => burst(e.x + 0.5, e.y + 0.5, e.z + 0.5, shadeOf(e.b), 14),
      boom: (e) => { puffBall(e.x, e.y, e.z, '#FFD23E', 2.6); puffBall(e.x, e.y, e.z, '#FFF4E2', 1.5, 0.22); burst(e.x, e.y, e.z, ['#FFD23E', '#FF7A1E', '#3A2D78', '#98A2AC'], 46, { v: 10, up: 7, size: 0.24, life: 1, spread: 1 }); shake = Math.max(shake, 0.5); },
      bolt: (e) => { bolt(e.x, e.y, e.z); burst(e.x, e.y + 0.2, e.z, ['#FFE45C', '#FFF4E2'], 14, { v: 5, up: 4 }); if (e.hit) { puffBall(e.x, e.y, e.z, '#FFF4E2', 1.5, 0.25); shake = Math.max(shake, 0.25); } },
      splash: (e) => burst(e.x, e.y, e.z, ['#BFEAFF', '#4FB3F2', '#fff'], 26, { v: 4, up: 7, size: 0.17, life: 0.8 }),
      spring: (e) => burst(e.x + 0.5, e.y + 1.1, e.z + 0.5, ['#35C2B4', '#E9FFFB'], 10, { v: 4, up: 3, size: 0.12 }),
      sizzle: (e) => burst(e.p.x, e.p.y, e.p.z, ['#FF7A1E', '#FFD23E'], 10, { v: 3, up: 4, size: 0.12 }),
      puff: (e) => burst(e.x + 0.5, e.y + 0.5, e.z + 0.5, '#fff', 12, { v: 2, up: 1, size: 0.24, life: 0.6, g: 2 }),
      pick: (e) => burst(e.x, e.y + 0.4, e.z, ['#FFD23E', '#FFF4E2'], 14, { v: 4, up: 4, size: 0.12 }),
      hop: (e) => { burst(e.b.x, e.b.y + 0.9, e.b.z, '#FFF4E2', 10, { v: 4, up: 2, size: 0.12 }); const o = people.get(e.b); if (o) o.sy = 0.6; },
      rocket: (e) => firework(e.x, e.y, e.z, e.n),
      note: (e) => { const m = new T.Mesh(plane, spriteMat(art.note, { by: 1 })), x = e.x + 0.5, y = e.y + 1.1, z = e.z + 0.5, s = (Math.random() - 0.5) * 0.8; m.renderOrder = 8; addFx(m, 0.9, (o, k) => { o.position.set(x + s * k, y + k * 1.9, z); o.rotation.y = yaw; o.scale.setScalar(0.45 + 0.3 * Math.min(1, k * 4)); o.material.opacity = Math.min(1, (1 - k) * 2.5); }); },
      arrived: (e) => burst(e.p.x, e.p.y + 0.8, e.p.z, ['#FFD23E', '#FFF4E2', COLORS[e.p.slot]], 30, { v: 6, up: 7, size: 0.15, life: 1.1, g: 10 }),
      moved: (e) => { const [x, z, y = 5] = e.at; for (let i = 0; i < (e.all ? 14 : 3); i++) later(0.3 + i * 0.45, () => firework(x + (Math.random() - 0.5) * (e.all ? 14 : 5), y + 1, z + (Math.random() - 0.5) * 4, i % 5, 3.4 + Math.random() * 1.6)); },
      pop: (e) => burst(e.p.x, e.p.y + 0.6, e.p.z, ['#BFEAFF', '#fff'], 16, { v: 4, up: 2, size: 0.1, life: 0.5 }),
      land: (e) => { const o = people.get(e.p); if (o) o.sy = 0.72; burst(e.p.x, e.p.y + 0.05, e.p.z, '#FFF4E2', 5, { v: 2.5, up: 1, size: 0.1, life: 0.35 }); },
      jump: (e) => { const o = people.get(e.p); if (o) o.sy = 1.25; },
      beam: (e) => { const m = new T.Mesh(new T.BoxGeometry(e.dir % 2 ? 20 : 0.5, 0.5, e.dir % 2 ? 0.5 : 20), glowMat('#FF5A6E', 0.95)); m.position.set(e.x + WY.DX[e.dir] * 10, e.y + 0.3, e.z + WY.DZ[e.dir] * 10); m.renderOrder = 8; addFx(m, 0.35, (o, k) => { o.scale.y = 1 - k; o.material.opacity = 1 - k; }); },
      spike: (e) => { const m = new T.Mesh(new T.ConeGeometry(0.2, 0.9, 8), new T.MeshBasicMaterial({ color: '#35C26B' })); const a = [e.from.x, e.from.y + 0.6, e.from.z], b = e.to; addFx(m, 0.35, (o, k) => { o.position.set(lerp(a[0], b.x, k), lerp(a[1], b.y + 0.5, k) + Math.sin(k * 3.14), lerp(a[2], b.z, k)); o.lookAt(b.x, b.y + 0.5, b.z); o.rotateX(Math.PI / 2); }); },
      win: (e) => e.all.forEach((p, i) => { burst(p.x, p.y + 1.2, p.z, ['#FFD23E', '#F0384F', '#2F8BF0', '#35C26B', '#fff'], 40, { v: 7, up: 9, size: 0.18, life: 2, g: 9 }); later(i * 0.3, () => firework(p.x, p.y + 1, p.z, i, 5)); }),
    };

    const wait = [], later = (t, run) => wait.push({ t, run });
    const strikes = new Map(), smokes = new Map(), fuses = new Map();
    const syncMap = (map, live, make, step) => { for (const [k, m] of map) if (!live.has(k)) { scene.remove(m); map.delete(k); } for (const k of live) { let m = map.get(k); if (!m) { m = make(k); scene.add(m); map.set(k, m); } step(m, k); } };

    // ------------------------------------------------------------ kamera i klatka

    const look = new T.Vector3(16, 3, 11), from = new T.Vector3(); let dist = 30, yaw = 0, shake = 0, time = 0, zone = 0, skyKey = '', slow = 0, quality = 2, ratio = 1;
    const view = { quarter: 0, night: false, ready, info: () => ({ quality, calls: gl.info.render.calls, triangles: gl.info.render.triangles }) };
    const skyC = [new T.Color('#3FA9F5'), new T.Color('#BDE9FF')], tmp = new T.Color();

    view.resize = (r) => { ratio = r; gl.setPixelRatio(r * [0.6, 0.8, 1][quality]); gl.setSize(1600, 900, false); };
    view.reset = (S) => {
      for (const p of [...people.keys()]) dropPerson(p);
      for (const [, o] of things) scene.remove(o.m, o.s); things.clear(); bit.length = 0; for (const f of fx) scene.remove(f.m); fx.length = wait.length = 0;
      const c = S.mode === 'climb'; look.set(S.world.w / 2, c ? 4.6 : 3, S.world.d / 2 + (c ? 0 : 1)); dist = c ? 27 : 44; yaw = (view.quarter * Math.PI) / 2; S.dirty = true;
    };
    // Gdzie na ekranie (w układzie 1600 × 900) jest punkt świata.
    view.project = (x, y, z) => { V.set(x, y, z).project(cam); return [(V.x + 1) * 800, (1 - V.y) * 450]; };

    function camera(S, dt) {
      const k = Math.min(1, dt * 3.2), climb = S.mode === 'climb', list = S.demo ? [] : S.players;
      let pitch = 0.3, want = 27.5, tx = S.world.w / 2, ty = S.camY + 1.5, tz = S.world.d / 2;
      if (!climb) {
        pitch = 0.66; tx = S.world.w / 2; ty = S.demo ? 1.5 : 3; tz = S.world.d / 2 + 0.5; want = S.demo ? 40 : 43;
        if (list.length) { // kadr obejmuje wszystkich i trochę miejsca dookoła
          const xs = list.map((p) => p.x), ys = list.map((p) => p.y), zs = list.map((p) => p.z), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), e = Math.min(...ys), f = Math.max(...ys);
          const q = Math.abs(Math.cos(yaw)) > 0.7, wide = q ? b - a : d - c, deep = q ? d - c : b - a;
          want = Math.min(46, Math.max(19, 13 + Math.max(wide * 1.0, deep * 1.35 + (f - e) * 1.2)));
          const pull = Math.min(1, (46 - want) / 14); tx = lerp(tx, (a + b) / 2, pull); tz = lerp(tz, (c + d) / 2, pull); ty = lerp(ty, (e + f) / 2 + 0.6, pull);
        }
      }
      const goal = climb ? 0 : (view.quarter * Math.PI) / 2; let dy = goal - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * 7); uni.uYaw.value = yaw;
      look.x = lerp(look.x, tx, k); look.y = lerp(look.y, ty, climb ? Math.min(1, dt * 5) : k); look.z = lerp(look.z, tz, k); dist = lerp(dist, want, k);
      from.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); from.x += (Math.random() - 0.5) * shake; from.y += (Math.random() - 0.5) * shake; }
      cam.position.copy(from); cam.lookAt(look);
      const r = climb ? 15 : Math.min(26, dist * 0.62); sun.target.position.copy(look); sun.position.set(look.x - 14, look.y + 30, look.z + 17);
      const sc = sun.shadow.camera; if (Math.abs(sc.right - r) > 0.5) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 80; sc.updateProjectionMatrix(); }
    }

    function heavens(S, dt) {
      const climb = S.mode === 'climb', n = !climb && view.night ? 1 : 0;
      uni.uNight.value = lerp(uni.uNight.value, n, Math.min(1, dt * 3));
      const u = uni.uNight.value; zone = climb ? Math.max(0, WY.zoneAt(S.camY)) : 0;
      const top = climb && zone === 4 ? 0.35 : 0; sun.intensity = lerp(2.1, 0.35, u) * (1 - top * 0.5); sky.intensity = lerp(1.75, 0.62, u); sky.color.set(u > 0.5 ? 0xa9a4ff : 0xe4f3ff);
      const pair = climb ? SKIES.climb[zone] : SKIES[view.night ? 'night' : 'day'];
      for (const i of [0, 1]) skyC[i].lerp(tmp.set(pair[i]), Math.min(1, dt * 1.5));
      const key = `linear-gradient(#${skyC[0].getHexString()}, #${skyC[1].getHexString()} 78%)`;
      if (key !== skyKey) { skyKey = key; canvas.style.background = key; }
    }

    const groundBelow = (S, x, y, z) => { const t = S.world.top(Math.floor(x), Math.floor(z), Math.floor(y + 0.05)); return t < S.water ? -99 : t; };

    function drawPeople(S, dt) {
      const all = S.players.concat(S.guests), ask = S.zoo && !S.demo && S.zoo.ask;
      for (const p of [...people.keys()]) if (!all.includes(p)) dropPerson(p);
      for (const p of all) {
        let o = people.get(p); if (o && o.hero !== p.hero.id) { dropPerson(p); o = null; } if (!o) o = person(p);
        const h = p.hero, pick = p.state === 'pick', bub = p.state === 'bubble' || pick, W = Math.max(1.3, Math.min(2.25, 1.28 / Math.sqrt(o.k)));
        const lift = pick ? 1.1 + Math.sin(time * 2.4 + p.slot) * 0.12 : 0, run = p.ground ? Math.min(1, p.go / 3) : 0;
        o.phase += dt * (5 + p.go * 2.6); o.sy = lerp(o.sy, 1, Math.min(1, dt * 11)); o.face = lerp(o.face, p.face, Math.min(1, dt * 16)); o.roll = lerp(o.roll, p.stun > 0 ? 1.45 : 0, Math.min(1, dt * 14));
        const hop = run * Math.abs(Math.sin(o.phase)) * (h.motion === 'bounce' ? 0.34 : h.motion === 'wave' ? 0.05 : 0.15), sway = run * Math.sin(o.phase) * 0.07, air = p.ground || bub ? 0 : Math.max(-0.2, Math.min(0.2, p.vy * 0.018)), sy = o.sy * (1 + air) * (1 + Math.sin(time * 2.6 + p.slot * 2) * 0.014);
        o.g.position.set(p.x, p.y + lift + 0.02, p.z); o.g.rotation.y = yaw;
        const sx = W / Math.sqrt(Math.max(0.5, sy)) * (Math.abs(o.face) < 0.15 ? 0.15 * Math.sign(o.face || 1) : o.face);
        for (const m of [o.body, o.ghost]) { m.scale.set(sx, W * o.k * sy * 1.04, 1); m.position.y = hop + (o.roll > 0.1 ? 0.25 * o.roll : 0); m.rotation.z = sway - o.roll * p.face; }
        o.body.material.opacity = p.safe > 0 && !pick ? 0.55 + 0.45 * Math.sin(time * 22) ** 2 : 1; o.body.material.color.set(p.flash > 0 ? 0xff8080 : p.shield > 0 ? 0xffe9a0 : 0xffffff);
        const tall = W * o.k; o.pin.position.y = tall + 0.22 + lift * 0.1; o.pin.visible = p.npc ? ask === p.hero.id : !pick && !S.demo; if (p.npc) o.pin.position.y += Math.abs(Math.sin(time * 3)) * 0.15; o.bubble.visible = bub || p.shield > 0; o.bubble.position.y = tall / 2 - 1.05; o.stars.visible = p.stun > 0; o.stars.position.set(0, 0.75, 0); o.stars.rotation.z = Math.sin(time * 9) * 0.15;
        if (p.fast > 0 && run > 0.3 && Math.random() < 0.5) burst(p.x, p.y + 0.3, p.z, h.color, 1, { v: 1, up: 1, size: 0.12, life: 0.4 });
        const gy = groundBelow(S, p.x, p.y, p.z), up = p.y + lift - gy; o.shade.visible = gy > -50; o.ring.visible = o.shade.visible && !pick && !S.demo && !p.npc; o.shade.position.set(p.x, gy + 0.02, p.z); o.shade.scale.setScalar(Math.max(0.5, 1.25 - up * 0.08)); o.ring.position.set(p.x, gy + 0.03, p.z);
        // Podpowiedzi: gdzie stanie klocek i co zostanie wykopane
        if (p.party > 0 && Math.random() < dt * 3) burst(p.x, p.y + tall, p.z, ['#FF7BB0', '#FFD23E', '#FFF4E2'], 3, { v: 1.5, up: 3, size: 0.13, life: 0.9, g: 4 });
        const on = !S.demo && !p.npc && p.state === 'play' && p.stun <= 0 && !S.over, t = on ? WY.targets(S, p) : {}, show = t.build && (S.mode === 'build' || p.blocks > 0);
        o.build.visible = o.fill.visible = !!show; if (show) { o.build.position.set(t.build[0] + 0.5, t.build[1] + 0.5, t.build[2] + 0.5); o.fill.position.copy(o.build.position); o.fill.material.opacity = 0.16 + 0.07 * Math.sin(time * 5); }
        o.dig.visible = !!(t.dig && p.input.hold && p.input.hold.dig); if (o.dig.visible) o.dig.position.set(t.dig[0] + 0.5, t.dig[1] + 0.5, t.dig[2] + 0.5);
      }
    }

    function drawThings(S) {
      for (const [it, o] of things) if (!S.items.includes(it)) { scene.remove(o.m, o.s); things.delete(it); }
      for (const it of S.items) { const o = things.get(it) || thing(it); o.m.position.set(it.x, it.y + Math.sin(time * 2.6 + it.n) * 0.07, it.z); o.m.rotation.y = yaw; const gy = groundBelow(S, it.x, it.y, it.z); o.s.visible = gy > -50; o.s.position.set(it.x, gy + 0.02, it.z); }
      syncMap(strikes, new Set(S.strikes), () => ground(art.warn), (m, s) => { m.position.set(s.x + 0.5, s.y + 0.04, s.z + 0.5); const k = 1 - s.t / 1.5; m.scale.setScalar(2.6 - k * 0.9 + Math.sin(time * 16) * 0.1); m.material.opacity = 0.55 + 0.45 * k; });
      syncMap(smokes, new Set(S.clouds), () => { const m = new T.Mesh(plane, spriteMat(art.smoke, { by: 1 })); m.renderOrder = 7; return m; }, (m, c) => { m.position.set(c.x, c.y - 1.4, c.z); m.rotation.y = yaw; m.scale.setScalar(3.4 + Math.sin(time * 3) * 0.15); m.material.opacity = Math.min(0.75, c.t * 0.5); });
      const w = S.world; syncMap(fuses, new Set(S.fuses.keys()), () => new T.Mesh(new T.BoxGeometry(1.06, 1.06, 1.06), glowMat('#fff', 0.5)), (m, i) => { m.position.set((i % w.w) + 0.5, Math.floor(i / (w.w * w.d)) + 0.5, (Math.floor(i / w.w) % w.d) + 0.5); const t = S.fuses.get(i); m.material.opacity = Math.sin(time * (10 + 20 / (0.3 + t))) > 0 ? 0.75 : 0.05; m.scale.setScalar(1 + Math.max(0, 0.5 - t) * 0.3); });
    }

    function drawBits(dt) {
      let n = 0, u = 0;
      for (let i = wait.length - 1; i >= 0; i--) if ((wait[i].t -= dt) <= 0) wait.splice(i, 1)[0].run();
      for (let i = bit.length - 1; i >= 0; i--) { const b = bit[i]; b.t += dt; if (b.t > b.d) { bit.splice(i, 1); continue; } b.vy -= b.g * dt; if (b.drag) { const k = Math.max(0, 1 - b.drag * dt); b.vx *= k; b.vy *= k; b.vz *= k; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
      for (const b of bit) { EU.set(b.t * 7, b.t * 5, 0); Q.setFromEuler(EU); V.set(b.x, b.y, b.z); SC.setScalar(b.s * Math.min(1, (b.d - b.t) * 5)); M.compose(V, Q, SC); COL.set(b.c); if (b.lit) { sparks.setMatrixAt(u, M); sparks.setColorAt(u++, COL); } else { bits.setMatrixAt(n, M); bits.setColorAt(n++, COL); } }
      bits.count = n; sparks.count = u; for (const m of [bits, sparks]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t >= f.d) { scene.remove(f.m); f.m.material.dispose(); if (f.m.geometry !== ballGeo && f.m.geometry !== plane) f.m.geometry.dispose(); fx.splice(i, 1); if (f.end) f.end(); } else f.step(f.m, f.t / f.d); }
    }

    // Na słabszym komputerze obraz sam obniża jakość, żeby gra szła płynnie.
    function pace(dt) {
      if (view.fixed || dt > 0.25) return;
      slow = dt > 1 / 38 ? slow + dt : Math.max(0, slow - dt * 2);
      if (slow > 2.5 && quality > 0) { quality--; slow = -2; if (quality === 0) { gl.shadowMap.enabled = false; sun.castShadow = false; for (const k in mats) mats[k].needsUpdate = true; } view.resize(ratio); }
    }

    view.draw = (S, dt, real = dt) => {
      time += dt; uni.uTime.value = time; pace(real);
      if (S.dirty) { S.dirty = false; const g = buildGeometry(S.world, S.mode === 'build'); for (const k in land) { land[k].geometry.dispose(); land[k].geometry = g[k]; } }
      for (const e of S.ev) if (EVENTS[e.t]) EVENTS[e.t](e);
      camera(S, dt); heavens(S, dt); drawPeople(S, dt); drawThings(S); drawBits(dt);
      sea.position.set(Math.round(look.x), S.water, Math.round(look.z));
      gl.render(scene, cam);
    };
    return view;
  };
})();
