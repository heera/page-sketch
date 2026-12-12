/**
 * Undo: every change pushes a function that reverses it.
 */
import { state } from '../state.js';
import { undoButton } from '../ui/toolbar.js';
import { saveSoon } from './persist.js';

/**
 * Remembers how to reverse one change.
 */
export function record(reverse) {
    state.undo.push(reverse);
    refreshUndoButton();
}

export function undo() {
    const reverse = state.undo.pop();

    if (reverse) {
        reverse();
    }

    refreshUndoButton();
}

/**
 * Every change passes through here, so it is also where the sketch gets saved.
 */
export function refreshUndoButton() {
    saveSoon();

    undoButton.disabled = state.undo.length === 0;
    undoButton.querySelector('.count').textContent = state.undo.length || '';
}
