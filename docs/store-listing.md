# Chrome Web Store listing (draft)

**Name (manifest, ≤ 75 chars; Firefox ≤ 45):** Page Sketch: Live Page Editor for Devs & AI (since 1.7.0)

**Tagline (the author's own line):** Built for my own work. Shared with everyone, free.

**Short description (manifest, ≤ 132 chars):**
Edit any web page live, then copy the changes as a task for your AI coding agent or notes for a developer. No account, no tracking.

**Category:** Developer Tools

**Description:**

Change the page in your browser. Let your AI agent or developer change the code.

Page Sketch lets you edit any web page right where it is: move things, restyle them, rewrite the text. Then copy your changes as a ready task for Claude Code, Cursor or Copilot, or as clear notes for a developer.

No DevTools, no design file, no code. Free, with no account and no tracking.

New here? The welcome card links to a demo page with four short steps.

How it works
1. Open a page and click the Page Sketch icon.
2. Change what you want: drag, resize, restyle, or double-click text to edit it.
3. Choose "Copy for AI agent" and paste it into your coding tool, or save a share file for a person.

For your AI coding agent
- Every change is written as from → to, with a selector to find the element.
- Colours use the page's own colour variables where they match.
- On development builds of React, Vue and Svelte, it can also name the component and source file (on Angular, the component).

For developers, clients and teammates
- Share file: one page anyone can open in a browser, with before/after pictures, numbered changes, your notes and the CSS. They don't need the extension.
- Copy notes: the same changes as text for an issue, pull request or chat.
- Before/after picture: the original and your version side by side, ready to paste.
- Pictures of the visible area, the full page or one element.
- Screen recording of the tab while you work.

Edit the live page
- Drag, resize and reorder elements. Edges snap, and gaps show in px.
- Change colours, sizes, spacing and fonts, also for hover, focus and pressed.
- Pick from the page's own colours and fonts.
- Replace images, and add buttons, cards or your own HTML.
- Your changes stay when a React or Vue app re-renders.
- Hold O to see the original page. Undo any step.

Check it before anyone writes code
- See your changes at phone, tablet and laptop widths, and edit for just that width and narrower.
- Check text contrast (WCAG AA/AAA), also over photos.
- Try long, empty or right-to-left text to see where the layout breaks.

Point at what you mean
- Add arrows, boxes, freehand drawings and notes.
- Blur names, emails and other private details before you share.

Keep your changes on a site
- Hide a banner or enlarge the text, and the site looks that way each time you visit.
- Pause it, undo one change or restore the original from the extension icon.

Private by design
- Your sketches stay in your browser. Page Sketch doesn't send them anywhere.
- It runs only when you open it, and on sites where you chose to keep changes. Your browser asks you about each of those sites.
- Pictures, recordings and share files are saved straight to your computer.

Built for my own work. Shared with everyone, free.

**Single purpose (for review):** Make visual changes to the web page the user is on, to preview, share or keep them.

**Permission reasons (for review):**
- activeTab, scripting: inject the editor into the tab when the user clicks the icon or presses the shortcut.
- storage, unlimitedStorage: keep the user's sketch for a page after reload, including images they dropped in, and the changes they chose to keep on a site.
- contextMenus: the right-click menu on the extension's own icon only (pause kept changes, show the original for 10 seconds, manage kept sites). Adds nothing to page menus.
- Host permission (optional, http/https): never asked at install. Asked for one site at a time, when the user picks "Keep on this site", so the visual changes they made there can be applied again when they next open that site. The script is registered only for those sites, reads the page only to find the changed elements, and sends nothing. The permission is removed when the user restores the original site.

**Assets:** in `store/shots/`, made from a made-up product page (`store/demo.html` + `store/scenes.js`)
with headless Chrome; every edit in them goes through the tool's own code.
- 1280×800 screenshots, in upload order (1.7.0): `1-change.png` (styles panel, edited button), `2-agent.png`
  (Copy for AI agent output beside the sketch), `3-share.png` (the share file), `4-screens.png` (Screen sizes, phone),
  `5-explain.png` (box, arrow, labels, note, blurred email). Older extras: `add.png` (Add menu), `help.png` (? menu).
  `before.png`/`after.png` are only the pictures inside the share file (and the agent shot).
- 440×280 promo tile: `promo-440x280.png` (from `store/promo.html`).
- Upload zip: `bin/package.sh` → `dist/page-sketch-<version>.zip` (manifest, background, loader, PNG icons, src/ only).

**Still needed:** privacy policy URL (host PRIVACY.md), developer account, the upload itself.

Re-render a screenshot (test server running): `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
--headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1280,800 --virtual-time-budget=4000
--screenshot=store/shots/5-explain.png http://127.0.0.1:8765/store/demo.html#explain`. Render `#plain` → before.png
and `#after` → after.png before `#share` and `#agent`. Use a fresh `--user-data-dir` each run (a reused one caches scenes.js).

## 1.7.0 release notes (Chrome "What's new" / AMO "Release notes")

- Copy before/after picture (Share & export): the original page and your version side by side in one picture, ready to paste into a chat, an issue or a pull request. Blurred details stay blurred on both sides.
- A demo page to practise on, linked from the welcome card: open the tool, move a card, change a button, and see what your AI agent gets.
- A shorter welcome card.
- New name: Page Sketch: Live Page Editor for Devs & AI.
- Safer blur: blurred details stay covered when the original page, a fixed header, a scrolling panel or the phone preview shows them somewhere else, also in share files.
- The toolbar fits narrow windows: its buttons wrap onto a second row.
- On pages that do not allow copying pictures (http:// sites, some strict ones), the picture is saved as a file instead.
- Cut out now takes everything inside the shape, text and photo together, and works again right away in another place.
- The shape and line choices close once you pick one or start drawing, and open again when you point at the tool.
- Double-click a drawing (or press Enter on it) to write or change its text, also when you skipped it at first.
- A selected drawing moves when you drag anywhere inside its frame.
- Undo, redo and the other shortcuts work right after drawing or writing, without clicking the toolbar first.
- Fixed: comparing with the original could change the text of the element after an edited duplicate.
- Fixed: the "before" picture could catch a button halfway through its colour transition, or stop early when the window lost focus.
- Fixed: on React 19 development builds, source hints could show a wrong line number. They now name the file and component only.
- No new permissions.

On Firefox, if 1.6.1 was never published, add its notes below these.

AMO reviewer note (1.7.0): permissions are the same as in 1.6.1 (optional_host_permissions + contextMenus for Keep on this
site, see the 1.6.0 note). New code: src/share/before-after.js takes two screenshots of the visible tab with
tabs.captureVisibleTab, joins them on a canvas and writes the picture to the clipboard, all locally. The welcome card has a plain
link to https://heera.github.io/page-sketch/demo/, a static practice page; it opens only on a click and the add-on loads nothing
from it. No build step: the zip holds the source as written.
To test: open any site, click the icon, move an element, Share & export → Copy before/after picture, paste it somewhere.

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
