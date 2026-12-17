# Lessons (newest first)

## 2026-12-17: validation at a load boundary must accept what the app itself saves
- **What happened:** I ran the saved sandbox through `cleanModel`, which used import limits (at least 2 nodes and 1 member). A player who had deleted every member and then reloaded hit the catch. The default sandbox loaded and overwrote their build. The review caught it before the commit.
- **Rule:** when adding validation to data the app persists, list every state the app's own tools can reach (empty, one node, the maximum count, the edge of the drawing). The validator must accept all of them, and the tools must stop at the same limits (`NMAX`, `MMAX`, `XYMAX` in `core.js`). A failed load keeps the old data under a backup key; it never overwrites it.

## 2026-12-17: a member is not a physical element
- **What happened:** I proposed measuring sag "relative to each member's own ends". Levels split one span into several members at load points. Simple span is two 3 m members, and truss chords split at every panel point. So the midspan node is a member end, and the measure would read zero there.
- **Rule:** anything defined per physical element is computed over **collinear member chains**, bounded by supports and angled joints. That covers deflection relative to supports, buckling length and LTB length. Before proposing a per-member measure, check it on `span`, `warren` and `arch` in `LV`.
