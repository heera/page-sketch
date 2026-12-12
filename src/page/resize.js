/**
 * Resizing elements with handles or Alt+arrows.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { overrideFor, restore, snapshot, writeOverrides } from './overrides.js';

/**
 * Drags a handle of the selected element. Sizes are border-box pixels taken
 * from what is on screen, so the box keeps its size the moment you grab it.
 */
export function startResize(direction, event) {
    const element = state.selected;

    if (!element || event.button !== 0) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget;
    const { override, before } = prepareResize(element, {
        width: direction.includes('e'),
        height: direction.includes('s'),
    });
    const rect = element.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };

    handle.setPointerCapture(event.pointerId);

    const move = (moveEvent) => {
        let width = start.width + moveEvent.clientX - start.x;
        let height = start.height + moveEvent.clientY - start.y;

        if (direction === 'se' && moveEvent.shiftKey) {
            height = (width * start.height) / start.width;
        }

        if (direction.includes('e')) {
            override.width = Math.max(4, Math.round(width));
        }

        if (direction.includes('s')) {
            override.height = Math.max(4, Math.round(height));
        }

        writeOverrides();
    };

    const stop = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', stop);

        if (override.width !== before.width || override.height !== before.height) {
            record(() => restore(override, before));
        }
    };

    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
}

export function resizeBy(element, dw, dh) {
    const { override, before } = prepareResize(element, { width: Boolean(dw), height: Boolean(dh) });
    const rect = element.getBoundingClientRect();

    if (dw) {
        override.width = Math.max(4, Math.round((override.width ?? rect.width) + dw));
    }

    if (dh) {
        override.height = Math.max(4, Math.round((override.height ?? rect.height) + dh));
    }

    writeOverrides();
    record(() => restore(override, before));
}

export function resetSize(direction) {
    const element = state.selected;

    if (!element) {
        return;
    }

    const override = overrideFor(element);
    const before = snapshot(override);

    if (direction.includes('e')) {
        override.width = null;
    }

    if (direction.includes('s')) {
        override.height = null;
    }

    writeOverrides();
    record(() => restore(override, before));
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
    }

    return { override, before };
}
