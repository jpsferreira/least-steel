# Least Steel: notes for agents

Read `tasks/lessons.md` before changing the solver or the levels.

- **Runner:** `npm` (there is a `package-lock.json`). Run the tests with `node --test`; they need no install. `npm install` only fetches wrangler, for the Worker.
- **`play.html` is generated.** After any change to `index.html` or `src/`, run `npm run build:single` and commit `play.html` together with the source.
  - The build strips every `board.*(…);` call with a regex. A scoreboard call written across a `;` breaks the offline page.
  - The build refuses to write a page that doesn't parse.
- **`src/core.js` is shared with the Worker.** A change to the checks or the levels changes which designs pass, so after it:
  1. run `npm run tune -- --write` (star targets plus `src/best-designs.js`);
  2. run `node --test`;
  3. diff the star targets against `main`.
- **Level `v`:** the scoreboard is live, so bump it whenever a level's geometry, loads, limit or star targets change.
- **Long lines:** `src/app.js` and `src/core.js` have lines of 300–700 chars. Find things with `grep -n`, and read a slice with `cut -c`.
- **Remote:** `jpsferreira/least-steel`, public. Every push to `main` republishes the site, so pushing needs the user's go-ahead. A push that touches `src/core.js` or `worker/` also redeploys the scoreboard Worker.
- **`beamlab`** was the working title. It stays in storage keys and data types, so saved progress and designs keep opening.
- **Tests:** a new check gets a hand-calculation test in `test/core.test.js`. Watch it fail before you fix.
