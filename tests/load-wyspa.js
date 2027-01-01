// Ładuje zasady Wyspy Klocków do Node, w tej samej kolejności co wyspa.html.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['js/heroes.js', 'wyspa/blocks.js', 'wyspa/world.js', 'wyspa/sim.js', 'wyspa/zoo.js']) {
  const p = path.join(__dirname, '..', f);
  vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p });
}
module.exports = { WY: globalThis.WY, SZ: globalThis.SZ };
