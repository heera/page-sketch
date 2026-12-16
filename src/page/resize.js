/**
 * Resizing elements with handles or Alt+arrows.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { overrideFor, snapshot, writeOverrides } from './overrides.js';
import { readTranslate } from './move.js';

/**
 * Drags a handle of the selected element. Sizes are border-box pixels taken
 * from what is on screen, so the box keeps its size the moment you grab it.
 * `direction` is a compass point: n, e, s, w, or a corner (ne, se, sw, nw).
 * From the left or top, the opposite edge stays put: the element is shifted
 * by however much the layout moved it, measured after each size change, so
 * centred and flex items behave too.
 */
export function startResize(direction, event) {
    const element = state.selected;

    if (!element || event.button !== 0) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget;
    const sides = { n: direction.includes('n'), e: direction.includes('e'), s: direction.includes('s'), w: direction.includes('w') };
    const override = overrideFor(element);
    const before = snapshot(override);
    // Readied on the first move, so a click (or double-click) on a handle changes nothing.
    let prepared = false;
    const rect = element.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom };
    const corner = direction.length === 2;

    // A pointer that is already gone (or a scripted one) cannot be captured; the drag still works.
    try {
        handle.setPointerCapture(event.pointerId);
    } catch {
        // Nothing to capture.
    }

    const move = (moveEvent) => {
        if (!prepared) {
            prepareResize(element, { width: sides.e || sides.w, height: sides.n || sides.s });
            prepared = true;
        }

        const dx = moveEvent.clientX - start.x;
        const dy = moveEvent.clientY - start.y;
        const width = Math.max(4, Math.round(start.width + (sides.w ? -dx : dx)));
        let height = Math.max(4, Math.round(start.height + (sides.n ? -dy : dy)));

        if (corner && moveEvent.shiftKey) {
            height = Math.max(4, Math.round((width * start.height) / start.width));
        }

        if (sides.e || sides.w) {
            override.width = width;
        }

        if (sides.n || sides.s) {
            override.height = height;
        }

        writeOverrides();

        if (sides.w || sides.n) {
            keepFarEdge(element, override, sides, start);
        }
    };

    const stop = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', stop);

        if (prepared && JSON.stringify(snapshot(override)) !== JSON.stringify(before)) {
            record();
        }
    };

    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
}

/**
 * Shifts the element so its right (or bottom) edge stays where it was when the drag began.
 */
function keepFarEdge(element, override, sides, start) {
    const rect = element.getBoundingClientRect();
    const translate = override.translate ?? readTranslate(element);
    const shift = {
        x: sides.w ? start.right - rect.right : 0,
        y: sides.n ? start.bottom - rect.bottom : 0,
    };

    if (Math.abs(shift.x) < 0.5 && Math.abs(shift.y) < 0.5) {
        return;
    }

    override.translate = { x: Math.round(translate.x + shift.x), y: Math.round(translate.y + shift.y) };
    // Remembered apart from moves, so a double-click on the handle takes back only this.
    override.edgeShift = {
        x: (override.edgeShift?.x ?? 0) + Math.round(shift.x),
        y: (override.edgeShift?.y ?? 0) + Math.round(shift.y),
    };
    writeOverrides();
}

export function resizeBy(element, dw, dh) {
    const { override } = prepareResize(element, { width: Boolean(dw), height: Boolean(dh) });
    const rect = element.getBoundingClientRect();

    if (dw) {
        override.width = Math.max(4, Math.round((override.width ?? rect.width) + dw));
    }

    if (dh) {
        override.height = Math.max(4, Math.round((override.height ?? rect.height) + dh));
    }

    writeOverrides();
    record();
}

export function resetSize(direction) {
    const element = state.selected;

    if (!element) {
        return;
    }

    const override = overrideFor(element);

    const initial = override.initial.translate;

    if (/[ew]/.test(direction)) {
        override.width = null;

        // An added column gets its column size back (see fitIntoRow in insert.js).
        if (override.fitFlex) {
            override.styles.flex = override.fitFlex;
            override.flexFixed = false;
        }
    }

    if (/[ns]/.test(direction)) {
        override.height = null;
    }

    // From the left or top, the shift that kept the far edge in place goes too (and only that).
    const shift = override.edgeShift;

    if (override.translate && shift && /[nw]/.test(direction)) {
        const dx = direction.includes('w') ? shift.x : 0;
        const dy = direction.includes('n') ? shift.y : 0;

        override.translate = { x: override.translate.x - dx, y: override.translate.y - dy };
        override.edgeShift = { x: shift.x - dx, y: shift.y - dy };

        if (override.translate.x === initial.x && override.translate.y === initial.y) {
            override.translate = null;
        }
    }

    writeOverrides();
    record();
}

/**
 * Readies an element for an explicit size: inline boxes become
 * inline-block, and a flex item sized along its main axis stops
 * growing or shrinking, or the flex layout would undo the size.
 */
export function prepareResize(element, axes) {
    const override = overrideFor(element);
    const before = snapshot(override);
    const parent = element.parentElement ? getComputedStyle(element.parentElement) : null;

    if (getComputedStyle(element).display === 'inline') {
        override.inlineBlock = true;
    }

    if (parent?.display.includes('flex')) {
        const mainAxisIsWidth = parent.flexDirection.startsWith('row');

        override.flexFixed ||= mainAxisIsWidth ? axes.width : axes.height;

        // A size set by hand wins over the column size an added element got on drop (insert.js).
        if (override.flexFixed) {
            delete override.styles.flex;
        }
    }

    return { override, before };
}
