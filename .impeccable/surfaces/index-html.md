---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["src/app.js"]
---

# Game screen (index.html)

- **Scope:** the whole play screen: heading, drawing, tray, deck, levels list, menus; Casual and Engineer; light and dark; desktop, phone upright, phone on its side. play.html is generated from it.
- **Mode:** Experience (the structure is the work; chrome recedes).
- **Audience:** curious adults and engineering students playing short steel puzzles, on phones and desktops equally.
- **Job:** read the result while changing the structure; go on to the next puzzle.
- **Always on screen:** result, sag or sway, strength, cost, stars. On demand: the explanation, cost breakdown, star targets, compare, level actions, the levels list.
- **Level flow:** one after another; the full list lives behind a Levels button.
- **Constraints:** no right panel; nothing covers the drawing (it re-fits instead); solver, levels, checks and wording unchanged; `board.*(...)` calls stay single-statement; fonts self-hosted (done, in `fonts/`).

## Direction contract

**THESIS:** The drawing is the game: one puzzle per screen, set in a puzzle book's ink, with the numbers read off answer boxes in a tray beneath and nothing beside or over the structure. It refuses the category default, a dashboard with a side column of cards.

**OWN-WORLD:** White page, near-black ink, one teal spot for what you touch and what you solved, red only for failure; a dotted puzzle-grid ground; Libre Franklin at black weight for numbers and titles, tabular figures; 2 px ink-ruled answer boxes; pill buttons outlined in ink, filled ink when on; members shaded grey to ink to red by strength used. Dark is the night edition: light ink on near-black, a brighter spot.

**STORY:** The player sees puzzle No. n and its one-line brief, the structure filling the screen, and five answer boxes reading the result live. They tap a member, its sections line up in the deck that rises from the tray, they pick one and watch the boxes change in place; when Result reads Holds, the Next puzzle box fills with the spot.

**FIRST VIEWPORT:** 1440x900: heading top-left (run line, spot "No. 1", title at black weight, brief with The idea), Casual/Engineer pill, Levels and More top-right; the drawing tools float at the drawing's top edge; the drawing takes the full width and about two thirds of the height; the tray across the bottom holds Result (with Why), Sag, Strength, Cost, Stars and the ink Next puzzle box. Signature interaction: the deck rises from the tray and the drawing re-fits above it, never covered. Motion: the deck slides 160 ms; values change in place.

**EXCEPTION (kept by the user on 2026-12-20: "keep the docked editor"):** on wide but short screens (at least 1000 px wide and at most 780 px tall, for example 1280x720 and 1366x768) the deck docks beside the drawing while a member or node is being edited, as it does on a phone held sideways. Rising from the tray there, it would leave the drawing under 40% of the height. It is not a standing right panel: it appears only while editing and closes with the edit. The finish review flagged it against "no right panel".

**ACCEPTED (by the user on 2026-12-20: "accept the sideways row"):** on a phone held sideways, the tool row ends in its edge fade right against the Casual/Engineer switch, with no gap, and Select several can be cut under the fade. At 667x375 in Engineer view with four load cases, Shape follows the cases and needs a scroll. A gap or an icon-only Select several would cost drawing width on the smallest phones.

**CHANGED (approved by the user on 2026-12-22, after player feedback):** the answer boxes lost their outlines, because players took them for buttons; only what can be tapped is outlined or filled. Select several became the Select group. The checks and their working moved from the deck to a reading panel. The tutorial became a flyover.

**FORM:** Bottom tray (grounded structure 2) fused with the Puzzle page's answer boxes (structure 3), by the user's choice; seed:c39bc7ba28e59e1d.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
