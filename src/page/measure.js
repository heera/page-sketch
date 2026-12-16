/**
 * Alt to measure: with an element selected, hold Alt and point at another
 * one to see the distances between them in px, as in design tools.
 *
 * Side by side: the gap between them on each axis where they do not touch.
 * One inside the other (or overlapping): the distance from each edge of
 * one to the same edge of the other.
 */
import { state } from '../state.js';
import { guidesBox } from '../ui/toolbar.js';
import { cancelFlash, label, line } from './guides.js';

let measuring = false;

/**
 * Called on pointer moves and on Alt down/up: shows or clears the distances.
 */
export function updateMeasure(altKey) {
    const from = state.selected;
    const to = state.hovered;
    const show = altKey && state.mode === 'move' && !state.drag && from?.isConnected && to?.isConnected && from !== to;

    if (!show) {
        clearMeasure();
        return;
    }

    measuring = true;
    cancelFlash();

    const a = toPage(from.getBoundingClientRect());
    const b = toPage(to.getBoundingClientRect());
    const pieces = [];

    for (const segment of distances(a, b)) {
        const horizontal = segment.axis === 'x';
        const length = segment.to - segment.from;

        pieces.push(
            horizontal ? line('gap', segment.from, segment.at, length, 1) : line('gap', segment.at, segment.from, 1, length),
            label(Math.round(length), horizontal ? (segment.from + segment.to) / 2 : segment.at, horizontal ? segment.at : (segment.from + segment.to) / 2),
        );
    }

    guidesBox.replaceChildren(...pieces);
}

/**
 * Takes the lines away; true when some were showing.
 */
export function clearMeasure() {
    if (!measuring) {
        return false;
    }

    measuring = false;
    guidesBox?.replaceChildren();

    return true;
}

/**
 * The distances between boxes `a` and `b` (page coordinates) as segments:
 * { axis: 'x' | 'y', from, to, at } where `at` is the line's position across.
 */
export function distances(a, b) {
    const segments = [];
    const apart = { x: a.right <= b.left || b.right <= a.left, y: a.bottom <= b.top || b.bottom <= a.top };

    // Separate boxes: one gap per axis they are apart on, drawn through the part they share (or a's middle).
    if (apart.x || apart.y) {
        if (apart.x) {
            const [from, to] = a.right <= b.left ? [a.right, b.left] : [b.right, a.left];

            segments.push({ axis: 'x', from, to, at: middle(a.top, a.bottom, b.top, b.bottom) });
        }

        if (apart.y) {
            const [from, to] = a.bottom <= b.top ? [a.bottom, b.top] : [b.bottom, a.top];

            segments.push({ axis: 'y', from, to, at: middle(a.left, a.right, b.left, b.right) });
        }

        return segments;
    }

    // Inside or overlapping: each edge to the same edge of the other, through the inner box's middle.
    const inner = area(a) <= area(b) ? a : b;
    const midX = (inner.left + inner.right) / 2;
    const midY = (inner.top + inner.bottom) / 2;
    const edge = (axis, one, two, at) => {
        if (Math.abs(one - two) >= 0.5) {
            segments.push({ axis, from: Math.min(one, two), to: Math.max(one, two), at });
        }
    };

    edge('y', a.top, b.top, midX);
    edge('y', a.bottom, b.bottom, midX);
    edge('x', a.left, b.left, midY);
    edge('x', a.right, b.right, midY);

    return segments;
}

/**
 * The middle of the range two spans share, or of the first span when they share none.
 */
function middle(startA, endA, startB, endB) {
    const start = Math.max(startA, startB);
    const end = Math.min(endA, endB);

    return end > start ? (start + end) / 2 : (startA + endA) / 2;
}

function area(box) {
    return (box.right - box.left) * (box.bottom - box.top);
}

function toPage(rect) {
    return { left: rect.left + scrollX, right: rect.right + scrollX, top: rect.top + scrollY, bottom: rect.bottom + scrollY };
}
