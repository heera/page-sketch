# 007: Source hints come from a page-world script, asked through the DOM

**Date:** 2026-12-16

## Context

A change in Copy notes or the share file names its element and a CSS selector. A developer (or an
AI agent) still has to find which component and file to open. Frameworks keep that on DOM nodes
(React fibers, Vue component instances, Svelte `__svelte_meta`, Angular's `ng` helpers), but only
the page's own JavaScript world can see those properties: the tool runs in the extension's
isolated world.

## Decision

- `src/page-world/sources.js` (a plain script, not a module) is injected by background.js with
  `chrome.scripting.executeScript({ world: 'MAIN' })` before content.js. No new permission:
  `scripting` + `activeTab` already allow it. If it fails, the tool runs without hints.
- The two worlds share the DOM. `share/source.js` marks the element with
  `data-page-sketch-source-ask`, dispatches `page-sketch:source` on the document, and reads the
  JSON answer from `data-page-sketch-source`. Event listeners run synchronously across worlds,
  so `sourceOf(element)` is a plain synchronous call; both attributes are removed right away.
- What it reads, nearest component first, up to three names:
  - Vue 3 dev: `__vueParentComponent` (name + `__file`). Vue 3 production: the app container's
    `_vnode` tree (names, no files). Vue 2: `__vue__`.
  - React: fiber names (PascalCase, 3+ characters, so minified names are skipped); the file from
    `_debugSource` (React 18 and older) or the first app frame of `_debugStack` (React 19;
    the file without a line, since that line counts in the dev server's converted code).
  - Svelte dev: `__svelte_meta.loc`. Angular dev: `ng.getOwningComponent` (name only).
- Paths are cleaned before they go anywhere (`cleanPath`): origin, query, `webpack-internal://`
  and home folders (`/Users/<name>`, `/home/<name>`) are dropped; from `src/` on when present,
  else the last three parts. Shared files must not carry the user's name or machine folders.

## Consequences

- Dev builds give "src/Card.jsx:12 (Card › Grid)"; production Vue still gives names; production
  React and plain HTML give nothing (the notes look as before).
- Test pages load the modules in the page world, so self-tests import `sources.js` directly.
- Frameworks may change these internals; every read is guarded, and a miss only drops the hint.
