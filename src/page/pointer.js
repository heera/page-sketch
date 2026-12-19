/**
 * Pointer events on the page in Select and Edit-text modes; the page never sees them.
 */
import { state } from '../state.js';
import { pageModeOn } from '../core/lifecycle.js';
import { dragTo, finishMove, startMove } from './move.js';
import { componentOf, drillOrEdit, elementAt, pickTarget } from './select.js';
import { beginTextEdit, textBeingEdited } from './text-edit.js';
import { updateMeasure } from './measure.js';
import { isOurs, leaveOurFields } from '../util/dom.js';
import { clearShapeSelection, pressShape, writeOnShape } from '../draw/shape-select.js';

export function onPagePointerDown(event) {
    // The original page is only to look at, in every tool: nothing is picked, drawn or clicked on it.
    if (state.comparing && !isOurs(event)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return;
    }

    if (!pageModeOn() || isOurs(event)) {
        return;
    }

    leaveOurFields();

    const editing = textBeingEdited();

    // Clicks inside the text being edited place the caret as usual.
    if (editing?.contains(event.target)) {
        event.stopImmediatePropagation();
        return;
    }

    if (editing && state.mode === 'move') {
        editing.blur();
    }

    // A finished drawing under the pointer wins over the page element below it.
    if (state.mode === 'move' && event.button === 0 && !event.altKey && pressShape(event)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return;
    }

    const element = pickTarget(event);

    if (!element) {
        return;
    }

    clearShapeSelection();

    event.stopImmediatePropagation();

    if (state.mode === 'text') {
        beginTextEdit(element);
        return;
    }

    event.preventDefault();

    if (event.button === 0) {
        state.deepest = elementAt(event);

        // Pressing inside the selection keeps it so a drag moves it; a plain click
        // (no drag) then selects the component under the pointer (see onPagePointerUp).
        state.pressedComponent = event.altKey || !state.deepest ? null : componentOf(state.deepest);
        state.selected = element;
        startMove(element, event);
    }
}

export function onPagePointerMove(event) {
    if (state.drag) {
        event.stopImmediatePropagation();
        dragTo(event);
        return;
    }

    if (pageModeOn()) {
        state.hovered = isOurs(event) || state.comparing ? null : pickTarget(event);
        updateMeasure(event.altKey);
    }
}

export function onPagePointerUp(event) {
    if (!state.drag) {
        return;
    }

    event.stopImmediatePropagation();

    const clicked = !state.drag.moved;
    const inner = state.pressedComponent;

    finishMove();
    state.pressedComponent = null;

    // A click on a smaller component inside a big selection (say a card inside <main>) selects that card.
    if (clicked && inner && inner !== state.selected && state.selected?.contains(inner)) {
        state.selected = inner;
    }
}

/**
 * Keeps the page's own click handlers, links and buttons quiet while we work.
 * Text mode lets mousedown through so the caret lands where you click.
 */
export function swallowPageEvent(event) {
    if ((!pageModeOn() && !state.comparing) || isOurs(event)) {
        return;
    }

    event.stopImmediatePropagation();

    const inEdit = textBeingEdited()?.contains(event.target);

    if (state.mode === 'move' && event.type === 'dblclick' && !inEdit) {
        // A drawing under the pointer wins, as for a single press.
        (!event.altKey && writeOnShape(event)) || drillOrEdit(event);
    }

    const caretEvent = ['mousedown', 'mouseup', 'dblclick'].includes(event.type);

    if (!(caretEvent && (state.mode === 'text' || inEdit))) {
        event.preventDefault();
    }
}
