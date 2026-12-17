# Lessons (newest first)

## 2026-12-17: a result field that changes meaning must be checked against every reader
- **What happened:** phase 3 changed `dmax` from total movement to vertical sag and added `unstable` as a new way to fail. The app still scaled the drawing by `dmax`: a column that only sways was not drawn, and one with 1 kN of vertical load was drawn 2 km wide. It still assumed every failure is a mechanism, so it drew another load case and labelled it "governs". It still put the "Show me" marker on the sag point, so it marked the beam when a column swayed too much. My own fix then crashed on a `null` `dloc`.
- **Rule:** before you change what a result field means, or add a new failure state, `grep -n` every reader of it in `src/app.js` and `worker/`. Give each reader a test, or a browser check, on a case where the old and new meanings differ: sway only, one unstable case among several, zero vertical movement.

## 2026-12-17: a chain with a free end is a cantilever, not a fork-supported span
- **What happened:** I gave every chain the fork-to-fork LTB rule, with C1 from the moment shape (up to 3). A cantilever's moment is zero at its tip, so its C1 came out large and its LTB check was far too easy.
- **Rule:** a chain with a free tip takes C1 = 1, with an LTB length of 1.0L from a pinned or roller root and 0.8L from a fixed root, and a flexural Lcr of 2L. Check any new stability rule on `balcony` and on a flagpole column, not only on simply supported spans.

## 2026-12-17: validation at a load boundary must accept what the app itself saves
- **What happened:** I ran the saved sandbox through `cleanModel`, which used import limits (at least 2 nodes and 1 member). A player who had deleted every member and then reloaded hit the catch. The default sandbox loaded and overwrote their build. The review caught it before the commit.
- **Rule:** when adding validation to data the app persists, list every state the app's own tools can reach (empty, one node, the maximum count, the edge of the drawing). The validator must accept all of them, and the tools must stop at the same limits (`NMAX`, `MMAX`, `XYMAX` in `core.js`). A failed load keeps the old data under a backup key; it never overwrites it.

## 2026-12-17: a member is not a physical element
- **What happened:** I proposed measuring sag "relative to each member's own ends". Levels split one span into several members at load points. Simple span is two 3 m members, and truss chords split at every panel point. So the midspan node is a member end, and the measure would read zero there.
- **Rule:** anything defined per physical element is computed over **collinear member chains**, bounded by supports and angled joints. That covers deflection relative to supports, buckling length and LTB length. Before proposing a per-member measure, check it on `span`, `warren` and `arch` in `LV`.
