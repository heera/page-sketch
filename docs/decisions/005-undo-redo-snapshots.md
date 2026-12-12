# 005: Undo and redo work on whole-sketch snapshots

**Date:** 2026-12-13

## Context

Undo used to keep one reverse function per change, holding live objects (an override, an SVG node,
a note). Redo needs to put a change back, and putting back the sketch replaces those objects, so the
older reverse functions would act on objects no longer on the page.

## Decision

Each change stores the sketch as plain data from just before it (`sketchSnapshot()` in persist.js,
the same data as a saved sketch). Undo and redo swap the page between snapshots with `showSketch()`.
`record()` takes no argument: it pushes the "current" snapshot and takes a new one. Typing in notes
and labels refreshes "current" without a step; a label still being typed for the first time is left
out, since it becomes a step only when typed.

## Consequences

- One mechanism for every kind of change; redo comes free and stays correct after any number of swaps.
- An undo re-creates drawings and added elements (new nodes); the selection is kept when its element
  is still on the page.
- Memory grows with steps; history keeps the last 100.
