# Page Sketch

A Chrome and Firefox extension for changing any web page right where it is, then showing
exactly what you mean: move, resize and restyle elements, rewrite text, swap images, check it on a
phone, mark it up, blur private details, record it, and hand it to a developer or an AI agent.
Your sketch is kept in this browser only; nothing is sent anywhere.

## What it is for

| You want to… | With Page Sketch |
|---|---|
| **Show a design change** instead of describing it | Change the live page: drag, resize from any side, Shift+drag to reorder, restyle in the Styles panel, edit text, drop in a new image. Hold O for before/after. |
| **Hand a change to a developer** | Copy notes or a share file: every change as from → to, with a selector to find it and, on dev builds, the component and source file. |
| **Let an AI agent build it** | Copy for AI agent: a ready task for Claude Code, Cursor or Copilot, with the page's own colour tokens and what not to touch. |
| **Check it on phones and laptops** | Screen sizes (W): your change on a phone, tablet (portrait or landscape), laptop or any width, live next to the page. Fix the phone layout right there (Edit): it changes only that width and narrower. |
| **Report a bug** | Arrows, boxes and notes on the spot, Blur over private data, a picture of the area or the full page, or a screen recording of it happening. |
| **Give feedback on a site you cannot edit** | A client's or a competitor's site: sketch on it and send one share file anyone opens in a browser, no extension needed. |
| **Try copy and content** | Rewrite headlines and buttons, replace product images, add a badge or a card; equal columns stay equal when you add one. |
| **Check text and layout limits** | Contrast (WCAG AA/AAA) against what is really behind the text; Stress test with long words, long text, empty and right-to-left text. |
| **Record a walkthrough** | Record screen: every edit, drawing and blur you make while recording is in the video. |
| **Measure spacing** | Drag snaps to nearby edges and shows the gaps; hold Alt to measure between any two elements. |

## Try it

With the extension installed, open the [demo page](https://heera.github.io/page-sketch/demo/) and follow its four steps.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick this folder.
3. Pin the extension, then click its icon (or press **Alt+Shift+S**) on any page.
   Click again to close the toolbar; your changes stay, and come back after a reload when you reopen it.

### Firefox

1. Run `node bin/package-firefox.js`. It builds `dist/firefox/` and the upload zip for addons.mozilla.org.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick
   `dist/firefox/manifest.json`. Firefox removes it again when it closes.

Firefox has no eyedropper, so colour fields there have no pick button. See `docs/decisions/006-firefox-build.md`.

## Toolbar

One row at the bottom of the window (drag it by its dotted grip). Hover any icon for its name and key.

| Icon | Key | What it does |
|------|-----|--------------|
| Interact | B | The page works normally: open menus, dropdowns, tooltips. |
| Select | V | Click selects a component (card, button, section). **Shift+drag** reorders it: a blue line shows where it lands, before or after another element, and the gap closes (notes say "moved before …"). Drag moves it and snaps to the edges and centres nearby, with the gaps in px shown (hold ⌘/Ctrl to move freely); a block added or moved into a row of equal columns (flex) becomes one more equal column, as in Gutenberg; resizing it by hand still wins. For a new card that also looks like the others, **Duplicate (⌘D)** one. **Hold Alt** and point at another element to see the distances to it in px (the gap between neighbours, or each edge to a container's edge); handles on every side and corner resize it (from the left or top, the opposite edge stays put). **Drop or paste a picture** onto an image (or a selected one) to replace it in the same box; backgrounds too. |
| Edit text | T | Click any text and type. |
| Cut out | X | Drag over a part of the page (rectangle, circle or freehand; X again switches), then press Delete to cut out everything in it. With an element selected, only that element is cut. Esc cancels. |
| Pen, Arrow, Rectangle, Circle | D A R C | Draw. Arrows, rectangles and circles ask for their message right away. |
| Note | N | A note box with a line to what it points at. |
| Text on drawing | L | Give any drawing a text, or click empty space for free text. In Select (V), double-click a drawing to write or change its text; click it to move it, reshape it with its handles, recolour or delete it. |
| Blur | K | Drag over private details (names, emails, numbers): blurred on the page and in every picture, share file and recording, also the "before" picture. Rectangle, circle or freehand (K again switches). Drag inside a blur to move it; in Select (V) click it and drag a corner to resize. Stays on when drawings are hidden. |
| Eraser | E | Remove a drawing, text or note. |
| Reset | | Back to the original page: every change, addition and drawing goes, as one step **⌘Z** undoes. (**Start fresh** under ⋯ also forgets the saved sketch and the undo history.) |
| Before / after | O | Hold O to see the page as it was (no changes, added elements or drawings); let go to see your sketch again. A click on the button switches until clicked again. |
| Screen sizes | W | Your changes on another screen, in a panel you can drag anywhere (double-click its top bar to put it back): phones, tablets (portrait or landscape), laptops (1280, 1366, MacBook Air 13" and 15"), desktop, or any width. It follows every change. Drawings stay on the full page. Sites that refuse to be shown in a frame (some set `X-Frame-Options`) show a message instead. **Edit** in its top bar edits inside it: those changes apply at that width and narrower (an `@media (max-width)` rule), the full page keeps its look. Elements added or reordered (Shift+drag) there show only at that width and narrower. Notes, share file and AI task list them per width; the share file also has a picture of the page at each of those widths, with numbered markers. |
| Freeze | F | Keep open menus, dropdowns and tooltips open while you edit them. |
| Add | ⌘D | Add a ready-made element or your own HTML before/after/inside the selection, or free on the page; ⌘D duplicates the selection; ⌘C copies it and ⌘V pastes it after the selection (or at the pointer when nothing is selected), also into another tab, where it arrives as HTML without that page's CSS. Paste or drop an image onto the page. Delete removes an added element. |
| Styles | S | Side panel with the selection's current styles. Type a value (a bare number means px), ↑/↓ step it, drag a property name to scrub, × removes the change. "All properties" lists every style and adds any other (also `--variables`). "Copy CSS" copies every change on the page. Under the text colour, **contrast** shows the WCAG ratio of the text against what is really behind it (see-through backgrounds counted) with AA/AAA pass or fail; large text uses the lower minimums. **Page palette** (bottom of the panel): the page's own colour variables (ranked by use; a click writes `var(--name)`), its most used colours and its fonts; pick whether a colour click sets text, background or border. Over a photo, video or gradient, **Measure on screen** takes one screenshot with the text hidden and checks the pixels behind it (the ratio 90% of them reach). |
| Share & export | | **Record screen**: a video of the tab (or a window or the screen) with everything you do while it runs; the browser asks what to share, the video is saved as a file (MP4, or WebM in older browsers); the red button on the toolbar stops it. **Save share file**: one `.html` anyone can open in a browser (no extension): before/after pictures of the full page, numbered markers on what changed, the list of changes (from → to, with a selector to search for), notes and what they point at, and the CSS. **Copy notes**: the same as text for an issue, PR or chat (works without the extension). **Copy for AI agent**: the same changes written as a task for Claude Code, Cursor or Copilot: where to find each element (selector, source file), what to change, the CSS with the page's own colour tokens (`var(--brand)`) in place of raw colours, and how to read it (a nudge is not a `translate`, sizes were measured at this window width, change only what is listed). On dev builds of React, Vue and Svelte each change also names its component and source file, on Angular its component (e.g. `src/Card.jsx:12 (Card › Grid)`; React 19 gives the file without a line); production Vue sites still get component names. **Copy before/after picture**: the original and your version of what is on screen, side by side in one picture (blur stays on both). Plus pictures: copy or save the visible area, full page or selected element. |
| ⋯ | | Show/hide drawings, ask for text after drawing, **stress test** (long text, long words, empty, right to left, on the selection or the whole page; temporary, never saved), reset everything. |
| – | | Minimize to a round button (drag it anywhere; a click brings the toolbar back with your last tool); the page works normally meanwhile. Close (×) hides the toolbar until you click the extension icon again. Both keep your sketch. Double-click the toolbar's grip to put the toolbar and the round button back in place. |

Reaching any piece: after a click, the path bar under the tools lists every element from the
component down to the exact piece under the pointer; click one to select it. Double-click goes
one level inside; double-click on text edits it. Alt+click selects the exact piece. U / I go out / in.

Editing a menu or tooltip: switch to Interact (B), open it, press F, then Select (V) and edit.
While any tool except Interact is on, the page's scripts do not hear the pointer hover, so sites
cannot open previews or popups over what you point at (a video preview over its card, say); CSS
hover effects still show.

## Keep your changes on a site

More (⋯) → **Keep on this site…**: pick the changes to keep, for the whole site or only this page. The browser
asks once to let Page Sketch run on that site, and from then on the site opens the way you left it, with the
tool closed. Nothing is added to the page: the icon shows a badge with the number of kept changes. Right-click
the icon to pause them, see the original for 10 seconds, or open **Manage kept sites** (undo one change, earlier
versions, restore, export and import). Drawings, notes and blur are not kept.

## Saved sketches and help

- Your sketch is saved in this browser for each page and comes back when you open the tool there again.
  A notice says what came back; **Start fresh** (also under More) removes it. Nothing is sent anywhere
  (see [PRIVACY.md](PRIVACY.md)).
- Hover any toolbar button for what it does; **?** has how it works and all shortcuts.
- Colour fields in the styles panel have an eyedropper to pick a colour from the page (Chrome only).

## Known limits

- Does not run on `chrome://` pages, the Chrome Web Store or the PDF viewer.
- Export needs the extension (it uses the browser's screenshot); it is hidden when `content.js` is
  loaded as a plain script, as on the test pages. Full-page export scrolls the window, so pages
  that scroll an inner box export only what is visible. Max height about 32,000 px.
- Freeze copies `:hover`/`:focus` styles from same-site stylesheets only, and cannot hold the
  browser's own `title` tooltips. Text drawn by CSS (`::before`/`::after`) cannot be selected.
- Elements inside iframes cannot be moved.
- React/Vue pages: moves, hides and text edits come back after the page re-renders
  (see `docs/decisions/001-overrides-survive-rerenders.md`). Text inside an element that
  also holds other elements is not restored. If the app rebuilds an element with different
  text (another screen), the change is not applied to it.
- On pages that scroll an inner box instead of the window, drawings do not scroll with the content. A blur there does not follow either while you work or record: check it after scrolling.

- Cut out only hides pixels: the element keeps its size and nothing moves into the gap.
- On pages whose security rules block `data:` images, cuts fall back to a clip, where overlapping cuts may fill in again.
- Added elements are put back after a re-render; if the page removes one again and again (20 times in 2 s), it is left out.

## Development

Self-test: run `python3 test/serve.py` and open http://127.0.0.1:8765/test/selftest.html. The page title
reads `PASS n/n` when everything passes.

- Code lives in `src/` as ES modules, one folder per area (see `AGENTS.md`). No build step.
- `python3 test/serve.py` serves the folder on `http://127.0.0.1:8765` (with CORS), then open
  `test/index.html` or `test/rerender.html` (rebuilds itself every second, like a framework).
- To try it on another local site without reloading the extension, run in that page's console:
  `import('http://127.0.0.1:8765/src/main.js').then((m) => (window.__pageSketch = m.start()))`
- `npm install` once, then `npm run check` finds missing or unused imports.
- After editing, reload the extension on `chrome://extensions`, then reload the page.

## License

MIT, see [LICENSE](LICENSE). Built for my own work. Shared with everyone, free.
