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
- Screen sizes: your changes on phones, tablets (portrait or landscape), laptops or any width, live next to the page. Edit there too: those changes apply only at that width and narrower.
- Text contrast (WCAG AA/AAA) against what is really behind the text, also over photos.
- Stress test: long text, long words, empty text or right to left, to see where a layout breaks.
- Hold O to see the page as it was, let go to see your change.

Keep
- Keep your changes on a site: hide a banner, enlarge the text, change a colour, and the site opens that way on every visit, with Page Sketch closed.
- You choose which changes, and whether they apply to the whole site or one page.
- Pause, look at the original, undo one change or restore the site at any time from the extension icon.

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
- It runs only when you open it, and on the sites you chose to keep changes on. The browser asks you for each one.
- Nothing is sent anywhere. No account, no tracking. Recordings and pictures are saved straight to your computer.

Built for my own work. Shared with everyone, free.

**Single purpose (for review):** Make visual changes to the web page the user is on, to preview, share or keep them.

**Permission reasons (for review):**
- activeTab, scripting: inject the editor into the tab when the user clicks the icon or presses the shortcut.
- storage, unlimitedStorage: keep the user's sketch for a page after reload, including images they dropped in, and the changes they chose to keep on a site.
- contextMenus: the right-click menu on the extension's own icon only (pause kept changes, show the original for 10 seconds, manage kept sites). Adds nothing to page menus.
- Host permission (optional, http/https): never asked at install. Asked for one site at a time, when the user picks "Keep on this site", so the visual changes they made there can be applied again when they next open that site. The script is registered only for those sites, reads the page only to find the changed elements, and sends nothing. The permission is removed when the user restores the original site.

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

## 1.6.1 release notes (Chrome "What's new" / AMO "Release notes"; replaces 1.6.0, which was withdrawn before review, so it carries its notes)

- Keep on this site (More menu): your changes stay on every visit, with Page Sketch closed. Choose the changes, and the whole site or one page.
- Right-click the icon to pause kept changes, see the original for 10 seconds, or manage all kept sites (versions, export, import, restore).
- Edit at a screen size: edit inside the Screen sizes panel; the changes apply only at that width and narrower.
- The share file shows a picture of the page at each width you edited.
- Better on busy sites: pages no longer open previews while you pick, keys stay with the text you edit, embedded videos and maps can be selected, gradient text shows its colours.
- Fixed: screen recordings that would not play when the tab changed size while recording (the browser's "sharing this tab" bar does that). Videos are now at most 1920 px wide, so files are much smaller.
- Fixed: a click on the left part of Undo opened the colour picker.
- Fixed: erasing an arrow's or box's message now removes the drawing with it.
- Nothing new is asked at install. Your browser asks for a site only when you keep changes on it.

AMO reviewer note (1.6.1): same as 1.6.0 below (optional_host_permissions + contextMenus for Keep on this site), plus
recording fixes in src/share/record.js (MediaStreamTrackProcessor → canvas → MediaRecorder, all local; the video is saved
as a download, nothing is uploaded). 1.6.0 was disabled by the developer before review; please review 1.6.1 instead.

## 1.6.0 release notes (Chrome "What's new" / AMO "Release notes"; includes 1.5.0, which was never released)

- Keep on this site (More menu): your changes stay on every visit, with Page Sketch closed. Choose the changes, and the whole site or one page.
- Right-click the icon to pause kept changes, see the original for 10 seconds, or manage all kept sites (versions, export, import, restore).
- Edit at a screen size: edit inside the Screen sizes panel; the changes apply only at that width and narrower.
- The share file shows a picture of the page at each width you edited.
- Better on busy sites: pages no longer open previews while you pick, keys stay with the text you edit, embedded videos and maps can be selected, gradient text shows its colours.
- Nothing new is asked at install. Your browser asks for a site only when you keep changes on it.

AMO reviewer note (1.6.0): new optional_host_permissions (http/https) and contextMenus. Host access is requested for one
origin at a time, from a click on Allow in keep-allow.html, after the user chooses More → Keep on this site. background.js then
registers keep.js with scripting.registerContentScripts for exactly the kept and allowed sites; it applies the user's
own saved changes from storage.local. "Restore original site" deletes them, unregisters the script and removes the permission.
To test: open any site, click the icon, change an element, More → Keep on this site → Keep → Allow, reload.
Nothing is sent off the device; no remote code.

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
