// Plansze. Zapisana jest lewa górna ćwiartka (9 × 6 pól), reszta powstaje przez odbicie,
// więc każdy narożnik startowy jest tak samo dobry.
//
// #  ściana, której nic nie zburzy      .  tu może stanąć skrzynia
//    (spacja) zawsze puste pole         o  krzak, w którym można się schować
// v  gejzer lawy
globalThis.SZ = globalThis.SZ || {};

SZ.W = 17;
SZ.H = 11;

SZ.MAPS = [
  {
    id: 'wybieg', name: 'Wybieg', hint: 'W krzakach można się schować.', crates: 0.7,
    quarter: [
      '#########',
      '#  ..o...',
      '# #.##.#.',
      '#..o...#.',
      '#.##.#..o',
      '#....#.o.',
    ],
  },
  {
    id: 'wulkan', name: 'Wulkan', hint: 'Gejzery najpierw bulgoczą, potem strzelają lawą.', crates: 0.68,
    quarter: [
      '#########',
      '#  ...#..',
      '# .#..#.v',
      '#.##.....',
      '#...v#.#.',
      '#.#...v.#',
    ],
  },
  {
    id: 'zatoka', name: 'Zatoka', hint: 'Prąd przy brzegu niesie dookoła planszy.', crates: 0.78,
    quarter: [
      '#########',
      '#  ......',
      '# ##.##.#',
      '#.#....#.',
      '#...#..#.',
      '#.#.#....',
    ],
    // x1, y1, x2, y2, kierunek (0 góra, 1 prawo, 2 dół, 3 lewo)
    currents: [[4, 1, 12, 1, 1], [15, 3, 15, 7, 2], [4, 9, 12, 9, 3], [1, 3, 1, 7, 0]],
  },
];

// Narożniki startowe w kolejności graczy.
SZ.SPAWNS = [[1, 1], [15, 1], [15, 9], [1, 9]];

SZ.expandMap = function (map) {
  const rows = [];
  for (let y = 0; y < SZ.H; y++) {
    const q = map.quarter[y <= 5 ? y : 10 - y];
    let r = '';
    for (let x = 0; x < SZ.W; x++) r += q[x <= 8 ? x : 16 - x];
    rows.push(r);
  }
  return rows;
};
