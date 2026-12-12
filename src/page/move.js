/**
 * Moving, nudging and hiding elements.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { removeInsertion } from './insert.js';
import { overrideFor, restore, snapshot, writeOverrides } from './overrides.js';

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
        override,
        before,
        base: override.translate ?? readTranslate(element),
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
    };

    document.documentElement.style.setProperty('user-select', 'none', 'important');
}

export function dragTo(event) {
    const drag = state.drag;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    drag.moved ||= Math.abs(dx) + Math.abs(dy) > 2;

    if (drag.moved) {
        drag.override.translate = { x: drag.base.x + dx, y: drag.base.y + dy };
        writeOverrides();
    }
}

export function finishMove() {
    const { override, before, moved } = state.drag;

    state.drag = null;
    document.documentElement.style.removeProperty('user-select');

    if (!moved) {
        Object.assign(override, before);
        writeOverrides();
        return;
    }

    record(() => restore(override, before));
}

export function nudge(element, dx, dy) {
    const override = overrideFor(element);
    const before = snapshot(override);
    const base = override.translate ?? readTranslate(element);

    if (getComputedStyle(element).display === 'inline') {
        override.inlineBlock = true;
    }

    override.translate = { x: base.x + dx, y: base.y + dy };
    writeOverrides();
    record(() => restore(override, before));
}

export function hide(element) {
    // Added elements are removed rather than hidden.
    if (removeInsertion(element)) {
        return;
    }

    const override = overrideFor(element);
    const before = snapshot(override);

    override.hidden = true;
    writeOverrides();
    state.selected = null;
    record(() => restore(override, before));
}

export function readTranslate(element) {
    const value = getComputedStyle(element).translate;

    if (!value || value === 'none') {
        return { x: 0, y: 0 };
    }

    const [x = 0, y = 0] = value.split(' ').map(parseFloat);

    return { x, y };
}
