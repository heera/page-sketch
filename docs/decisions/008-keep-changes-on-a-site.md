# 008: Keep changes on a site

Decided 2026-12-16 with the user, for 1.6.0 (plan: docs/tasks/plan-1.6.0.md).

## Change from 004

Decision 004 said a saved sketch is never applied without opening the tool, because it would change pages
the user did not ask to change. That still holds for sketches. 1.6.0 adds a separate, explicit **Keep on this
site** step: the user picks the changes and the scope (whole site or one page), and the browser asks for
permission for that site. Only kept looks run on load.

## Why this shape

- **Per-site optional permission**, not `<all_urls>` at install: the install prompt is unchanged, nothing runs
  on sites the user didn't pick, and store review stays simple.
- **Separate from sketches:** a sketch is a draft to share, a kept look is a personal setting. Mixing them would
  let "Start fresh" wipe someone's fixes, or let a draft leak onto every visit.
- **Nothing on the page:** the user wants the site to look fixed, not decorated. Status is on the extension
  icon (badge + right-click menu) and in the tool.
- **Precomputed CSS at document_start** so hides and colours don't flash. The fingerprint check still guards
  everything else (decision 001): a changed site skips changes, never misapplies them.
- **Three ways back** (one change, pause, restore), plus versions and export, so a kept look can always be undone
  even when it broke the page.

## Finding the element on the next load (any app framework)

Found on Facebook the day it was built: the kept look was gone after a reload. App pages generate names per
load or build: Facebook's root id `mount_0_0_Ab` and atomic classes (`x1n2onr6`), React's `:r1:` ids, Emotion
`css-…`, styled-components `sc-…`, Svelte `svelte-…`, CSS-module hashes; frameworks also add state classes at
runtime (`active`, `is-open`, `ng-star-inserted`, `v-enter-active`). And feeds and counters change their text.
So a kept target (`src/page/paths.js`) has:

- `selector` from `keptSelector()`: the element's own stable names (a non-generated id, `data-testid`,
  `data-pagelet`, `aria-label`, `name`, non-generated non-state classes), led by named ancestors if needed to be
  unique. When there is one it is used as CSS from the first paint (no flash).
- `path` from `stablePath()`: like the tool's path, but never through a generated id.
- `fingerprint` (its text) or `signature` (its stable names): the element at the path must match one of them.
- `lead`, `tag`, `depth`: its heading (or first text) at its depth. Found on Facebook's "Sponsored" box: no names
  of its own, ads that rotate (text changes) and sections above it that come and go (path changes). When the path
  fails, the runtime looks for the one element with that tag, depth and heading (`findByLead`); never when two fit.
  It reads the page's text, so at most once a second for 30 s after load, then every 10 s.

Test: "changes come back on an app whose ids, classes and texts change every load" (fails with the tool's own
selector + path). The tool's sketch keeps its own paths: within one session they are exact.

## Not chosen

- Applying sketches automatically (see 004).
- `storage.sync` (100 KB limit; Export/Import instead).
- Hand-written CSS rules as the main way in: the point is changing by pointing, not by code.
