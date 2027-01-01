// Pakuje assets/heroes/*.webp do jednego skryptu z data URI.
// Po co: strona otwarta dwuklikiem (file://) nie może użyć zwykłych obrazków jako tekstur WebGL.
// Uruchom po każdej zmianie grafik: node tools/pack-heroes.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../assets/heroes/', import.meta.url), out = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.webp')).sort()) out[f.slice(0, -5)] = 'data:image/webp;base64,' + readFileSync(new URL(f, dir)).toString('base64');
writeFileSync(new URL('../assets/heroes.data.js', import.meta.url), `// Plik generowany przez tools/pack-heroes.mjs, nie edytuj ręcznie.\nglobalThis.SZ = globalThis.SZ || {};\nSZ.HERO_IMAGES = ${JSON.stringify(out, null, 1)};\n`);
