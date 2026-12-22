---
name: Least Steel
description: A puzzle game about building steel structures, set as a page in a puzzle book.
colors:
  paper: "#ffffff"
  ink: "#151515"
  muted: "#5c5c5c"
  line: "#d6d6d6"
  soft: "#f3f3f3"
  grid-dot: "#d0d0d0"
  pale: "#949494"
  spot: "#08788a"
  on-spot: "#ffffff"
  spot-tint: "#e2f2f4"
  bad: "#d23a2e"
typography:
  title:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "clamp(26px, 3vw, 38px)"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  figure:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "clamp(20px, 2vw, 28px)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  value:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "clamp(16px, 1.45vw, 21px)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  heading:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 900
    lineHeight: 1.35
  body:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  control:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.45
  label:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 800
    lineHeight: 1
  small:
    fontFamily: "Libre Franklin, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.45
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
rounded:
  box: "0px"
  key: "6px"
  field: "10px"
  tile: "12px"
  menu: "16px"
  dialog: "18px"
  pill: "999px"
spacing:
  page: "clamp(14px, 2.8vw, 40px)"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  grid: "24px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
    height: "40px"
  button-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
  button-hover:
    backgroundColor: "{colors.soft}"
  readout:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.value}"
    padding: "2px 0 8px"
    height: "56px"
  next-box:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.box}"
    padding: "5px 16px"
    height: "60px"
  next-box-solved:
    backgroundColor: "{colors.spot}"
    textColor: "{colors.on-spot}"
  section-option:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "6px 2px"
    height: "64px"
  section-option-picked:
    backgroundColor: "{colors.spot}"
    textColor: "{colors.on-spot}"
  level-tile:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.tile}"
    padding: "8px 12px"
    height: "58px"
  level-tile-current:
    backgroundColor: "{colors.spot-tint}"
  field:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.field}"
    padding: "7px 10px"
  chip:
    backgroundColor: "{colors.spot-tint}"
    textColor: "{colors.spot}"
    rounded: "{rounded.pill}"
    padding: "1px 9px"
  dialog:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
  menu:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.menu}"
    width: "min(340px, calc(100vw - 24px))"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
---

# Design System: Least Steel

## Overview

**Creative North Star: "The Puzzle Book Page"**

Each level is one page of a puzzle book. The structure is the puzzle and fills the page. It is drawn in ink on a dotted puzzle grid. The numbers are printed in a tray beneath it, with their labels set above them and no box around them: an outline or a fill means you can tap it. Nothing stands over the structure except the small menu for the node or member just tapped. When the player edits, the editor deck rises from the tray and the drawing re-fits above it.

The page is white, the ink near-black, and one teal spot marks what you touch and what you solved. Red appears only when something fails. Members are shaded from pale grey to ink by how much of their strength they use. Dark mode is the night edition of the same book: light ink on near-black, with a brighter spot. Chrome stays quiet so the drawing reads first. The look rejects the dashboard default of a side column of cards.

**Key Characteristics:**
- One puzzle per screen; the drawing takes the full width.
- Ink, paper and one teal spot; red only for failure.
- Libre Franklin at black weight for titles and figures, tabular numerals everywhere.
- Figures to read stand bare on the page; controls are pills outlined in ink.
- Flat page: rules and fills, not shadows.

## Colors

A monochrome ink page with a single teal spot and a red reserved for failure. Every token is a `light-dark()` pair in `:root`; the frontmatter holds the light value, and the night value follows in parentheses.

### Primary
- **Puzzle Teal** (`--spot`, #08788a; night #3cc3d6): the selected node or member, the hover and focus marks on the drawing, the focus ring, the puzzle number "No. n", the picked section option, links such as The idea, the Next puzzle box once the level is solved, and the cost box's New best label. Text on it uses **On Spot** (`--on-spot`, #ffffff; night #06191c).
- **Teal Tint** (`--tint`, #e2f2f4; night #0f3238): quiet spot backgrounds, such as the current level tile, menu row hover, the compare note, the scoreboard's own row and text selection.

### Tertiary
- **Failure Red** (`--bad`, #d23a2e; night #ff6b5e): an overloaded member, a mechanism, a sag over its limit, the over-100% end of the strength key, and warnings in the share page.

### Neutral
- **Ink** (`--ink`, #151515; night #ececec): text, member strokes at full use, every rule and outline, pressed controls, the Next puzzle box before it is solved, the toast.
- **Paper** (`--bg`/`--paper`, #ffffff; night #121212): page, drawing, deck, dialogs and readouts.
- **Muted** (`--mut`, #5c5c5c; night #a6a6a6): secondary text, captions, units, the run line.
- **Pale** (`--pale`, #949494; night #6b6b6b): the unused end of the strength ramp. It is a stroke colour, not a text colour.
- **Line** (`--line`, #d6d6d6; night #383838): hairline dividers inside the deck and menus.
- **Soft** (`--soft`, #f3f3f3; night #1c1c1c): button hover, the probe readout, zebra rows.
- **Grid Dot** (`--dot`, #d0d0d0; night #3a3a3a): the 24 px dotted ground of the drawing.

### Named Rules
**The One Spot Rule.** Teal means "you touched this" or "you solved this". It never decorates, and no second accent hue exists.

**The Red Means Broken Rule.** Red marks failure only: overloaded, unstable, over the limit. A passing state never uses it.

**The Ink Ramp Rule.** A member's colour is `color-mix(in oklab, ink u%, pale)` for strength used u from 0 to 100%, and Failure Red above 100% (`ucol()` in `src/app.js`). The strength key at the bottom of the drawing shows the same ramp. No other hues enter the ramp.

**The Night Edition Rule.** Dark mode follows the system through `light-dark()`. It swaps values only; layout, weights and rules stay the same.

## Typography

**Font:** Libre Franklin, variable from 400 to 900 (the page uses 400, 500, 600, 700, 800 and 900), falling back to `system-ui, sans-serif`. It is self-hosted in `fonts/`, one WOFF2 file each for the latin and latin-ext subsets, with its OFL licence; `play.html` carries both as data URLs, so the offline copy keeps the face and no visitor data goes to a font service. One family carries everything: the black weights read as puzzle-book numbers and titles, and the regular weight stays plain for the brief. `font-variant-numeric: tabular-nums` is set on the body, so values change in place without shifting.

### Hierarchy
- **Title** (900, clamp(26px, 3vw, 38px), line-height 1.05, -0.03em): the level title with its teal "No. n". Balanced wrapping.
- **Figure** (800, clamp(20px, 2vw, 28px), -0.02em): the big numbers in the tray, such as cost and the meter values.
- **Value** (800, clamp(16px, 1.45vw, 21px), -0.01em): word values in the tray, such as Result.
- **Heading** (900, 16px): the deck heading; dialog titles go larger at the same weight (28px for Levels, 20px for share).
- **Body** (400, 15px, line-height 1.45): the brief (16px) and the explanation (max 75ch).
- **Control** (700, 14px): buttons and pills; menu rows use 600.
- **Label** (700, 12.5px, line-height 1, muted): the labels above the readouts.
- **Small** (500, 12–13px, muted): captions, units, hints, the strength key.
- **Code** (system monospace, 13px): only the JSON in the Export or import box, where columns line up.

### Named Rules
**The Black Figures Rule.** Numbers and titles are set at 800–900 with tabular figures. Supporting text drops to muted at 400–500 rather than to a second family.

## Layout

The screen is a single-column grid with four rows: heading, drawing, deck and tray. Side padding is `--pad`, clamp(14px, 2.8vw, 40px). Gaps run 6, 8 and 12 px.

- **Heading:** the run line (mark, game name, chapter) with the Casual/Engineer switch, Levels and More on the right; then the title, the one-line brief and The idea.
- **Drawing:** a tool row at its top edge (Undo, Redo, Select, load cases, Show/Shape), then the dotted grid filling the remaining height. The sandbox drops the dots because it draws its own 1 m snap grid.
- **Bottom band:** the fit keeps a band at the foot of the drawing for the deflection note (left), the strength key (right) and the toast (centre), clear of the structure. The band's height is measured, not fixed: on an upright phone the note stacks above the key, and a note that wraps makes the band taller.
- **Menus at the tap point:** a node opens a ring of 64 px round buttons (its supports, then Load in the sandbox, All and More); a member opens a 244 px bar (−, section and weight, +, then All and More, with the N, V, M and δ readout in Engineer view). Near a side edge the ring fans out to the free side. The bar takes the side that hides least of the structure and then stays put, so − and + stay under the finger. Choosing a support closes the ring. All keeps the same menu and applies it to everything; with Several, nodes get a bar of supports, because a ring could catch the next tap.
- **Deck:** the full member or node editor (only from More), or the explanation. It rises above the tray with a 2 px ink top rule, at most min(40svh, 420px) (30svh on phones). The drawing re-fits above it.
- **Tray:** a 3 px ink rule, then the readouts and the Next button in one row: Result (with Why), Sag or Sway, Strength, Cost, Stars and Next puzzle (1.5 / 1.2 / 1.2 / 0.75 / 0.8 / 1.3 fr).
- **Levels** opens as a contents dialog (full screen on phones). **More** is a popover menu anchored top right.

Breakpoints, by situation:
- **Phone upright** (≤640 px wide): the tray takes two rows, Result beside Next above the four numbers. Tool rows scroll sideways with an edge fade. While editing, the heading folds to its top row and the section labels on the drawing give way, since the deck names the section.
- **Phone on its side** (landscape, ≤500 px tall): title, tools and controls share one bar; the tray is one slim row; the deck docks beside the drawing, and while editing the section labels on the drawing give way.
- **Wide and short** (≥1000 px wide, ≤780 px tall): the deck docks beside the drawing while a member or node is being edited, and closes with the edit.
- **Wide and tall** (≥1000 × ≥781): in Engineer view the readout sits beside the section options, so the deck stays low.

### Named Rules
**The Clear Drawing Rule.** Nothing covers the structure. Panels take their own grid track and the drawing re-fits; floating notes live in the bottom band only.

**The Editing-Only Dock Rule.** The deck may sit beside the drawing only while an edit is open, on short or sideways screens. There is no standing side column.

## Elevation & Depth

The page is flat. Depth comes from ink rules of 1.5, 2 and 3 px and from tint fills, not shadows.

**Shadow Vocabulary:**
- `0 8px 24px rgb(0 0 0 / .14)`: the teal coach callout: at the top of the drawing as a hint, or beside its target in the flyover. It is the only element with a shadow.
- `0 0 0 200vmax rgb(0 0 0 / .52)`: the flyover's dimmed page around the spotlight.
- `rgb(0 0 0 / .42)`: the dialog backdrop.

### Named Rules
**The Flat Page Rule.** Separation is a rule or a fill. Only the coach floats.

## Shapes

Controls are pills (999px) with a 1.5 px ink outline; the Next puzzle button has 14px corners. Readouts have no outline. Between them sit section options and level tiles (12px), fields and the probe (10px), the More menu (16px) and dialogs (18px, 2 px ink border). Disclosure arrows are drawn as rotated borders. Icons are inline SVG paths in `currentColor`.

## Components

**Buttons.** Pills, 1.5 px ink outline on paper, 700 weight, 40 px tall (44 px on coarse pointers). Hover fills Soft. Pressed toggles and segments fill ink with paper text. Disabled tool buttons drop to 45% opacity. Focus is a 2 px teal outline, offset 2 px. Links (`.lk`) are teal, underlined, with no pill.

**Segmented switch.** Casual/Engineer, Show and Diagram each share one 1.5 px ink pill; the pressed part fills ink. A caption (Show, Diagram, Select) sits outside the outline, because it can't be tapped.

**Sandbox drawing.** The point about to be used shows as a teal ring, with the member it would make as a teal line and its length above the finger. Loads are set with direction arrows and − / + around a typed size, never with signed numbers.

**Select.** Several, All members and All supports (All nodes in the sandbox) share one pill in the tool row. On phones, and in Engineer view below 1560 px when a level has load cases, they fold into a menu behind one Select button. A choice with fewer than two things to pick is hidden.

**Readouts.** No box; at least 56 px tall (46 px on phones, 40 px sideways). The muted label sits above the figure at 12.5px/700. Meters carry a 4 px bar on a hairline-grey track along the foot, filled with the strength ramp, and a 2 × 9 px ink tick at the limit. When the design holds, the Result value turns teal.

**Next puzzle button.** Closes the tray row: filled ink with paper text, 14px corners. When the level is solved it fills teal. This is the solve moment, in place of a toast:
- The change that makes a design pass inks the teal in from the left over 340 ms, `cubic-bezier(.2,.65,.45,.9)`. The curve still moves at the end, so no ink hangs at the edge.
- Stars just earned are stamped onto their printed outlines: the ink alone scales down from 1.7 and fades in over 360 ms with `cubic-bezier(.16,1,.3,1)`, starting at 150 ms, 90 ms apart.
- A passing design that costs less than the best so far relabels the cost **New best** in teal until the next change; the label fades in over 250 ms.
- Each effect plays once; showing the box again doesn't replay it. Losing a pass isn't animated.
- The pass news ("It holds", "3 stars: a new best on …") goes to a screen-reader status, not to the screen.

**Deck.** Paper with a 2 px ink rule on the edge it rises from. It enters in 160 ms with `cubic-bezier(.2,.8,.2,1)`. The heading has a 16px/900 title, a muted caption and a 38 px round close button. Section options line up in one row like a tray of parts (12px corners, 64 px tall); the picked option fills teal, and a small SVG check marks options that pass.

The heading stays put while the rest scrolls. In Engineer view it holds **Checks**, which opens the reading panel.

**Reading panel.** Long text never opens inside the deck. A member's checks and their working open in a dialog up to 920 px wide (full screen on phones), in two columns where there is room, with nothing folded away.

**Flyover.** The first visit to the tutorial dims the page around a spotlight (2 px teal outline, 14px corners) that travels to each target in 380 ms, `cubic-bezier(.2,.8,.2,1)`, with the coach callout below it, above it or beside it. Three steps are done by the player; four more look round the result, meters, cost and Select. It starts looking round only after the solve moment has played. It never blocks a tap, Skip is always there, and More replays it. Under reduced motion the spotlight jumps.

**Levels dialog.** A contents page: 18px corners, 2 px ink border, chapters ruled with 2 px ink, tiles in an auto-fill grid with a 22px/900 teal number. The current level fills Teal Tint with a teal border.

**More menu.** A popover with 16px corners and a 2 px ink border. Rows are 44 px tall, split by hairlines, and fill Teal Tint on hover and focus.

**Toast.** An ink pill in the bottom band. It fades and lifts 8 px over 250 ms. It carries notices, such as a shared design opened or Compare unlocked, never the pass itself.

## Do's and Don'ts

### Do:
- **Do** keep the structure on the full width of the screen and re-fit it when the deck opens.
- **Do** print live numbers bare in the tray, with labels above; keep outlines and fills for what can be tapped.
- **Do** use teal (#08788a; night #3cc3d6) only for selection, focus and solved states.
- **Do** colour members with `ucol()`: pale grey to ink by strength used, Failure Red above 100%.
- **Do** set figures at 800–900 with tabular numerals, so values change in place.
- **Do** keep touch targets at 44 px on coarse pointers.
- **Do** check contrast in both the light page and the night edition.
- **Do** turn off animations and transitions under reduced motion, with two exceptions. The scroll-linked edge fade on tool rows stays, since it tracks scrolling rather than time. The solve moment's two news layers (`#hNext.solved.win::before`, `#stars .st.stamp .f`) become a 200 ms opacity fade, with no transform or clip-path.

### Don't:
- **Don't** add a standing side column of cards; the deck docks beside the drawing only while an edit is open.
- **Don't** place notes, keys or toasts over the structure; they go in the bottom band.
- **Don't** introduce a second accent hue or use red for anything but failure.
- **Don't** use shadows for separation; only the coach callout floats.
- **Don't** box a readout, or swap the pill outline for filled buttons at rest.
- **Don't** fold long text into the deck; open it in the reading panel.
- **Don't** use Pale (#949494) for text.
