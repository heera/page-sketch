/**
 * Drawings and notes follow what they point at. Apps that switch screens
 * without loading a new page (#dashboard → #readiness) keep some parts, such
 * as a side rail, and replace others.
 *
 * Each drawing remembers the screen it was made on and the element it points
 * at. On its own screen it shows; on another screen it shows only when that
 * same element is still there in the same place (the shared side rail), and
 * hides otherwise. Page changes need none of this: they already apply only
 * where their element is.
 */
import { root, svg } from './layer.js';
import { labels } from './labels.js';
import { notes } from './notes.js';
import { elementAt, shapePoint } from '../share/report.js';

export const SCREEN_ATTRIBUTE = 'data-ps-screen';
export const TARGET_ATTRIBUTE = 'data-ps-target';

const HIDDEN_CLASS = 'other-screen';
const CHECK_EVERY = 250;

/**
 * After a screen change, look again while the new screen finishes rendering.
 */
const SETTLE_CHECKS = [0, 500, 1200, 2500];

let shown = '';
let settleTimers = [];

/**
 * The address of the screen being shown, including the part after #.
 */
export function currentScreen() {
    return `${location.pathname}${location.search}${location.hash}`;
}

/**
 * Tags new drawings as they appear and follows screen changes; called once by main.js.
 */
export function watchScreens() {
    shown = currentScreen();

    const tagNew = (records) => {
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (isDrawing(node) && !node.hasAttribute(SCREEN_ATTRIBUTE)) {
                    node.setAttribute(SCREEN_ATTRIBUTE, shown);
                }
            }
        }
    };
    const observer = new MutationObserver(tagNew);

    observer.observe(root, { childList: true });
    observer.observe(svg, { childList: true });

    // Routers change the address in many ways (hash, history API); checking it is the one way that sees them all.
    setInterval(() => {
        if (currentScreen() !== shown) {
            shown = currentScreen();
            settleTimers.forEach(clearTimeout);
            settleTimers = SETTLE_CHECKS.map((delay) => setTimeout(showScreenDrawings, delay));
        }
    }, CHECK_EVERY);
}

/**
 * Shows the drawings that belong here: made on this screen, or pointing at an
 * element this screen still has in the same place.
 */
export function showScreenDrawings() {
    const decided = new Map();

    for (const node of drawings()) {
        const owner = ownerOf(node);

        if (!decided.has(owner)) {
            decided.set(owner, belongsHere(owner));
        }

        node.classList.toggle(HIDDEN_CLASS, !decided.get(owner));
    }
}

/**
 * Notes what each drawing on this screen points at, so other screens can tell
 * whether they share it. Called when the sketch is saved (the drawing is done by then).
 */
export function rememberTargets() {
    for (const node of drawings()) {
        const owner = ownerOf(node);

        if (owner === node && !onOtherScreen(node) && node.getAttribute(SCREEN_ATTRIBUTE) === shown) {
            const target = signatureAt(pointOf(node));

            if (target) {
                node.setAttribute(TARGET_ATTRIBUTE, target);
            } else {
                node.removeAttribute(TARGET_ATTRIBUTE);
            }
        }
    }
}

/**
 * Whether a drawing, note or label is hidden because it belongs to another screen.
 */
export function onOtherScreen(node) {
    return node.classList.contains(HIDDEN_CLASS);
}

function belongsHere(owner) {
    const screen = owner.getAttribute(SCREEN_ATTRIBUTE);

    if (!screen || screen === shown) {
        return true;
    }

    const target = owner.getAttribute(TARGET_ATTRIBUTE);
    const point = pointOf(owner);

    // The element it was made on may no longer be the smallest one there (a
    // shift of a few pixels puts the dot on a neighbour): it is enough that it
    // still covers the point.
    return Boolean(target && point) && elementsAt(point).some((element) => signatureOf(element) === target);
}

/**
 * The node that decides for a group: a note decides for its leader line,
 * a shape for its label. Free text decides for itself.
 */
function ownerOf(node) {
    const note = notes.get(node);

    if (note) {
        return note.note;
    }

    return labels.get(node)?.shape ?? node;
}

/**
 * The page point a drawing is about: a note's dot, an arrow's head, a shape's middle.
 */
function pointOf(node) {
    const note = notes.get(node);

    if (note) {
        return { x: note.anchorX, y: note.anchorY };
    }

    return node.matches('.shape') ? shapePoint(node) : null;
}

/**
 * What is at a point, as text that stays the same while the element does:
 * its tag, the start of its text and its size. Not its position: pages shift
 * a little between screens (a banner, a taller header), and the point still
 * lands on the same element. The exact element, not its component: a side
 * rail grows with the page next to it, a button in it does not.
 */
function signatureAt(point) {
    const element = point ? elementAt(point.x, point.y, true) : null;

    return element ? signatureOf(element) : null;
}

function signatureOf(element) {
    const rect = element.getBoundingClientRect();
    const text = (element.innerText ?? element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);

    return `${element.localName}|${text}|${Math.round(rect.width)}x${Math.round(rect.height)}`;
}

/**
 * Every page element that covers a point (page coordinates).
 */
function elementsAt({ x, y }) {
    return [...document.body.querySelectorAll('*')].filter((element) => {
        if (element.closest('page-sketch')) {
            return false;
        }

        const rect = element.getBoundingClientRect();
        const left = rect.left + scrollX;
        const top = rect.top + scrollY;

        return rect.width && rect.height && x >= left && x <= left + rect.width && y >= top && y <= top + rect.height;
    });
}

function drawings() {
    return [...root.children, ...svg.children].filter(isDrawing);
}

function isDrawing(node) {
    return node.nodeType === Node.ELEMENT_NODE && node.matches('.shape, .leader, .note, .label');
}
