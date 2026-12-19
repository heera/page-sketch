/**
 * Cut out: make everything under a shape you drag see-through, or that part of the selected element only.
 *
 * Cuts are stored as fractions of the element's box, so they keep their place
 * when the element is resized or re-rendered. They are drawn with a CSS mask
 * (an SVG image). Pages whose security policy blocks data: images fall back to
 * clip-path, which needs no image but shows overlapping cuts as filled again.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { overrideFor, writeOverrides } from './overrides.js';
import { elementsUnder } from './under.js';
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
 * Keeps a finished drag (page coordinates) as the marked part. What it cuts is
 * looked up now, while all of it is on screen.
 */
export function markCut(gesture, node) {
    state.pendingCut = { gesture, node, targets: targetsOf(gesture) };
    showToast(selectedUnder(gesture) ? 'Press Delete to cut this part of the selected element only · Esc cancels' : 'Press Delete to cut this part · Esc cancels');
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

    // Re-rendered since it was marked: look again.
    const stillThere = pending.targets?.length && pending.targets.every((element) => element.isConnected);

    applyCut(pending.gesture, stillThere ? pending.targets : targetsOf(pending.gesture));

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
 * Cuts the shape out of every target, as one step to undo. Nothing gets
 * selected: the next cut may be anywhere, and Delete would remove a selection.
 */
function applyCut(gesture, targets) {
    const cuts = targets.map((element) => [element, cutIn(element, gesture)]).filter(([, cut]) => cut);

    if (!cuts.length) {
        showToast('There is nothing to cut here');
        return;
    }

    for (const [element, cut] of cuts) {
        const override = overrideFor(element);

        // Masks do not apply to plain inline boxes such as <a> or <span>.
        if (getComputedStyle(element).display === 'inline') {
            override.inlineBlock = true;
        }

        override.cuts.push(cut);
    }

    writeOverrides();
    record();
}

/**
 * The shape as fractions of the element's box, or null when it misses it.
 */
function cutIn(element, gesture) {
    const rect = element.getBoundingClientRect();

    if (rect.width < 1 || rect.height < 1) {
        return null;
    }

    const cut = toFractions(gesture, { left: rect.left + scrollX, top: rect.top + scrollY, width: rect.width, height: rect.height });

    return touchesBox(cut) ? cut : null;
}

/**
 * The selected element when the shape is on it, else everything under the shape.
 */
function targetsOf(gesture) {
    const only = selectedUnder(gesture);

    return only ? [only] : elementsUnder(gesture);
}

/**
 * The element the user selected before cutting, when the shape is on it.
 */
function selectedUnder(gesture) {
    return state.selected?.isConnected && cutIn(state.selected, gesture) ? state.selected : null;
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

    return useClipPath ? clipPathDeclarations(override.cuts, width, height, element) : maskDeclarations(override.cuts, width, height, element);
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
function maskDeclarations(cuts, width, height, element) {
    const pad = MASK_PADDING;
    // Content may reach past the box (a page wrapper as high as the window): outside the image nothing shows.
    const fullWidth = Math.max(width, element.scrollWidth) + pad * 2;
    const fullHeight = Math.max(height, element.scrollHeight) + pad * 2;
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
function clipPathDeclarations(cuts, width, height, element) {
    const pad = MASK_PADDING;
    const outer = `M${-pad} ${-pad}H${Math.max(width, element.scrollWidth) + pad}V${Math.max(height, element.scrollHeight) + pad}H${-pad}Z`;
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
