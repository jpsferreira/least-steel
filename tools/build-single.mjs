// Builds play.html: the whole game in one file that opens by double-clicking (no server, no scoreboard).
// Run with: npm run build:single   (re-run after changing index.html or src/)
// Every module app.js imports (except board.js and config.js, which are online-only) must be inlined here.
import {readFileSync, writeFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strip = s => s
  .replace(/^import[^;]*;\s*$/gm, '')
  .replace(/^export\s+(const|function|let)/gm, '$1');
const core = strip(read('src/core.js')) + '\n' + strip(read('src/best-designs.js')) + '\n' + strip(read('src/sketch.js'));
const app = strip(read('src/app.js'))
  .replace(/\bboard\.[a-z]+\([^;]*?\);/gi, '');   // \b: don't touch clipboard.writeText           // no scoreboard offline
let html = read('index.html')
  // play.html may be opened away from fonts/, so it carries the fonts as data URLs
  .replace(/url\(fonts\/([\w.-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(new URL('../fonts/' + f, import.meta.url)).toString('base64')})`)
  .replace(/<link rel="preload" href="fonts\/[^>]*>\n/, '');
if (/(url\(|href=")fonts\//.test(html)) throw new Error('play.html would still point into fonts/');
const tag = '<script type="module" src="src/app.js"></script>';
if (!html.includes(tag)) throw new Error('script tag not found in index.html');
html = html.replace(tag, () => `<script>\n{\n${core}\n${app}\n}\n</script>`)
  .replace(' puzzle book</title>', ' puzzle book (offline)</title>');
// fail the build rather than ship a page that doesn't run
const body = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
try { new Function(body); } catch (e) { throw new Error('play.html would not run: ' + e.message); }
writeFileSync(new URL('../play.html', import.meta.url), html);
console.log('play.html written', html.length, 'bytes');
