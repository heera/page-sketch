# 002: Source is ES modules in src/, loaded without a build step

## Decision

`content.js` is a small loader that does `import(chrome.runtime.getURL('src/main.js'))`.
`src/` is listed in `web_accessible_resources` so the content script may import it.
Shared DOM references are `export let` live bindings set by `createToolbar()` / `createLayer()`.

## Why

One 2,500-line closure was hard to navigate. Modules give one file per area with no bundler to
install or run, and the test pages load the same files with `<script type="module">`.

## Do not

- Do not run code at a module's top level that uses another module's exports; cycles exist
  (toolbar <-> lifecycle) and only work because all use happens inside functions.
- Do not add a module without running `npm run check`: a missing import is a runtime crash
  only when that code path runs.
