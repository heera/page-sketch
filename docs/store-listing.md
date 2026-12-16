# Chrome Web Store listing (draft)

**Name (manifest, ≤ 75 chars; Firefox ≤ 45):** Page Sketch: Edit & Share Any Page (shortened in 1.4.0 so it fits one line on the store page)

**Tagline (the author's own line):** Built for my own work. Shared with everyone, free.

**Short description (manifest, ≤ 132 chars):**
Change any web page live, check it on a phone, mark it up, blur and record it, then hand it to a developer or AI agent.

**Category:** Developer Tools

**Description:**

Show the change instead of describing it.

Built for my own work. Shared with everyone, free.

Page Sketch lets you change any web page right where it is, then share exactly what you mean.
No DevTools, no design file, no code. Your changes are visible only to you.

What people use it for
- Show a design idea on the live site: move, resize, reorder, restyle, rewrite, swap images.
- Hand a change to a developer: every change as from → to, with where to find it in the code.
- Let an AI coding agent build it: a ready task for Claude Code, Cursor or Copilot.
- Check it on a phone, tablet or laptop before anyone writes code.
- Report a bug: arrows and notes on the spot, private details blurred, a picture or a screen recording.
- Give feedback on a client's or any other site, with one file anyone can open.
- Try headlines, buttons and product images for a landing page.
- Check contrast and how the layout holds up with long, empty or right-to-left text.

Change
- Select anything and drag it, resize it from any side, or edit its text. Dragging snaps to nearby edges and shows the gaps in px; hold Alt to measure.
- Reorder: Shift+drag puts an element before or after another, and the layout closes the gap.
- Styles panel: colours (with an eyedropper), sizes, spacing and fonts, also for hover, focus and pressed.
- The page's own palette: its colour variables, colours and fonts, one click to apply.
- Add buttons, cards, images or your own HTML; copy and paste elements. A block dropped into a row of columns becomes one more equal column.
- Replace an image: drop or paste a picture onto it.
- Cut out part of an element with a rectangle, circle or free shape.
- Works on React, Vue and other apps: changes stay when the page re-renders.

Check
- Screen sizes: your changes on phones, tablets (portrait or landscape), laptops or any width, live next to the page.
- Text contrast (WCAG AA/AAA) against what is really behind the text, also over photos.
- Stress test: long text, long words, empty text or right to left, to see where a layout breaks.
- Hold O to see the page as it was, let go to see your change.

Explain
- Arrows, boxes, freehand and notes that point at what you mean, in thin, normal or bold lines.
- Blur private details: names, emails and numbers stay hidden in every picture and recording.
- Undo and redo every step; Reset goes back to the original page in one step.

Share
- Save a share file: one page anyone can open in a browser, with before/after pictures, numbered changes,
  your notes and the CSS.
- Copy notes: what changed (from → to, with a selector to find it), ready for an issue, PR or chat.
  On dev builds of React, Vue, Svelte and Angular it also names the component and source file.
- Copy for AI agent: the same changes written as a task for Claude Code, Cursor or Copilot, using the page's own colour tokens.
- Record screen: a video of the tab with every edit and drawing you make while it runs. No extra permission: the browser asks what to share.
- Pictures: the visible area, the full page (also long pages and scrolling panels) or one element.

Private by design
- Your sketch is saved only in your browser, per page, and comes back when you reopen the tool.
- Nothing is sent anywhere. No account, no tracking. Recordings and pictures are saved straight to your computer.

Built for my own work. Shared with everyone, free.

**Single purpose (for review):** Preview and communicate visual changes to the current web page.

**Permission reasons (for review):**
- activeTab, scripting: inject the editor into the tab when the user clicks the icon or presses the shortcut.
- storage, unlimitedStorage: keep the user's sketch for a page after reload, including images they dropped in.

**Assets:** in `store/shots/`, made from a made-up product page (`store/demo.html` + `store/scenes.js`)
with headless Chrome; every edit in them goes through the tool's own code.
- 1280×800 screenshots, in upload order (1.4.0): `1-change.png` (styles panel, edited button), `2-screens.png`
  (Screen sizes, phone), `3-explain.png` (box, arrow, labels, note, blurred email), `4-share.png` (the share file),
  `5-agent.png` (Copy for AI agent output beside the sketch). Older extras: `add.png` (Add menu), `help.png` (? menu).
  `before.png`/`after.png` are only the pictures inside the share file (and the agent shot).
- 440×280 promo tile: `promo-440x280.png` (from `store/promo.html`).
- Upload zip: `bin/package.sh` → `dist/page-sketch-<version>.zip` (manifest, background, loader, PNG icons, src/ only).

**Still needed:** privacy policy URL (host PRIVACY.md), developer account, the upload itself.

Re-render a screenshot (test server running): `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
--headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1280,800 --virtual-time-budget=4000
--screenshot=store/shots/2-explain.png http://127.0.0.1:8765/store/demo.html#explain`. Render `#plain` → before.png
and `#after` → after.png before `#share` and `#agent`. Use a fresh `--user-data-dir` each run (a reused one caches scenes.js).

## 1.4.0 release notes (Chrome "What's new" / AMO "Release notes")

- Screen sizes (W): your changes on phones, tablets (portrait or landscape), laptops or any width, next to the page, live.
- Reorder: Shift+drag an element before or after another; the gap closes, and notes say "moved before …".
- Replace an image: drop or paste a picture onto an image or background; it fills the same box.
- Blur (K): hide private details (rectangle, circle or freehand) in every picture, share file and recording.
- Record screen: a video of the tab with every edit and drawing you make; no extra permission.
- Copy for AI agent: a task for Claude Code, Cursor or Copilot with where to find each change and the page's tokens.
- Resize from any side or corner; added blocks become equal columns in a row of columns.
- Alt to measure distances; Reset button; tool choices in a small popup; Ctrl key names on Windows and Linux.
- Shorter name: "Page Sketch: Edit & Share Any Page". Same permissions as before.

AMO reviewer note (1.4.0): background.js also runs a small function (scripting.executeScript, `func`) in the tab's
frames when the user opens Screen sizes; it starts Page Sketch only in the frame Page Sketch itself created (by its
name) and returns at once elsewhere. Record screen uses the browser's own getDisplayMedia prompt; the video is saved
locally, nothing is uploaded.

innerHTML warnings: the extension builds its own toolbar, menus and panels inside its own shadow roots from
fixed template strings (no page or remote data in them). The one place user text becomes HTML is Add → "Your own
HTML" and paste of a copied element: the person types or copies that HTML themselves, to try it on the page they
are looking at; it is never fetched from anywhere. No remote code, no eval, nothing sent off the device.

## 1.3.0 release notes (Chrome "What's new" / AMO "Release notes")

- Spacing guides: dragging snaps to nearby edges and centres and shows the gaps in px (hold Cmd/Ctrl to move freely).
- Before/after: hold O to see the page as it was; a toolbar button does the same.
- Source hints: Copy notes and the share file name the component and, on dev builds, the source file of each change.
- Contrast check in the styles panel (WCAG AA/AAA), with an on-screen measure for text over photos.
- Stress test (More menu): long text, long words, empty, right to left.
- Page palette in the styles panel: the page's colour variables, colours and fonts.

AMO reviewer note: src/page-world/sources.js runs in the page's own world (scripting.executeScript, world MAIN)
only to read React/Vue/Svelte/Angular dev data for the source hints; it sends nothing anywhere.
