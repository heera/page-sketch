/**
 * New elements: ready-made pieces, pasted HTML or images, and duplicates.
 *
 * Added elements are real page elements (marked with data-ps-added), so they
 * can be selected, moved, resized, styled and cut like any other. A re-render
 * may throw them out; reattachInsertions() puts them back next to the same
 * anchor element, found again by its CSS path.
 */
import { ADDED_ATTRIBUTE, ID_ATTRIBUTE, KEY_ATTRIBUTE, ONLY_AT_ATTRIBUTE } from '../config.js';
import { state } from '../state.js';
import { record } from '../core/history.js';
import { setMode } from '../core/lifecycle.js';
import { cssPath, overrideFor, overrides, resolvePath, writeOverrides } from './overrides.js';
import { showToast } from '../ui/toolbar.js';

/**
 * Re-inserting more often than this within RETRY_WINDOW means the page keeps
 * removing the element on purpose; we stop fighting it.
 */
const MAX_RETRIES = 20;
const RETRY_WINDOW = 2000;

/**
 * Largest side of a pasted image, in CSS pixels, before it is scaled down.
 */
const MAX_IMAGE_SIDE = 600;

export const insertions = [];

/**
 * Inserts `html` relative to the selection (or floating, mid-screen).
 */
export function insertHtml(html, position, point = null) {
    const element = parseSingle(html);

    if (!element) {
        showToast('Nothing to add: the HTML has no element');
        return null;
    }

    return place(element, position, { html, point });
}

/**
 * Copies the selected element right after itself. Its moved/resized/styled
 * look comes along; a floating original gets an offset so the copy shows.
 */
export function duplicateSelected() {
    const original = state.selected;

    if (!original?.isConnected || original === document.body || original === document.documentElement) {
        showToast('Select an element to duplicate');
        return null;
    }

    return pasteCopy(original, 'after', original);
}

/**
 * Puts a copy of `original` next to `anchor` ('after', 'before', 'inside'),
 * or floating at `point` (page coordinates) when there is no anchor.
 * The copy keeps the original's size, styles and cuts. `movedFrom`: the id
 * of the page element this copy stands in for (a reorder, see reorder.js).
 */
export function pasteCopy(original, position, anchor = null, point = null, { movedFrom = null } = {}) {
    const copy = original.cloneNode(true);

    for (const node of [copy, ...copy.querySelectorAll('*')]) {
        node.removeAttribute(ID_ATTRIBUTE);
        node.removeAttribute('id');
        [...node.attributes].filter((attribute) => attribute.name.startsWith('data-ps-')).forEach((attribute) => {
            node.removeAttribute(attribute.name);
        });
    }

    // The look is copied before the step is recorded, so undo and redo keep it.
    return place(copy, anchor ? position : 'float', {
        anchorElement: anchor,
        point,
        html: original.outerHTML,
        movedFrom,
        // A moved element takes its slot exactly: no offset even when the original floats.
        prepare: () => copyLook(original, copy, { offset: !movedFrom }),
    });
}

/**
 * Gives an added element a new place next to `anchor` (a reorder of something we added).
 */
export function moveInsertion(insertion, anchor, position) {
    const element = insertion.element;

    // From floating into the flow: its drag offsets meant a spot on the page, not in the row.
    if (insertion.position === 'float') {
        ['position', 'left', 'top', 'z-index', 'margin'].forEach((property) => element.style.removeProperty(property));

        const override = overrides.get(element.getAttribute(ID_ATTRIBUTE));

        if (override) {
            override.translate = null;
            writeOverrides();
        }
    }

    Object.assign(insertion, {
        position,
        anchorPath: cssPath(anchor),
        anchorId: anchorIdOf(anchor),
        point: null,
        retries: [],
    });
    attach(insertion);
    fitIntoRow(element);
    state.selected = element;
}

/**
 * Tags and inline styles that make an element a small inline piece (a badge,
 * a button): those keep their own size in a row. Flex items all compute as
 * blocks, so this is read from the element itself, not getComputedStyle.
 */
const INLINE_TAGS = /^(a|abbr|b|button|code|em|i|img|input|label|mark|select|small|span|strong|textarea)$/;

/**
 * Something block-level dropped into a flex row becomes a column like its
 * neighbours (as in Gutenberg): when they all share one flex size with some
 * grow, it gets the same, so two equal columns become three.
 */
function fitIntoRow(element) {
    const parent = element.parentElement;
    const inline = INLINE_TAGS.test(element.localName) || /^inline/.test(element.style.display);

    if (!parent || inline || /^(absolute|fixed)$/.test(element.style.position)) {
        return;
    }

    const row = getComputedStyle(parent);

    if (!/flex/.test(row.display) || !row.flexDirection.startsWith('row') || parseFloat(getComputedStyle(element).flexGrow) > 0) {
        return;
    }

    const siblings = [...parent.children]
        .filter((node) => node !== element && !node.hasAttribute(ADDED_ATTRIBUTE))
        .map((node) => getComputedStyle(node))
        .filter((style) => style.display !== 'none' && !/^(absolute|fixed)$/.test(style.position));
    const flexes = new Set(siblings.map((style) => `${style.flexGrow} ${style.flexShrink} ${style.flexBasis}`));
    const [flex] = flexes;

    if (flexes.size !== 1 || !(parseFloat(flex) > 0)) {
        return;
    }

    const [grow, shrink, basis] = flex.split(' ');
    const styles = overrideFor(element).styles;

    // A zero basis (flex: 1) shares the row after each item's padding: starting from the
    // neighbours' padding, border-box, gives equal columns whatever this one's own padding.
    if (parseFloat(basis) === 0) {
        const sample = siblings[0];
        const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'];
        const outside = sample.boxSizing === 'border-box' ? 0 : sides.reduce((sum, side) => sum + parseFloat(sample[side]), 0);

        styles.flex = `${grow} ${shrink} ${Math.round(outside)}px`;
        styles['box-sizing'] = 'border-box';
    } else {
        styles.flex = flex;
    }

    overrideFor(element).fitFlex = styles.flex;

    writeOverrides();
}

/**
 * Adds an image from a File (paste or drop). `point` is in page coordinates;
 * without one, it goes relative to the selection like any other insert.
 */
export function insertImageFile(file, position, point = null) {
    const reader = new FileReader();

    reader.addEventListener('load', () => {
        const image = new Image();

        image.addEventListener('load', () => {
            const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.naturalWidth, image.naturalHeight));

            image.width = Math.round(image.naturalWidth * scale);
            image.height = Math.round(image.naturalHeight * scale);
            image.style.maxWidth = '100%';
            image.style.height = 'auto';
            place(image, point ? 'float' : position, { point, html: `<img alt="${file.name}">` });
        });
        image.addEventListener('error', () => showToast("This page's security settings block pasted images"));
        image.alt = file.name;
        image.src = reader.result;
    });
    reader.readAsDataURL(file);
}

/**
 * Rebuilds added elements from a saved sketch (see persist.js). They go back
 * next to their anchor as soon as the page shows it.
 */
export function restoreInsertions(saved) {
    for (const entry of saved) {
        const element = parseSingle(entry.html);

        if (!element) {
            continue;
        }

        element.setAttribute(ADDED_ATTRIBUTE, '');

        const insertion = { ...entry, key: entry.key ?? newKey(), onlyAt: entry.onlyAt ?? null, element, removed: false, gaveUp: false, retries: [] };

        markOnlyAt(insertion);
        insertions.push(insertion);
        attach(insertion);
    }

    if (saved.some((entry) => entry.onlyAt)) {
        writeOverrides();
    }
}

/**
 * Removes an added element (Delete key). Undo brings it back.
 */
export function removeInsertion(element) {
    const insertion = insertions.find((item) => item.element === element);

    if (!insertion) {
        return false;
    }

    insertion.removed = true;
    element.remove();

    // Deleting a moved element's copy puts the page's own element back where it was.
    if (insertion.movedFrom && overrides.has(insertion.movedFrom)) {
        overrides.get(insertion.movedFrom).hidden = false;
        writeOverrides();
    }

    if (state.selected === element || element.contains(state.selected)) {
        state.selected = null;
    }

    record();

    return true;
}

/**
 * True for an added element (or a piece of one) that is out of the page only until the next re-attach.
 */
export function isPending(element) {
    return insertions.some((item) => item.element.contains(element) && !item.removed && !item.gaveUp);
}

/**
 * Puts added elements back after a re-render threw them out or moved their anchor.
 */
export function reattachInsertions() {
    for (const insertion of insertions) {
        if (insertion.removed || insertion.gaveUp || isInPlace(insertion)) {
            continue;
        }

        const now = Date.now();

        insertion.retries = insertion.retries.filter((time) => now - time < RETRY_WINDOW);

        if (insertion.retries.length >= MAX_RETRIES) {
            insertion.gaveUp = true;
            showToast('The page keeps removing an added element, so it was left out');

            // A move that cannot stay in its new place: the element goes back where it was.
            if (insertion.movedFrom && overrides.has(insertion.movedFrom)) {
                overrides.get(insertion.movedFrom).hidden = false;
                writeOverrides();
            }

            continue;
        }

        if (attach(insertion)) {
            insertion.retries.push(now);
        }
    }
}

/**
 * Inserts `element` and records the undo. Returns the insertion, or null.
 */
function place(element, position, { html, anchorElement = null, point = null, movedFrom = null, prepare = null }) {
    const anchor = anchorElement ?? (position === 'float' ? null : state.selected);

    if (position !== 'float' && !anchor?.isConnected) {
        position = 'float';
    }

    // Inside a void or replaced element (img, input...) is impossible: go after it.
    if (position === 'inside' && !canHoldChildren(anchor)) {
        position = 'after';
    }

    // Before or after <body> is outside the page; put it inside instead.
    if (anchor === document.body && position !== 'inside') {
        position = 'inside';
    }

    element.setAttribute(ADDED_ATTRIBUTE, '');

    const insertion = {
        // Names it across the tab and the screen sizes frame (at-width.js).
        key: newKey(),
        // Added while editing at a screen width: it shows there and narrower only.
        onlyAt: state.editAt ?? null,
        element,
        html,
        position,
        anchorPath: anchor ? cssPath(anchor) : null,
        anchorId: anchor ? anchorIdOf(anchor) : null,
        point: position === 'float' ? point ?? viewportCenter() : null,
        movedFrom,
        removed: false,
        gaveUp: false,
        retries: [],
    };

    if (position === 'float') {
        Object.assign(element.style, {
            position: 'absolute',
            left: `${insertion.point.x}px`,
            top: `${insertion.point.y}px`,
            zIndex: '2147483000',
            margin: '0',
        });
    }

    markOnlyAt(insertion);

    if (!attach(insertion)) {
        showToast('Could not add the element here');
        return null;
    }

    insertions.push(insertion);

    if (insertion.onlyAt) {
        writeOverrides();
    }

    prepare?.();
    fitIntoRow(element);
    state.selected = element;
    setMode('move');
    record();

    return insertion;
}

function newKey() {
    return Math.random().toString(36).slice(2, 10);
}

function markOnlyAt({ element, key, onlyAt }) {
    element.setAttribute(KEY_ATTRIBUTE, key);

    if (onlyAt) {
        element.setAttribute(ONLY_AT_ATTRIBUTE, String(onlyAt));
    } else {
        element.removeAttribute(ONLY_AT_ATTRIBUTE);
    }
}

/**
 * Puts the element where it belongs. Returns false when the anchor is gone
 * (another screen), so it waits until the anchor shows up again.
 */
function attach(insertion) {
    const { element, position } = insertion;

    if (position === 'float') {
        if (!element.isConnected) {
            document.body.append(element);
        }

        return true;
    }

    const anchor = findAnchor(insertion);

    if (!anchor) {
        element.remove();
        return false;
    }

    if (position === 'before') {
        anchor.before(element);
    } else if (position === 'after') {
        anchor.after(element);
    } else {
        anchor.append(element);
    }

    return true;
}

function isInPlace(insertion) {
    const { element, position } = insertion;

    if (position === 'float') {
        return element.isConnected;
    }

    const anchor = findAnchor(insertion);

    // Anchor gone: nothing to put it next to; leave it out until the anchor returns.
    if (!anchor) {
        return !element.isConnected;
    }

    if (!element.isConnected) {
        return false;
    }

    if (position === 'inside') {
        return element.parentElement === anchor;
    }

    // Other added elements may sit in between (several inserts after one anchor).
    const step = position === 'after' ? 'previousElementSibling' : 'nextElementSibling';
    let node = element[step];

    while (node && node !== anchor && node.hasAttribute(ADDED_ATTRIBUTE)) {
        node = node[step];
    }

    return node === anchor;
}

/**
 * The anchor element: by the id we gave it, or by its CSS path after a re-render.
 */
function findAnchor(insertion) {
    if (insertion.anchorId) {
        const tagged = document.querySelector(`[${ID_ATTRIBUTE}="${insertion.anchorId}"]`);

        if (tagged) {
            return tagged;
        }
    }

    const found = insertion.anchorPath ? resolvePath(insertion.anchorPath) : null;

    // A re-rendered anchor: tag it so later lookups do not depend on the path.
    if (found && insertion.anchorId && !found.hasAttribute(ID_ATTRIBUTE)) {
        found.setAttribute(ID_ATTRIBUTE, insertion.anchorId);
    }

    return found;
}

/**
 * Tags the anchor so it is found again even when siblings shift.
 */
function anchorIdOf(anchor) {
    return overrideFor(anchor).id;
}

/**
 * Gives the copy the original's look: size, styles, cuts and replaced image,
 * on the element itself and on every part inside it (not its move). A
 * floating original's copy is offset a little so both show (`offset`).
 */
function copyLook(original, copy, { offset = true } = {}) {
    const originals = [original, ...original.querySelectorAll('*')];
    const copies = [copy, ...copy.querySelectorAll('*')];
    let changed = false;

    originals.forEach((node, index) => {
        const id = node.getAttribute(ID_ATTRIBUTE);
        const source = id ? overrides.get(id) : null;

        if (source && copies[index]) {
            Object.assign(overrideFor(copies[index]), {
                width: source.width,
                height: source.height,
                flexFixed: source.flexFixed,
                inlineBlock: source.inlineBlock,
                styles: { ...source.styles },
                originalStyles: { ...source.originalStyles },
                states: JSON.parse(JSON.stringify(source.states)),
                cuts: source.cuts.map((cut) => ({ ...cut })),
                image: source.image,
                text: source.text,
                originalText: source.originalText,
            });
            changed = true;
        }
    });

    if (offset && /^(absolute|fixed)$/.test(getComputedStyle(original).position)) {
        const id = original.getAttribute(ID_ATTRIBUTE);
        const shift = (id && overrides.get(id)?.translate) || { x: 0, y: 0 };

        overrideFor(copy).translate = { x: shift.x + 16, y: shift.y + 16 };
        changed = true;
    }

    if (changed) {
        writeOverrides();
    }
}

/**
 * The first element of `html`, with scripts and inline event handlers removed.
 */
function parseSingle(html) {
    const template = document.createElement('template');

    try {
        template.innerHTML = html.trim();
    } catch {
        showToast("This page's security settings block adding HTML");
        return null;
    }

    const fragment = template.content;

    fragment.querySelectorAll('script, iframe, object, embed').forEach((node) => node.remove());

    for (const node of fragment.querySelectorAll('*')) {
        for (const attribute of [...node.attributes]) {
            const unsafe = attribute.name.startsWith('on') || /^\s*javascript:/i.test(attribute.value);

            if (unsafe) {
                node.removeAttribute(attribute.name);
            }
        }
    }

    const elements = [...fragment.children];

    if (!elements.length) {
        const text = fragment.textContent.trim();

        return text ? Object.assign(document.createElement('p'), { textContent: text }) : null;
    }

    if (elements.length === 1) {
        return elements[0];
    }

    // Several top-level elements: keep them together in one wrapper.
    const wrapper = document.createElement('div');

    wrapper.append(...elements);

    return wrapper;
}

function canHoldChildren(element) {
    return Boolean(element) && !/^(img|input|br|hr|area|base|col|embed|link|meta|source|track|wbr|textarea|select|video|audio|canvas|iframe|svg)$/.test(element.localName);
}

function viewportCenter() {
    return { x: Math.round(scrollX + innerWidth / 2 - 60), y: Math.round(scrollY + innerHeight / 3) };
}
