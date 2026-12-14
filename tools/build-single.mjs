// Builds play.html: the whole game in one file that opens by double-clicking (no server, no scoreboard).
// Run with: npm run build:single   (re-run after changing index.html or src/)
// Every module app.js imports (except board.js and config.js, which are online-only) must be inlined here.
import {readFileSync, writeFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strip = s => s
  .replace(/^import[^;]*;\s*$/gm, '')
  .replace(/^export\s+(const|function|let)/gm, '$1');
const core = strip(read('src/core.js')) + '\n' + strip(read('src/best-designs.js'));
const app = strip(read('src/app.js'))
  .replace(/board\.[a-z]+\([^;]*?\);/gi, '');           // no scoreboard offline
let html = read('index.html');
const tag = '<script type="module" src="src/app.js"></script>';
if (!html.includes(tag)) throw new Error('script tag not found in index.html');
html = html.replace(tag, () => `<script>\n{\n${core}\n${app}\n}\n</script>`)
  .replace('<title>Beam lab</title>', '<title>Beam lab (offline)</title>');
writeFileSync(new URL('../play.html', import.meta.url), html);
console.log('play.html written', html.length, 'bytes');
