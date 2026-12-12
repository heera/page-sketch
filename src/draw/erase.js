/**
 * The eraser.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { labelOfShape, labels, shapeAt } from './labels.js';
import { root, svg } from './layer.js';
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
        owner.remove();
        record(() => root.appendChild(owner));
    } else if (shape) {
        const next = shape.nextSibling;
        const label = labelOfShape.get(shape)?.element;
        const labelShown = label?.isConnected;

        removeShape(shape);
        record(() => {
            svg.insertBefore(shape, next);

            if (labelShown) {
                root.appendChild(label);
            }
        });
    } else {
        return;
    }

    event.preventDefault();
    event.stopPropagation();
}
