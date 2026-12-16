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
