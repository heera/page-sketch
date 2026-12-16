# 004: Saved sketches and built-in help

## Saved sketches

The sketch is saved in `chrome.storage.local` (extension storage, this computer only, `unlimitedStorage` so
dropped images fit), keyed by the page address without `#`, fixed when the tool starts. Apps that route with `#`
share one sketch, just as one open session already spans their screens; each change only shows where its
element is found. (Keying with `#` saved under whichever screen was open at the time.) Saving happens 0.8 s after the last change:
every undo step passes through `refreshUndoButton`, so that is where `saveSoon` is called; typing in notes and
labels is caught with an `input` listener on the layer.

Restoring loads overrides (their element is found by path + fingerprint as usual, so a changed page leaves them
unapplied, never misapplied), added elements, drawings, labels and notes. It is one undo step, and a notice says
what came back with a **Start fresh** button. Sketches unchanged for 60 days are dropped.

Not chosen: sync storage (100 KB limit, and sketches are per machine anyway), saving per site instead of per page
(different screens would collide), restoring automatically without opening the tool (it would change pages the
user did not ask to change).

## Help

Teaching is in the tool, not in a manual:
- Instant tooltips on every toolbar button: name, key, one line on what it does (`describe()` in `ui/help.js`).
- A **?** menu: four steps (Change, Add, Explain, Share), where the sketch is kept, and the shortcuts.
- A welcome card once, the first time the tool opens as the extension.

## Drawings on apps with several screens

Page changes apply wherever their element is found, so an edit to a shared part (a side rail) shows on every
screen that has it, and nothing leaks onto screens without it. Drawings and notes are pinned to page
coordinates, so they need their own rule (`draw/screens.js`):

- Each one remembers the screen it was made on (address with `#`) and, when the sketch is saved, the element
  under its point (a note's dot, an arrow's head, a shape's middle): tag, start of text, size.
- On another screen it shows only if an element covering its point still matches. Not position (pages shift a
  few pixels between screens) and not only the smallest element there (a shift puts the dot on a neighbour).
- Free text and drawings that point at nothing stay on their own screen.

Tested in test/selftest.html (shared rail stays, screen-only content hides, 11 px shift, dot on an edge) and on
Agentimus (dashboard → readiness → discovery).

Update (2026-12-16): sketches still never apply on their own. Keeping chosen changes on a site is a separate, opt-in step: see decision 008.
