# 001: Page changes live in our own stylesheet, not on the elements

## Decision

Moves and hides are CSS rules in `<style id="page-sketch-overrides">`, keyed by a
`data-page-sketch` id on the element. A MutationObserver re-tags a rebuilt element
(found by its CSS path, only if its text still matches) and puts edited text back,
but only when the page shows the element's original text again.

## Why

React, Vue and similar wipe inline styles and rewrite text when they re-render.
Frameworks never touch our stylesheet and keep unknown data attributes.
Restoring text only over the original avoids forcing an edit onto another screen
when an app reuses the same node (Agentimus reuses its `<h1>` across tabs).

## Do not

- Do not write `element.style` for moves or hides: re-renders erase it.
- Do not replace `innerHTML` to restore text: it breaks the framework's node references.
  Write into the element's own text node (`putText`).
