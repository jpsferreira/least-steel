# Least Steel — instructions

Least Steel is a puzzle game about 2D structures. In each level you place supports and choose steel sections so a beam or frame carries its loads without bending too much or yielding, using as little steel as you can.

**Contents**

1. [What's in this folder](#1-whats-in-this-folder)
2. [Play it now](#2-play-it-now)
3. [How to play](#3-how-to-play)
4. [The engineering behind it](#4-the-engineering-behind-it)
5. [Put the game online (GitHub Pages)](#5-put-the-game-online-github-pages)
6. [Turn on the online scoreboard (Cloudflare)](#6-turn-on-the-online-scoreboard-cloudflare)
7. [Change or add levels](#7-change-or-add-levels)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. What's in this folder

| File or folder | What it is |
|---|---|
| `play.html` | The whole game in one file. Double-click it to play offline. No scoreboard. |
| `index.html` + `src/` | The online version. Needs a web server (GitHub Pages, or the local server in section 8). |
| `src/core.js` | Levels, steel sections and the structural solver. Shared by the game and the scoreboard. |
| `src/config.js` | Where you put the scoreboard address once it exists. |
| `fonts/` | The Libre Franklin font and its licence (SIL Open Font License). The game serves it itself, so no visitor data goes to a font service. |
| `worker/` | The scoreboard server (Cloudflare Worker) and its database layout. |
| `test/` | Automatic checks: solver against textbook formulas, every level solvable for 3 stars. |
| `.github/workflows/` | Automation: tests, publishing to GitHub Pages, deploying the scoreboard. This folder is hidden on Mac and Linux. |
| `src/best-designs.js` | Cheapest known design per level (shown by **Compare**, checked by the tests). |
| `tools/build-single.mjs` | Rebuilds `play.html` from the source files. |
| `tools/tune.mjs` | Finds the cheapest design per level and sets star targets (section 7). |
| `README.md` | Short technical overview for developers. |

## 2. Play it now

Double-click **`play.html`**. It opens in your browser and works without internet.

Don't double-click `index.html`: browsers block its scripts when opened from a file, so you'd see an empty page. `index.html` is for the online version.

## 3. How to play

### The goal

Each level shows a structure with loads (arrows). Make it **pass** both checks:

- **Sag**: the largest vertical deflection must stay under the level's limit (for example 24 mm). In frames, each column's top may move sideways at most its height ÷ 300.
- **Strength (Eurocode 3)**: every member's utilisation must stay at or below 100%. Three checks are made on each member, and the worst one counts:
  - bending with axial force;
  - shear;
  - buckling: members in compression, and beams twisting sideways (lateral-torsional buckling).

Passing earns one star. A low **cost** earns two or three stars. Cost = steel mass in kg + the price of the supports. **Why?** tells you the cost you need for the next star.

### Controls

| To do this | Do this |
|---|---|
| Add or change a support | Tap a node. Dashed teal rings mark where supports are allowed in this level. A ring of supports opens round it: pick Pin, Roller, Fixed or Free. **All** picks every node, and **More** opens the edit box. The box rises from the results at the bottom and the drawing shrinks to fit above it, so the drawing and the result stay in view as you choose. On a wide but short screen, and on a phone held sideways, the box opens beside the drawing instead. |
| Change a member's section | Tap the member, on its bent shape or its straight outline, and press **−** or **+** in the bar that opens for lighter or heavier steel. A **check mark** beside the section means the whole structure passes. **All members** selects every one, and **More** opens the edit box with every section side by side, where a check mark shows each section that would pass. |
| Edit several at once | **Shift-click** (or Ctrl/Cmd-click) members or nodes to add them to the selection, or use **Select** in the toolbar: **Several** lets you tap them one by one, and **All members** or **All supports** (**All nodes** in the sandbox) picks everything at once. On phones the three are in the menu behind **Select**. The same menu then applies to all of them: one support for every node, or **−** and **+** to step each member lighter or heavier (the arrow keys do too). *Mixed* means their sections differ. **More** opens the edit box, where a check mark means the structure passes if all of them get that section. In the sandbox, Delete removes everything selected. |
| Read values at any point (Engineer view) | Tap a member where you want to read. The bar (and the edit box) shows the axial force N, shear V, moment M and deflection δ at that spot, and a teal marker shows where. With a mouse, drag along the member to scrub through it. |
| Build an optional member (Two-storey frame, Roof truss, Bridge) | Tap a dashed member and press **+** to give it a section. Press **−** down to None to remove it. |
| Close a menu or the edit box | Tap empty space or press Esc. The edit box also has a close button. |
| Undo / start over | The curved arrows at the left of the toolbar are **Undo** (Ctrl/Cmd+Z) and **Redo** (Ctrl/Cmd+Shift+Z or Ctrl+Y). **Reset level** is under **More** (the ⋯ button at the top right); it can be undone. In the sandbox it is **Clear the sandbox**, which leaves an empty grid. |
| Show more | Toggle **Shape** above the drawing. In Engineer view, also **Reactions**, and under **Diagram** choose **N** (axial force: teal for tension, black for compression), **V** (shear force) or **M** (bending moment, drawn on the tension side). Tap the active one again to hide it. |
| Switch load case (Engineer view) | Levels with several load cases show a **Load case** row above the drawing. Casual view always draws the case closest to failing and names it on the drawing. The case marked *governs* is the one closest to failing, and it's shown by default. Tap another case to see its loads, shape and forces. **Show governing** goes back. |
| Compare with the best | After you earn 3 stars on a level, a **Compare** button appears. It draws the cheapest known design in teal behind yours and opens **What’s happening** with the differences (up to eight). |

**Keyboard:** with a node selected, keys **1–4** choose Free / Roller / Pin / Fixed. With a member selected, the **arrow keys** step to a lighter or heavier section.

### Share, export and import

| To do this | Do this |
|---|---|
| Share what you're working on | **Share link** makes a link that opens it for someone else. What it opens depends on where you are: in a level, your design for it; in the sandbox, your build; in a custom level, the level itself plus your design. The link holds everything itself, compressed, so no server is involved. Copy it with **Copy**. |
| Save to a file or move between computers | **Export or import** shows the same data as JSON. Copy it or download a `.json` file. To load one, paste JSON or choose a file and press **Import**. |
| Open a link someone sent | Just open it. A shared design replaces your current design for that level (**Undo** brings yours back). A shared level is added under **Custom**. |

Links only work for others once the game is online. When you play `play.html` from a file, a link points to a file on your own computer.

Everything that comes in from a link or a file is checked before it's used. Numbers must be in range, members must join existing nodes, and text has HTML characters removed, so a shared level can't run code in your browser.

### Make your own level

1. Open the **Sandbox** and build the structure: nodes, members, loads, hinges, and self-weight if you want it.
2. Place supports where you want players to be allowed to put them. Or tap a node, press **More** and use **Players may place a support here** to allow or forbid it directly; allowed nodes without a support show a dashed ring. Below it, the **Roller / Pin / Fixed allowed** buttons limit which types players may use at that node.
3. Tap a member, press **More** and use **Optional for players** if players should decide whether to build it. It's shown with a dashed stripe.
4. Open **More** and press **Make a level from this**. Give it a name, a brief for players, optionally the idea it teaches, and the deflection limit.
5. Press **Create level**. The game searches for the cheapest passing design (a few seconds) and sets the star targets from it: 3 stars within about 6% of that cost, 2 stars within 35%. If no design passes, it tells you what to change.

The new level appears under **Custom** and is saved in your browser. Send it with **Share link** or **Export or import**. Players get the cheapest design under **Compare** once they earn 3 stars. **Delete this level**, under **More**, removes it (tap twice). Custom levels have no online scoreboard.

To turn a custom level into a permanent built-in one, export it, copy its fields into `LV` in `src/core.js` (give it an `id`, `v: 1` and a `ch`), then run `npm run tune -- --write` and `npm test`.

### Casual and Engineer view

The toggle at the top right switches between two views of the same game. Both apply the same rules and give the same result, and the game remembers your choice.

- **Casual** (the default) shows the drawing, the result and the cost. Strength is shown in words: lightly used, well used, near its limit, overloaded.
- **Engineer** adds:
  - utilisation percentages;
  - force diagrams and reactions;
  - the load-case row;
  - values at any point along a member;
  - each member's checks, with the Eurocode 3 working.

### Reading the drawing

- The bent shape is exaggerated so you can see it. The note at the bottom left gives the factor. While a force diagram is on, members are drawn straight so the diagram stays readable.
- **Colour** shows how hard each member works: pale grey is lightly used, and it darkens to full black as the member works harder; red means it is overloaded (over 100% in a check). In dark mode the scale runs from dim grey to white.
- **Thickness** shows section size.
- On drawings with up to six members, each member is labelled with its section, unless a force diagram is on. On a phone the labels step aside while a member or node is selected; the edit box shows the section.
- A **ring** marks the largest deflection (δ); it turns red when the deflection is past the limit. The **diamond** marks where the governing check is worst, labelled with the check, for example "Twisting" or "Buckling". Casual view shows it only once a member is near its limit; Engineer view always shows it, with the utilisation, for example "Buckling 96%".
- In Engineer view, tap a member and press **More**, then **Checks** to open its three checks at full size: bending + axial, shear and buckling. Each shows its utilisation and the forces behind it. For buckling it also shows χ, χ<sub>LT</sub>, the buckling length and C<sub>1</sub>. Below them, the working sets out each check step by step: formula, numbers and result, with its EN 1993-1-1 clause, followed by the simplifications the game makes.
- An **open circle** at a joint is a **hinge**: no bending moment passes through it, and the moment diagram drops to zero there. In a frame joint where other members stay rigid, the circle sits just inside the hinged member.
- A support that **settles** in the load case on show is drawn in its moved position, with an arrow and "settles 40 mm".
- Member colours show each member's **worst** utilisation across all load cases. The deformed shape, diagrams and point values are for the case on show.
- The **results** along the bottom show the result, sag or sway (whichever is closer to its limit), strength, cost and stars (the sandbox has no stars). The button beside them, **Next puzzle**, is always there. The moment you pass, it fills with teal and the stars you earned are stamped in. When a design costs less than your best so far, the cost label reads **New best** until your next change. **Why?** beside the result opens **What’s happening** above it: it names the worst problem first, with what to change, then any other limit that is also exceeded. **Show me where** (once you pass, **Show the most loaded member**) selects the member that decides the result.
- **Levels** at the top right opens the list of puzzles, grouped by chapter, with how many of each chapter you've solved and each puzzle's stars and best cost. Esc closes it.
- Keyboard: Tab (or the *Skip to the structure* link) reaches every node and member in the drawing. Enter opens its menu, keys 1–4 set a support, arrow keys change a section, and Esc closes the menu and returns to the item.

### Supports

| Support | Holds | Cost |
|---|---|---|
| Roller | vertical movement | 50 |
| Pin | vertical and horizontal movement | 80 |
| Fixed | movement in both directions and rotation | 150 |

A structure needs at least three independent restraints that stop it sliding and rotating. If it can still move freely, the game says **Can still move**. If its compression is past the buckling load, it says **Unstable**.

### Levels

Levels are grouped in chapters. The **Levels** list shows how many of each chapter's puzzles you've solved, and each puzzle's stars and best cost.

| Chapter | Level | Idea it teaches |
|---|---|---|
| Beams | Tutorial | A guided flyover: place a pin and a roller, pick a section that passes, then a look at the results and Select. Skip it at any time; **More → Replay the tutorial** starts it again. Not on the scoreboard. |
| | Simple span | Statics: a body in a plane needs three restraints. Deflection PL³/48EI. |
| | Balcony | Cantilevers: the root carries the largest moment, the tip almost none. |
| | Continuous beam | Intermediate supports cut moments and deflections dramatically. Includes self-weight. |
| | Moving crane | A moving load is checked in every position; each part of the beam is governed by a different one (influence lines). |
| | Gerber beam | Hinges: each one needs an extra support restraint. Hinges near the points of zero moment make a continuous beam statically determinate. |
| | Settling support | A statically indeterminate beam fights a settling support by bending, and a deeper beam attracts more stress. |
| Frames | Portal frame | Sway: pinned versus fixed bases, and rigid corner joints. Columns must not buckle. |
| | Wind and snow | Load cases: snow, wind from the left, wind from the right. The worst case governs. |
| | Three-hinged frame | A pitched frame with a ridge hinge: statically determinate with pinned bases, stiffer but indeterminate with fixed ones. |
| | Two-storey frame | Rigid frame versus bracing. In an X brace one diagonal is pulled and the other pushed, and the pushed one can buckle. |
| Trusses and arches | Roof truss | Every four-sided panel needs a diagonal. Your choice of diagonal decides which members are pulled and which are pushed. |
| | Warren truss | Diagonals alternate between tension and compression. Equal forces, but only the compressed ones need to resist buckling. |
| | Bridge | Frame action versus truss action: diagonals carry shear by axial force. The compressed top chord governs by buckling. Includes self-weight. |
| | Three-hinged arch | A parabolic arch under uniform load is in pure compression (zero moment); half-span load brings bending. It needs pins at both supports. |
| Free build | Sandbox | Build anything. The tab opens the sandbox directly. |

**Sandbox tools:** the **Tool** group holds *Draw*, *Select* and *Delete* (tap something to remove it); next to it is the *Self-weight* switch. With **Draw**, drag from one grid point to another to make a member with its two nodes, or tap point after point to keep going, and tap the last point again to stop. Start or end on a node to connect to it, or on a member to split it there. The structure is drawn unbent while you draw. With **Select**, tap something to edit it, or drag a node to move it with its members; it won't go where a node or member is in the way. Esc drops a drag. In the member edit box, **Hinge at …** puts a hinge at either end of the member. In a node's edit box (**Load** in its ring goes straight there), pick the arrow for a load's direction (tap it again to remove the load) and set the size in kN with **−** and **+** or by typing; the node's position can be typed there too. A member's box has its distributed load in kN/m. New members start as IPE 300. A build holds up to 60 nodes and 120 members, with x and y between −100 and 100 m, with point loads up to 10 000 kN and distributed loads up to 1000 kN/m. Your sandbox design is saved in your browser.

Your stars are saved in your browser too. Clearing browser data resets them.

## 4. The engineering behind it

- **Method:** 2D frame analysis by the direct stiffness method. Each member is a linear-elastic Euler–Bernoulli beam element with 3 degrees of freedom per node (two movements and a rotation). Joints are rigid.
- **Second order (P-Δ):** every analysis includes the geometric stiffness of the members' axial forces, iterated until those forces stop changing. Compression softens the structure, so sway frames move and bend more than a first-order analysis says. Past the buckling load the stiffness matrix stops being positive definite, and the game reports **Unstable**.
- **Distributed loads** use equivalent nodal loads. The bent shape inside a member combines the end movements with the exact fixed-end solution.
- **Hinges** are member end releases, handled by static condensation of the element stiffness. A joint where every member is hinged has no rotational stiffness, so its rotation is left out of the analysis.
- **Loads and factors (EN 1990):**
  - Each load case is analysed twice:
    - **Serviceability (SLS), unfactored:** for deflection and drift.
    - **Ultimate (ULS):** 1.35 × self-weight + 1.5 × every other load, for the member checks.
  - The drawn shape and the support reactions are SLS, so the reactions balance the load arrows. Force diagrams and the N, V and M you read along a member are ULS. The δ you read there is SLS and counts movement in any direction.
  - Each load case is one leading variable action; there are no ψ₀ combination factors.
- **Load cases.** A level can define several load cases, each adding loads to the level's own loads. The worst deflection, drift and utilisation over all cases decide pass or fail; this is the envelope.
- **Settlement** is a prescribed displacement at a support. It is not factored. A case can be marked *strength only*, which skips its sag and sway checks: the settlement itself would count as deflection otherwise.
- **Self-weight**, where a level includes it (marked *Self-weight included*), is the section's mass × 9.81 m/s², applied as a vertical distributed load.
- **Material:** steel S235, E = 210 GPa, G = 81 GPa, f<sub>y</sub> = 235 MPa. Partial factors γ<sub>M0</sub> = γ<sub>M1</sub> = 1.0.

**Deflection and drift (SLS).**

- **Vertical deflection:** the largest vertical movement anywhere must not exceed the level's limit.
- **Storey drift:** each column's top must not move sideways relative to its bottom by more than h/300 (EN 1990 Annex A1.4.3).
  - A column is a vertical run of members standing on a support or on another column.
  - Beams, trusses and arches have no columns, so they get no drift check.

**Physical members.** A level often splits one beam into several members at its load points. For buckling, lateral-torsional buckling and drift, the game joins collinear members into one physical member, a *chain*. A chain runs through every node that has no support and no other member, and it ends at:

- supports;
- joints where members meet at an angle;
- joints where three or more members meet;
- free ends.

**Member checks (EN 1993-1-1, at ULS).** Utilisation = design effect ÷ resistance; the member passes at 100% or less.

| Check | Formula | Notes |
|---|---|---|
| Bending + axial | \|N\|/N<sub>pl</sub> + \|M\|/M<sub>el</sub> | At 21 points along each member. N<sub>pl</sub> = A f<sub>y</sub>, M<sub>el</sub> = W<sub>el,y</sub> f<sub>y</sub> (elastic, conservative). |
| Shear | \|V\| / V<sub>pl</sub> | V<sub>pl</sub> = A<sub>v,z</sub> f<sub>y</sub>/√3. |
| Buckling | N<sub>c</sub>/(χ N<sub>pl</sub>) + M<sub>max</sub>/(χ<sub>LT</sub> M<sub>el</sub>) | Flexural buckling plus lateral-torsional buckling. Simplified interaction with k = 1. |

Flexural buckling (6.3.1):

- χ is the lower of:
  - in-plane buckling about y-y, curve a (α = 0.21);
  - out-of-plane buckling about z-z, curve b (α = 0.34).
- λ̄ = L<sub>cr</sub> / (i λ<sub>1</sub>), with λ<sub>1</sub> = π√(E/f<sub>y</sub>) = 93.9.
- L<sub>cr</sub> is the chain length, or 2 × the chain length for a chain with a free end (a flagpole).

Lateral-torsional buckling (6.3.2.3, rolled sections):

- M<sub>cr</sub> = C<sub>1</sub> π²EI<sub>z</sub>/L² · √(I<sub>w</sub>/I<sub>z</sub> + L²GI<sub>t</sub>/(π²EI<sub>z</sub>)), with the load at the shear centre.
- λ̄<sub>LT</sub> = √(W<sub>el,y</sub> f<sub>y</sub>/M<sub>cr</sub>), with λ̄<sub>LT,0</sub> = 0.4 and β = 0.75.
- Curve b (α<sub>LT</sub> = 0.34) for h/b ≤ 2, curve c (0.49) above.
- Between restraints, L is the chain length. C<sub>1</sub> comes from \|M\| at the quarter points: C<sub>1</sub> = 12.5 M<sub>max</sub>/(2.5 M<sub>max</sub> + 3M<sub>A</sub> + 4M<sub>B</sub> + 3M<sub>C</sub>) ≤ 3 (Kirby–Nethercot). That is 1.13 for a uniform load and 1.32 for a central point load. It errs on the safe side for moments that reverse.
- A cantilever has no fork support at its tip, so it takes C<sub>1</sub> = 1 over 1.0 × its length from a pinned or roller root, or 0.8 × from a fixed root (BS 5950-1 Table 14).

**Not included:**

- global sway imperfections (5.3.2), which EN 1993-1-1 pairs with checking members over their length between restraints;
- shear–moment interaction (6.2.8) and shear buckling;
- ψ₀ combination factors;
- load-height effects on M<sub>cr</sub>;
- warping restraint at supports.

- **Units:** m, kN, kN/m, kNm, mm for deflection, MPa for stress.

**Sections (IPE)**

| Section | A (cm²) | I<sub>y</sub> (cm⁴) | W<sub>el,y</sub> (cm³) | A<sub>v,z</sub> (cm²) | I<sub>z</sub> (cm⁴) | I<sub>t</sub> (cm⁴) | I<sub>w</sub> (cm⁶) | h × b (mm) | Mass (kg/m) |
|---|---|---|---|---|---|---|---|---|---|
| IPE 100 | 10.3 | 171 | 34.2 | 5.08 | 15.9 | 1.15 | 342 | 100 × 55 | 8.1 |
| IPE 140 | 16.4 | 541 | 77.3 | 7.64 | 44.9 | 2.40 | 1 951 | 140 × 73 | 12.9 |
| IPE 200 | 28.5 | 1943 | 194 | 14.0 | 142 | 6.85 | 12 746 | 200 × 100 | 22.4 |
| IPE 240 | 39.1 | 3892 | 324 | 19.1 | 284 | 12.7 | 36 680 | 240 × 120 | 30.7 |
| IPE 300 | 53.8 | 8356 | 557 | 25.7 | 604 | 19.8 | 124 260 | 300 × 150 | 42.2 |
| IPE 360 | 72.7 | 16270 | 904 | 35.1 | 1043 | 37.1 | 309 370 | 360 × 170 | 57.1 |
| IPE 400 | 84.5 | 23130 | 1156 | 42.7 | 1318 | 50.4 | 482 890 | 400 × 180 | 66.3 |

I<sub>t</sub> and I<sub>w</sub> come from [eurocodeapplied.com](https://eurocodeapplied.com/design/en1993/ipe-hea-heb-hem-design-properties). ArcelorMittal's published values agree within 2.3%.

The automatic tests check results against hand calculations:

- a simply supported beam with a central point load, and with a distributed load plus self-weight;
- a cantilever with a distributed load plus a tip load;
- shear and cross-section utilisation;
- χ for a strut on both axes, over the chain length, and a flagpole over 2L;
- M<sub>cr</sub>, C<sub>1</sub> and χ<sub>LT</sub> for a simply supported beam, and the cantilever rules;
- a cantilever column under axial and lateral load against the exact beam-column solution: tip drift, base moment and the P-δ moment at mid-height;
- instability past the critical load;
- ULS load factors, and the SLS/ULS split;
- column storey drift.

## 5. Put the game online (GitHub Pages)

You need a free GitHub account. Choose one way to get the files into a GitHub repository.

**Option A — ask Claude to push it.** Connect GitHub to Claude, create an empty repository, and give Claude its name, for example `your-user/least-steel`.

**Option B — GitHub Desktop (no command line).**

1. Install [GitHub Desktop](https://desktop.github.com/) and sign in.
2. **File → Add local repository**, and choose this folder. It's already a git repository.
3. Click **Publish repository**. Untick "Keep this code private" if you want free GitHub Pages.

**Option C — command line.** Create an empty repository on github.com first, then:

```sh
cd least-steel
git remote add origin https://github.com/YOUR-USER/least-steel.git
git push -u origin main
```

Uploading through the github.com website is not recommended. It often skips the hidden `.github` folder that does the publishing.

**Then switch on Pages:**

1. On github.com, open the repository → **Settings → Pages**.
2. Under **Source**, choose **GitHub Actions**.
3. Open the **Actions** tab and wait for **Test and publish site** to show a green tick (about a minute). Run it again from that tab if it ran before you changed the setting.
4. Your game is at `https://YOUR-USER.github.io/least-steel/`. The offline copy is at `…/play.html`.

Every time you push a change, the tests run and the site updates. If a test fails, the site is not updated.

## 6. Turn on the online scoreboard (Cloudflare)

The scoreboard needs a small server. Cloudflare's free plan is enough. You need [Node.js](https://nodejs.org/) (LTS version) installed. Run these commands in a terminal inside the `least-steel` folder.

1. **Install the tools** (once):
   ```sh
   npm install
   ```
2. **Log in to Cloudflare.** A browser window opens; create a free account if needed:
   ```sh
   npx wrangler login
   ```
3. **Create the database:**
   ```sh
   npx wrangler d1 create least-steel
   ```
   It prints a `database_id`. Open `worker/wrangler.toml` and paste it over the zeros.
4. **Create the tables:**
   ```sh
   cd worker
   npx wrangler d1 execute least-steel --remote --file schema.sql
   ```
5. **Set a secret salt.** It's used to hide players' IP addresses. Type any long random text when asked:
   ```sh
   npx wrangler secret put SALT
   ```
6. **Allow only your site.** In `worker/wrangler.toml`, change `ALLOWED_ORIGINS = "*"` to `ALLOWED_ORIGINS = "https://YOUR-USER.github.io"`.
7. **Deploy the server:**
   ```sh
   npx wrangler deploy
   ```
   It prints an address like `https://least-steel-scores.YOUR-NAME.workers.dev`. Open that address followed by `/api/health` in a browser; you should see `{"ok":true,...}`.
8. **Connect the game to it.** In `src/config.js`, set the server address, and your repository's issues page, where players can ask about their data. That page is public, and the tests fail without it:
   ```js
   export const API = 'https://least-steel-scores.YOUR-NAME.workers.dev';
   export const CONTACT = 'https://github.com/YOUR-USER/least-steel/issues';
   ```
   Commit and push. Once the site updates, a **Scoreboard** section appears at the bottom of the **Levels** list.

**Optional — redeploy the server automatically.** On github.com, go to **Settings → Secrets and variables → Actions** and add two secrets:

- `CLOUDFLARE_ACCOUNT_ID`: from the Cloudflare dashboard, right-hand column.
- `CLOUDFLARE_API_TOKEN`: create it in Cloudflare under *My Profile → API Tokens* using the "Edit Cloudflare Workers" template, plus D1 edit permission.

After that, the server redeploys whenever `src/core.js` or `worker/` changes. Until both secrets exist, that workflow runs the tests and skips the deploy.

### How the scoreboard works for players

- Players type a nickname in the Scoreboard section of the Levels list. When they pass a level with a new personal best cost, their design is posted automatically about a second later.
- **This level** ranks the lowest cost; ties go to whoever got there first. **Overall** gives each level 1000 × (best cost anyone posted ÷ your cost), added up.
- The game sends the design, not the score. The server re-runs the solver and rejects anything that doesn't pass or that the level doesn't allow. Players can't type in a fake score.
- Each player is tied to a random key saved in their browser. On a different browser or device they start a new entry.
- **Privacy, and deleting your entry**, under the name box, says what is stored and has a button that deletes the player's name and scores.
- If someone lost their key and writes to you, first check the entry is theirs (names aren't unique). Then, in the `worker` folder, find the player id and delete the scores before the player:
  ```sh
  npx wrangler d1 execute least-steel --remote --command "SELECT p.player, p.name, s.level, s.cost FROM players p JOIN scores s USING(player) WHERE p.name='NAME'"
  npx wrangler d1 execute least-steel --remote --command "DELETE FROM scores WHERE player='ID'; DELETE FROM players WHERE player='ID'"
  ```

## 7. Change or add levels

Levels are in the `LV` list in `src/core.js`. Each level has:

- `id`: a short unique name, used by the tuner, links and the scoreboard.
- `v`: its version, `1` for a new level (see step 2 below).
- `name`: the title on its level button.
- `nodes`: `[x, y, canHaveSupport, Fx, Fy]` in m and kN. `canHaveSupport` is `1` (any support), `0` (none) or a list of the types players may use there, for example `['pin','roller']`.
- `members`: `[nodeA, nodeB, distributedLoad, optional, hinges]`:
  - `distributedLoad` in kN/m, acting downward;
  - `hinges` (optional), for example `[0,1]` for a hinge at node B.
- `limit`: deflection limit in mm.
- `stars`: `[cost for 3 stars, cost for 2 stars]`.
- `brief` and `concept`: the text in the heading above the drawing. The brief is always shown (on a phone held sideways it is read out to screen readers but not drawn); the concept opens when the player presses **The idea**, after the brief.

- `sw: 1` (optional): include self-weight.
- `ch`: the chapter name. Levels with the same `ch` are grouped together in the menu, in list order.
- `cases` (optional): a list of load cases. Each is `{name, f, q, s, def}`, and every part except `name` is optional:
  - `f`: extra point loads, `{node: [Fx, Fy]}` in kN;
  - `q`: extra distributed loads, `{member: kN/m}`;
  - `s`: support settlements, `{node: [dx, dy]}` in mm;
  - `def: 0`: check strength only in that case.

  Example: `cases:[{name:'Snow',q:{1:8}},{name:'Wind from left',f:{1:[20,0]}}]`.

After any change:

1. **Recompute the star targets:** `npm run tune -- --write`. This searches for the cheapest passing design for each level and writes:
   - new `stars` into `src/core.js`;
   - the reference designs into `src/best-designs.js`. The tests use them to prove every level can get 3 stars, and the game shows them under **Compare**.

   Add `--tries=20000` for a longer search, or a level id to tune just one level, for example `npm run tune -- bridge`.
2. **Increase that level's `v`** (version) if the game is already online. The scoreboard then starts a fresh table for it, and old designs can't be posted to the changed level.
3. Run `npm test`.
4. Rebuild the offline file: `npm run build:single`. The online site builds its own copy automatically.

Changing the checks in `src/core.js` changes which designs pass, so re-run step 1 for all levels.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| Empty page when opening `index.html` | Open `play.html` instead, or run a local server: `npm run dev:site`, then go to http://localhost:8080 |
| No Scoreboard in the Levels list online | `API` in `src/config.js` is empty, or the site hasn't updated yet. Check the Actions tab. |
| "Scoreboard unavailable" | The server address is wrong, or `ALLOWED_ORIGINS` doesn't match your site address exactly (no trailing slash). |
| "Level has changed, reload the game" | The page in the browser is older than the server. Reload. |
| "Too many submissions" | More than 30 posts in a minute from one network. Wait a minute. |
| Actions shows a red cross | Open it to see which test failed. The site keeps the last good version. |
| Pages shows 404 | Settings → Pages → Source must be **GitHub Actions**. Then re-run the workflow. |
| Stars disappeared | They're stored in the browser. Clearing site data or using a private window resets them. |
