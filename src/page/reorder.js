/**
 * Reorder: Shift+drag an element to put it before or after another one,
 * so the layout really closes the gap (a plain drag only shifts it).
 *
 * The page's own element stays where the framework keeps it, hidden; a copy
 * goes to the new place as an added element (insert.js), which already comes
 * back after re-renders. The added copy remembers what it replaces
 * (`movedFrom`), so notes say "moved before X", not "hidden" plus "added".
 */
import { ADDED_ATTRIBUTE } from '../config.js';
import { record } from '../core/history.js';
import { guidesBox } from '../ui/toolbar.js';
import { insertions, moveInsertion, pasteCopy } from './insert.js';
import { overrideFor, writeOverrides } from './overrides.js';
import { componentOf, pickable } from './select.js';

/**
 * Where a drop at (x, y) would put `dragged`: { target, position: 'before' | 'after' }, or null.
 */
export function dropTarget(dragged, x, y) {
    const under = document
        .elementsFromPoint(x, y)
        .find((node) => node.localName !== 'page-sketch' && !dragged.contains(node) && !node.contains(dragged));
    const target = under ? targetFor(dragged, under) : null;

    if (!target || target === document.body || target.contains(dragged) || dragged.contains(target)) {
        return null;
    }

    const rect = target.getBoundingClientRect();
    const position = inRow(target)
        ? x < rect.left + rect.width / 2 ? 'before' : 'after'
        : y < rect.top + rect.height / 2 ? 'before' : 'after';

    // Already there: nothing would change.
    if ((position === 'after' && target.nextElementSibling === dragged) || (position === 'before' && target.previousElementSibling === dragged)) {
        return null;
    }

    return { target, position };
}

/**
 * The element to drop next to, starting from what is under the pointer:
 * a sibling of the dragged element first (list items, paragraphs in a card),
 * then something of its kind (a card in another row), then the component.
 */
function targetFor(dragged, under) {
    const chain = [];

    for (let node = under; node && node !== document.body && !node.contains(dragged); node = node.parentElement) {
        chain.push(node);
    }

    return (
        chain.find((node) => node.parentElement === dragged.parentElement)
        ?? chain.find((node) => node.localName === dragged.localName && node.className === dragged.className && node.className !== '')
        ?? componentOf(pickable(under) ?? under)
    );
}

/**
 * The blue line where the element will land.
 */
export function showDropLine(drop) {
    if (!drop) {
        guidesBox.replaceChildren();
        return;
    }

    const rect = drop.target.getBoundingClientRect();
    const line = document.createElement('div');
    const row = inRow(drop.target);
    const edge = drop.position === 'before' ? (row ? rect.left : rect.top) : row ? rect.right : rect.bottom;

    line.className = 'guide drop';
    Object.assign(line.style, row
        ? { left: `${edge - 2}px`, top: `${rect.top}px`, width: '4px', height: `${rect.height}px` }
        : { left: `${rect.left}px`, top: `${edge - 2}px`, width: `${rect.width}px`, height: '4px' });
    guidesBox.replaceChildren(line);
}

/**
 * Moves `element` before or after `target` as one undo step; returns the element now in the new place.
 */
export function moveElement(element, target, position) {
    // Something we added: just give it a new place.
    if (element.hasAttribute(ADDED_ATTRIBUTE)) {
        const insertion = insertions.find((item) => item.element === element && !item.removed);

        if (insertion) {
            moveInsertion(insertion, target, position);
            record();

            return element;
        }
    }

    const override = overrideFor(element);

    override.hidden = true;
    writeOverrides();

    // Records the step (hide + copy together).
    const copy = pasteCopy(element, position, target, null, { movedFrom: override.id })?.element ?? null;

    if (!copy) {
        override.hidden = false;
        writeOverrides();
    }

    return copy;
}

/**
 * Children laid out side by side: a flex row, a grid, or inline boxes.
 */
function inRow(element) {
    const parent = element.parentElement;
    const style = parent ? getComputedStyle(parent) : null;

    if (!style) {
        return false;
    }

    if (/flex/.test(style.display)) {
        return style.flexDirection.startsWith('row');
    }

    // A grid of one column stacks its items like a list.
    if (/grid/.test(style.display)) {
        return style.gridTemplateColumns.trim().split(/\s+/).length > 1;
    }

    return /^inline/.test(getComputedStyle(element).display);
}
