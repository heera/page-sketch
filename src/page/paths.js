/**
 * Finding an element again after a re-render or a reload: its CSS path and the
 * text it showed. Plain DOM code with no tool state, so the kept-look runtime
 * (src/keep/runtime.js) loads it on every visit without the rest of the tool.
 */
import { ADDED_SELECTOR } from '../config.js';

/**
 * A selector that finds the same spot again after a re-render: the
 * nearest unique id, then tag:nth-of-type steps down to the element.
 * Elements we added are not counted, since a re-render may drop them.
 */
export function cssPath(element) {
    const steps = [];

    for (let node = element; node && node !== document.documentElement; node = node.parentElement) {
        if (node === document.body) {
            steps.unshift('body');
            break;
        }

        if (node.id && document.querySelectorAll(`#${CSS.escape(node.id)}`).length === 1) {
            steps.unshift(`#${CSS.escape(node.id)}`);
            break;
        }

        let index = 1;

        for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
            index += sibling.localName === node.localName && !sibling.matches(ADDED_SELECTOR) ? 1 : 0;
        }

        steps.unshift(`${CSS.escape(node.localName)}:nth-of-type(${index})`);
    }

    return steps.join(' > ');
}

/**
 * Finds the element a cssPath() points at, counting siblings the same way
 * cssPath() does: elements we added are skipped. `doc`: another copy of the page.
 */
export function resolvePath(path, doc = document) {
    let node = doc.documentElement;

    for (const step of path.split(' > ')) {
        if (step === 'body') {
            node = doc.body;

            if (!node) {
                return null;
            }

            continue;
        }

        if (step.startsWith('#')) {
            try {
                node = doc.querySelector(step);
            } catch {
                return null;
            }

            if (!node) {
                return null;
            }

            continue;
        }

        const match = step.match(/^(.+):nth-of-type\((\d+)\)$/);

        if (!match) {
            return null;
        }

        const tag = match[1].replace(/\\/g, '');
        const index = Number(match[2]);

        node = [...node.children].filter((child) => child.localName === tag && !child.matches(ADDED_SELECTOR))[index - 1];

        if (!node) {
            return null;
        }
    }

    return node === doc.documentElement ? null : node;
}

export function ownText(element) {
    return [...element.childNodes]
        .filter((child) => child.nodeType === Node.TEXT_NODE)
        .map((child) => child.data)
        .join('');
}

export function fingerprint(element) {
    return element.textContent.trim().slice(0, 120);
}

/**
 * True when `element` shows what was there when the change was made: the same
 * text (`fingerprint`), or the same own text before an edit (`originalText`).
 */
export function sameContent(element, { fingerprint: wanted, originalText = null }) {
    return fingerprint(element) === wanted || (originalText !== null && ownText(element) === originalText);
}

/**
 * Ids and class names a build or a framework generates: they change between
 * deploys or even page loads (Facebook's `mount_0_0_Ab` and `x1n2onr6`, React's
 * `:r1:`, CSS modules' `title__a8B2c`, styled-components' `sc-bdVaJa`). A kept change
 * must not depend on them.
 */
export function isGenerated(token) {
    return (
        /^(css|sc|jsx|emotion|svelte|ember|yui|mui|chakra|tw)-/i.test(token)
        || /^[:«]|[:»]$/.test(token)
        || /_(?=[A-Za-z0-9-]*\d)[A-Za-z0-9-]{5,}$/.test(token)
        || /^mount_/.test(token)
        || /\d{3,}/.test(token)
        // Short tokens mixing letters and digits with no separator (atomic CSS, hashes).
        || (/^[a-z][a-z0-9]{3,9}$/i.test(token) && /\d/.test(token) && /[a-z].*\d.*[a-z]|\d.*[a-z].*\d/i.test(token))
    );
}

/**
 * Attributes that name what an element is, set by people, not generated.
 */
const NAMING_ATTRIBUTES = ['data-pagelet', 'data-testid', 'data-test-id', 'data-test', 'data-qa', 'data-cy', 'aria-label', 'name', 'role'];

/**
 * What an element is, in stable words: `nav[aria-label="Stories"]`. Empty when nothing
 * distinctive (a role alone is not: many elements are buttons).
 */
export function signature(element) {
    const parts = [];

    if (element.id && !isGenerated(element.id)) {
        parts.push(`#${element.id}`);
    }

    for (const name of NAMING_ATTRIBUTES) {
        const value = element.getAttribute(name);

        if (value && value.length <= 80 && !isGenerated(value)) {
            parts.push(`[${name}="${value}"]`);
        }
    }

    return parts.some((part) => !part.startsWith('[role=')) ? `${element.localName}${parts.join('')}` : '';
}

/**
 * Like cssPath(), but only stops at an id that is not generated, so the path still
 * works on the next page load.
 */
export function stablePath(element) {
    const steps = [];

    for (let node = element; node && node !== document.documentElement; node = node.parentElement) {
        if (node === document.body) {
            steps.unshift('body');
            break;
        }

        if (node.id && !isGenerated(node.id) && document.querySelectorAll(`#${CSS.escape(node.id)}`).length === 1) {
            steps.unshift(`#${CSS.escape(node.id)}`);
            break;
        }

        let index = 1;

        for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
            index += sibling.localName === node.localName && !sibling.matches(ADDED_SELECTOR) ? 1 : 0;
        }

        steps.unshift(`${CSS.escape(node.localName)}:nth-of-type(${index})`);
    }

    return steps.join(' > ');
}

/**
 * A selector for a kept change that survives reloads and deploys: the element's own
 * stable names (id, data-*, aria-label, classes that are not generated), led by the
 * nearest named ancestors when that alone is not unique. Null when there is none.
 */
export function keptSelector(element, root = document) {
    const own = stableStep(element);

    if (!own) {
        return null;
    }

    let selector = own;

    for (let node = element.parentElement, tries = 0; tries < 4; node = node?.parentElement) {
        if (countIn(root, selector) === 1) {
            return selector;
        }

        while (node && node !== document.body && !stableStep(node)) {
            node = node.parentElement;
        }

        if (!node || node === document.body) {
            return null;
        }

        selector = `${stableStep(node)} ${selector}`;
        tries++;
    }

    return countIn(root, selector) === 1 ? selector : null;
}

/**
 * Classes frameworks and scripts add for a moment or a state (Angular's ng-star-inserted,
 * Vue's v-enter-active, a router's active link, an open menu): a fresh load may not have them.
 */
export function isStateClass(name) {
    return /^(ng-|v-(enter|leave)|router-link|is-|has-|js-)|(^|[-_])(active|open|opened|show|shown|visible|hidden|selected|current|focus|focused|hover|loaded|loading|ready|mounted|animat\w*|transition\w*|in|out|enter|leave)$/i.test(name);
}

function stableStep(element) {
    const named = signature(element);
    const classes = [...element.classList]
        .filter((name) => /^[A-Za-z_-][\w-]*$/.test(name) && !isGenerated(name) && !isStateClass(name))
        .slice(0, 2);

    if (!named && !classes.length) {
        return '';
    }

    return `${named || element.localName}${classes.map((name) => `.${CSS.escape(name)}`).join('')}`;
}

function countIn(root, selector) {
    try {
        return root.querySelectorAll(selector).length;
    } catch {
        return 0;
    }
}

/**
 * The words that say what a box is, apart from what it shows now: its first heading
 * ("Sponsored", "Contacts"), else its first piece of text. A box of rotating ads or a
 * feed keeps its heading while its other text changes. Empty when too short or only
 * numbers and times, which say nothing about the box.
 */
export function leadText(element) {
    const heading = element.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]');
    let text = heading?.textContent ?? '';

    if (!text.trim()) {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);

        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.data.trim()) {
                text = node.data;
                break;
            }
        }
    }

    text = text.trim().replace(/\s+/g, ' ').slice(0, 60);

    return text.length >= 3 && /\p{L}{2}/u.test(text) ? text : '';
}

/**
 * How many elements up to <html>: the same box sits at the same depth on the next load,
 * even when a section above it comes and goes (which changes its path).
 */
export function depthOf(element) {
    let depth = 0;

    for (let node = element.parentElement; node; node = node.parentElement) {
        depth++;
    }

    return depth;
}

/**
 * Finds a box by its lead text, tag and depth, for when its path no longer leads to it.
 * Only an answer when exactly one element fits, so it never picks a lookalike.
 */
export function findByLead({ lead, tag, depth }) {
    if (!lead || !tag || !depth || !document.body) {
        return null;
    }

    const found = new Set();
    const first = lead.split(' ')[0];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.data.includes(first)) {
            continue;
        }

        let box = node.parentElement;

        while (box && depthOf(box) > depth) {
            box = box.parentElement;
        }

        if (box && box.localName === tag && depthOf(box) === depth && !box.matches(ADDED_SELECTOR) && leadText(box) === lead) {
            found.add(box);
        }
    }

    return found.size === 1 ? [...found][0] : null;
}
