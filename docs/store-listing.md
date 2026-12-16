# Chrome Web Store listing (draft)

**Name (manifest, ≤ 75 chars):** Page Sketch: Edit, Mark Up and Share Any Web Page

**Tagline (the author's own line):** Built for my own work. Shared with everyone, free.

**Short description (manifest, ≤ 132 chars):**
Try a design change on any web page, then share it: move, restyle, edit text, add elements, draw arrows and notes.

**Category:** Developer Tools

**Description:**

Show the change instead of describing it.

Built for my own work. Shared with everyone, free.

Page Sketch lets you change any web page right where it is, then share exactly what you mean.
No DevTools, no design file, no code. Your changes are visible only to you.

Change
- Select anything and drag it, resize it from any side, or edit its text. Dragging snaps to nearby edges and shows the gaps in px.
- Reorder: Shift+drag puts an element before or after another, and the layout closes the gap. Hold Alt to measure distances.
- Styles panel: colours (with an eyedropper), sizes, spacing and fonts, also for hover, focus and pressed.
- The page's own palette: its colour variables, colours and fonts, one click to apply.
- Cut out part of an element with a rectangle, circle or free shape.
- Add buttons, cards, images or your own HTML; copy and paste elements. A block dropped into a row of columns becomes one more equal column.
- Replace an image: drop or paste a picture onto it.
- Works on React, Vue and other apps: changes stay when the page re-renders.

Explain
- Arrows, boxes, freehand and notes that point at what you mean, in thin, normal or bold lines.
- Blur private details before you share: names, emails, numbers stay hidden in every picture.
- Undo and redo every step.
- Hold O to see the page as it was, let go to see your change.

Check
- Text contrast (WCAG AA/AAA) against what is really behind the text, also over photos.
- Stress test: long text, long words, empty text or right to left, to see where a layout breaks.
- Screen sizes: your changes on a phone, tablet, laptop or any width, side by side with the page, portrait or landscape.

Share
- Save a share file: one page anyone can open in a browser, with before/after pictures, numbered changes,
  your notes and the CSS.
- Copy notes: what changed (from → to, with a selector to find it), ready for an issue, PR or chat.
  On dev builds of React, Vue, Svelte and Angular it also names the component and source file.
- Copy for AI agent: the same changes written as a task for Claude Code, Cursor or Copilot, using the page's own colour tokens.
- Pictures: the visible area, the full page (also long pages and scrolling panels) or one element.

Private by design
- Your sketch is saved only in your browser, per page, and comes back when you reopen the tool.
- Nothing is sent anywhere. No account, no tracking.

Built for my own work. Shared with everyone, free.

**Single purpose (for review):** Preview and communicate visual changes to the current web page.

**Permission reasons (for review):**
- activeTab, scripting: inject the editor into the tab when the user clicks the icon or presses the shortcut.
- storage, unlimitedStorage: keep the user's sketch for a page after reload, including images they dropped in.

**Assets:** in `store/shots/`, made from a made-up product page (`store/demo.html` + `store/scenes.js`)
with headless Chrome; every edit in them goes through the tool's own code.
- 1280×800 screenshots, in upload order: `1-change.png` (styles panel, edited button), `2-explain.png`
  (box, arrow, labels, note), `3-add.png` (added badge, Add menu), `4-share.png` (the share file),
  `5-help.png` (the ? menu). `before.png`/`after.png` are only the pictures inside the share file.
- 440×280 promo tile: `promo-440x280.png` (from `store/promo.html`).
- Upload zip: `bin/package.sh` → `dist/page-sketch-<version>.zip` (manifest, background, loader, PNG icons, src/ only).

**Still needed:** privacy policy URL (host PRIVACY.md), developer account, the upload itself.

Re-render a screenshot (test server running): `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
--headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1280,800 --virtual-time-budget=4000
--screenshot=store/shots/2-explain.png http://127.0.0.1:8765/store/demo.html#explain`. Render `#plain` → before.png
and `#after` → after.png before `#share`.

## 1.4.0 release notes (draft; Chrome "What's new" / AMO "Release notes")

- Screen sizes (W): your changes on phones, tablets (portrait/landscape), laptops or any width, next to the page, live.
- Reorder: Shift+drag an element before or after another; the gap closes, and notes say "moved before …".
- Replace an image: drop or paste a picture onto an image or background; it fills the same box.
- Resize from any side or corner; from the left or top the opposite edge stays put.
- Added blocks become equal columns in a row of columns (manual resizing still wins).
- Copy for AI agent: a task for Claude Code, Cursor or Copilot with where to find each change and the page's tokens.
- Alt to measure: the px between the selected element and the one under the pointer.
- Blur (K): hide private details in pictures and share files.
- Reset button (one undo step brings everything back); the styles panel remembers if it was open.
- Fixes: resizing `flex: 1` items, Ctrl key names on Windows and Linux, and more.

## 1.3.0 release notes (Chrome "What's new" / AMO "Release notes")

- Spacing guides: dragging snaps to nearby edges and centres and shows the gaps in px (hold Cmd/Ctrl to move freely).
- Before/after: hold O to see the page as it was; a toolbar button does the same.
- Source hints: Copy notes and the share file name the component and, on dev builds, the source file of each change.
- Contrast check in the styles panel (WCAG AA/AAA), with an on-screen measure for text over photos.
- Stress test (More menu): long text, long words, empty, right to left.
- Page palette in the styles panel: the page's colour variables, colours and fonts.

AMO reviewer note: src/page-world/sources.js runs in the page's own world (scripting.executeScript, world MAIN)
only to read React/Vue/Svelte/Angular dev data for the source hints; it sends nothing anywhere.
