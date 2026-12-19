# Page Sketch: map for agents

Chrome extension (MV3) to try layout ideas on any page: move, resize, edit text, draw, notes,
freeze menus/tooltips, export PNG. No build step.

- `manifest.json`: permissions `activeTab` + `scripting`; `src/` is web-accessible so the loader can import it.
- `icons/`: icon.svg (one design for every size: a pointer inside a hand-drawn red loop, bold enough for 16 px); PNGs rendered with `rsvg-convert -w N -h N icons/icon.svg -o icons/icon-N.png`.
- `background.js`: injects `content.js` on icon click; answers screenshot requests for export.
- `content.js`: tiny loader. Imports `src/main.js`; a second injection toggles the toolbar.
- `src/` (ES modules, folder = kind of code):
  - `main.js` entry: builds toolbar + layer, wires window listeners (capture phase).
  - `config.js` constants (tools, icons, shortcuts); `state.js` the one shared state.
  - `core/` lifecycle (on/off, minimize, modes) and history (undo).
  - `ui/` toolbar (+ styles, Add menu, cut shape buttons), outlines and path bar, styles panel (+ styles).
  - `page/` acting on the page: select, move, resize, text-edit, overrides, freeze, pointer,
    cut (CSS mask from cut shapes), insert (added/duplicated elements, put back after re-renders).
  - `draw/` drawing layer (+ styles), shapes, labels, notes, erase, blur (a `rect.blur` drawing mirrored by backdrop-filter divs in `.blurs`, outside `.root` so hiding drawings or showing the original never uncovers it).
  - `input/keyboard.js`, `input/paste.js` (copy/paste of elements, image paste/drop), `export/png.js`, `util/dom.js`, `util/keys.js` (⌘ → Ctrl off a Mac; showToast/showNotice/describe() apply it, so write messages with ⌘), `util/contrast.js` (WCAG ratio, background behind the text). `page/palette.js` (page colour variables ranked by use, colours, fonts), `page/stress.js` (stress test), `page/measure-contrast.js` (contrast from a screenshot), `page/measure.js` (Alt to measure: distances between the selection and the hovered element, drawn in the guides box), `share/agent-task.js` (Copy for AI agent: report → task Markdown, colours → page tokens via palette.js), `page/replace-image.js` (drop/paste a picture onto an image: `override.image`, own stylesheet `#page-sketch-images` because data URLs are big), `page/at-width.js` (changes per screen width: `override.at[W]`, merged/flattened for the screen sizes frame, `@media (max-width)` rules in overrides.js; the frame's edit mode moves its toolbar into the tab with `moveToolbarTo`, posts its sketch, the tab diffs it with `applyFrameSketch`), `share/width-shots.js` (share file: a picture of the screen sizes frame at each width with changes, markers from the frame's elements), `page/reorder.js` (Shift+drag: hide the page's element, an added copy with `movedFrom` stands in its new place).
  - `core/persist.js`: saves the sketch per page in chrome.storage.local (via refreshUndoButton) and restores it.
  - `draw/screens.js`: which drawings show on the current screen of apps that switch screens (decision 004).
  - `ui/help.js`: tooltips (`describe()` on every toolbar button), the ? menu and the one-time welcome card.
  - `share/`: report.js (changes in words: name, selector, from → to; notes and their targets; CSS),
    notes.js (Copy notes), record.js (Record screen: getDisplayMedia + MediaRecorder in the content script, no permission; MP4 if supported, else WebM; `recording.save` is swapped in tests), share-file.js + share-template.js (the self-contained .html share file),
    before-after.js (Copy before/after picture: the visible area, original left, sketch right),
    source.js (component + file of an element, asked from `page-world/sources.js`, decision 007).
  - `ui/screen-sizes.js`: the page in a same-address frame at a device size (W); background.js starts `main.js startPreview()` in that frame (found by its name), which gets the sketch by postMessage and never saves (`state.preview`).
  - `page/compare.js` before/after (hold O); `page/guides.js` snapping and gaps while dragging.
    Take pictures only inside `whileTakingPictures()`: it locks compare and keeps blurred details covered (`draw/blur-cover.js`).
  - `page/under.js` what is visible under a shape, also what the mouse passes through (Cut out).
  - `page-world/sources.js`: plain script injected into the page's own world (`world: 'MAIN'`) by background.js.
- Our UI fields get keys via `element.onPageSketchKey`: keyboard.js stops every key at the window.
- Two shadow-DOM hosts on `<html>`: toolbar (z 2147483647) above the drawing layer (z 2147483646).
- Page changes are overrides in our own stylesheet so framework re-renders cannot erase them (decision 001).
- Every change calls `record()` once it is done; undo/redo swap whole-sketch snapshots (`core/history.js`, decision 005).
- Tests are manual: `python3 test/serve.py`, then `test/index.html` and `test/rerender.html`; export needs the unpacked extension on `test/long.html` and `test/panel.html` (those pages do not start the tool themselves).
- Check imports: `npm install` once, then `npm run check` (or `TSC=/path/to/tsc npm run check`).
- Firefox: `node bin/package-firefox.js` → `dist/firefox/` + zip, same `src/`, own manifest (decision 006).
- `demo/`: the practice page the welcome card links to (`DEMO_URL` in config.js), served by GitHub Pages from main; guide.js ticks the tasks by looking at the page. Not in the zips.
- `store/`: Chrome Web Store assets (demo page, scenes, promo tile, `shots/`); `bin/package.sh` builds the upload zip in `dist/`.
- Keep my changes (decision 008): `keep.js` loader registered per kept site by background.js → `src/keep/runtime.js`; `src/keep/` store, compile, allow page, Manage page (`manage.html`); `src/ui/keep-panel.js` card/chip/panel; `src/page/paths.js` paths and stable names shared by tool and runtime.
- Decisions: `docs/decisions/`. Hand-over notes: `docs/tasks/current.md`.

- Self-test: `python3 test/serve.py`, open http://127.0.0.1:8765/test/selftest.html (title says PASS n/n). In Firefox too: add `?report` and each result is logged by `test/serve.py`. Add a test for every bug fixed.
- Firefox add-on check: `node test/firefox-addon-check.mjs` (server running) installs a test build as a temporary add-on in headless Firefox (WebDriver BiDi) and edits inside Screen sizes with real mouse input: the extension path the self-test cannot reach. Prints PASS/FAIL per step.
