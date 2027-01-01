// Prosty bot do sprawdzania wież: idzie od wysepki do wysepki, dobudowuje pod sobą i przed sobą.
const { WY } = require('./load-wyspa');
module.exports = function climber(S, p) {
  let n = 0, last = 0, stuck = 0, rise = false, calm = 0, panic = 0, way = 0, spot = [0, 0];
  const luck = WY.random(S.seed);
  const W = S.world, flo = Math.floor;
  return () => {
    const inp = { move: [0, 0], dir: -1, hold: {} }; p.input = inp;
    if (p.state !== 'play') return;
    while (n < S.path.length && p.ground && p.y >= S.path[n].y - 0.01) n++;
    if (S.path[n - 1] && p.y < S.path[n - 1].y - 2) n = Math.max(0, S.path.findIndex((q) => q.y > p.y));
    const t = S.path[n] || { x0: 5, x1: 14, x: 10, y: WY.SUMMIT, z: 3, z0: 1, z1: 5 };
    // Utknął: przez chwilę skacze i kopie w losową stronę.
    if (Math.hypot(p.x - spot[0], p.y - spot[1]) > 2) { spot = [p.x, p.y]; calm = 0; } else if (++calm > 300 && !panic) { panic = 80; way = flo(luck() * 4); }
    if (panic) { panic--; if (!panic) calm = 120; inp.dir = way; inp.move = [WY.DX[way], WY.DZ[way]]; inp.dig = panic % 14 === 0; inp.jump = panic % 30 === 0; return; }
    if (p.y > last + 0.9 || p.y < last - 2) { last = p.y; stuck = 0; } else stuck++;
    // Idzie w stronę punktu i stawia klocek, gdy przed nim jest dziura.
    const go = (x, z) => {
      const dx = x - p.x, dz = z - p.z;
      if (Math.hypot(dx, dz) < 0.2) return false;
      const d = Math.abs(dx) > 0.2 ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0, fx = flo(p.x + WY.DX[d] * 0.55), fz = flo(p.z + WY.DZ[d] * 0.55), y = flo(p.y + 0.05);
      inp.dir = d;
      const hole = W.inside(fx, y, fz) && !W.solid(fx, y - 1, fz) && !W.solid(fx, y - 2, fz);
      if (hole && p.ground && p.blocks > 0) { inp.build = true; return true; }
      const wall = W.solid(fx, y, fz) && W.solid(fx, y + 1, fz);
      if (wall && p.ground) inp.dig = S.time % 0.4 < 0.02;
      inp.move = [WY.DX[d] * (d % 2 ? Math.min(1, Math.abs(dx) * 3) : 0), WY.DZ[d] * (d % 2 ? 0 : Math.min(1, Math.abs(dz) * 3))];
      return true;
    };
    const gift = S.items.filter((i) => i.kind !== 'trophy' && Math.abs(i.y - p.y) < 1.2 && Math.hypot(i.x - p.x, i.z - p.z) < 5).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const edge = [t.x0 - 0.5, t.x1 + 1.5].filter((x) => x > 0.4 && x < W.w - 0.4).sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0];
    if (!p.ground && rise) { if (p.vy < 2) inp.build = true; return; }
    rise = false;
    if (gift && stuck < 200) go(gift.x, gift.z);
    else if (p.y >= t.y - 1.05) go(t.x + 0.5, t.z + 0.5);
    else if (p.blocks < 2 && p.ground) { inp.dir = (flo(stuck / 20) % 4); inp.dig = stuck % 20 === 10; }
    else if (Math.abs(p.x - edge) > 0.25) go(edge, p.z);
    else if (p.ground) {
      const x = flo(p.x), z = flo(p.z), y = flo(p.y + 0.05);
      if (W.solid(x, y + 1, z) || W.solid(x, y + 2, z)) { inp.dir = 0; inp.dig = stuck % 10 === 0; } else { inp.jump = true; rise = true; }
    }
  };
};
