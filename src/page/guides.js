/**
 * Spacing guides while moving: snaps the dragged element to the edges and
 * centres of the boxes around it, and shows the gap in px to its nearest
 * neighbour on each side. Arrow-key nudges show the gaps for a moment.
 */
import { guidesBox } from '../ui/toolbar.js';

/**
 * How close (in px) an edge must come to another before it snaps.
 */
export const SNAP_DISTANCE = 6;

/**
 * Enough for a busy screen; keeps each move cheap on huge pages.
 */
const MAX_TARGETS = 300;

const SKIPPED_TAGS = new Set(['script', 'style', 'link', 'meta', 'template', 'br', 'page-sketch']);

/**
 * The drag in progress: where the element started and the boxes around it,
 * all in page coordinates so a scroll during the drag changes nothing.
 */
let session = null;
let flashTimer = 0;

export function startGuides(element) {
    clearTimeout(flashTimer);
    session = measure(element);
}

/**
 * Takes the raw drag distance and returns it snapped (unless `free`), drawing the guides.
 */
export function snapDrag(dx, dy, free = false) {
    if (!session) {
        return { dx, dy };
    }

    const moved = shift(session.start, dx, dy);
    const snapX = free ? null : nearestEdge(moved, session.targets, 'x');
    const snapY = free ? null : nearestEdge(moved, session.targets, 'y');

    dx += snapX?.offset ?? 0;
    dy += snapY?.offset ?? 0;
    draw(session, shift(session.start, dx, dy), [snapX, snapY]);

    return { dx, dy };
}

export function stopGuides() {
    session = null;
    clearTimeout(flashTimer);
    guidesBox?.replaceChildren();
}

/**
 * Drops a nudge's pending clear, so it cannot wipe lines drawn since (Alt to measure).
 */
export function cancelFlash() {
    clearTimeout(flashTimer);
}

/**
 * After a nudge: the gaps around the element for a moment, no snapping.
 */
export function flashGuides(element) {
    const around = measure(element);

    draw(around, around.start, []);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => guidesBox.replaceChildren(), 900);
}

/**
 * The element's box and the boxes worth lining up with: its ancestors (as
 * containers) and, up to four levels up, their other children two levels deep.
 */
function measure(element) {
    const targets = [];
    const seen = new Set([element]);
    const near = { top: scrollY - innerHeight, bottom: scrollY + 2 * innerHeight };

    const add = (node, container) => {
        if (targets.length >= MAX_TARGETS || seen.has(node) || SKIPPED_TAGS.has(node.localName)) {
            return;
        }

        seen.add(node);

        const box = toPage(node.getBoundingClientRect());

        if (box.right - box.left >= 1 && box.bottom - box.top >= 1 && box.bottom > near.top && box.top < near.bottom) {
            targets.push({ box, container });
        }
    };

    const addTree = (node, depth) => {
        add(node, false);

        if (depth > 0) {
            for (const child of node.children) {
                addTree(child, depth - 1);
            }
        }
    };

    let level = element;

    for (let up = 0; up < 4; up++) {
        const parent = level.parentElement;

        if (!parent || parent === document.documentElement) {
            break;
        }

        if (parent !== document.body) {
            add(parent, true);
        }

        for (const child of parent.children) {
            if (child !== level) {
                addTree(child, 2);
            }
        }

        level = parent;
    }

    return { start: toPage(element.getBoundingClientRect()), targets };
}

/**
 * The smallest move that lines up one of the box's edges or its centre with
 * one of a target's, within SNAP_DISTANCE; null when nothing is that close.
 */
export function nearestEdge(box, targets, axis) {
    let best = null;

    for (const target of targets) {
        for (const mine of lines(box, axis)) {
            for (const theirs of lines(target.box, axis)) {
                const offset = theirs - mine;

                if (Math.abs(offset) <= SNAP_DISTANCE && (!best || Math.abs(offset) < Math.abs(best.offset))) {
                    best = { offset, at: theirs, target, axis };
                }
            }
        }
    }

    return best;
}

/**
 * The gap to the nearest box on each side: a neighbour that overlaps on the
 * other axis, or else the inside edge of the nearest container.
 */
export function gapsAround(box, targets) {
    const gaps = [];
    const sides = [
        { side: 'left', axis: 'x', before: true },
        { side: 'right', axis: 'x', before: false },
        { side: 'top', axis: 'y', before: true },
        { side: 'bottom', axis: 'y', before: false },
    ];

    for (const { side, axis, before } of sides) {
        const [low, high] = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
        let best = null;

        for (const target of targets) {
            const other = target.box;
            const across = axis === 'x' ? overlap(box.top, box.bottom, other.top, other.bottom) : overlap(box.left, box.right, other.left, other.right);

            if (target.container || across <= 0) {
                continue;
            }

            const gap = before ? box[low] - other[high] : other[low] - box[high];

            if (gap >= 1 && (!best || gap < best.gap)) {
                best = { side, gap, from: before ? other[high] : box[high], to: before ? box[low] : other[low], other };
            }
        }

        // No neighbour that side: measure to the nearest container that holds the box there.
        if (!best) {
            // Containers come nearest first (see measure()).
            const holder = targets.find(
                (target) => target.container && (before ? box[low] - target.box[low] >= 1 : target.box[high] - box[high] >= 1),
            );

            if (holder) {
                const gap = before ? box[low] - holder.box[low] : holder.box[high] - box[high];

                best = { side, gap, from: before ? holder.box[low] : box[high], to: before ? box[low] : holder.box[high], other: null };
            }
        }

        if (best) {
            gaps.push(best);
        }
    }

    return gaps;
}

function draw(around, box, snaps) {
    if (!guidesBox) {
        return;
    }

    const pieces = [];

    for (const snap of snaps) {
        if (!snap) {
            continue;
        }

        const other = snap.target.box;

        pieces.push(
            snap.axis === 'x'
                ? line('snap', snap.at, Math.min(box.top, other.top), 1, Math.max(box.bottom, other.bottom) - Math.min(box.top, other.top))
                : line('snap', Math.min(box.left, other.left), snap.at, Math.max(box.right, other.right) - Math.min(box.left, other.left), 1),
        );
    }

    for (const gap of gapsAround(box, around.targets)) {
        const horizontal = gap.side === 'left' || gap.side === 'right';
        const other = gap.other;
        // Draw across the middle of the part both boxes share, or of the box itself against a container.
        const middle = horizontal
            ? other ? (Math.max(box.top, other.top) + Math.min(box.bottom, other.bottom)) / 2 : (box.top + box.bottom) / 2
            : other ? (Math.max(box.left, other.left) + Math.min(box.right, other.right)) / 2 : (box.left + box.right) / 2;

        pieces.push(
            horizontal ? line('gap', gap.from, middle, gap.to - gap.from, 1) : line('gap', middle, gap.from, 1, gap.to - gap.from),
            label(Math.round(gap.gap), horizontal ? (gap.from + gap.to) / 2 : middle, horizontal ? middle : (gap.from + gap.to) / 2),
        );
    }

    guidesBox.replaceChildren(...pieces);
}

export function line(kind, left, top, width, height) {
    const node = document.createElement('div');

    node.className = `guide ${kind}`;
    Object.assign(node.style, {
        left: `${left - scrollX}px`,
        top: `${top - scrollY}px`,
        width: `${Math.max(width, 1)}px`,
        height: `${Math.max(height, 1)}px`,
    });

    return node;
}

export function label(value, x, y) {
    const node = document.createElement('div');

    node.className = 'guide-label';
    node.textContent = String(value);
    node.style.left = `${x - scrollX}px`;
    node.style.top = `${y - scrollY}px`;

    return node;
}

function lines(box, axis) {
    return axis === 'x' ? [box.left, (box.left + box.right) / 2, box.right] : [box.top, (box.top + box.bottom) / 2, box.bottom];
}

function overlap(startA, endA, startB, endB) {
    return Math.min(endA, endB) - Math.max(startA, startB);
}

function shift(box, dx, dy) {
    return { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
}

function toPage(rect) {
    return { left: rect.left + scrollX, right: rect.right + scrollX, top: rect.top + scrollY, bottom: rect.bottom + scrollY };
}
