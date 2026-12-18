/**
 * The eraser.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { labels, shapeAt } from './labels.js';
import { notes, removeNote } from './notes.js';
import { removeShape } from './shapes.js';

export function eraseUnderPointer(event) {
    if (!state.active || state.mode !== 'erase') {
        return;
    }

    const target = event.composedPath()[0];
    const owner = target.closest?.('.note, .leader, .label');
    const shape = target.classList?.contains('shape') ? target : shapeAt(event.pageX, event.pageY);

    if (owner && notes.has(owner)) {
        removeNote(notes.get(owner));
    } else if (owner && labels.has(owner)) {
        // An arrow's or box's message is part of that drawing: both go, never a bare arrow.
        const drawing = labels.get(owner).shape;

        if (drawing?.isConnected) {
            removeShape(drawing);
        } else {
            owner.remove();
        }

        record();
    } else if (shape) {
        removeShape(shape);
        record();
    } else {
        return;
    }

    event.preventDefault();
    event.stopPropagation();
}
