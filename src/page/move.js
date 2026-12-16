/**
 * Moving, nudging and hiding elements.
 */
import { showToast } from '../ui/toolbar.js';
import { state } from '../state.js';
import { record } from '../core/history.js';
import { removeInsertion } from './insert.js';
import { overrideFor, snapshot, writeOverrides } from './overrides.js';
import { flashGuides, snapDrag, startGuides, stopGuides } from './guides.js';
import { dropTarget, moveElement, showDropLine } from './reorder.js';

/**
 * Moves with the CSS `translate` property, which stacks on top of any
 * `transform` the page already uses, so centred or animated elements keep it.
 * The value lives in our stylesheet, not on the element (see Overrides).
 */
export function startMove(element, event) {
    const override = overrideFor(element);
    const before = snapshot(override);

    // `translate` has no effect on plain inline boxes such as <a> or <span>.
    if (getComputedStyle(element).display === 'inline') {
        override.inlineBlock = true;
    }

    state.drag = {
        element,
        override,
        before,
        base: override.translate ?? readTranslate(element),
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
    };

    startGuides(element);

    document.documentElement.style.setProperty('user-select', 'none', 'important');
}

export function dragTo(event) {
    const drag = state.drag;
    const rawX = event.clientX - drag.startX;
    const rawY = event.clientY - drag.startY;

    drag.moved ||= Math.abs(rawX) + Math.abs(rawY) > 2;

    if (drag.moved) {
        // Shift: reorder. The element follows the pointer, a line shows where it will land.
        drag.reorder = event.shiftKey;
        drag.drop = event.shiftKey ? dropTarget(drag.element, event.clientX, event.clientY) : null;

        // Snaps to the boxes around it; Cmd/Ctrl held moves freely.
        const { dx, dy } = event.shiftKey ? { dx: rawX, dy: rawY } : snapDrag(rawX, rawY, event.metaKey || event.ctrlKey);

        if (event.shiftKey) {
            showDropLine(drag.drop);
        }

        drag.override.translate = { x: drag.base.x + dx, y: drag.base.y + dy };
        writeOverrides();
    }
}

export function finishMove() {
    const { element, override, before, moved, drop, reorder } = state.drag;

    state.drag = null;
    stopGuides();
    document.documentElement.style.removeProperty('user-select');

    // A reorder: the shift while dragging was only a preview; the element takes its new place.
    if (moved && drop) {
        Object.assign(override, before);
        writeOverrides();
        state.selected = moveElement(element, drop.target, drop.position) ?? element;
        return;
    }

    // Shift held but nothing to drop next to: back where it was, not a silent free move.
    if (moved && reorder) {
        Object.assign(override, before);
        writeOverrides();
        showToast('Nowhere to put it here: point at another element, then let go');
        return;
    }

    if (!moved) {
        Object.assign(override, before);
        writeOverrides();
        return;
    }

    record();
}

export function nudge(element, dx, dy) {
    const override = overrideFor(element);
    const base = override.translate ?? readTranslate(element);

    if (getComputedStyle(element).display === 'inline') {
        override.inlineBlock = true;
    }

    override.translate = { x: base.x + dx, y: base.y + dy };
    writeOverrides();
    record();
    flashGuides(element);
}

export function hide(element) {
    // Added elements are removed rather than hidden.
    if (removeInsertion(element)) {
        return;
    }

    const override = overrideFor(element);

    override.hidden = true;
    writeOverrides();
    state.selected = null;
    record();
}

export function readTranslate(element) {
    const value = getComputedStyle(element).translate;

    if (!value || value === 'none') {
        return { x: 0, y: 0 };
    }

    const [x = 0, y = 0] = value.split(' ').map(parseFloat);

    return { x, y };
}
