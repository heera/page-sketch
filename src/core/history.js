/**
 * Undo and redo, on whole-sketch snapshots (plain data, see persist.js).
 * Each change stores the sketch as it was just before it; undo and redo swap
 * the page between snapshots. `current` is the sketch after the last change,
 * kept fresh while notes and labels are typed in, so it is always "before"
 * for the next change.
 */
import { state } from '../state.js';
import { redoButton, undoButton } from '../ui/toolbar.js';
import { saveSoon, showSketch, sketchSnapshot } from './persist.js';

/**
 * Oldest steps are dropped past this, so a long session stays light.
 */
const MAX_STEPS = 100;

let current = null;

/**
 * Notes the sketch as it is when the tool starts; called once by main.js.
 */
export function startHistory() {
    current = sketchSnapshot();
}

/**
 * Typing in a note or label is not a step of its own, but the next step must keep it.
 */
export function keepTyping() {
    current = sketchSnapshot();
}

/**
 * Marks a finished change as one undo step. A new change ends what could be redone.
 */
export function record() {
    state.undo.push(current);

    if (state.undo.length > MAX_STEPS) {
        state.undo.shift();
    }

    state.redo.length = 0;
    current = sketchSnapshot();
    refreshUndoButton();
}

export function undo() {
    if (state.undo.length) {
        const now = sketchSnapshot();

        goTo(state.undo.pop());
        state.redo.push(now);
        refreshUndoButton();
    }
}

export function redo() {
    if (state.redo.length) {
        const now = sketchSnapshot();

        goTo(state.redo.pop());
        state.undo.push(now);
        refreshUndoButton();
    }
}

/**
 * Forgets every step (Start fresh).
 */
export function clearHistory() {
    state.undo.length = 0;
    state.redo.length = 0;
    current = sketchSnapshot();
    refreshUndoButton();
}

/**
 * Shows a snapshot, keeping the selection when its element is still on the page.
 */
function goTo(sketch) {
    const selected = state.selected;

    showSketch(sketch);
    current = sketch;

    if (selected?.isConnected) {
        state.selected = selected;
    }
}

/**
 * Every change passes through here, so it is also where the sketch gets saved.
 */
export function refreshUndoButton() {
    saveSoon();

    undoButton.disabled = state.undo.length === 0;
    undoButton.querySelector('.count').textContent = state.undo.length || '';
    redoButton.disabled = state.redo.length === 0;
}
