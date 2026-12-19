/**
 * What shows at a point or under a shape, also what the mouse passes through.
 */
import { componentOf, hasOwnBox, pickable } from './select.js';
import { hasOwnText } from './text-edit.js';

const MEDIA = 'img, picture, video, canvas, svg, iframe, embed, object, input, textarea, select';

/**
 * How many points across and down are looked at under a shape.
 */
const SAMPLES = 20;

let reachAll = null;

/**
 * Runs `look` while photo layers and overlays with "pointer-events: none" can
 * be found at a point too. The style stays in the page, switched off: adding
 * it each time would wake whatever watches the page.
 */
export function reachingAll(look) {
    if (!reachAll?.isConnected) {
        reachAll = document.createElement('style');
        reachAll.textContent = '* { pointer-events: auto !important; }';
        document.documentElement.append(reachAll);
    }

    const { sheet } = reachAll;

    if (sheet) {
        sheet.disabled = false;
    }

    try {
        return look();
    } finally {
        if (sheet) {
            sheet.disabled = true;
        }
    }
}

/**
 * The elements to change so that everything visible under a shape (page
 * coordinates) changes: the texts and pictures there down to the first solid
 * background, as the smallest element that holds them all. Several when only
 * the page itself holds them (a sidebar and the content beside it).
 */
export function elementsUnder(gesture) {
    return reachingAll(() => {
        const seen = new Map();
        const painted = new Set();
        let first = null;

        for (const [x, y] of pointsIn(gesture)) {
            for (const node of document.elementsFromPoint(x - scrollX, y - scrollY)) {
                const element = node.localName === 'page-sketch' ? null : pickable(node);

                if (!element) {
                    continue;
                }

                first ??= element;

                if (!seen.has(element)) {
                    seen.set(element, paintOf(element));
                }

                const paint = seen.get(element);

                if (paint) {
                    painted.add(element);
                }

                if (paint === 'solid') {
                    break;
                }
            }
        }

        if (!painted.size) {
            return first ? [componentOf(first)] : [];
        }

        return holdersOf([...painted]);
    });
}

/**
 * 'solid' when nothing behind it shows, 'some' when it draws something, else null.
 */
function paintOf(element) {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        return null;
    }

    const looks = [getComputedStyle(element), ...['::before', '::after']
        .map((pseudo) => getComputedStyle(element, pseudo))
        .filter((style) => style.content !== 'none' && style.content !== 'normal')];

    // Often laid over text or between two copies of it, with the rest showing through.
    if (element.matches('canvas, svg') || looks[0].mixBlendMode !== 'normal' || Number(looks[0].opacity) < 1) {
        return 'some';
    }

    if (element.matches(MEDIA) || looks.some((style) => style.backgroundImage.includes('url('))) {
        return 'solid';
    }

    if (isOpaque(looks[0].backgroundColor)) {
        return 'solid';
    }

    return hasOwnText(element) || hasOwnBox(element) || looks.length > 1 || element.localName.includes('-') ? 'some' : null;
}

function isOpaque(color) {
    const alpha = /^rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/.exec(color);

    return color !== 'transparent' && (!alpha || Number(alpha[1] ?? alpha[2]) > 0.95);
}

/**
 * The smallest element that holds all of `elements`; when that is the page or
 * has no box around them, the same for each of its parts.
 */
function holdersOf(elements) {
    let holder = elements[0];

    while (!elements.every((element) => holder.contains(element))) {
        holder = holder.parentElement;
    }

    // An inline word would have to become a block to be cut, which moves the text: take the block it is in.
    while (getComputedStyle(holder).display === 'inline' && !holder.matches(MEDIA) && pickable(holder.parentElement)) {
        holder = holder.parentElement;
    }

    if (elements.length === 1 || elements.includes(holder) || (pickable(holder) && boxHolds(holder, elements))) {
        return [holder];
    }

    const parts = [...holder.children].map((child) => elements.filter((element) => child.contains(element)));

    return parts.filter((part) => part.length).flatMap(holdersOf);
}

function boxHolds(holder, elements) {
    const box = holder.getBoundingClientRect();

    return box.width > 0 && box.height > 0 && elements.every((element) => {
        const rect = element.getBoundingClientRect();

        return rect.left >= box.left - 2 && rect.top >= box.top - 2
            && rect.right <= box.left + Math.max(box.width, holder.scrollWidth) + 2
            && rect.bottom <= box.top + Math.max(box.height, holder.scrollHeight) + 2;
    });
}

/**
 * Points spread over the inside of a shape, in page coordinates.
 */
function pointsIn(gesture) {
    const xs = gesture.type === 'lasso' ? gesture.points.map(([x]) => x) : [gesture.left, gesture.left + gesture.width];
    const ys = gesture.type === 'lasso' ? gesture.points.map(([, y]) => y) : [gesture.top, gesture.top + gesture.height];
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    const width = Math.max(...xs) - left;
    const height = Math.max(...ys) - top;
    const points = [];

    for (let row = 0; row < SAMPLES; row++) {
        for (let column = 0; column < SAMPLES; column++) {
            const fx = (column + 0.5) / SAMPLES;
            const fy = (row + 0.5) / SAMPLES;
            const point = [left + fx * width, top + fy * height];
            const inside = gesture.type === 'lasso'
                ? insidePolygon(point, gesture.points)
                : gesture.type !== 'ellipse' || (fx - 0.5) ** 2 + (fy - 0.5) ** 2 <= 0.25;

            if (inside) {
                points.push(point);
            }
        }
    }

    return points;
}

function insidePolygon([x, y], points) {
    let inside = false;

    points.forEach(([ax, ay], index) => {
        const [bx, by] = points.at(index - 1);

        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
            inside = !inside;
        }
    });

    return inside;
}
