/**
 * Page changes kept in our own stylesheet so React, Vue and friends cannot erase them.
 */
import { ADDED_ATTRIBUTE, ELEMENT_STATES, ID_ATTRIBUTE, ONLY_AT_ATTRIBUTE } from '../config.js';
import { layerHost } from '../draw/layer.js';
import { freezeStyle } from './freeze.js';
import { cutMaskDeclarations } from './cut.js';
import { insertions, reattachInsertions } from './insert.js';
import { imageStyle, startImages, writeImages } from './replace-image.js';
import { hasAt, mergedAt, widthsOf } from './at-width.js';
import { refreshStylesPanel } from '../ui/styles-panel.js';
import { boxHost, uiHost } from '../ui/toolbar.js';

export let overrideStyle;
let overrideCheckPending = false;
let nextId = 1;

export const overrides = new Map();

/**
 * Adds our override stylesheet and starts watching for re-renders; called once by main.js.
 */
export function startOverrides() {
    overrideStyle = document.createElement('style');
    overrideStyle.id = 'page-sketch-overrides';
    document.documentElement.appendChild(overrideStyle);
    startImages();
    new MutationObserver(scheduleOverrideCheck).observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true,
    });
}

/**
 * Frameworks re-render by patching or replacing their nodes, which wipes
 * inline styles and edited text. So each changed element gets a
 * data-page-sketch id, its styles live in our own <style>, and a
 * MutationObserver re-tags a replaced node (found by its CSS path)
 * and puts edited text back after the framework writes over it.
 */
export function overrideFor(element) {
    const id = element.getAttribute(ID_ATTRIBUTE);

    if (id && overrides.has(id)) {
        return overrides.get(id);
    }

    const override = {
        id: String(nextId++),
        path: cssPath(element),
        fingerprint: fingerprint(element),
        description: describeElement(element),
        translate: null,
        width: null,
        height: null,
        flexFixed: false,
        inlineBlock: false,
        hidden: false,
        text: null,
        originalText: null,
        styles: {},
        // Changes for one state only, e.g. { hover: { color: '#fff' } }; see ELEMENT_STATES.
        states: {},
        cuts: [],
        // A replaced picture: { url, name, kind, ratio, cover }, see replace-image.js.
        image: null,
        // Shift added by resizing from the left/top, apart from moves (resize.js).
        edgeShift: null,
        // The column size an added element got on drop (insert.js fitIntoRow).
        fitFlex: null,
        // How it looked before any change, for "from → to" in shared notes.
        initial: initialLook(element),
        originalStyles: {},
        originalStates: {},
    };

    element.setAttribute(ID_ATTRIBUTE, override.id);
    overrides.set(override.id, override);

    return override;
}

function initialLook(element) {
    const rect = element.getBoundingClientRect();
    const [x = 0, y = 0] = (getComputedStyle(element).translate.match(/-?[\d.]+/g) ?? []).map(Number);

    return { width: Math.round(rect.width), height: Math.round(rect.height), translate: { x, y } };
}

/**
 * Puts back an override saved by persist.js, keeping its id (added elements and
 * anchors refer to it). Its element is found later, as the page renders.
 */
export function loadOverride(saved) {
    const override = {
        ...saved,
        styles: { ...saved.styles },
        states: copyStates(saved.states),
        originalStates: copyStates(saved.originalStates),
        cuts: saved.cuts.map((cut) => ({ ...cut })),
        at: saved.at ? structuredClone(saved.at) : {},
    };

    overrides.set(override.id, override);
    nextId = Math.max(nextId, Number(override.id) + 1);
}

export function snapshot(override) {
    return {
        translate: override.translate && { ...override.translate },
        width: override.width,
        height: override.height,
        flexFixed: override.flexFixed,
        inlineBlock: override.inlineBlock,
        hidden: override.hidden,
        text: override.text,
        styles: { ...override.styles },
        states: copyStates(override.states),
        cuts: override.cuts.map((cut) => ({ ...cut })),
        image: override.image ?? null,
        edgeShift: override.edgeShift ? { ...override.edgeShift } : null,
    };
}

function copyStates(states = {}) {
    return Object.fromEntries(Object.entries(states).map(([name, styles]) => [name, { ...styles }]));
}

/**
 * The state changes that hold anything, as [state, styles] pairs in ELEMENT_STATES order.
 */
export function stateChanges(override) {
    return ELEMENT_STATES.filter((item) => Object.keys(override.states?.[item.id] ?? {}).length).map((item) => [
        item,
        override.states[item.id],
    ]);
}

export function restore(override, before) {
    Object.assign(override, before, {
        styles: { ...before.styles },
        states: copyStates(before.states),
        cuts: before.cuts.map((cut) => ({ ...cut })),
    });
    writeOverrides();
}

/**
 * True when the override changes anything on the page.
 */
export function isActive(override) {
    return Boolean(
        override.translate ||
            override.hidden ||
            override.text !== null ||
            override.width !== null ||
            override.height !== null ||
            Object.keys(override.styles).length ||
            stateChanges(override).length ||
            override.cuts.length ||
            override.image ||
            hasAt(override),
    );
}

/**
 * Rebuilds our stylesheet from every override. Rules use !important and an
 * attribute selector, so they win over the page's own CSS in practice.
 */
export function writeOverrides() {
    const rules = [];
    const widths = new Set();

    for (const override of overrides.values()) {
        rules.push(...rulesFor(override));
        widthsOf(override).forEach((width) => widths.add(width));
    }

    // Changes made at a screen width (at-width.js), widest first: the narrowest that matches wins.
    for (const width of [...widths].sort((a, b) => b - a)) {
        const inner = [...overrides.values()]
            .filter((override) => override.at?.[width])
            .flatMap((override) => rulesFor(mergedAt(override, width)));

        if (inner.length) {
            rules.push(`@media (max-width: ${width}px) {\n${inner.map((rule) => `  ${rule}`).join('\n')}\n}`);
        }
    }

    // Added in the screen sizes panel: only at that width and narrower.
    const onlyAt = new Set(insertions.filter((item) => !item.removed && item.onlyAt).map((item) => item.onlyAt));

    for (const width of [...onlyAt].sort((a, b) => b - a)) {
        rules.push(`@media (min-width: ${width + 1}px) {\n  [${ONLY_AT_ATTRIBUTE}="${width}"] { display: none !important; }\n}`);
    }

    overrideStyle.textContent = rules.join('\n');
    writeImages();
    refreshStylesPanel();
}

/**
 * The CSS rules for one override's look: its own rule, then one per changed state.
 */
function rulesFor(override) {
    const rules = [];
    const element = `[${ID_ATTRIBUTE}="${override.id}"]`;
    const declarations = layoutDeclarations(override);

    for (const [property, value] of Object.entries(override.styles)) {
        declarations.push(`${property}: ${value} !important`);
    }

    if (override.cuts.length) {
        const target = findTarget(override);

        if (target) {
            declarations.push(...cutMaskDeclarations(override, target));
        }
    }

    if (declarations.length) {
        rules.push(`${element} { ${declarations.join('; ')}; }`);
    }

    // A state change shows in the real state and while the styles panel forces that state.
    for (const [item, styles] of stateChanges(override)) {
        const body = Object.entries(styles).map(([property, value]) => `${property}: ${value} !important`);

        rules.push(`${element}${item.pseudo}, ${element}[${item.attribute}] { ${body.join('; ')}; }`);
    }

    return rules;
}

/**
 * Declarations from moving, resizing and hiding (not from the styles panel).
 */
function layoutDeclarations(override) {
    const declarations = [];
    const sized = override.width !== null || override.height !== null;

    if (override.hidden) {
        declarations.push('display: none !important');
    } else if (override.inlineBlock && (override.translate || sized || override.cuts.length)) {
        declarations.push('display: inline-block !important');
    }

    if (override.width !== null) {
        declarations.push(`width: ${override.width}px !important`, 'min-width: 0 !important', 'max-width: none !important');
    }

    // Clip what no longer fits, so a shorter box shows how it would really look.
    if (override.height !== null) {
        declarations.push(
            `height: ${override.height}px !important`,
            'min-height: 0 !important',
            'max-height: none !important',
            'overflow: hidden !important',
        );
    }

    if (sized) {
        declarations.push('box-sizing: border-box !important');
    }

    // A basis of 0 (`flex: 1`) would ignore the size: the basis must come from it.
    if (sized && override.flexFixed) {
        declarations.push('flex-grow: 0 !important', 'flex-shrink: 0 !important', 'flex-basis: auto !important');
    }

    if (override.translate) {
        declarations.push(`translate: ${override.translate.x}px ${override.translate.y}px !important`);
    }

    return declarations;
}

/**
 * The live element for an override: the tagged one, or the node a
 * re-render put in its place (same CSS path, not tagged by anyone else).
 */
export function findTarget(override) {
    const tagged = document.querySelector(`[${ID_ATTRIBUTE}="${override.id}"]`);

    if (tagged) {
        return tagged;
    }

    const candidate = resolvePath(override.path);

    // Same spot but different content means another screen: leave it alone.
    if (!candidate || candidate.hasAttribute(ID_ATTRIBUTE) || !sameContent(candidate, override)) {
        return null;
    }

    candidate.setAttribute(ID_ATTRIBUTE, override.id);

    return candidate;
}

/**
 * Writes text into the element's own text node, so the framework's
 * reference to that node stays valid. Comment markers (Vue's <!---->)
 * are fine; elements with child elements are left alone.
 */
export function putText(element, text) {
    if (!element || text === null || ownText(element) === text) {
        return;
    }

    if (element.children.length) {
        return;
    }

    const textNodes = [...element.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE);

    if (!textNodes.length) {
        element.prepend(document.createTextNode(text));
        return;
    }

    textNodes[0].data = text;
    textNodes.slice(1).forEach((child) => (child.data = ''));

    // Still typing: put the caret back where it was before the page rewrote the text.
    if (element.isContentEditable && element.contains(getSelection().focusNode)) {
        const id = element.getAttribute(ID_ATTRIBUTE);

        getSelection().collapse(textNodes[0], Math.min(overrides.get(id)?.caret ?? text.length, text.length));
    }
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

export function sameContent(element, override) {
    const text = fingerprint(element);

    return text === override.fingerprint || (override.originalText !== null && ownText(element) === override.originalText);
}

/**
 * While paused (a "before" screenshot), re-renders are not corrected; call
 * scheduleOverrideCheck() after resuming to put everything back.
 */
let paused = false;

export function pauseOverrides(value) {
    paused = value;
}

export function reapplyOverrides() {
    overrideCheckPending = false;

    if (paused) {
        return;
    }

    for (const node of [overrideStyle, imageStyle, freezeStyle, uiHost, layerHost, boxHost].filter(Boolean)) {
        if (!node.isConnected) {
            document.documentElement.appendChild(node);
        }
    }

    reattachInsertions();

    let cutTargetsChanged = false;

    for (const override of overrides.values()) {
        if (!isActive(override)) {
            continue;
        }

        const wasTagged = document.querySelector(`[${ID_ATTRIBUTE}="${override.id}"]`);
        const element = findTarget(override);

        cutTargetsChanged ||= Boolean(override.cuts.length && element && !wasTagged);

        // Put the edit back only when the page shows the original again;
        // any other text means the page moved on to a different screen.
        if (element && override.text !== null && ownText(element) === override.originalText) {
            putText(element, override.text);
        }
    }

    // A re-rendered element may have a new size; its cut mask is measured in pixels.
    if (cutTargetsChanged) {
        writeOverrides();
    }
}

export function scheduleOverrideCheck() {
    if (!overrideCheckPending) {
        overrideCheckPending = true;
        requestAnimationFrame(reapplyOverrides);
    }
}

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
            index += sibling.localName === node.localName && !sibling.hasAttribute(ADDED_ATTRIBUTE) ? 1 : 0;
        }

        steps.unshift(`${CSS.escape(node.localName)}:nth-of-type(${index})`);
    }

    return steps.join(' > ');
}

/**
 * Finds the element a cssPath() points at, counting siblings the same way
 * cssPath() does: elements we added are skipped.
 */
export function resolvePath(path) {
    let node = document.documentElement;

    for (const step of path.split(' > ')) {
        if (step === 'body') {
            node = document.body;
            continue;
        }

        if (step.startsWith('#')) {
            try {
                node = document.querySelector(step);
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

        node = [...node.children].filter((child) => child.localName === tag && !child.hasAttribute(ADDED_ATTRIBUTE))[
            index - 1
        ];

        if (!node) {
            return null;
        }
    }

    return node === document.documentElement ? null : node;
}

/**
 * A short human label, e.g. `div.card "Plan A"`, for the panel and copied CSS.
 */
export function describeElement(element) {
    const id = element.id ? `#${element.id}` : '';
    const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/)[0] : '';
    const text = element.textContent.trim().replace(/\s+/g, ' ').slice(0, 30);

    return `${element.localName}${id}${className ? `.${className}` : ''}${text ? ` "${text}"` : ''}`;
}
