// Ładuje skrypty gry do Node, w tej samej kolejności co index.html.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['heroes', 'maps', 'engine', 'bots']) {
  const p = path.join(__dirname, '..', 'js', f + '.js');
  vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p });
}
module.exports = globalThis.SZ;
