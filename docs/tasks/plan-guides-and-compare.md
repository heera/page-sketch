# Plan: spacing guides + before/after toggle (2026-12-16)

Two features for 1.3.0. Neither touches the re-render logic (decision 001).

## 1. Before/after toggle

**What the user gets:** hold `O` (for "original") to see the page as it was; let go to come back.
A toolbar button does the same as a click toggle, for mouse users and screenshots. A small
"Original" badge shows while it is on.

**How:** `captureBefore()` in `share/share-file.js` already knows how to show the original page
(our stylesheet off, added elements out, original texts back, drawings hidden, overrides paused).
Move that into a new `page/compare.js` as one pair:

- `showOriginal()` / `showSketch()`: the exact steps from `captureBefore()`, split in two.
- `captureBefore()` then becomes `showOriginal(); await capture; finally showSketch()`. No change
  in what the share file shows.
- `state.comparing` flag. While on: Select/draw input is ignored (pointer.js returns early), undo
  and edits are blocked, so nothing is changed against the hidden sketch.
- Keyboard: `keydown O` (no repeat) → `showOriginal`; `keyup O` or window blur → `showSketch`.
  Blur matters: Cmd+Tab while holding the key must not leave the page on the original.
- Freeze rules stay on, so a frozen menu can be compared too.

**Checks (self-test):** move + text edit + added element + style + cut → hold O → all gone,
drawings hidden → release → all back; same on `test/rerender.html` while it rebuilds; blur while
held restores; share file "before" picture still correct.

## 2. Spacing guides and snapping

**What the user gets:** while dragging an element (Select mode), thin red lines show the gap in px
to the nearest element on each side, and the element snaps to edges and centres of its neighbours
and its parent when within 6 px. Hold `Cmd`/`Ctrl` while dragging to turn snapping off.
Nudging with arrows shows the same distances for a moment.

**How:** new `page/guides.js`, drawn into our layer (not the page).

- At `startMove`: collect candidate boxes once: the parent, the siblings, and visible components
  near the element (reuse `pickable()` from select.js to skip wrappers). Cap at ~200 boxes; ignore
  our own hosts, hidden and zero-size elements.
- In `dragTo`: compute the dragged box from the raw dx/dy, find the nearest x and y snap targets
  (left/centre/right, top/middle/bottom), adjust dx/dy by the snap offset, then write the translate
  as today. Draw: snap lines across the aligned edges, and gap labels to the nearest neighbour on
  each side.
- `finishMove` clears the guides. Saved data does not change: a snap only changes the translate
  numbers.
- Page scroll during a drag: boxes are measured in viewport space at start; listen to `scroll` and
  re-measure (cheap enough for ~200 boxes).

**Checks (self-test):** drag a card toward a sibling's left edge → snaps to exactly equal `left`;
gap label shows the real px; Cmd held → no snap; works on `test/rerender.html` while rebuilding;
no guides left behind after drop or Esc.

## Order and release

1. Before/after toggle (small, mostly moving existing code).
2. Guides (bigger; the snapping maths is the risky part, so test it first in isolation).
3. README toolbar table + shortcuts list + `?` help, store listing line, version 1.3.0, both zips.

## Open questions for the user

- Key for the toggle: `O` (hold). OK, or prefer `\`?
- Snapping on by default (Cmd turns it off), or off by default (Shift turns it on)?
