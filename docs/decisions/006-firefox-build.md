# 006: Firefox gets a built copy with its own manifest

## Decision

`bin/package-firefox.js` copies the extension to `dist/firefox/` and writes a Firefox
manifest: `background.scripts` instead of `background.service_worker`, plus
`browser_specific_settings.gecko` (id `page-sketch@heera.it`, Firefox 140+,
`data_collection_permissions: none`). The code in `src/` is the same for both browsers.
Features a browser lacks are hidden, not shown broken (no eyedropper button in Firefox).

## Why

Firefox runs MV3 background code as an event page and rejects a service worker entry;
Chrome warns about `background.scripts`. One shared manifest would bother one store.
Everything else Page Sketch uses (`chrome.*` with promises, activeTab, scripting,
storage, captureVisibleTab, dynamic import from a content script) works in both.

## Do not

- Do not fork `src/` per browser: test for the feature (`'EyeDropper' in window`) instead.
- Do not edit `dist/firefox/` by hand: it is rebuilt from the sources each time.
