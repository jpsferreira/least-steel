// Finds the cheapest passing design for each level and suggests star targets.
//   npm run tune                 report only
//   npm run tune -- --write      also update stars in src/core.js and test/best-designs.json
//   npm run tune -- bridge       one level only (add --tries=20000 for a longer search)
// Search: random designs, then greedy improvement (lighter sections, cheaper supports) until stuck.
import {readFileSync, writeFileSync} from 'node:fs';
import {LV, SECS, SUPS, build, solve, grade, designOf, applyDesign} from '../src/core.js';

const args = process.argv.slice(2);
const write = args.includes('--write');
const tries = +(args.find(a => a.startsWith('--tries=')) || '=4000').split('=')[1];
const only = args.filter(a => !a.startsWith('--'));
const bestFile = new URL('../test/best-designs.json', import.meta.url);
let known = {};
try { known = JSON.parse(readFileSync(bestFile, 'utf8')); } catch {}

let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

function improve(L, md, r) {
  for (let again = true; again;) {
    again = false;
    for (const b of md.members) for (let s = b.opt ? -1 : 0; s < b.sec; s++) {
      const o = b.sec; b.sec = s;
      const r2 = solve(md);
      if (grade(r2, L).pass && r2.cost < r.cost) { r = r2; again = true; break; }
      b.sec = o;
    }
    for (const p of md.nodes) if (p.can) for (const s of SUPS) {
      const o = p.sup; p.sup = s;
      const r2 = solve(md);
      if (grade(r2, L).pass && r2.cost < r.cost) { r = r2; again = true; } else p.sup = o;
    }
  }
  return r;
}

function search(L) {
  let best = null;
  const start = known[L.id] ? [known[L.id]] : [];
  for (let t = 0; t < tries + start.length; t++) {
    let md;
    if (t < start.length) { try { md = applyDesign(L, start[t]); } catch { continue; } }
    else {
      md = build(L);
      md.nodes.forEach(p => { if (p.can) p.sup = SUPS[Math.floor(rnd() * 4)]; });
      md.members.forEach(b => { b.sec = b.opt && rnd() < 0.4 ? -1 : Math.floor(rnd() * SECS.length); });
    }
    let r = solve(md);
    if (!grade(r, L).pass) continue;
    r = improve(L, md, r);
    if (!best || r.cost < best.cost) best = {cost: r.cost, design: designOf(md)};
  }
  return best;
}

const round10 = x => Math.round(x / 10) * 10;
let src = readFileSync(new URL('../src/core.js', import.meta.url), 'utf8');
for (const L of LV) {
  if (L.sandbox || (only.length && !only.includes(L.id))) continue;
  const b = search(L);
  if (!b) { console.log(`${L.id}: no passing design found, check the level`); continue; }
  const stars = [Math.max(round10(b.cost * 1.06), Math.ceil(b.cost / 10) * 10), round10(b.cost * 1.35)];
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
  writeFileSync(bestFile, '{\n' + Object.entries(known).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  console.log('Updated src/core.js stars and test/best-designs.json. If a level was already public, bump its v.');
}
