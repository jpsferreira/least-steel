// Least Steel scoreboard: a Cloudflare Worker with a D1 database.
// The browser never sends a score. It sends the design (supports and sections);
// this Worker rebuilds the level, runs the same solver as the game, and stores the cost
// only if the design really passes.
import {LV, applyDesign, analyse, grade, points} from '../../src/core.js';

const LEVELS = Object.fromEntries(LV.filter(l => !l.sandbox && !l.tut).map(l => [l.id, l]));
const NAME = /^[\p{L}\p{N} _.\-]{2,16}$/u;
// Short and deliberately incomplete: extend it, or swap in a proper filter, as needed.
const BLOCKED = ['admin', 'moderator', 'fuck', 'shit', 'nigg', 'fag', 'cunt', 'rape', 'nazi', 'hitler'];
const PER_MINUTE = 30; // submissions per IP per minute

const now = () => Date.now();
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function cors(env, req) {
  const allow = (env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim());
  const origin = req.headers.get('Origin') || '';
  const o = allow.includes('*') ? '*' : allow.includes(origin) ? origin : allow[0];
  return {
    'Access-Control-Allow-Origin': o,
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Player-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (h, data, status = 200, cache = 0) => new Response(JSON.stringify(data), {
  status,
  headers: {...h, 'Content-Type': 'application/json', 'Cache-Control': cache ? `public, max-age=${cache}` : 'no-store'},
});
const playerId = async req => {
  const k = req.headers.get('X-Player-Key') || '';
  return /^[0-9a-f-]{20,64}$/i.test(k) ? sha('player:' + k) : null;
};

async function rateLimited(env, req) {
  const ip = await sha('ip:' + (req.headers.get('CF-Connecting-IP') || 'local') + (env.SALT || ''));
  const minute = Math.floor(now() / 60000);
  const row = await env.DB.prepare(
    'INSERT INTO hits(ip,minute,n) VALUES(?,?,1) ON CONFLICT(ip,minute) DO UPDATE SET n=n+1 RETURNING n'
  ).bind(ip, minute).first();
  return row.n > PER_MINUTE;
}

async function levelTop(env, L, me, limit) {
  const {results} = await env.DB.prepare(
    `SELECT p.name, s.cost, s.at, s.player FROM scores s JOIN players p ON p.player=s.player
     WHERE s.level=? AND s.v=? ORDER BY s.cost ASC, s.at ASC LIMIT ?`
  ).bind(L.id, L.v, limit).all();
  const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE level=? AND v=?').bind(L.id, L.v).first()).n;
  let you = null;
  if (me) {
    const mine = await env.DB.prepare('SELECT cost, at FROM scores WHERE level=? AND v=? AND player=?').bind(L.id, L.v, me).first();
    if (mine) {
      const ahead = await env.DB.prepare(
        'SELECT COUNT(*) AS n FROM scores WHERE level=? AND v=? AND (cost<? OR (cost=? AND at<?))'
      ).bind(L.id, L.v, mine.cost, mine.cost, mine.at).first();
      you = {rank: ahead.n + 1, cost: mine.cost};
    }
  }
  return {
    level: L.id, v: L.v, total, you,
    top: results.map((r, i) => ({rank: i + 1, name: r.name, cost: r.cost, at: r.at, you: r.player === me})),
  };
}

async function overall(env, me, limit) {
  const keys = Object.values(LEVELS).map(L => `${L.id}:${L.v}`);
  const marks = keys.map(() => '?').join(',');
  const {results} = await env.DB.prepare(
    `WITH cur AS (SELECT * FROM scores WHERE level||':'||v IN (${marks})),
          b AS (SELECT level, MIN(cost) AS best FROM cur GROUP BY level)
     SELECT c.player, p.name, c.cost, b.best FROM cur c JOIN b USING(level) JOIN players p ON p.player=c.player`
  ).bind(...keys).all();
  const by = new Map();
  for (const r of results) {
    const e = by.get(r.player) || {name: r.name, pts: 0, solved: 0, you: r.player === me};
    e.pts += points(r.best, r.cost); e.solved++;
    by.set(r.player, e);
  }
  const all = [...by.values()].sort((a, b) => b.pts - a.pts || b.solved - a.solved);
  all.forEach((e, i) => e.rank = i + 1);
  return {levels: keys.length, total: all.length, top: all.slice(0, limit), you: all.find(e => e.you) || null};
}

async function submit(env, req, h) {
  const me = await playerId(req);
  if (!me) return json(h, {error: 'missing player key'}, 400);
  let body;
  try { body = await req.json(); } catch { return json(h, {error: 'bad json'}, 400); }
  const L = LEVELS[body && body.level];
  if (!L) return json(h, {error: 'unknown level'}, 400);
  if (body.v !== L.v) return json(h, {error: 'level has changed, reload the game'}, 409);
  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  if (!NAME.test(name) || BLOCKED.some(w => name.toLowerCase().includes(w)))
    return json(h, {error: 'choose another name (2–16 letters, digits, space, _ . -)'}, 400);
  if (await rateLimited(env, req)) return json(h, {error: 'too many submissions, wait a minute'}, 429);

  let md;
  try { md = applyDesign(L, body.design); } catch (e) { return json(h, {error: e.message}, 400); }
  const r = analyse(md), g = grade(r, L);
  if (!g.pass) return json(h, {error: 'design does not pass', pass: false}, 422);

  const at = now(), design = JSON.stringify(body.design);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO players(player,name,at) VALUES(?,?,?) ON CONFLICT(player) DO UPDATE SET name=excluded.name')
      .bind(me, name, at),
    env.DB.prepare(
      `INSERT INTO scores(level,v,player,cost,design,at) VALUES(?,?,?,?,?,?)
       ON CONFLICT(level,v,player) DO UPDATE SET cost=excluded.cost, design=excluded.design, at=excluded.at
       WHERE excluded.cost < scores.cost`
    ).bind(L.id, L.v, me, r.cost, design, at),
  ]);
  const board = await levelTop(env, L, me, 10);
  return json(h, {ok: true, cost: r.cost, stars: g.st, ...board});
}

async function forget(env, req, h) {
  const me = await playerId(req);
  if (!me) return json(h, {error: 'missing player key'}, 400);
  // scores first: they reference the player
  await env.DB.batch([
    env.DB.prepare('DELETE FROM scores WHERE player=?').bind(me),
    env.DB.prepare('DELETE FROM players WHERE player=?').bind(me),
  ]);
  return json(h, {ok: true});
}

export default {
  // the privacy note promises hashed addresses go within half an hour, even when nobody is playing
  async scheduled(event, env) {
    await env.DB.prepare('DELETE FROM hits WHERE minute<?').bind(Math.floor(now() / 60000) - 5).run();
  },
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
    const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '');
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit')) || 10));
    try {
      if (req.method === 'POST' && p === '/api/submit') return await submit(env, req, h);
      if (req.method === 'DELETE' && p === '/api/me') return await forget(env, req, h);
      let m;
      if (req.method === 'GET' && (m = p.match(/^\/api\/levels\/([a-z0-9-]+)$/))) {
        const L = LEVELS[m[1]];
        if (!L) return json(h, {error: 'unknown level'}, 404);
        return json(h, await levelTop(env, L, await playerId(req), limit));
      }
      if (req.method === 'GET' && p === '/api/overall') return json(h, await overall(env, await playerId(req), limit));
      if (req.method === 'GET' && p === '/api/health') return json(h, {ok: true, levels: Object.keys(LEVELS)});
      return json(h, {error: 'not found'}, 404);
    } catch (e) {
      console.error(e);
      return json(h, {error: 'server error'}, 500);
    }
  },
};
