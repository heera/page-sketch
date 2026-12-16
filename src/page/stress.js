/**
 * Stress test: shows where a layout breaks before real content breaks it.
 * Long text, unbreakable long words, empty text, or right-to-left, on the
 * selected element (or the whole page). Temporary: never saved, never an
 * undo step; turning it off puts every text and direction back.
 */
import { ADDED_ATTRIBUTE } from '../config.js';
import { state } from '../state.js';
import { hideNotice, showNotice } from '../ui/toolbar.js';
import { describeElement } from './overrides.js';

export const STRESS_MODES = [
    { id: 'long', label: 'Long text', hint: 'Every text about three times longer' },
    { id: 'word', label: 'Long words', hint: 'An unbreakable long word in each text: does it overflow?' },
    { id: 'empty', label: 'Empty', hint: 'All text gone: what do the empty states look like?' },
    { id: 'rtl', label: 'Right to left', hint: 'The layout as Arabic or Hebrew readers see it' },
];

// A real word with no hyphen or other place to wrap (German: legal-insurance companies).
const LONG_WORD = 'Rechtsschutzversicherungsgesellschaften';

const SKIPPED_TAGS = new Set(['script', 'style', 'noscript', 'textarea', 'template', 'page-sketch']);

/**
 * { mode, scope, texts: [{ node, data }], direction: { element, value } | null }
 */
let active = null;

export function stressMode() {
    return active?.mode ?? null;
}

/**
 * Turns a mode on (on the selection, or the page); the same mode again turns it off.
 */
export function toggleStress(mode) {
    const again = active?.mode === mode;

    stopStress();

    if (again) {
        return;
    }

    const scope = state.selected?.isConnected ? state.selected : document.body;

    active = { mode, scope, texts: [], direction: null };

    if (mode === 'rtl') {
        active.direction = { element: scope, value: scope.getAttribute('dir') };
        scope.setAttribute('dir', 'rtl');
    } else {
        for (const node of textNodes(scope)) {
            active.texts.push({ node, data: node.data });
            node.data = stressed(node.data, mode);
        }
    }

    const where = scope === document.body ? 'the whole page' : describeElement(scope);
    const label = STRESS_MODES.find((item) => item.id === mode).label;

    showNotice(`Stress test: ${label.toLowerCase()} on ${where}. Not saved.`, { label: 'Turn off', action: stopStress });
}

/**
 * Puts everything back exactly as it was.
 */
export function stopStress() {
    if (!active) {
        return;
    }

    for (const { node, data } of active.texts) {
        node.data = data;
    }

    if (active.direction) {
        const { element, value } = active.direction;

        value === null ? element.removeAttribute('dir') : element.setAttribute('dir', value);
    }

    active = null;
    hideNotice('Stress test');
}

/**
 * The stressed version of one text; the spaces around it stay, so words do not run together.
 */
export function stressed(text, mode) {
    const trimmed = text.trim();
    const lead = text.match(/^\s*/)[0];
    const tail = text.match(/\s*$/)[0];

    if (mode === 'empty') {
        return '';
    }

    if (mode === 'word') {
        return `${lead}${trimmed} ${LONG_WORD}${tail}`;
    }

    return `${lead}${trimmed} ${trimmed} ${trimmed}${tail}`;
}

/**
 * Visible text inside `scope`: not whitespace, not our own UI, not inside
 * fields or code, not inside elements we added (their HTML is saved).
 */
function textNodes(scope) {
    const found = [];
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            const parent = node.parentElement;

            if (!node.data.trim() || !parent || SKIPPED_TAGS.has(parent.localName) || parent.closest(`[${ADDED_ATTRIBUTE}], page-sketch`)) {
                return NodeFilter.FILTER_REJECT;
            }

            return NodeFilter.FILTER_ACCEPT;
        },
    });

    while (walker.nextNode()) {
        found.push(walker.currentNode);
    }

    return found;
}
