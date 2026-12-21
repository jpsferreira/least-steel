# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The general public, in English. People play in four situations, all confirmed:

- **A few minutes on a phone:** one level at a time, by touch.
- **A sit-down session at a desk:** longer play with mouse and keyboard, Engineer view and Show working open, or the sandbox.
- **A class or course:** a teacher shares levels or custom levels by link. Students compare designs and read the working.
- **Engineers playing for fun:** people who know Eurocode 3 and enjoy optimising. They want the numbers and, later, a scoreboard.

Casual view is the default. Engineer view is for anyone who wants the numbers.

## Product Purpose

A puzzle game about building steel structures. The player places supports and picks steel sections so that a 2D structure holds its loads with as little steel as possible. Stars reward the cheapest designs.

Success, a year after launch: players come away with a feel for how structures carry load: why supports, depth and bracing matter. They get there without needing the maths.

## Positioning

The structure is analysed the way an engineer would analyse it, and checked against EN 1993-1-1 (Eurocode 3). The analysis is second order, with factored loads; the checks cover strength, shear, buckling and lateral-torsional buckling. A design that holds in the game passes real code checks; no game physics stands in for them. Engineer view shows the working for each member, with its clauses, and the game lists every simplification it makes. Physics-based bridge builders cannot truthfully claim this.

## Operating Context

- In a browser, on phone and desktop, by touch or by mouse and keyboard. Dark mode follows the system.
- Online on GitHub Pages once the game is named. Offline as one file, `play.html`, which opens by double-click.
- No account. Progress, sandbox builds and custom levels stay in the browser. **Share link** and **Export or import** (JSON) move designs and custom levels between people and devices. That is also how a class shares levels.
- A scoreboard is planned, not deployed: a Cloudflare Worker re-runs the solver on each submitted design.

## Capabilities and Constraints

- **Content:** 15 levels in three chapters (Beams; Frames; Trusses and arches), plus **Free build**, a sandbox. A level maker turns sandbox builds into custom levels.
- **Two views, same rules:**
  - **Casual** says how hard members work in words: *lightly used*, *well used*, *near its limit*, *overloaded*.
  - **Engineer** adds the force diagrams, reactions, load cases, a probe for reading values along a member, the checks and **Show working**.
- **Rules:**
  - Sag is the vertical deflection against each level's limit.
  - Sway is column storey drift, at most height/300.
  - Loads are factored 1.35 on self-weight and 1.5 on everything else.
  - The analysis is second order (P-Δ).
  - Members are checked to EN 1993-1-1 clauses 6.2 and 6.3.
- **Terms players see:** sag, sway, strength, steel use, Show me where, The idea, Show working, Casual, Engineer.
- **Technical:**
  - Plain HTML and JavaScript modules, no framework.
  - `play.html` is generated from the source.
  - The solver and levels in `src/core.js` are shared with the scoreboard Worker.
  - English only. MIT licence.
- **Open decisions:**
  - **Final name.** "Beam lab" is a working title; the final name is under discussion.
  - **Publishing.** It comes after naming. The fonts are already self-hosted (GDPR).
  - **Scoreboard.** It comes after publishing.

## Brand Commitments

- **Name:**
  - The final name must say "a puzzle game about building steel structures".
  - It must not reuse an existing game's name.
  - It becomes the repo name and the Pages address, so it is fixed before the first push.
- **Voice:** plain, short English with little text. Numbers and clauses live in Engineer view.
- **Visual system:** an incumbent visual system exists in `index.html`. It is not recorded here, and there is no DESIGN.md yet.

## Evidence on Hand

- 15 levels with tuned star targets and the cheapest known design for each: `src/core.js`, `src/best-designs.js`.
- 56 tests, including hand calculations of the Eurocode checks: `test/core.test.js`.
- A guide for players and level makers: `INSTRUCTIONS.md`.
- Not yet: players, usage data, testimonials, press, scores. Do not invent any.

## Product Principles

1. **Real engineering, openly shown.** The game must never give this up. Checks follow EN 1993-1-1, the working is one tap away, and every simplification is disclosed.
2. **Feel before formulas.** Casual view teaches through the drawing and plain words. The maths is there for those who open it, never required.
3. **Same rules, different views.** Casual and Engineer differ in what they show, never in what passes.
4. **Every session length works.** A quick phone level, a long desk session and a class all get a complete experience.

## Accessibility & Inclusion

In practice today, with no formal standard set:

- every node and member can be reached by keyboard, with a skip link and a visible focus ring;
- touch targets are 44 px on touch screens;
- contrast is readable in light and dark mode;
- reduced motion is respected.
