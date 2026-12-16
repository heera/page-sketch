# Plan: 1.4.0, the last big release (2026-12-16)

Goal: close the gaps people hit in the three jobs Page Sketch is for, then stop adding features.
- **Try a layout idea** (designers, devs, marketers on a landing page)
- **Check it** (spacing, contrast, screen sizes, real content)
- **Hand it over** (to a teammate, or to an AI coding agent)

## In 1.4.0 (ranked by value)

### 1. Screen sizes (phone 390, tablet 768, custom)
The gap left in "check it": most layout ideas break on a phone.
- A panel over the page holds a same-address copy of it in a frame of that width. background.js injects
  Page Sketch into that frame (`allFrames`/`frameIds`, same tab, so `activeTab` covers it), and it
  restores the saved sketch from storage by itself (sketches are stored per address, persist.js),
  so moves, styles, texts, cuts and added elements show at that width with no new code for applying them.
- Switch widths with buttons; Esc closes. Read-only first: edits at one width (as `@media` CSS) are a
  later step, and only if people ask for them.
- Limits: sites that refuse frames entirely (`X-Frame-Options: DENY`, e.g. GitHub) show a clear message.
  No new permission (stripping that header would need one, with a store warning: not worth it).
- Risk: medium (frame loading, Firefox frame injection). Cost: ~1.5–2 days.

### 2. Reorder: "move before / after" another element
The most common layout idea ("put this card first", "pricing above testimonials") is faked today by
`translate`, which leaves the old gap. Real reorder: drag with Shift (or ⌘↑/⌘↓) to drop it before or
after another element; done as "hide the original + insert a copy there", using the insertion code that
already survives re-renders. Copy notes says "moved X before Y". Cost: ~1 day.

### 3. Replace an image
Drop or paste an image onto an `<img>` (or a background image) to swap it, for landing pages and
mockups. Done in our stylesheet (`content: url(...)` for `<img>`, `background-image` otherwise), so
re-renders cannot undo it; saved with the sketch. Cost: ~½ day.

### 4. Copy for an AI agent
Copy notes, written as a task for Claude Code / Cursor / Copilot: what to change, in which source
file (source hints), the CSS, notes, and "keep the page's tokens". Most people sketching now hand the
change to an agent. Cost: ~½ day.

### 5. Alt to measure
With something selected, hold Alt and point at another element: distances between the two in px
(like Figma). The spacing guides only show while dragging. Cost: ~½ day.

### 6. Polish found in testing
- Gap lines to far container edges (800+ px) are long and noisy: cap or fade them.
- The selection name tag can cover the top gap label.

## Not in it, on purpose
- Multiple sketches per page: low value (before/after covers one idea).
- Dark-mode preview: needs the debugger permission (scary warning) unless the site has its own toggle.
- Comments, share links, accounts, in-extension AI: break "nothing sent anywhere".
- Multi-select and align/distribute: medium value, real cost; revisit only if asked.
- Grid overlay: low value.

## Order
Reorder → replace image → Copy for AI agent → Alt measure → polish → screen sizes (biggest last, so the
rest is safe if it slips) → Firefox + Chrome self-test → 1.4.0.
