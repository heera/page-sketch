/**
 * Shows an element in a state (hover, focus, pressed) without the pointer or
 * keyboard, like "Force state" in DevTools: the page's own state rules are
 * copied onto an attribute (see frozenStateRules), and the element gets it.
 */
import { ELEMENT_STATES } from '../config.js';
import { state } from '../state.js';
import { frozenStateRules } from './freeze.js';

const FORCED_ATTRIBUTE = 'data-ps-forced';

let style = null;
let forced = null;

/**
 * Forces `stateId` on `element`; 'normal' (or no element) just clears.
 */
export function forceState(element, stateId) {
    clearForcedState();

    const item = ELEMENT_STATES.find((entry) => entry.id === stateId);

    if (!element || !item?.attribute) {
        return;
    }

    style ??= document.documentElement.appendChild(Object.assign(document.createElement('style'), { id: 'page-sketch-state' }));
    element.setAttribute(item.attribute, '');
    element.setAttribute(FORCED_ATTRIBUTE, '');
    // No transitions while forced: the styles panel must read the state's final look.
    style.textContent = [...frozenStateRules(), `[${FORCED_ATTRIBUTE}] { transition: none !important; }`].join('\n');
    forced = { element, item };
}

export function clearForcedState() {
    if (!forced) {
        return;
    }

    const { element, item } = forced;

    // Freeze uses the same attributes for what was really hovered; leave those alone.
    if (!state.frozen) {
        element.removeAttribute(item.attribute);
    }

    element.removeAttribute(FORCED_ATTRIBUTE);
    style.textContent = '';
    forced = null;
}

/**
 * The state forced right now on `element`, or 'normal'.
 */
export function forcedStateOf(element) {
    return forced?.element === element ? forced.item.id : 'normal';
}
