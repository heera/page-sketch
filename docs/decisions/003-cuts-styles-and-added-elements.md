# 003: Cuts, panel styles and added elements live with the other overrides

## Decision

- Panel edits are `override.styles` (property → value) and cuts are `override.cuts`, both written
  into the same override stylesheet as moves and sizes, so re-renders cannot erase them and undo
  uses the same snapshot/restore.
- Cuts are stored as fractions of the element's box and drawn as a CSS `mask-image` (an SVG with
  the cuts subtracted). A ResizeObserver rebuilds the mask when the element changes size. If the
  page's CSP blocks `data:` images, cuts switch to `clip-path: path(evenodd, ...)`.
- Added elements are real page elements marked `data-ps-added`. Each remembers its anchor (our id
  on it, else its CSS path) and position; after every DOM change they are put back if missing.
  `cssPath()` and `resolvePath()` skip added elements, so they never shift other paths.

## Why

One mechanism for every change keeps re-render recovery, undo and "Copy CSS" in one place.
A mask (not removing nodes) keeps the page's own DOM untouched, which frameworks require.

## Do not

- Do not write panel styles inline on elements: frameworks reset `style` attributes.
- Do not re-insert added elements without the retry limit: a page that removes them on purpose
  would loop forever.
