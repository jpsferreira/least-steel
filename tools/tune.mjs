// Finds the cheapest passing design for each level and suggests star targets.
//   npm run tune                 report only
//   npm run tune -- --write      also update stars in src/core.js and src/best-designs.js
//   npm run tune -- bridge       one level only (add --tries=20000 for a longer search)
// Search (search() in src/core.js): random designs, then greedy improvement (lighter sections, cheaper supports) until stuck.
import {readFileSync, writeFileSync} from 'node:fs';
import {LV, search, starsFor} from '../src/core.js';
import {BEST} from '../src/best-designs.js';

const args = process.argv.slice(2);
const write = args.includes('--write');
const tries = +(args.find(a => a.startsWith('--tries=')) || '=4000').split('=')[1];
const only = args.filter(a => !a.startsWith('--'));
const bestFile = new URL('../src/best-designs.js', import.meta.url);
const known = {...BEST};

const searchLevel = L => search(L, tries, 12345, known[L.id] ? [known[L.id]] : []);
let src = readFileSync(new URL('../src/core.js', import.meta.url), 'utf8');
for (const L of LV) {
  if (L.sandbox || (only.length && !only.includes(L.id))) continue;
  const b = searchLevel(L);
  if (!b) { console.log(`${L.id}: no passing design found, check the level`); continue; }
  const stars = starsFor(b.cost);
  console.log(`${L.id.padEnd(11)} best ${String(b.cost).padStart(5)}  stars now [${L.stars}]  suggested [${stars}]  design ${JSON.stringify(b.design)}`);
  if (write) {
    known[L.id] = b.design;
    const re = new RegExp(`(\\{id:'${L.id}',v:\\d+,[^\\n]*?stars:\\[)\\d+,\\d+(\\])`);
    if (!re.test(src)) throw new Error('could not find stars for ' + L.id);
    src = src.replace(re, `$1${stars[0]},${stars[1]}$2`);
  }
}
if (write) {
  writeFileSync(new URL('../src/core.js', import.meta.url), src);
  const order = LV.map(l => l.id).filter(id => known[id]);
  writeFileSync(bestFile, '// Cheapest known design per level, written by `npm run tune -- --write`.\n// The tests prove each level can earn 3 stars; the game shows it as "Compare" after you earn 3 stars.\nexport const BEST={\n' + order.map(id => ` ${id}:${JSON.stringify(known[id])}`).join(',\n') + '\n};\n');
  console.log('Updated src/core.js stars and src/best-designs.js. If a level was already public, bump its v.');
}
