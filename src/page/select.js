/**
 * What a click selects: components, the exact piece, and stepping inside.
 */
import { COMPONENT_TAGS, INTERACTIVE } from '../config.js';
import { state } from '../state.js';
import { beginTextEdit, hasOwnText } from './text-edit.js';

/**
 * What a click acts on. Move picks the whole component around the pointer;
 * Alt (or Text mode) picks the exact element under it.
 */
export function pickTarget(event) {
    const element = elementAt(event);

    if (!element || state.mode !== 'move' || event.altKey) {
        return element;
    }

    // Pressing inside the selection keeps it, so a drag moves what is selected.
    if (state.selected?.contains(element)) {
        return state.selected;
    }

    return componentOf(element);
}

/**
 * Double-click: select the next meaningful piece inside the selection,
 * toward the pointer. On the innermost piece, edit its text.
 */
export function drillOrEdit(event) {
    const inner = elementAt(event);
    const selected = state.selected;

    if (!inner) {
        return;
    }

    state.deepest = inner;

    if (selected && selected !== inner && selected.contains(inner)) {
        state.selected = stepInto(selected, inner);
        return;
    }

    if (hasOwnText(inner)) {
        state.selected = inner;
        beginTextEdit(inner, { x: event.clientX, y: event.clientY });
    }
}

/**
 * The first element below `outer`, on the way to `inner`, that is worth
 * selecting: not a wrapper the same size as its parent, and either a
 * component, a control, something holding text, or `inner` itself.
 */
export function stepInto(outer, inner) {
    const path = [];

    for (let node = inner; node && node !== outer; node = node.parentElement) {
        path.unshift(node);
    }

    const outerRect = outer.getBoundingClientRect();

    return (
        path.find((node) => {
            const rect = node.getBoundingClientRect();
            const sameBox =
                Math.abs(rect.width - outerRect.width) < 2 && Math.abs(rect.height - outerRect.height) < 2;
            const meaningful =
                node === inner ||
                node.matches(INTERACTIVE) ||
                COMPONENT_TAGS.has(node.localName) ||
                hasOwnBox(node) ||
                hasOwnText(node);

            return meaningful && !sameBox;
        }) ?? inner
    );
}

/**
 * The nearest box a person would call "a thing": a control or link, a
 * semantic block, or anything with its own background, border or shadow.
 * Layout regions (most of the screen, or a full-height column or full-width
 * band such as a sidebar or top bar) are skipped, so a click inside a card
 * never grabs the page wrapper and a line of text in a sidebar is its own
 * piece. U still selects the region.
 */
export function componentOf(element) {
    const interactive = element.closest(INTERACTIVE);

    if (interactive && !isHuge(interactive) && hasBox(interactive)) {
        return interactive;
    }

    for (let node = element; node && node !== document.body; node = node.parentElement) {
        if (isRegion(node)) {
            break;
        }

        // display: contents (a link around a card, bbc.com) has no box to select or move.
        if (!hasBox(node)) {
            continue;
        }

        if (COMPONENT_TAGS.has(node.localName) || hasOwnBox(node)) {
            return pickable(node) ?? element;
        }
    }

    return element;
}

function hasBox(element) {
    const rect = element.getBoundingClientRect();

    return rect.width > 0 || rect.height > 0;
}

export function isHuge(element) {
    const rect = element.getBoundingClientRect();

    return rect.width * rect.height > innerWidth * innerHeight * 0.6;
}

/**
 * Page layout rather than a thing: huge, or spanning (almost) the whole
 * height or width of the window.
 */
export function isRegion(element) {
    const rect = element.getBoundingClientRect();

    return isHuge(element) || rect.height >= innerHeight * 0.9 || rect.width >= innerWidth * 0.9;
}

export function hasOwnBox(element) {
    const style = getComputedStyle(element);
    const background = style.backgroundColor;
    const visibleBackground = background !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(background);
    const border = ['Top', 'Right', 'Bottom', 'Left'].some(
        (side) => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none',
    );

    return visibleBackground || border || style.backgroundImage !== 'none' || style.boxShadow !== 'none';
}

/**
 * The page element really under the pointer. The event target can be an
 * element whose ::before/::after overlay covers a bigger box, such as a
 * "stretched link" that makes a whole card clickable: its own box is only
 * the title, so picking it would select the title wherever the card is
 * pointed at. Then take the topmost element under the pointer whose own box
 * holds the point (the excerpt, the card), as if the overlay were not there.
 */
export function elementAt(event) {
    const target = pickable(event.target);
    const { clientX: x, clientY: y } = event;

    if (!target || holds(target, x, y) || !document.elementsFromPoint) {
        return frameAt(target, x, y);
    }

    const under = document
        .elementsFromPoint(x, y)
        .find((node) => node.localName !== 'page-sketch' && holds(node, x, y));

    return frameAt(pickable(under) ?? target, x, y);
}

/**
 * The mouse passes through embedded frames while a tool is on (lifecycle.js),
 * so the page reports what holds the frame: pick the frame itself when the
 * pointer is on it.
 */
function frameAt(element, x, y) {
    if (!element || element.localName === 'iframe') {
        return element;
    }

    const frame = [...element.querySelectorAll('iframe, embed, object')]
        .find((node) => holds(node, x, y) && getComputedStyle(node).visibility !== 'hidden');

    return frame ?? element;
}

function holds(element, x, y) {
    return [...element.getClientRects()].some(
        (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
    );
}

/**
 * The element a click should act on: never <html> or <body>, and a whole
 * icon rather than one <path> inside it.
 */
export function pickable(node) {
    let element = node instanceof Element ? node : node?.parentElement;

    if (element instanceof SVGElement && element.ownerSVGElement) {
        element = element.closest('svg');
    }

    if (!element || element === document.documentElement || element === document.body) {
        return null;
    }

    return element;
}
