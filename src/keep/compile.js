/**
 * Turns sketch changes into kept changes (decision 008): plain data the page
 * runtime (keep/runtime.js) applies without the tool.
 *
 * A kept item:
 * - `id`, `page` ('*' for the whole site, else a path), `name` and `lines` (words, from the report), `keptAt`
 * - `target`: the page element it changes, `{ selector, strong, path, fingerprint, originalText }`, or null.
 *   A strong selector has an id or class and no position, so it is used as CSS straight away (no flash);
 *   otherwise the runtime finds the element by path and checks it still shows the same text.
 * - `css`: rules where `__PS__` stands for the target and `__PS_ADD__` for the element it adds
 * - `text`: the new text, or null
 * - `add`: `{ html, position, anchor, onlyAt }` for an added element (or the new place of a moved one), or null
 * - `unlockScroll`: it hides a full-screen layer on a page whose scrolling was locked
 */
import { ADDED_SELECTOR, ID_ATTRIBUTE, KEPT_ADDED_ATTRIBUTE, KEPT_CHILD_ATTRIBUTE } from '../config.js';
import { insertions } from '../page/insert.js';
import { findTarget, isActive, overrides, standaloneRules, writeOverrides } from '../page/overrides.js';
import { depthOf, fingerprint, keptSelector, leadText, signature, stablePath } from '../page/paths.js';
import { buildReport } from '../share/report.js';

/**
 * What the Keep card lists: each change of the sketch that can be kept, in words,
 * with `build(page)` making its kept item and `forget()` taking it out of the sketch.
 * Changes not on this screen (their element is elsewhere) are left out.
 */
export function keepableChanges() {
    const report = buildReport();
    const rows = [];

    for (const change of report.changes) {
        const override = overrides.get(change.id);
        const element = override && findTarget(override);
        const move = change.moveKey ? insertions.find((item) => item.key === change.moveKey && !item.removed) : null;

        // Changes inside an added element go with that element (addedCss).
        if (!element || element.closest(ADDED_SELECTOR) || (move && !move.element.isConnected)) {
            continue;
        }

        rows.push({
            key: `change-${change.id}`,
            name: change.name,
            lines: change.lines,
            build: (page) => ({
                ...base(page, change.name, change.lines),
                target: targetOf(element, override),
                css: standaloneRules(override, '__PS__', element).join('\n') + (move ? `\n${addedCss(move.element)}` : ''),
                text: override.text !== null && override.text !== override.originalText ? override.text : null,
                add: move ? addOf(move) : null,
                unlockScroll: Boolean(override.hidden && coversScreen(override) && scrollLocked()),
            }),
            forget: () => {
                forgetOverride(override.id);

                if (move) {
                    forgetInsertion(move);
                }
            },
        });
    }

    for (const addition of report.additions) {
        const insertion = insertions.find((item) => item.key === addition.key && !item.removed);

        if (!insertion?.element.isConnected) {
            continue;
        }

        const name = `Added: ${addition.summary}`;

        rows.push({
            key: `add-${addition.key}`,
            name,
            lines: [],
            build: (page) => ({
                ...base(page, name, []),
                target: null,
                css: addedCss(insertion.element),
                text: null,
                add: addOf(insertion),
                unlockScroll: false,
            }),
            forget: () => forgetInsertion(insertion),
        });
    }

    return rows;
}

function base(page, name, lines) {
    return { id: `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, page, name, lines, keptAt: Date.now() };
}

/**
 * How the next visit finds the element. Generated ids and classes (Facebook's
 * `mount_0_0_Ab`, `x1n2onr6`) change between loads, so neither the selector nor
 * the path uses them; `signature` (aria-label, data-testid, role...) finds it when
 * its text changed (a feed, a counter), and `lead` (its heading) when, on top of that,
 * a section above it came or went.
 */
function targetOf(element, override) {
    const selector = keptSelector(element);

    return {
        selector: selector ?? '',
        // Names the element itself, so it is plain CSS from the first paint.
        strong: Boolean(selector),
        path: stablePath(element),
        signature: signature(element),
        // Its heading at its depth: found again when its path and text both changed (rotating ads).
        lead: leadText(element),
        tag: element.localName,
        depth: depthOf(element),
        // As the page showed it before any edit: that is what the next visit shows too.
        fingerprint: override?.fingerprint ?? fingerprint(element),
        originalText: override?.originalText ?? null,
    };
}

/**
 * The CSS of an added element and of the changed elements inside it.
 */
function addedCss(element) {
    const rules = [];
    const own = overrides.get(element.getAttribute(ID_ATTRIBUTE));

    if (own && isActive(own)) {
        rules.push(...standaloneRules(own, '__PS_ADD__', element));
    }

    for (const child of element.querySelectorAll(`[${ID_ATTRIBUTE}]`)) {
        const override = overrides.get(child.getAttribute(ID_ATTRIBUTE));

        if (override && isActive(override)) {
            rules.push(...standaloneRules(override, `__PS_ADD__ [${KEPT_CHILD_ATTRIBUTE}="${override.id}"]`, child));
        }
    }

    return rules.join('\n');
}

function addOf(insertion) {
    const copy = insertion.element.cloneNode(true);

    for (const node of [copy, ...copy.querySelectorAll('*')]) {
        const id = node.getAttribute(ID_ATTRIBUTE);

        if (id && node !== copy) {
            node.setAttribute(KEPT_CHILD_ATTRIBUTE, id);
        }

        node.removeAttribute(ID_ATTRIBUTE);
        node.removeAttribute('contenteditable');
        [...node.attributes].filter((attribute) => attribute.name.startsWith('data-ps-') && attribute.name !== KEPT_CHILD_ATTRIBUTE).forEach((attribute) => {
            node.removeAttribute(attribute.name);
        });
    }

    copy.removeAttribute(KEPT_ADDED_ATTRIBUTE);

    const anchor = insertion.position === 'float' ? null : anchorOf(insertion);

    return {
        html: copy.outerHTML,
        position: anchor ? insertion.position : 'float',
        anchor: anchor ? targetOf(anchor, overrides.get(anchor.getAttribute(ID_ATTRIBUTE))) : null,
        onlyAt: insertion.onlyAt ?? null,
    };
}

function anchorOf(insertion) {
    const element = insertion.element;

    if (insertion.position === 'inside') {
        return element.parentElement;
    }

    // The anchor is the nearest page element on its side (other added elements may sit between).
    const step = insertion.position === 'before' ? 'nextElementSibling' : 'previousElementSibling';
    let node = element[step];

    while (node?.matches(ADDED_SELECTOR)) {
        node = node[step];
    }

    return node ?? null;
}

/**
 * A fixed or sticky layer at least half the screen (a cookie wall, a newsletter popup),
 * measured when it was first changed (it is hidden now).
 */
function coversScreen(override) {
    const { width = 0, height = 0 } = override.initial ?? {};
    const element = findTarget(override);
    const fixed = element && /^(fixed|sticky)$/.test(getComputedStyle(element).position);

    return Boolean(fixed && width * height >= innerWidth * innerHeight * 0.5);
}

function scrollLocked() {
    const locked = (element) => element && /hidden|clip/.test(getComputedStyle(element).overflowY);

    return locked(document.documentElement) || locked(document.body);
}

function forgetOverride(id) {
    document.querySelector(`[${ID_ATTRIBUTE}="${id}"]`)?.removeAttribute(ID_ATTRIBUTE);
    overrides.delete(id);
}

function forgetInsertion(insertion) {
    for (const node of [insertion.element, ...insertion.element.querySelectorAll(`[${ID_ATTRIBUTE}]`)]) {
        overrides.delete(node.getAttribute(ID_ATTRIBUTE));
    }

    insertion.removed = true;
    insertion.element.remove();
}

/**
 * After the chosen rows were kept: their sketch copies go, so nothing shows twice.
 */
export function forgetKept(rows) {
    rows.forEach((row) => row.forget());
    writeOverrides();
}
