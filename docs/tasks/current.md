# Current state (2026-12-12)

v0.1.0, checked by hand in Chrome (test pages + the Agentimus dashboard on a local WordPress site):

- Toolbar: one icon row at the bottom, ⋯ menu, shortcuts panel, minimize bubble (page works while
  minimized), path bar when something is selected.
- Select: component picking, path bar to any piece, double-click in / edit text, Alt+click exact,
  resize handles (outside the edges so tiny elements stay draggable), Alt+arrows resize.
- Freeze (F): Agentimus "4 more than yesterday" tooltip stays open, its text edited, the ↑ arrow
  moved while frozen.
- Re-render safety (`test/rerender.html`): moves and text survive.
- Drawings with text, notes, eraser, undo, reset.

NOT tested: PNG export (visible / full page / copy). It needs the unpacked extension loaded; the
test pages load content.js as a plain script, where export is hidden.

Testing tip: on Agentimus, navigating to the same URL with only the #hash changed does not reload,
so a re-injected script just toggles the old copy. Add a query like `&reload=N`.

2026-12-12: content.js split into ES modules under src/ (decision 002). Generated from the old
file by a script, then checked with TypeScript (no missing/unused imports) and re-tested by hand:
test page (drag, arrow text, note, resize), re-render page, Agentimus (freeze, Alt+click, move).
Not yet run through the real extension loader (chrome.runtime.getURL + web_accessible_resources).

2026-12-12 (later): added Cut out (X), Styles panel (S, Copy CSS), Add menu (presets, HTML,
duplicate ⌘D, image paste/drop). Tested on test/index.html, test/rerender.html (cut, panel style,
added + duplicated elements survive the rebuild; Delete/undo) and Agentimus (duplicate + cut).
Fixed: test/serve.py dropped module requests (queue of 5); `npm run check` no longer falls back
to the unrelated npm package "tsc".
Not tested: CSP fallback for cuts (clip-path), Trusted Types pages, the real extension loader.

Then: cuts wait for Delete (Esc cancels); ⌘C/⌘V copy and paste elements. Tested on
test/index.html: mark/Esc/Delete, paste after selection, paste at pointer, undo. Fixed: with a big
element selected (e.g. <main>), a click on a card inside it kept <main>; a plain click (no drag)
now selects the component under the pointer, a drag still moves the selection.
Not tested: pasting into another tab (arrives as HTML only).

Then: export of the selected element (cropped, stitched when taller than the screen) and full
page for inner-scroll layouts (biggest scrolling panel). Tested 2026-12-12 as the unpacked
extension on test/long.html and test/panel.html (open them, click the extension icon): full
page, tall element, panel page and both copies work. Fixed: a page with window scrolling
switched off (overflow hidden) chose the window and exported a blank strip.

Then: sharing. Copy notes (markdown: changes with readable name + searchable selector +
from → to, notes with what they point at, CSS) and Save share file (.html, opens anywhere: before/after
full-page pictures, numbered markers, list, notes, CSS, copy buttons; works without scripts except
the copy buttons). Overrides now keep `initial` look and `originalStyles` for from → to.
Tested: notes on test/index.html; share file as the unpacked extension on Agentimus (opened and read
it); "before" capture restores the page even when the capture fails (test/rerender.html).
Decided against: per-tool integrations, webhooks, share links, live replay (see the chat of 12-12:
value too low or too fragile for now).

Then (12-12): saved sketches (decision 004), eyedropper in the styles panel, tooltips on every button,
? help menu, welcome card, paint-drop colour button (the dot looked like "record"), new icon,
PRIVACY.md and docs/store-listing.md. Tested on test/long.html with a stand-in for chrome.storage:
save, reload, restore (move, text, style, cut, added element, rectangle + label, note), one undo
removes it, Start fresh clears it and the saved copy. Eyedropper not driven (native picker).
Before the store: screenshots, promo tile, host PRIVACY.md, real test as the reloaded extension.

Battle test (12-12, as the real extension): Agentimus (React, # screens) and GitHub (strict site).
Restore after reload, Start fresh, share file, cut, text edits all good. Fixed on the way, each with a
self-test that failed first: selectors counted added elements; drawings leaked to other screens, then
hid on shared parts (rail shifted 11 px; dot on an edge). Also: ⌘A no longer selects the page, the cut
hint hides once you cut, eyedropper errors are shown, the colour square updates after a pick, the drawing
colour got its own icon (see store prep), unlimitedStorage, one saved sketch per page
without #. test/selftest.html: 6/6.

Store prep (12-13): version 1.0.0; screenshots, promo tile and upload zip ready (docs/store-listing.md).
Colour button is now a painter's palette (dot read as "record", square as "stop"). Restore notice says
"changed element". Cut fallback (clip-path, for sites that block data: images) proven by test/strict.html;
Copy notes checked by pasting. test/selftest.html: 8/8.

States (12-13, in 1.0.0): the styles panel has Normal · Hover · Focus · Pressed.
Picking one forces the page's own state look on the element (page/force-state.js, reusing freeze's rule
copying; other-domain stylesheets cannot be read) and edits go to override.states[state], written as
`:hover, [data-ps-hover]` rules. Notes say "on hover, color: a → b"; CSS gets a `selector:hover {}` rule.
Self-test 9/9 (the states test failed on the code before).

After the 1.0.0 zip (1.1.0): clicking the tool in use again goes back to Select; redo (⇧⌘Z, ⌘Y, button)
with undo rebuilt on snapshots (decision 005); line width Thin/Normal/Bold under the drawing tools. Self-test 11/11;
checked by hand: buttons, keys, bold box, and styles + text + added element + cut through undo-all/redo-all.

1.1.1 (built 2026-12-14, upload after 1.1.0 passes review): a box spanning ~the full window height or width
(sidebar column, top bar) counts as layout, so a click inside picks the piece under the pointer; U selects the
region. Self-test 12/12. Not doing: selecting single `<br>` lines, since that needs an added element and we never add one.

Ideas not built: save/restore per URL, line width picker, redo.

2026-12-15: finished drawings are selectable in Select mode (src/draw/shape-select.js): click a
drawing's line (not the inside of a box, so the page there stays selectable), drag to move (its text
follows), handles on arrow ends and box/circle corners, arrows nudge, Delete removes, colour picker and
line width restyle it. Outline/handles are hidden in PNG capture. Tested by hand on test/index.html:
select, move, reshape, bold, recolour (arrowhead + label follow), delete, undo, click inside a box.
Not tested: as the packed extension, share file/report with a selection showing.

2026-12-16: Firefox build (decision 006). `bin/package-firefox.js` → `dist/firefox/` and
`dist/page-sketch-firefox-<version>.zip`. Eyedropper button hidden where the browser has none (new self-test,
failed first with 3 buttons). Self-test 13/13 in Chrome and in headless Firefox (`?report`, results in the
serve.py log). The user tested the real add-on in Firefox 162 (about:debugging): icon, shortcut, edits, drawings,
full-page export and saved sketches all work. `web-ext lint` not run. Not on addons.mozilla.org yet.

2026-12-16 later: submitted to addons.mozilla.org as 1.2.0 (listed, Firefox desktop only, slug page-sketch,
categories Web Development + Appearance, MIT, privacy policy = PRIVACY.md text). AMO caps the name at 45 characters, so the
Firefox build is named "Page Sketch: Edit, Mark Up and Share Any Page" (bin/package-firefox.js). Validation: 0 errors,
14 warnings (innerHTML; explained in the reviewer note). Waiting for the publish email (up to 24 h).

2026-12-16 1.2.1: two picking fixes. (1) `elementAt()` in src/page/select.js: when the pointer is only over an
element's ::before/::after overlay (a "stretched link" card, heera.it blog), pick the element really under the
pointer, so the card is selected, not its title link. (2) src/ui/outlines.js frames each line piece of a wrapped
inline element (a link over two lines had one paragraph-wide box). Self-test 15/15 (both new tests failed first).
Checked by hand on test/index.html (Option-click on a wrapped link).

2026-12-16: spacing guides + before/after (plan: docs/tasks/plan-guides-and-compare.md), NOT committed, not released.
- `page/compare.js`: showOriginal()/showSketch(); hold O, toolbar "Before / after" button, Esc, window blur ends it.
  While on, page clicks, drawing and other keys are held back; the toolbar dims all but the button. The share
  file's "before" picture now uses the same code (captureBefore()).
- `page/guides.js`: snapping within 6 px to edges/centres of ancestors and nearby boxes (4 levels up, 2 down,
  max 300), gap labels to the nearest neighbour or container edge; Cmd/Ctrl drag = no snap; nudges flash gaps.
- Self-test 17/17 in Chrome (the "screens" test failed once and passed on rerun: timing). Both new tests fail on
  1.2.1. Firefox not run yet. Checked by eye on test/index.html (snap line + 4 gap labels; badge, dimmed tools).
- Next: Firefox self-test, try on Agentimus/GitHub, then 1.3.0 (version bump, both zips, store notes).

2026-12-16: guides + before/after committed and pushed (40c7c72). Then source hints (decision 007), NOT committed:
page-world/sources.js (injected MAIN world by background.js) + share/source.js; hints in Copy notes ("source:")
and the share file (purple line under the selector) and on note targets. Self-test 20/20 in Chrome. Checked on
Agentimus (production Vue): names like "McpServerCard › SettingsForm › AgentimusApp", 15 ms for 10 elements.
Not yet checked: the real extension loader (MAIN-world injection), Firefox, a React dev app.

Source hints pushed (fa80d53; user saw "SurfaceTiles › AgentimusApp (Vue)" in the real extension). Plan: ONE 1.3.0 release with
guides, before/after, source hints, contrast check, multiple sketches per page, page palette, stress test (screen-size check later, own release).
Contrast check done: util/contrast.js + a "contrast" line under the text colour in the styles panel. Self-test 22/22.
Contrast fix (user found it on the heera.it hero: 1.4:1 for light text on a photo): the background is now what the browser
stacks under the text (elementsFromPoint), not only parents; over a photo/gradient the panel offers "Measure on screen"
(page/measure-contrast.js: screenshot with the text hidden, 90% of the pixels). User confirmed ≈11.8:1 on heera.it. Self-test 23/23.
Dropped from 1.3.0: multiple sketches per page (low value: before/after covers one idea; A/B only pays off in one share
file, which doubles capture work). Stress test done: page/stress.js, ⋯ menu; temporary DOM text/dir changes, stopped by
text editing, closing and Start fresh; added elements skipped (their HTML is saved). Self-test 24/24.
Left for 1.3.0: page palette, then dev-build source check, Firefox self-test, release.
Page palette done: page/palette.js + "Page palette" section in the styles panel. Tokens ranked by var() references in
readable CSS + visible elements in that colour; unused dropped (Agentimus: --ar-* first, not WordPress's --wpds-*).
Self-test 25/25. All 1.3.0 features done. Left: dev-build source check, Firefox self-test, version bump, zips, store notes.
1.3.0 release prepared: version bump, Firefox headless self-test 25/25, zips dist/page-sketch-1.3.0.zip +
dist/page-sketch-firefox-1.3.0.zip, release notes in docs/store-listing.md. User uploads to both stores.
1.4.0 started. Reorder done (page/reorder.js): Shift+drag, blue drop line, hide + added copy (movedFrom); delete copy
restores the original; notes "moved before X", no display:none in CSS. Also fixed: a duplicate's copied look was
recorded after its undo step, so undoing a later step lost it (place() now runs copyLook before record()). 27/27.
Testing tip: to run the self-test on an old commit, copy test/serve.py with another port (plain http.server drops module requests).
Replace an image done (page/replace-image.js): drop onto <img>/background or paste onto a selected one; content:url /
background-image in #page-sketch-images; same box (aspect-ratio + object-fit cover); big files scaled to webp ≤2000px.
Resize: handles on all 4 sides + corners (user asked); left/top keep the far edge via measured translate.
Bug fixed: flex items with `flex: 1` (basis 0) collapsed to their padding on resize; now flex-basis:auto. 29/29 Chrome + Firefox.
Firefox: a scripted ClipboardEvent carries no files, so the paste check runs only where it can.
Copy for AI agent done (share/agent-task.js, export menu): task Markdown from buildReport(); colours matched to page
tokens become var(--x); translate left out of the CSS (moves are described in words); rules section. 30/30 Chrome + Firefox.
Next: Alt to measure.
Alt to measure done (page/measure.js; pointer move + Alt keydown/keyup). start() now reuses a running tool (tests had
5 toolbars). Name tag moved above the handles (2500d1c). 32/32 Chrome + Firefox. Next: polish, then screen sizes.
Columns: insert.js fitIntoRow(): a block (not span/a/button/input…) placed into a flex row whose items share one flex
with grow gets the same (zero basis → neighbours' padding as basis + border-box, so columns come out equal); a resize
removes it (resize.js). Grid/stack need nothing (cells/full width come for free). Measure no longer wiped by a nudge's
900 ms clear (cancelFlash). 33/33 Chrome + Firefox.
Review fixes (two review agents, user approved all): moved copies carry the whole look (children, image, text) and
notes/share/agent task read it from the copy; Shift+drag with no target snaps back; drop target prefers a sibling,
then same kind; paste with a card selected replaces its one photo; handle click changes nothing; double-click on w/n
takes back only its own shift (override.edgeShift) and restores fitIntoRow's column (override.fitFlex); floating
element moved into a row drops its offset; #page-sketch-images put back after rebuilds; Ctrl key names off a Mac;
Alt keyup held back after measuring; Add menu greys out Duplicate/After/Before/Inside with no selection; styles panel
open state remembered (ui:styles-panel-open); minimized button draggable + remembered (ui:bubble-position), kept in
view; double-click on the grip resets toolbar + button; dividers between toolbar rows. 36/36 Chrome + Firefox.
Screen sizes done (ui/screen-sizes.js, W): floating panel moved by its top bar (remembered, double-click resets) with a same-address sandboxed frame;
device list with real width × height (phones, tablets, laptops (1280, 1366, MacBook Air 13"/15"), desktop) + rotate + custom width; scaled to fit.
background.js injects startPreviewFrame into all frames, only the one named page-sketch-preview starts (preview mode:
no toolbar, no drawings, never saves); sketch arrives by postMessage after every change (persist.js saveSoon). Self-test
uses test/preview-fixture.html and loads the module into the frame directly. 37/37 Chrome + Firefox.
Not testable here: the extension path in a real tab (background injection), sites with X-Frame-Options.
Next: blur tool, then screen recording (getDisplayMedia from an extension page, no new permission).
Blur done (draw/blur.js, K): rect.blur drawing + backdrop-filter divs in .blurs outside .root (stays when drawings
are hidden, in hold-O and the share file's before picture). Bug caught by the test: blur was missing from DRAW_MODES,
so a real drag selected page text (synthetic events skipped that). 38/38 Chrome. Next: screen recording.
Screen recording done (share/record.js, Share & export → Record screen): getDisplayMedia (preferCurrentTab) +
MediaRecorder, red "● m:ss · Stop" button on the toolbar, browser's Stop sharing also ends it, saved as a file.
No mic (would ask the site). Test stubs the prompt with a canvas stream. Store name now "Page Sketch: Edit & Share
Any Page"; short description and store description rewritten around use cases; README "What it is for". 39/39 Chrome +
Firefox. Not testable here: the real share prompt (user checks by hand). Left for 1.4.0: version bump, zips.
1.4.0 release prepared: version 1.4.0, zips dist/page-sketch-1.4.0.zip + dist/page-sketch-firefox-1.4.0.zip
(permissions unchanged from 1.3.0), release + AMO reviewer notes in docs/store-listing.md. 41/41 Chrome + Firefox.
User uploads to both stores. Next release: 1.5.0, editing inside the screen sizes panel (docs/tasks/plan-1.5.0.md).
1.5.0 started: edit at a screen size (plan-1.5.0.md "How it is built"). Screen sizes panel has Edit: the frame runs the
whole tool, its toolbar + styles panel move into the tab (outlines stay in the frame), each change goes to the tab as
override.at[W] (page/at-width.js), written as @media (max-width: W) blocks; undo/redo from the frame use the tab's
history; notes / share file / AI task list "On screens W px and narrower" and @media CSS. Phase 1 scope: styles, states,
size, move, hide per width; text, images, cuts, added elements for every size. 43/43 Chrome + Firefox.
Next: try it on real sites (extension path), then phase 2 (added/reordered elements only at that width).
Firefox add-on check added (test/firefox-addon-check.mjs): real add-on in headless Firefox, Screen sizes Edit with real drags, undo/redo, Done, page change: 15/15.
1.5.0 phase 2 done: added and reordered elements in the frame only at that width (onlyAt, data-ps-only-at, min-width hide). 47/47 Chrome + Firefox, add-on check 15/15. Two older timing tests (drawings per screen, Alt distances after nudge) failed once each in Chrome, not reproduced: watch them.
Share file: a picture per edited width with markers (share/width-shots.js). 48/48 Chrome + Firefox. 1.5.0 is built; next: user tries it on real sites, then release after 1.4.0 is approved.
2026-12-16 busy-site testing (Wikipedia, YouTube, Stack Overflow, GitHub, Amazon, BBC, CNN headless + headed; Facebook,
X, YouTube by hand in the user's Chrome). Fixed, each with a self-test: display:contents links picked (f9f322f), U then I
returns (f9f322f), panel clear of the toolbar (b7a6fc2), keys in edited text kept from the site + Firefox edit ending
when the text is removed + Delete in the Cut tool (d85079b), page scripts hear no hover while a tool is on (beb4d7e).
54/54 Chrome + Firefox, add-on check passes. Open: Stack Overflow logs "microphone not allowed" when recording starts
(we ask for tab audio; recording itself unverified there). X: one drag jumped ~800 px once, not reproduced. Site harness: scratchpad (not in repo), see sites-check/features-check.
Then: Screen sizes Edit is off until Page Sketch runs in the frame (sites that refuse frames, loading, tool failed).
2026-12-17: 1.4.0 live on Chrome. User decided to skip a separate 1.5.0 and submit 1.6.0 (has both). Version bumped,
PRIVACY.md, README and store-listing.md (release + reviewer notes, permission reasons) updated.

## 2026-12-18: three bug fixes after 1.6.0 (not released)

- Record screen: MP4 (H.264) from Chrome's MediaRecorder cannot be played when the picture changes size mid-video, and the "sharing this tab" bar does that right after the start. MP4 is now recorded from a fixed-size copy (MediaStreamTrackProcessor → canvas, first frame's size, max 1920 wide); without that API WebM is used (copes with size changes).
- The hidden colour input was 50px wide in a 30px swatch and covered the left of Undo: a click there opened the colour picker.
- Eraser on an arrow's or box's message removed only the text; it now removes the drawing with it.
- Self-test 71/71 Chrome + headless Firefox; the 3 new tests fail on dfeee37.

## 2026-12-19: 1.7.0 built (not committed; waiting for the author's review)

- Copy before/after picture: src/share/before-after.js (visible area, after first, then the original; blur on both; refuses when both shots are the same). Checked in a real Chrome extension build with real screenshots.
- Demo page: demo/ (GitHub Pages from main, `.nojekyll`); guide.js ticks the four steps. Firefox says "coming soon" there: change it when the add-on is public.
- Welcome card: three steps, AI agent first, demo link. Long steps stay in the ? menu.
- Store: new name, description, promo line; shots renumbered in upload order. Zips 1.7.0 built. docs/store-listing-draft.md is merged into store-listing.md.
- Self-test 75/75 headless Firefox and headless Chrome (1600×1300), add-on check passes; the 4 new tests fail on d86c78c. In a short headless Chrome window (1400×900) the blur test fails, also on d86c78c: the same test passes in a tall window, so use one.
- React 19 source hints named the line of the dev server's converted code (Hero.jsx:23 in a 9-line file). Now the file and component only. The old self-test expected that wrong line; changed with the author's OK.

Battle test of 1.7.0 (12-19), all uncommitted. Self-test 112/112 in Firefox and Chrome (1600×1300); new tests
fail on the code before each fix. Fixed on the way:
- Pictures: one lock while they are taken (`whileTakingPictures`), Esc or closing stops them; 10 s limit on a
  screenshot; saved as a file where copying is not allowed; only panels around a change must stand still.
- Blur (`draw/blur-cover.js`): pins the letters, not the box around them, and covers them wherever they go in the
  original, in full-page pictures and in the screen sizes frame; a width picture is left out when something
  blurred is not found there.
- Cut out (`page/under.js`): everything under the shape, as the smallest element holding it; several when only the
  page holds them. An element selected by hand is still cut alone. Nothing is selected after a cut.
- Shape and line choices close after a pick, when drawing starts and when the mouse leaves.
- Drawings: double-click (also in the arrow, box and circle tools) or Enter in Select writes their text; a drag anywhere
  inside the frame of the selected one moves it.
- Keyboard: a press on the page ends typing in our texts (`leaveOurFields`); a page field or frame no longer keeps the
  keys while a tool is on; ⌘Z is the sketch's unless there is typing to take back; held keys do not type.
Not explained: one Chrome recording that did not play (0.0 s), not seen again in 40+ tries; one hung picture on
heera.it before the time limit existed, not seen again.
