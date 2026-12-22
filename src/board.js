// Scoreboard client. Sends designs (not scores) to the Worker, which re-checks them.
import {API, CONTACT} from './config.js';
import {designOf} from './core.js';

const $ = id => document.getElementById(id);
const NAME = /^[\p{L}\p{N} _.\-]{2,16}$/u;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('beamlab:' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('beamlab:' + k, JSON.stringify(v)); } catch (e) {} },
};
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export const online = !!API;
const newKey = () => crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
let key = store.get('key');
if (!key) { key = newKey(); store.set('key', key); }
let name = store.get('name') || '';
let tab = 'level', level = null, last = null, timer = 0, toast = () => {}, seq = 0, posting = null;

async function call(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(API.replace(/\/$/, '') + path, {
    method,
    headers: {'X-Player-Key': key, ...(body ? {'Content-Type': 'application/json'} : {})},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Scoreboard unavailable');
  return data;
}
const subKey = L => `sub:${L.id}:${L.v}`;
const msg = t => { $('bmsg').textContent = t; };

function render(data) {
  const rows = $('rows'), ov = tab === 'overall';
  if (!data.top.length) { rows.innerHTML = ''; msg(ov ? 'No scores yet. Solve a level to be first.' : 'No one has posted this level yet. Pass it to be first.'); return; }
  let h = data.top.map(e => `<li class="${e.you ? 'you' : ''}"><span class="r">${e.rank}</span><span class="n">${esc(e.name)}</span><span>${ov ? esc(e.pts) + ' pts' : esc(e.cost)}</span></li>`).join('');
  const y = data.you;
  if (y && !data.top.some(e => e.you)) h += `<li class="gap">⋯</li><li class="you"><span class="r">${esc(y.rank)}</span><span class="n">${esc(name || 'You')}</span><span>${ov ? esc(y.pts) + ' pts' : esc(y.cost)}</span></li>`;
  rows.innerHTML = h;
  msg(ov ? `${data.total} players. Points per level: 1000 × best cost ÷ your cost.`
         : `${data.total} ${data.total === 1 ? 'player' : 'players'} · lowest cost wins, earliest breaks ties.${y ? '' : name ? ' Pass the level to post your design.' : ''}`);
}

export async function refresh() {
  if (!online || !level) return;
  const my = ++seq;
  if (tab === 'level' && (level.sandbox || level.tut || level.custom)) { $('rows').innerHTML = ''; msg(level.custom ? 'Custom levels have no scoreboard.' : `The ${level.sandbox ? 'sandbox' : 'tutorial'} has no scoreboard.`); return; }
  try {
    const data = await call(tab === 'overall' ? '/api/overall?limit=10' : `/api/levels/${level.id}?limit=10`);
    if (my === seq) render(data);
  } catch (e) { if (my === seq) msg(e.message); }
}

async function post(L, md, cost) {
  try {
    const data = await call('/api/submit', {level: L.id, v: L.v, name, design: designOf(md)});
    store.set(subKey(L), data.you.cost);
    if (data.you.cost === cost) toast(`Posted: #${data.you.rank} of ${data.total} on ${L.name}`);
    if (level === L && tab === 'level') render(data); else refresh();
  } catch (e) { msg(e.message); }
}

// Called by the game after every change. Posts a passing design once it beats your posted best.
export function changed(L, g, md, res) {
  if (!online || L.sandbox || L.tut || L.custom) return;
  clearTimeout(timer);
  if (!g.pass) return;
  const posted = store.get(subKey(L));
  if (posted != null && res.cost >= posted) return;
  if (!name) { msg('Add a name below to post this design.'); return; }
  const snap = JSON.parse(JSON.stringify(md)), cost = res.cost;
  timer = setTimeout(() => { posting = post(L, snap, cost); }, 1200);
}

// Deletes this player on the server, then everything here that ties the browser to them.
async function forget() {
  clearTimeout(timer);
  await posting;   // a post still on its way would bring the entry back
  await call('/api/me', null, 'DELETE');
  name = ''; store.set('name', ''); $('nick').value = '';
  Object.keys(localStorage).filter(k => k.startsWith('beamlab:sub:')).forEach(k => localStorage.removeItem(k));
  key = newKey(); store.set('key', key);
  refresh();
}

export function show(L) { level = L; last = null; if (online) refresh(); }

export function init(opts) {
  toast = opts.toast || toast;
  if (!online) return;
  $('board').hidden = false;
  $('nick').value = name;
  $('board').addEventListener('click', ev => {
    const b = ev.target.closest('[data-b]'); if (!b) return;
    tab = b.dataset.b;
    $('board').querySelectorAll('[data-b]').forEach(x => x.setAttribute('aria-pressed', x === b));
    refresh();
  });
  $('contact').textContent = CONTACT;
  $('forget').addEventListener('click', async () => {
    const b = $('forget'), say = t => { $('forgetS').textContent = t; };
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; say('This removes your name and all your posted scores. Stars on this device stay.'); return; }
    b.disabled = true;
    try { await forget(); say('Your entry is deleted. To post again, save a name.'); }
    catch (e) { say(`Nothing was deleted: ${e.message}. Try again.`); }
    b.disabled = false; delete b.dataset.sure; b.textContent = 'Delete my scoreboard entry';
  });
  $('nameF').addEventListener('submit', ev => {
    ev.preventDefault();
    const v = $('nick').value.trim().replace(/\s+/g, ' ');
    if (!NAME.test(v)) { msg('Use 2–16 letters, digits, spaces, _ . or -'); return; }
    name = v; store.set('name', name); toast('Name saved');
    opts.recheck && opts.recheck();
    refresh();
  });
}
