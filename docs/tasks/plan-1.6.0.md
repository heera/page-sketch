# Page Sketch 1.6.0 plan: Keep my changes

**Built 2026-12-16** (not released): see "As built" at the end.

Planned 2026-12-16 with the user. Decision 008 explains the why.

## The idea in one line

A user fixes a site they visit often (hides a banner, changes a colour, makes text bigger) and
Page Sketch keeps that look on every visit, with no tool on screen, until they pause or remove it.

## Principles

- **Opt-in, per site.** Nothing is kept until the user says so on that site.
- **Out of sight.** Once kept, the site just looks the way the user wants. Page Sketch adds nothing to
  the page: no bar, no button, no outline. The only sign is a small badge on the extension icon.
- **Always reversible.** One change, all changes, or the whole site, from three places (tool, icon
  menu, Manage page), so a broken page can always be fixed.
- **Separate from sketches.** A sketch is a draft to show someone. A kept look is for the user. They are
  stored apart and never mix: closing or clearing a sketch never removes a kept look.

## What can be kept

| Kept | Not kept (sketch only) |
|---|---|
| Hide, cut out | Drawings, arrows, shapes |
| Colours, fonts, spacing, any style | Notes and labels |
| Text edits, replaced images | Blur (it's for screenshots) |
| Size, move, reorder | Frozen menus, forced hover states |
| Added elements | |
| Screen-size edits (1.5.0 `@media`) | |

Bonus: hiding a full-screen overlay (cookie wall, newsletter popup) also unlocks page scrolling when the
site has locked it (`overflow: hidden` on `html`/`body`). Users expect that.

## User flow

### 1. Keep

- The user makes changes in the tool as usual.
- ⋯ menu → **Keep on this site…** (no key: K is Blur). It's in the menu, not the main toolbar row, so the toolbar
  looks the same for people who never use it.
- A friendly card opens:

  > **Keep your changes?**
  > These will show every time you open this site. Only on this computer.
  >
  > ☑ Hide: Cookie banner
  > ☑ Colour: Header → #1f2937
  > ☐ Text: "Sign up" → "Join"
  >
  > Where: ◉ Whole site (example.com)  ○ Only this page
  >
  > [Keep them]   Not now

  - Each change can be ticked or unticked. All are ticked by default, and drawings and notes are not
    listed.
  - Whole site is the default because banners and popups usually show on every page.
  - One line under the button: *"Your browser will ask to let Page Sketch run on example.com. It only
    runs there."* The browser prompt follows, so it never comes as a surprise.
- After **Keep them**, there's a short toast, "Kept. Close the tool and the site stays this way." The sketch's
  drawings and notes stay as a normal sketch.

### 2. Live with it

- The page opens already changed. Hides and colours are there from the first paint (no flash).
- The extension icon shows a small badge (●, or the number of kept changes) only on kept sites.
- Nothing else is visible.

### 3. Change or undo later (three ways, simple to advanced)

**Right-click the extension icon** (no tool needed):
- **Pause on this site** / **Resume**: the original site, one click, changes kept for later.
- **Show original for 10 seconds**: a quick peek, then the user's look comes back.
- **Manage kept sites…**

**Open the tool on a kept site:**
- A slim chip at the top of the toolbar reads "Your look is on · 3 changes". Clicking it opens the **Kept
  changes** list:
  - each change has a name, what it changed, and ✕ to remove it (undo puts it back)
  - hovering a row outlines that element on the page
  - **Pause** · **Restore original site**
- New edits go into the sketch first. **Keep on this site…** again adds them (the card shows only the new
  ones), so a user can experiment without touching their kept look.

**Manage page** (extension options page, also linked from the ? menu):
- a list of sites with favicon, name, number of changes, last changed, an on/off switch, and **Restore**
- open a site to see the same per-change list with ✕
- **Earlier versions**: the last 5 saves per site, so "go back to how it was yesterday" is one click
- **Export / Import** (JSON): back up, or move a look to another computer or browser
- **Restore all sites**: one red button that asks to confirm

**Restore original site** removes the site's kept changes, stops running there, and gives back the
browser permission. The card says this in plain words before it happens.

### 4. When the site changes

The site may ship a new design. Changes still find their element by path + fingerprint (decision 001), so
a change whose element is gone is skipped, never applied to the wrong element. The Manage page and the
chip show "2 of 5 changes no longer match this site" with **Remove them**. Nothing nags on the page itself.

## How it is built

- **Permission:** `optional_host_permissions: ["<all_urls>"]` in the manifest. The install prompt is
  unchanged. Clicking **Keep them** calls `chrome.permissions.request({ origins: ['https://example.com/*'] })`.
  **Restore original site** calls `permissions.remove` once no kept data is left for that origin.
- **Icon menu:** the `contextMenus` permission (no install warning), with `contexts: ['action']`.
- **Running on load:** `chrome.scripting.registerContentScripts`, one entry per kept origin:
  `keep/boot.js`, `runAt: document_start`, `allFrames: false`, `persistAcrossSessions: true`. Re-sync
  the registrations from storage on `runtime.onStartup` / `onInstalled`.
- **No flash:** when a look is kept, we precompute a CSS string (hides, styles, `@media` blocks) and store
  it with the look. `boot.js` is a tiny classic script. It reads storage and inserts the `<style>` at
  once, which is normally before first paint. It then imports `keep/apply.js` (module, reuses
  `page/overrides.js`: `loadOverride`, `findTarget`, `reapplyOverrides`, re-render watching) for text,
  images, added and moved elements and fingerprint checks. The precomputed CSS uses the same selectors
  the overrides write, so the two never disagree.
- **Storage:** `chrome.storage.local`, key `kept:<origin>`:
  ```json
  {
      "scope": "site",
      "paused": false,
      "pages": { "*": [/* overrides */], "/pricing": [/* overrides */] },
      "css": "…",
      "versions": [/* last 5 { savedAt, pages } */],
      "updatedAt": 0
  }
  ```
  "Only this page" stores under the path without `#` or query, the same rule as sketches. "Whole site"
  stores under `"*"`. Kept looks never expire, unlike the 60-day sketch clean-up.
- **Badge:** `tabs.onUpdated`. `tab.url` is visible only on sites we have permission for, which are
  exactly the kept ones, so no `tabs` permission is needed. Use `action.setBadgeText({ tabId })`.
- **Pause / peek:** a message to the tab's `boot.js`, which removes or puts back its style and overrides
  (the `pauseOverrides` path). Pause is stored. Peek is not.
- **Inside the tool:** kept overrides load as a separate layer, marked `kept: true`, so tool edits on the
  same element start from the kept look. The sketch's undo history covers sketch edits. Removing a kept
  change is its own undo step.
- **Firefox:** `optional_host_permissions`, `scripting.registerContentScripts` and `menus` (alias of
  `contextMenus`) all work in Firefox 140+. In Firefox, MV3 host permissions can also be granted from
  about:addons: re-sync when `permissions.onAdded` / `onRemoved` fire.
- **New files:** `keep/boot.js`, `keep/apply.js`, `keep/store.js` (read, write, versions, CSS build),
  `ui/keep-card.js`, `ui/kept-list.js`, `options.html` + `options.js` (Manage page).
  `background.js` gains registration sync, the icon menu and the badge.

## Store and privacy

- Release notes: "Keep your changes on sites you choose." The permission prompt happens per site, so the
  listing says "runs only on sites you pick".
- PRIVACY.md: kept looks stay in local browser storage. Export is a file the user saves, and nothing is
  sent anywhere.
- AMO reviewer notes: why `optional_host_permissions` and `registerContentScripts`.

## Tests (Chrome + Firefox self-test, each must fail on 1.5.0)

1. Keep → reload → the hide and the colour are there before `DOMContentLoaded` (no flash: check computed
   style in a `document_start` probe).
2. Re-render page: kept text and moves survive a framework rebuild with the tool closed.
3. Whole site vs only this page: a second path gets the change or not.
4. Remove one change, Pause/Resume, peek returns after the timeout, Restore clears storage and the
   registration.
5. Site changed: a missing element is skipped and reported, and a neighbour is not changed.
6. Versions: save 6 times, 5 are kept, going back restores the older one.
7. Export → Restore all → Import brings the look back.
8. Sketch and kept look stay separate: Start fresh leaves the kept look. Restore leaves the sketch.

By hand, as the real extension: the permission prompt, the icon menu, the badge, the Manage page, a real
site (hide a cookie banner and a sticky header on a news site, then visit three pages).

## Not in 1.6.0

- Sync across computers (sync storage is 100 KB; Export/Import covers it).
- Sharing a look with other people, or a gallery of looks.
- Rules like "hide every element matching X" written by hand. Maybe later as an advanced CSS box on the
  Manage page.

## Cost

About 2–3 days with tests: storage + boot/apply (1), card, kept list and icon menu (1), Manage page,
versions, export/import, Firefox and release (0.5–1).

## As built (2026-12-16)

- `keep.js` (loader, registered per site by background.js), `src/keep/runtime.js` (applies a kept look; imports
  only `config.js`, `page/paths.js`, `keep/store.js`), `src/keep/store.js` (storage, versions, export/import),
  `src/keep/compile.js` (sketch changes → kept items), `src/ui/keep-panel.js` + `keep-styles.js` (card, chip,
  panel), `keep-allow.html` + `src/keep/allow.js` (permission window), `manage.html` + `src/keep/manage.js` +
  `src/keep/pages.css` (Manage page = options page).
- Manifest: `contextMenus`, `optional_host_permissions` (http/https), `options_ui`. Install prompt unchanged.
- Keeping takes the changes out of the sketch and clears the sketch's undo (undo would bring back copies).
- Pages that switch screens without loading: "only this page" follows the address.
- Self-test 68/68 in Chrome and headless Firefox; the keep tests fail on 1.5.0 code, the app and rotating-ads tests fail without their fixes.
- Not tested yet (needs the real extension): permission window, registered script on a real reload, badge,
  icon menu, Manage page as the options page. Facebook: user found two misses (generated names; rotating Sponsored box), both fixed generally; recheck by the user.
