/**
 * Keeps private details covered when the page under a blur changes: the
 * original page (hold O, the "before" pictures) has another layout, a fixed
 * header moves while a long page is captured, the screen sizes frame shows
 * its own copy of the page. The blur box itself stays where it was drawn
 * (blur.js); here the elements under it are remembered, and wherever one
 * shows up at another place it gets a cover of its own.
 */
import { reachingAll } from '../page/under.js';
import { ADDED_SELECTOR } from '../config.js';
import { insertions } from '../page/insert.js';
import { cssPath, findTarget, overrides, resolvePath } from '../page/overrides.js';
import { blurs, covers } from './layer.js';

/**
 * Elements that show something without text of their own; part of one stays the same part when it is resized.
 */
const MEDIA = 'img, svg, video, canvas';
const CONTROLS = 'input, textarea, select, iframe, object, embed';

/**
 * Marks what is blurred inside the screen sizes frame.
 */
const PRIVATE_ATTRIBUTE = 'data-ps-private';

/**
 * Around a cover, in px: letters may reach a little out of their line box.
 */
const MARGIN = 3;

let holders = 0;
let pins = [];
let frame = 0;

/**
 * From now until the returned function is called, everything under a blur
 * stays covered wherever it goes. Calls may nest; the outermost one decides
 * what is private, so call it while the sketch shows.
 */
export function holdBlurs() {
    if (!holders) {
        pins = findPins();

        if (pins.length) {
            follow();
        }
    }

    holders++;

    let released = false;

    return () => {
        if (released) {
            return;
        }

        released = true;

        if (--holders === 0) {
            cancelAnimationFrame(frame);
            pins = [];
            covers.replaceChildren();
        }
    };
}

/**
 * Covers now, then before every paint: the page may still move.
 */
function follow() {
    placeCovers();
    frame = requestAnimationFrame(follow);
}

/**
 * What lies under each blur box: an element's own text (where its letters
 * are, line by line) or its picture or field, from the blur box's corner.
 */
function findPins() {
    const boxes = [...blurs.children].map((box) => ({ box, rect: box.getBoundingClientRect() })).filter(({ rect }) => rect.width && rect.height);

    if (!boxes.length || !document.body) {
        return [];
    }

    const found = [];

    for (const element of everyElement(document.body)) {
        for (const kind of [textOf(element) && 'text', overlapsAny(element, boxes) && pictureKind(element)]) {
            if (!kind) {
                continue;
            }

            const rects = rectsOf(element, kind);

            for (const { box, rect: blur } of boxes) {
                const parts = rects.map((rect) => overlap(rect, blur));

                if (!parts.some(Boolean)) {
                    continue;
                }

                found.push({
                    box,
                    kind,
                    places: [element, originalOf(element)].filter(Boolean),
                    // The path leaves added elements out, so for one of those it leads to a neighbour.
                    path: element.getRootNode() === document && !element.closest(ADDED_SELECTOR) ? cssPath(element) : null,
                    tag: element.localName,
                    text: textOf(element),
                    source: sourceOf(element),
                    rects: rects.map((rect) => shifted(rect, -blur.left, -blur.top)),
                    parts: parts.map((part) => part && shifted(part, -blur.left, -blur.top)),
                });
            }
        }
    }

    return found;
}

/**
 * Every element of the page, also inside open shadow roots; never our own.
 */
function* everyElement(root) {
    for (const element of root.querySelectorAll('*')) {
        if (element.localName === 'page-sketch') {
            continue;
        }

        yield element;

        if (element.shadowRoot) {
            yield* everyElement(element.shadowRoot);
        }
    }
}

/**
 * How an element shows something besides text: 'picture' (part of it stays the
 * same part when it is resized), 'field' (or a component that hides what is
 * inside: covered as a whole), or null.
 */
function pictureKind(element) {
    if (element.matches(CONTROLS) || (element.localName.includes('-') && !element.shadowRoot && !element.children.length)) {
        return 'field';
    }

    return element.matches(MEDIA) || backgroundOf(element) ? 'picture' : null;
}

function backgroundOf(element) {
    const image = getComputedStyle(element).backgroundImage;

    return image.includes('url(') ? image : '';
}

/**
 * What the picture is, to find it again in another layout.
 */
function sourceOf(element) {
    return element.currentSrc || element.src || element.getAttribute('data-src') || backgroundOf(element);
}

/**
 * The text directly inside an element, not that of elements in it.
 */
function textOf(element) {
    return textNodes(element).map((node) => node.data.trim()).join(' ');
}

function textNodes(element) {
    return [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
}

/**
 * Where it shows on screen: each line of its own text, or its box.
 */
function rectsOf(element, kind) {
    if (kind !== 'text') {
        return [element.getBoundingClientRect()].filter((rect) => rect.width && rect.height);
    }

    return textNodes(element).flatMap((node) => {
        const range = document.createRange();

        range.selectNodeContents(node);

        return [...range.getClientRects()].filter((rect) => rect.width && rect.height);
    });
}

function overlapsAny(element, boxes) {
    const rect = element.getBoundingClientRect();

    return boxes.some(({ rect: blur }) => overlap(rect, blur));
}

function shifted(rect, x, y) {
    return { left: rect.left + x, top: rect.top + y, right: rect.right + x, bottom: rect.bottom + y };
}

/**
 * A reordered element is a copy we added; the page's own one, hidden in the
 * sketch, shows in the original. The same spot inside it.
 */
function originalOf(element) {
    const copy = element.closest(ADDED_SELECTOR);
    const moved = copy && insertions.find((item) => item.element === copy && item.movedFrom);
    const override = moved && overrides.get(moved.movedFrom);
    let original = override && findTarget(override);

    if (!original) {
        return null;
    }

    const steps = [];

    for (let node = element; node !== copy; node = node.parentElement) {
        steps.unshift([...node.parentElement.children].indexOf(node));
    }

    for (const step of steps) {
        // Built differently after all: the whole element, rather than a guess.
        if (!original.children[step]) {
            return original;
        }

        original = original.children[step];
    }

    return original;
}

function placeCovers() {
    const origin = covers.getBoundingClientRect();
    const boxes = pins.flatMap((pin) => placesOf(pin).flatMap((element) => coversFor(pin, element)));

    while (covers.children.length > boxes.length) {
        covers.lastElementChild.remove();
    }

    boxes.forEach((box, index) => {
        const cover = covers.children[index] ?? covers.appendChild(document.createElement('div'));

        Object.assign(cover.style, {
            left: `${box.left - origin.left}px`,
            top: `${box.top - origin.top}px`,
            width: `${box.right - box.left}px`,
            height: `${box.bottom - box.top}px`,
        });
    });
}

/**
 * Where the pinned content is now; a re-render may have put a new element in its place.
 */
function placesOf(pin) {
    const places = pin.places.filter((element) => element.isConnected);

    if (places.length || !pin.path) {
        return places;
    }

    const again = resolvePath(pin.path);

    return again ? [again] : [];
}

/**
 * The boxes to cover on screen: none while the blur box still covers it (or nothing shows).
 */
function coversFor(pin, element) {
    if (!element.checkVisibility({ visibilityProperty: true })) {
        return [];
    }

    const now = rectsOf(element, pin.kind);
    const blur = pin.box.getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) < 0.75;
    const size = (rect) => [rect.right - rect.left, rect.bottom - rect.top];
    const sameText = pin.kind !== 'text' || textOf(element) === pin.text;
    const sameShape = sameText && now.length === pin.rects.length && now.every((rect, index) => {
        const [width, height] = size(rect);
        const [pinnedWidth, pinnedHeight] = size(pin.rects[index]);

        return near(width, pinnedWidth) && near(height, pinnedHeight);
    });
    const inPlace = sameShape && pin.box.isConnected && now.every((rect, index) =>
        near(rect.left - blur.left, pin.rects[index].left) && near(rect.top - blur.top, pin.rects[index].top));

    if (inPlace) {
        return [];
    }

    // The same letters elsewhere, or the same picture: the same part of each. Anything else: all of it.
    const boxes = sameShape || (pin.kind === 'picture' && now.length)
        ? now.map((rect, index) => pin.parts[index] && samePart(rect, pin.rects[index], pin.parts[index])).filter(Boolean)
        : now;

    return boxes.map((box) => clipped({ left: box.left - MARGIN, top: box.top - MARGIN, right: box.right + MARGIN, bottom: box.bottom + MARGIN }, element)).filter(Boolean);
}

/**
 * The part of `rect` that `part` was of `from`.
 */
function samePart(rect, from, part) {
    const sx = (rect.right - rect.left) / (from.right - from.left);
    const sy = (rect.bottom - rect.top) / (from.bottom - from.top);

    return {
        left: rect.left + (part.left - from.left) * sx,
        top: rect.top + (part.top - from.top) * sy,
        right: rect.left + (part.right - from.left) * sx,
        bottom: rect.top + (part.bottom - from.top) * sy,
    };
}

/**
 * Without the part scrolled out of sight in a panel, which would cover its
 * neighbours. Content positioned out of a panel (an open dropdown) is not cut by it.
 */
function clipped(box, element) {
    let position = getComputedStyle(element).position;

    for (let node = element.parentElement; box && node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        if (position === 'fixed') {
            break;
        }

        const style = getComputedStyle(node);

        if (position === 'absolute' && style.position === 'static') {
            continue;
        }

        if (style.overflow !== 'visible') {
            box = overlap(box, node.getBoundingClientRect());
        }

        position = style.position;
    }

    return box;
}

function overlap(a, b) {
    const box = {
        left: Math.max(a.left, b.left),
        top: Math.max(a.top, b.top),
        right: Math.min(a.right, b.right),
        bottom: Math.min(a.bottom, b.bottom),
    };

    return box.right - box.left > 0.5 && box.bottom - box.top > 0.5 ? box : null;
}

/**
 * The same private details inside the screen sizes frame (`doc`), which has no
 * drawings: whole elements there, found by their place, their text or their
 * picture (a phone layout may build them differently). Nothing is left once
 * the blur is gone. Returns false when something blurred was not found, so it
 * may show there unnoticed.
 */
export function blurFrame(doc) {
    const elements = [...everyElement(doc.body)];
    const hidden = findPins();
    const marks = new Map();
    let allFound = true;

    for (const pin of hidden) {
        const there = pin.path && resolvePath(pin.path, doc);
        const same = elements.filter((element) => (pin.kind === 'text' ? textOf(element) === pin.text : pin.source && sourceOf(element) === pin.source));
        const matches = new Set(there?.localName === pin.tag ? [there, ...same] : same);

        for (const element of matches) {
            if (pin.kind === 'text' || !element.children.length || element.matches(MEDIA)) {
                marks.set(element, 'blur');
            } else if (!marks.has(element) && !hidden.some((other) => other.box === pin.box && other.kind === 'text')) {
                // A photo behind other content, and nothing but the photo was blurred: taken out, its content stays.
                marks.set(element, 'remove');
            }
        }

        allFound &&= matches.size > 0 || !isInFront(pin);
    }

    // Only what changed: the page may watch its own elements.
    for (const element of elements) {
        const mark = marks.get(element) ?? null;

        if (element.getAttribute(PRIVATE_ATTRIBUTE) === mark) {
            continue;
        }

        if (mark) {
            element.setAttribute(PRIVATE_ATTRIBUTE, mark);
            blurMarkedIn(element.getRootNode());
        } else {
            element.removeAttribute(PRIVATE_ATTRIBUTE);
        }
    }

    return allFound;
}

/**
 * False for what lies behind something else (the page under a dialog): the blur was not meant for it.
 */
function isInFront({ places: [element], box, parts }) {
    const blur = box.getBoundingClientRect();
    const part = shifted(parts.find(Boolean), blur.left, blur.top);
    const hit = reachingAll(() => element.getRootNode().elementFromPoint((part.left + part.right) / 2, (part.top + part.bottom) / 2));

    // Out of the window, or our own layer on top (a drawing tool is on): no telling, so it counts.
    return !hit || hit.localName === 'page-sketch' || element.contains(hit);
}

/**
 * The style that blurs marked elements, in the document or a shadow root (which the document's styles do not reach).
 */
function blurMarkedIn(root) {
    if (root.querySelector(`style[${PRIVATE_ATTRIBUTE}-style]`)) {
        return;
    }

    const style = (root.ownerDocument ?? root).createElement('style');

    style.setAttribute(`${PRIVATE_ATTRIBUTE}-style`, '');
    style.textContent = `[${PRIVATE_ATTRIBUTE}="blur"] { filter: blur(9px) !important; } [${PRIVATE_ATTRIBUTE}="remove"] { background-image: none !important; }`;
    (root.documentElement ?? root).append(style);
}
