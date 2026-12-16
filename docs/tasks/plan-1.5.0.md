# Page Sketch 1.5.0 plan

## Edit at a screen size (decided 2026-12-16 with the user)

The screen sizes panel (1.4.0, look only) becomes a place to edit: the same features as the full page
(select, move, resize, styles, text, add, reorder, replace image, cut, drawings stay on the full page),
inside the panel's device frame, so the user sees and fixes how the page fits that screen.

- **Scope: that width and smaller.** An edit made in the panel at width W applies only when the page
  is W px wide or narrower: written as `@media (max-width: Wpx) { … }`. The desktop page is unchanged.
- Each override keeps its normal styles plus per-width ones (e.g. `override.at = { 390: { styles, … } }`);
  overrides.js writes the media blocks into our stylesheet, so the main page at a narrow window also shows them.
- The frame gets a full toolbar (preview mode becomes edit mode). Its changes go to the tab's one sketch
  (postMessage to the parent, which records them): one history, one saved sketch, undo works from either.
- Copy notes, share file and Copy for AI agent: changes grouped by width ("On screens 390px and narrower:"),
  CSS in `@media` blocks; the share file shows a picture of the frame at that width.
- Reorder and added elements at a width: added only at that width (display: none above it), notes say so.
- Open questions: min-width (mobile-first sites) as an option later; which widths count as "the same"
  (snap to the device presets).
- Cost: ~2 days with tests (Chrome + Firefox self-test, fail-before for each piece).

## How it is built (2026-12-16)

- **Data:** `override.at = { 390: { styles, states, width, height, translate, hidden, flexFixed, inlineBlock,
  originalStyles } }`: only what differs at that width. `page/at-width.js` merges (`mergedAt`), flattens a sketch for
  one width (`flattenSketch`) and turns an edited frame sketch into `at` entries (`applyFrameSketch`).
- **CSS:** overrides.js writes `@media (max-width: Wpx)` blocks after the normal rules, widest first, each with the
  merged look, so the narrowest matching block wins. The main page shows them too when the window is that narrow.
- **The frame** gets the sketch flattened for its width, so it holds plain overrides and edits them as usual. In edit
  mode it runs the whole tool; its toolbar and styles panel are moved into the tab's document (same origin) and the
  selection outlines stay in the frame (`boxHost`). After each change the frame posts its sketch; the tab diffs it
  against the flattened sketch it sent and records one undo step. Undo/redo in the frame go to the tab.
- **Phase 1 scope:** styles, states, size, move and hide are per width. Text, replaced images, cuts and added or
  reordered elements apply at every size (the frame says so). Drawings stay on the full page. A value set for every
  size cannot be "unset" at one width yet (the frame says so).
- **Notes / share / agent:** each change lists "On screens W px and narrower:" lines; the CSS gets `@media` blocks.
- **Phase 2 (done 2026-12-16):** elements added or reordered in the frame are for that width and narrower. Each
  insertion has a `key` (names it across tab and frame) and `onlyAt` (set from `state.editAt` when added in the
  frame). The element carries `data-ps-only-at="W"`; overrides.js writes `@media (min-width: W+1px) { display: none }`.
  A reorder's original gets `at[W].hidden` (phase 1 diff), its copy `onlyAt: W`. `flattenSketch` leaves out insertions
  that do not show at the frame's width; `applyFrameSketch` merges the frame's list back by key. Notes: "only on
  screens W px and narrower", "moved before X on screens W px and narrower".
- **Share file pictures per width (done 2026-12-16):** share/width-shots.js opens the screen sizes panel at each width
  with changes (a device when one is that wide), scrolls the frame to the first change, takes one tab screenshot with
  everything of ours hidden but the frame (`data-capturing-frame` on uiHost), crops it to the frame and places markers
  from the frame's own elements (`data-page-sketch` id, or `data-ps-key` for added and moved copies). The panel is put
  back as it was. Not testable here: the real screenshot (extension only); the test stands in for it.
