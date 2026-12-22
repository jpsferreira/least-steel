# Least Steel

**New here? Start with [INSTRUCTIONS.md](INSTRUCTIONS.md)**: how to play, how to put it online, and how to switch on the scoreboard. To play straight away, double-click `play.html`.

A puzzle game about 2D structures. Place supports and choose steel I-sections so beams and frames carry their loads within deflection and stress limits, using as little steel as possible. A live frame solver (stiffness method, Euler–Bernoulli elements) draws the deformed shape, bending moments and reactions. The analysis is second order (P-Δ). Members are checked to Eurocode 3 at factored loads (1.35G + 1.5Q): bending with axial force, shear, flexural buckling about both axes and lateral-torsional buckling. Deflection and column drift are checked at unfactored loads. Levels can have hinges, several load cases (the worst governs) and support settlement.

Two views share the same rules. **Casual** shows the result in words. **Engineer** adds force diagrams, reactions, utilisation and, for each member, the Eurocode 3 working step by step.

The site is plain HTML and JavaScript modules, served as they are. Only `play.html` is generated: after changing `index.html` or `src/`, run `npm run build:single` and commit it. The optional scoreboard is a Cloudflare Worker with a D1 database.

```
index.html            page and styles (needs a web server)
play.html             the whole game in one file, opens by double-click (built by tools/build-single.mjs)
src/core.js           sections, levels and the solver; shared by the game and the Worker
src/app.js            game interface
src/board.js          scoreboard client
src/config.js         scoreboard address (empty = offline)
src/best-designs.js   cheapest known design per level (written by npm run tune; shown by Compare)
fonts/                Libre Franklin (variable WOFF2, OFL licence); play.html embeds it
worker/               scoreboard Worker, database schema, wrangler.toml
test/core.test.js     solver and Eurocode 3 checks against hand calculations; every level reachable for 3 stars
tools/tune.mjs        searches for the cheapest design per level and sets star targets
.github/workflows/    tests, GitHub Pages deploy, Worker deploy
```

## Run it locally

```sh
npm install          # only needed for the Worker (installs wrangler)
npm test             # solver and level tests
npm run dev:site     # game at http://localhost:8080
npm run build:single # rebuild play.html
```

To try the scoreboard locally as well:

```sh
npm run db:local     # create the local database
npm run dev:worker   # API at http://localhost:8787
```

then set `API = 'http://localhost:8787'` in `src/config.js` (don't commit that).

## Publish the game on GitHub Pages

1. Create a repository on GitHub and push this folder to its `main` branch.
2. In the repository: **Settings → Pages → Source: GitHub Actions**.
3. The *Test and publish site* workflow runs the tests and publishes to `https://YOUR-USER.github.io/REPO/`.

The game works at this point, without a scoreboard.

## Turn on the scoreboard

You need a free Cloudflare account.

```sh
npx wrangler login
npx wrangler d1 create least-steel            # copy the database_id it prints into worker/wrangler.toml
cd worker
npx wrangler d1 execute least-steel --remote --file schema.sql
npx wrangler secret put SALT              # any long random string (used to hash IP addresses)
cd ..
```

In `worker/wrangler.toml`, set `ALLOWED_ORIGINS` to your site, for example `"https://YOUR-USER.github.io"`. Then:

```sh
npm run deploy:worker                     # prints https://least-steel-scores.YOUR-NAME.workers.dev
```

Put that address in `src/config.js` as `API`, and your repository's issues page, for privacy requests, as `CONTACT` (the tests fail if `API` is set without it). Commit and push. The scoreboard appears at the bottom of the Levels list.

To redeploy the Worker automatically on push, add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (the *Deploy scoreboard Worker* workflow uses them; without them it skips the deploy).

## How the scoreboard stays honest

- The browser sends the **design** (support per node, section per member), never a score.
- The Worker rebuilds the level, refuses anything the game wouldn't allow, runs the same `core.js` solver and stores the cost only if the design passes.
- Each player keeps only their best per level; ties go to whoever got there first.
- Players are identified by a random key kept in their browser; the server stores only its hash. Names are checked for length, characters and a short blocklist (extend it in `worker/src/index.js`).
- Submissions are limited to 30 per minute per IP (hashed with your `SALT`).
- Players can delete their entry from the privacy note under the scoreboard (`DELETE /api/me`). A scheduled job clears hashed IP addresses every 10 minutes. If you change what the Worker stores, change the note in `index.html` too.
- Overall ranking: for each level, 1000 × (best cost anyone has posted ÷ your cost), summed.

What it can't stop: people copying each other's designs. That's normal for puzzle leaderboards.

## Changing levels

Levels live in `LV` in `src/core.js`. If you change a level's geometry, loads, limit or star thresholds **after it has gone online**, **increase its `v`**: the scoreboard then starts a fresh table for it and rejects designs from the old version. Then run `npm run tune -- --write`: it resets the star targets and writes the cheapest design per level to `src/best-designs.js`, which the tests use to prove every level can reach 3 stars.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/levels/:id?limit=10` | Top designs for a level. Send `X-Player-Key` to get your rank in `you`. |
| GET | `/api/overall?limit=10` | Overall points table. |
| POST | `/api/submit` | Body `{level, v, name, design:{sup:[...], sec:[...]}}`, header `X-Player-Key`. |
| GET | `/api/health` | Lists level ids. |

## Licence

MIT: see [LICENSE](LICENSE).
