/**
 * Cut out: make part of an element see-through, shaped like what you drag.
 *
 * Cuts are stored as fractions of the element's box, so they keep their place
 * when the element is resized or re-rendered. They are drawn with a CSS mask
 * (an SVG image). Pages whose security policy blocks data: images fall back to
 * clip-path, which needs no image but shows overlapping cuts as filled again.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { overrideFor, restore, snapshot, writeOverrides } from './overrides.js';
import { componentOf, pickable } from './select.js';
import { hideToast, showToast } from '../ui/toolbar.js';

/**
 * How far the mask reaches past each edge, so shadows and outlines are kept.
 */
const MASK_PADDING = 200;

let useClipPath = false;

/**
 * Cut masks are measured in pixels: when a cut element changes size
 * (window resize, a sibling added, a re-render), the stylesheet is rebuilt.
 */
const sizeWatcher = new ResizeObserver((entries) => {
    const changed = entries.some((entry) => entry.target.dataset.psMaskSize !== maskSizeOf(entry.target));

    if (changed) {
        writeOverrides();
    }
});

/**
 * Watches for the page blocking our mask image and switches to clip-path.
 */
export function watchMaskPolicy() {
    document.addEventListener('securitypolicyviolation', (event) => {
        if (!useClipPath && event.blockedURI === 'data' && /img-src|default-src/.test(event.violatedDirective)) {
            useClipPath = true;
            writeOverrides();
        }
    });
}

/**
 * Cuts the marked part (Delete). Returns false when nothing is marked.
 */
export function cutPending() {
    const pending = state.pendingCut;

    if (!pending) {
        return false;
    }

    clearPendingCut();
    applyCut(pending.gesture);

    return true;
}

/**
 * Drops the marked part without cutting (Esc, a new shape, another tool).
 */
export function clearPendingCut() {
    if (state.pendingCut) {
        // "Press Delete to cut this part" no longer applies.
        hideToast();
    }

    state.pendingCut?.node.remove();
    state.pendingCut = null;
}

/**
 * Applies a finished cut gesture (page coordinates) to the selected element,
 * or to the component under where the gesture started.
 */
function applyCut(gesture) {
    const element = cutTarget(gesture.startX, gesture.startY);

    if (!element) {
        showToast('Select an element first (V), then cut');
        return;
    }

    const rect = element.getBoundingClientRect();

    if (rect.width < 1 || rect.height < 1) {
        showToast('That element has no size to cut');
        return;
    }

    const box = { left: rect.left + scrollX, top: rect.top + scrollY, width: rect.width, height: rect.height };
    const cut = toFractions(gesture, box);

    if (!touchesBox(cut)) {
        showToast('The cut misses the selected element');
        return;
    }

    const override = overrideFor(element);
    const before = snapshot(override);

    // Masks do not apply to plain inline boxes such as <a> or <span>.
    if (getComputedStyle(element).display === 'inline') {
        override.inlineBlock = true;
    }

    override.cuts.push(cut);
    state.selected = element;
    writeOverrides();
    record(() => restore(override, before));
}

/**
 * The CSS that hides the cut parts of `element`.
 */
export function cutMaskDeclarations(override, element) {
    // The element's own box: masks are laid out before any scale transform.
    const rect = element.getBoundingClientRect();
    const width = Math.max(1, element.offsetWidth || rect.width);
    const height = Math.max(1, element.offsetHeight || rect.height);

    element.dataset.psMaskSize = maskSizeOf(element);
    sizeWatcher.observe(element);

    return useClipPath ? clipPathDeclarations(override.cuts, width, height) : maskDeclarations(override.cuts, width, height);
}

function cutTarget(x, y) {
    if (state.selected?.isConnected) {
        return state.selected;
    }

    // Our drawing layer is on top while cutting; look underneath it.
    const element = document
        .elementsFromPoint(x - scrollX, y - scrollY)
        .find((node) => node.localName !== 'page-sketch');

    const picked = pickable(element);

    return picked ? componentOf(picked) : null;
}

function toFractions(gesture, box) {
    const fx = (x) => (x - box.left) / box.width;
    const fy = (y) => (y - box.top) / box.height;

    if (gesture.type === 'lasso') {
        return { type: 'lasso', points: gesture.points.map(([x, y]) => [fx(x), fy(y)]) };
    }

    const cut = {
        type: gesture.type,
        x: fx(gesture.left),
        y: fy(gesture.top),
        width: gesture.width / box.width,
        height: gesture.height / box.height,
    };

    return cut;
}

function touchesBox(cut) {
    const xs = cut.type === 'lasso' ? cut.points.map(([x]) => x) : [cut.x, cut.x + cut.width];
    const ys = cut.type === 'lasso' ? cut.points.map(([, y]) => y) : [cut.y, cut.y + cut.height];

    return Math.max(...xs) > 0 && Math.min(...xs) < 1 && Math.max(...ys) > 0 && Math.min(...ys) < 1;
}

/**
 * An SVG image: opaque everywhere except the cuts. Its own <mask> subtracts
 * the cuts, so overlapping cuts stay cut.
 */
function maskDeclarations(cuts, width, height) {
    const pad = MASK_PADDING;
    const fullWidth = width + pad * 2;
    const fullHeight = height + pad * 2;
    const shapes = cuts.map((cut) => svgShape(cut, width, height, pad)).join('');
    const image =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${fullWidth}" height="${fullHeight}">`
        + `<defs><mask id="m"><rect width="100%" height="100%" fill="white"/><g fill="black">${shapes}</g></mask></defs>`
        + `<rect width="100%" height="100%" fill="black" mask="url(#m)"/></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(image)}")`;
    const values = {
        'mask-image': url,
        'mask-size': `${fullWidth}px ${fullHeight}px`,
        'mask-position': `${-pad}px ${-pad}px`,
        'mask-repeat': 'no-repeat',
        'mask-origin': 'border-box',
        'mask-clip': 'no-clip',
    };

    return Object.entries(values).flatMap(([property, value]) => [
        `-webkit-${property}: ${value} !important`,
        `${property}: ${value} !important`,
    ]);
}

function svgShape(cut, width, height, pad) {
    const x = (value) => round(value * width + pad);
    const y = (value) => round(value * height + pad);

    if (cut.type === 'lasso') {
        return `<polygon points="${cut.points.map(([px, py]) => `${x(px)},${y(py)}`).join(' ')}"/>`;
    }

    if (cut.type === 'ellipse') {
        return (
            `<ellipse cx="${x(cut.x + cut.width / 2)}" cy="${y(cut.y + cut.height / 2)}" `
            + `rx="${round((cut.width * width) / 2)}" ry="${round((cut.height * height) / 2)}"/>`
        );
    }

    return `<rect x="${x(cut.x)}" y="${y(cut.y)}" width="${round(cut.width * width)}" height="${round(cut.height * height)}"/>`;
}

/**
 * Fallback: one path, an outer box with the cuts as holes (even-odd rule).
 */
function clipPathDeclarations(cuts, width, height) {
    const pad = MASK_PADDING;
    const outer = `M${-pad} ${-pad}H${width + pad}V${height + pad}H${-pad}Z`;
    const holes = cuts.map((cut) => pathShape(cut, width, height)).join('');

    return [`clip-path: path(evenodd, "${outer}${holes}") !important`];
}

function pathShape(cut, width, height) {
    if (cut.type === 'lasso') {
        const points = cut.points.map(([px, py]) => `${round(px * width)} ${round(py * height)}`);

        return `M${points.join('L')}Z`;
    }

    const left = round(cut.x * width);
    const top = round(cut.y * height);
    const w = round(cut.width * width);
    const h = round(cut.height * height);

    if (cut.type === 'ellipse') {
        const rx = w / 2;
        const ry = h / 2;

        return `M${left} ${top + ry}a${rx} ${ry} 0 1 0 ${w} 0a${rx} ${ry} 0 1 0 ${-w} 0Z`;
    }

    return `M${left} ${top}h${w}v${h}h${-w}Z`;
}

function maskSizeOf(element) {
    return `${element.offsetWidth}x${element.offsetHeight}`;
}

function round(value) {
    return Math.round(value * 10) / 10;
}
