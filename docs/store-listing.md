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
- Select anything and drag it, resize it, or edit its text.
- Styles panel: colours (with an eyedropper), sizes, spacing and fonts, also for hover, focus and pressed.
- Cut out part of an element with a rectangle, circle or free shape.
- Add buttons, cards, images or your own HTML; copy and paste elements.
- Works on React, Vue and other apps: changes stay when the page re-renders.

Explain
- Arrows, boxes, freehand and notes that point at what you mean, in thin, normal or bold lines.
- Undo and redo every step.

Share
- Save a share file: one page anyone can open in a browser, with before/after pictures, numbered changes,
  your notes and the CSS.
- Copy notes: what changed (from → to, with a selector to find it), ready for an issue, PR or chat.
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
