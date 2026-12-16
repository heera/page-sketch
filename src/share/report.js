/**
 * What changed on the page, in words a developer can act on: which element
 * (a readable name and a selector to search for), what changed (from → to),
 * the notes and what they point at, and the CSS. Used by "Copy notes", the
 * share file and the styles panel's "Copy CSS".
 */
import { ADDED_ATTRIBUTE, ID_ATTRIBUTE } from '../config.js';
import { labels } from '../draw/labels.js';
import { layerHost, root, svg } from '../draw/layer.js';
import { onOtherScreen } from '../draw/screens.js';
import { insertions } from '../page/insert.js';
import { cssPath, findTarget, isActive, overrides, stateChanges } from '../page/overrides.js';
import { widthsOf } from '../page/at-width.js';
import { componentOf, pickable } from '../page/select.js';
import { uiHost } from '../ui/toolbar.js';
import { sourceOf, sourceText } from './source.js';

/**
 * The text a new note starts with; a note still showing it says nothing.
 */
const NOTE_PLACEHOLDER = 'Type a message…';

/**
 * Collects everything into one plain object.
 */
export function buildReport() {
    const changes = [];
    const byElement = new Map();
    // Reorders: the page's element is hidden and an added copy stands in its new place.
    const moves = new Map(insertions.filter((item) => item.movedFrom && !item.removed).map((item) => [item.movedFrom, item]));

    for (const override of overrides.values()) {
        if (!isActive(override)) {
            continue;
        }

        const move = moves.get(override.id);
        // The page's own element names the change (the developer finds that one in the code);
        // a moved one is shown where its copy now stands, and its look is the copy's: the
        // copy got the original's look when it moved (copyLook) and takes every later edit.
        const original = findTarget(override);
        const element = move?.element.isConnected ? move.element : original;
        const look = move ? overrides.get(move.element.getAttribute(ID_ATTRIBUTE)) ?? blankLook(override) : override;

        // Added elements are listed with the additions, not as changes.
        if (!move && element && insertions.some((item) => item.element === element && !item.removed)) {
            continue;
        }

        const change = {
            number: changes.length + 1,
            // Finds the element again in the screen sizes frame (width-shots.js).
            id: override.id,
            moveKey: move?.key ?? null,
            movedAt: move?.onlyAt ?? null,
            // Named by its original text: that is what the developer finds in the code.
            // A moved element's own copy is hidden: its visible copy reads the same, with line breaks.
            name: element ? nameOf(move ? element : original ?? element, override.originalText) : override.description,
            selector: original ? selectorFor(original) : override.path,
            // Component and file, on dev builds of React, Vue, Svelte, Angular (see source.js).
            source: sourceText(sourceOf(original)),
            element,
            lines: move ? movedLines(look, move) : changeLines(override),
            // Order is a change in the markup, not in CSS: no "display: none" for the developer.
            css: cssDeclarations(look),
            stateCss: stateCssOf(look),
            // Changes made in the screen sizes panel, for that width and narrower (page/at-width.js).
            sizes: widthsOf(look).map((width) => {
                const at = atLook(look, width);

                return { width, lines: changeLines(at), css: cssDeclarations(at), stateCss: stateCssOf(at) };
            }),
        };

        changes.push(change);

        if (element) {
            byElement.set(element, change);
        }
    }

    const additions = insertions
        .filter((item) => !item.removed && !item.movedFrom && item.element.isConnected)
        .map((item) => additionOf(item, byElement, changes));

    return {
        title: document.title.trim() || location.hostname,
        url: location.href,
        date: new Date(),
        changes,
        additions,
        notes: collectNotes(byElement),
        drawings: [...svg.querySelectorAll('.shape')].filter((shape) => !onOtherScreen(shape)).length,
        css: cssText(changes),
    };
}

export function isEmpty(report) {
    return !report.changes.length && !report.additions.length && !report.notes.length && !report.drawings;
}

/**
 * Markdown: reads fine as plain text, and renders in GitHub, Jira, Linear, Notion, Slack.
 */
export function toMarkdown(report) {
    const out = [`**${report.title}**`, `${report.url}`, `Page Sketch · ${formatDate(report.date)}`, ''];

    if (report.changes.length) {
        out.push('**Changes**');

        for (const change of report.changes) {
            out.push(`${change.number}. **${change.name}** \`${change.selector}\``);

            if (change.source) {
                out.push(`   - source: ${change.source}`);
            }
            change.lines.forEach((line) => out.push(`   - ${line}`));

            for (const size of change.sizes) {
                out.push(`   - ${sizeHeading(size.width)}:`);
                size.lines.forEach((line) => out.push(`     - ${line}`));
            }
        }

        out.push('');
    }

    if (report.additions.length) {
        out.push('**Added**');

        for (const addition of report.additions) {
            out.push(`- ${addition.summary}`, '', '```html', addition.html, '```');
        }

        out.push('');
    }

    if (report.notes.length) {
        out.push('**Notes**');
        report.notes.forEach((note) => out.push(`- "${note.text}"${note.target ? ` → ${note.target}` : ''}`));
        out.push('');
    }

    if (report.css) {
        out.push('**CSS**', '```css', report.css, '```');
    }

    if (isEmpty(report)) {
        out.push('No changes yet.');
    }

    return out.join('\n').trim();
}

function stateCssOf(override) {
    return stateChanges(override).map(([item, styles]) => ({
        pseudo: item.pseudo,
        lines: Object.entries(styles).map(([property, value]) => `${property}: ${value};`),
    }));
}

/**
 * Only what was changed at one screen width, shaped like an override, so it reads
 * and writes as CSS the same way. "From" values are the ones seen at that width.
 */
function atLook(override, width) {
    const at = override.at[width];

    return {
        ...override,
        translate: at.translate ?? null,
        width: at.width ?? null,
        height: at.height ?? null,
        hidden: at.hidden ?? false,
        styles: at.styles ?? {},
        originalStyles: { ...override.originalStyles, ...at.originalStyles },
        states: at.states ?? {},
        originalStates: {},
        text: null,
        cuts: [],
        image: null,
    };
}

/**
 * A reorder: "moved before "Plan B" card", then any other change it has.
 */
function movedLines(look, move) {
    const anchor = move.anchorId ? document.querySelector(`[${ID_ATTRIBUTE}="${move.anchorId}"]`) : null;
    const where = anchor ? nameOf(anchor) : `\`${move.anchorPath}\``;

    return [`moved ${move.position} ${where}${move.onlyAt ? ` on ${screensUpTo(move.onlyAt)}` : ''}`, ...changeLines(look)];
}

/**
 * A moved element whose copy has no look of its own: nothing changed but the place.
 */
function blankLook(override) {
    return { ...override, hidden: false, translate: null, width: null, height: null, styles: {}, states: {}, cuts: [], image: null, text: null };
}

/**
 * Plain words per change: "moved 40px right, 10px down", "font-size: 14px → 18px".
 */
function changeLines(override) {
    const lines = [];
    const initial = override.initial;

    if (override.hidden) {
        lines.push('hidden (removed from the layout)');
    }

    if (override.image) {
        lines.push(`image replaced with "${override.image.name}"${override.image.kind === 'img' ? ' (same box, cropped to fill)' : ' (background)'}`);
    }

    if (override.translate) {
        const dx = Math.round(override.translate.x - initial.translate.x);
        const dy = Math.round(override.translate.y - initial.translate.y);
        const parts = [];

        if (dx) {
            parts.push(`${Math.abs(dx)}px ${dx > 0 ? 'right' : 'left'}`);
        }

        if (dy) {
            parts.push(`${Math.abs(dy)}px ${dy > 0 ? 'down' : 'up'}`);
        }

        if (parts.length) {
            lines.push(`moved ${parts.join(', ')}`);
        }
    }

    const panelSize = (side) => override.styles[side] !== undefined;

    if (override.width !== null && !panelSize('width')) {
        lines.push(`width: ${initial.width}px → ${Math.round(override.width)}px`);
    }

    if (override.height !== null && !panelSize('height')) {
        lines.push(`height: ${initial.height}px → ${Math.round(override.height)}px`);
    }

    for (const [property, value] of Object.entries(override.styles)) {
        const before = override.originalStyles[property];

        lines.push(before !== undefined && before !== '' ? `${property}: ${tidy(before)} → ${tidy(value)}` : `${property}: ${tidy(value)}`);
    }

    for (const [item, styles] of stateChanges(override)) {
        const originals = override.originalStates?.[item.id] ?? {};

        for (const [property, value] of Object.entries(styles)) {
            const before = originals[property];

            lines.push(`${item.words}, ${before !== undefined && before !== '' ? `${property}: ${tidy(before)} → ${tidy(value)}` : `${property}: ${tidy(value)}`}`);
        }
    }

    if (override.text !== null && override.text !== override.originalText) {
        lines.push(`text: "${override.originalText ?? ''}" → "${override.text}"`);
    }

    if (override.cuts.length) {
        lines.push(`${override.cuts.length === 1 ? 'a part' : `${override.cuts.length} parts`} cut away (see the picture)`);
    }

    return lines;
}

/**
 * Real CSS for the change; moves are given as `translate`, which the developer may
 * turn into margins or a different layout.
 */
function cssDeclarations(override) {
    const declarations = [];

    if (override.hidden) {
        declarations.push('display: none;');
    }

    if (override.width !== null && override.styles.width === undefined) {
        declarations.push(`width: ${Math.round(override.width)}px;`);
    }

    if (override.height !== null && override.styles.height === undefined) {
        declarations.push(`height: ${Math.round(override.height)}px;`);
    }

    if (override.translate) {
        declarations.push(`translate: ${Math.round(override.translate.x)}px ${Math.round(override.translate.y)}px;`);
    }

    for (const [property, value] of Object.entries(override.styles)) {
        declarations.push(`${property}: ${value};`);
    }

    return declarations;
}

/**
 * "On screens 390px and narrower", for a change made at that width.
 */
export function sizeHeading(width) {
    return `On screens ${width}px and narrower`;
}

function screensUpTo(width) {
    return `screens ${width}px and narrower`;
}

/**
 * A change's rules (its own, then one per state) as CSS lines.
 */
export function ruleLines(selector, css, stateCss, indent = '') {
    const block = (name, lines) => (lines.length ? [`${indent}${name} {`, ...lines.map((line) => `${indent}    ${line}`), `${indent}}`] : []);

    // Each state as its own rule: ".link:hover, .link:focus" works in any stylesheet.
    return [...block(selector, css), ...stateCss.flatMap((state) => block(`${selector}${state.pseudo}`, state.lines))];
}

/**
 * The change's CSS for each width it was changed at, as `@media` blocks.
 */
export function mediaLines(change, cssFor = (size) => size.css) {
    return change.sizes.flatMap((size) => {
        const inner = ruleLines(change.selector, cssFor(size), size.stateCss, '    ');

        return inner.length ? [`@media (max-width: ${size.width}px) {`, ...inner, '}'] : [];
    });
}

function cssText(changes) {
    return changes
        .map((change) => [...ruleLines(change.selector, change.css, change.stateCss), ...mediaLines(change)])
        .map((lines, index) => (lines.length ? [`/* ${changes[index].number}. ${safeComment(changes[index].name)} */`, ...lines].join('\n') : ''))
        .filter(Boolean)
        .join('\n\n');
}

function additionOf(item, byElement, changes) {
    const where = item.position === 'float' ? 'floating on the page' : `${item.position} ${anchorName(item, byElement, changes)}`;
    const html = item.element.outerHTML
        .replace(/\s(data-page-sketch|data-ps-[\w-]+)(="[^"]*")?/g, '')
        .replace(/(="data:[^"]{0,40})[^"]*"/g, '$1…"');

    // Sized like its neighbours in a flex row (see fitIntoRow in insert.js).
    const flex = overrides.get(item.element.getAttribute(ID_ATTRIBUTE))?.styles.flex;

    return {
        key: item.key,
        onlyAt: item.onlyAt ?? null,
        summary: `${nameOf(item.element)}, ${where}${flex ? `, sized like its neighbours (flex: ${flex})` : ''}${item.onlyAt ? `, only on ${screensUpTo(item.onlyAt)}` : ''}`,
        element: item.element,
        html: html.length > 3000 ? `${html.slice(0, 3000)}…` : html,
    };
}

/**
 * The element an addition sits next to, by name (and change number if it changed too).
 */
function anchorName(item, byElement, changes) {
    const anchor = item.anchorId ? document.querySelector(`[${ID_ATTRIBUTE}="${item.anchorId}"]`) : null;

    if (!anchor) {
        return `\`${item.anchorPath}\``;
    }

    const change = byElement.get(anchor) ?? changes.find((entry) => entry.element === anchor);

    return change ? `${change.name} (change ${change.number})` : nameOf(anchor);
}

/**
 * Notes and drawing texts, with what they point at: a note's dot, an arrow's
 * head, or the middle of a rectangle or circle.
 */
function collectNotes(byElement) {
    const found = [];

    // Only this screen's notes: the share file shows this screen.
    for (const note of root.querySelectorAll('.note:not(.other-screen)')) {
        const text = note.querySelector('.note-text')?.textContent.trim() ?? '';

        if (text && text !== NOTE_PLACEHOLDER) {
            found.push({ text, point: noteAnchor(note) });
        }
    }

    for (const element of root.querySelectorAll('.label:not(.other-screen)')) {
        const text = element.querySelector('.label-text')?.textContent.trim() ?? '';
        const item = labels.get(element);

        if (text) {
            found.push({ text, point: item?.shape ? shapePoint(item.shape) : null });
        }
    }

    return found.map(({ text, point }) => {
        const target = point ? elementAt(point.x, point.y) : null;
        const change = target ? byElement.get(target) ?? [...byElement].find(([element]) => element.contains(target))?.[1] : null;

        const source = change ? '' : sourceText(sourceOf(target));

        return {
            text,
            point,
            target: change ? `${change.name} (change ${change.number})` : target ? nameOf(target) + (source ? `, ${source}` : '') : null,
        };
    });
}

/**
 * Where a note points: the dot at the end of its leader line.
 */
function noteAnchor(note) {
    for (const leader of svg.querySelectorAll('.leader')) {
        const dot = leader.querySelector('circle');
        const line = leader.querySelector('line');

        if (!dot || !line) {
            continue;
        }

        // The leader line ends on the note's box; match it to this note.
        const x2 = Number(line.getAttribute('x2'));
        const y2 = Number(line.getAttribute('y2'));
        const left = note.offsetLeft;
        const top = note.offsetTop;

        if (x2 >= left - 1 && x2 <= left + note.offsetWidth + 1 && y2 >= top - 1 && y2 <= top + note.offsetHeight + 1) {
            return { x: Number(dot.getAttribute('cx')), y: Number(dot.getAttribute('cy')) };
        }
    }

    return null;
}

export function shapePoint(shape) {
    const number = (name) => Number(shape.getAttribute(name));

    if (shape.tagName === 'line') {
        return { x: number('x2'), y: number('y2') };
    }

    if (shape.tagName === 'rect') {
        return { x: number('x') + number('width') / 2, y: number('y') + number('height') / 2 };
    }

    if (shape.tagName === 'ellipse') {
        return { x: number('cx'), y: number('cy') };
    }

    // Freehand: the middle of its points.
    const points = (shape.getAttribute('points') ?? '').trim().split(/[\s,]+/).map(Number);

    if (points.length >= 2) {
        const xs = points.filter((_, index) => index % 2 === 0);
        const ys = points.filter((_, index) => index % 2 === 1);

        return {
            x: (Math.min(...xs) + Math.max(...xs)) / 2,
            y: (Math.min(...ys) + Math.max(...ys)) / 2,
        };
    }

    return null;
}

/**
 * The component at a page point (page coordinates, so it works off-screen too):
 * the smallest visible element containing the point, then its component.
 * With `exact`, the smallest element itself.
 */
export function elementAt(x, y, exact = false) {
    let best = null;
    let bestArea = Infinity;

    for (const element of document.body.querySelectorAll('*')) {
        if (element === uiHost || element === layerHost || element.closest('page-sketch')) {
            continue;
        }

        const rect = element.getBoundingClientRect();
        const left = rect.left + scrollX;
        const top = rect.top + scrollY;

        if (!rect.width || !rect.height || x < left || x > left + rect.width || y < top || y > top + rect.height) {
            continue;
        }

        const area = rect.width * rect.height;

        // On a tie the inner element wins (it comes later): it changes least when its neighbours do.
        if (area <= bestArea) {
            best = element;
            bestArea = area;
        }
    }

    if (exact) {
        return best;
    }

    const picked = best ? pickable(best) : null;

    return picked ? componentOf(picked) : null;
}

/**
 * A readable name: its text if short ("Sign up" button), else tag and first class.
 */
export function nameOf(element, originalText = null) {
    const kind = {
        a: 'link',
        button: 'button',
        img: 'image',
        input: 'field',
        h1: 'heading',
        h2: 'heading',
        h3: 'heading',
        h4: 'heading',
        p: 'paragraph',
        li: 'list item',
        nav: 'navigation',
        header: 'header',
        footer: 'footer',
        section: 'section',
        strong: 'text',
        b: 'text',
        span: 'text',
        label: 'label',
    }[element.localName];
    const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/)[0] : '';
    // innerText keeps the spaces between pieces ("Trusted 4 to do", not "Trusted4 to do").
    const text = (originalText ?? element.innerText ?? element.textContent).trim().replace(/\s+/g, ' ');
    const heading = originalText === null ? element.querySelector('h1, h2, h3, h4, h5, h6') : null;
    const headingText = (heading?.innerText ?? '').trim().replace(/\s+/g, ' ');
    const label = headingText.length > 1 && headingText.length <= 40 ? `"${headingText}"` : text ? `"${shorten(text, 36)}"` : '';
    const what = kind ?? (className ? `${className.replace(/[-_]+/g, ' ')}` : element.localName);

    return label ? `${label} ${what}` : what;
}

/**
 * A selector a developer can search for: ids and class names first, with a
 * position (:nth-child) only where siblings look the same, and only as many
 * parent steps as needed to be unique on the page.
 */
export function selectorFor(element) {
    const steps = [];

    for (let node = element; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        steps.unshift(stepFor(node));

        const candidate = steps.join(' > ');

        if (unique(candidate)) {
            return candidate;
        }

        // An id is as specific as it gets; going higher will not help.
        if (node.id && steps[0].startsWith('#')) {
            break;
        }
    }

    return cssPath(element);
}

/**
 * One step: the id, or tag + classes, plus :nth-child when a sibling matches too.
 */
function stepFor(node) {
    const simple = simpleSelector(node);

    if (simple.startsWith('#') || !node.parentElement) {
        return simple;
    }

    // Count only what is on the real page: elements the tool added are not there.
    const siblings = [...node.parentElement.children].filter((sibling) => !sibling.hasAttribute(ADDED_ATTRIBUTE));
    const twins = siblings.filter((sibling) => sibling.matches(simple));

    return twins.length > 1 ? `${simple}:nth-child(${siblings.indexOf(node) + 1})` : simple;
}

function simpleSelector(element) {
    if (element.id && /^[A-Za-z][\w-]*$/.test(element.id)) {
        return `#${element.id}`;
    }

    const classes = [...element.classList].filter((name) => /^[A-Za-z_-][\w-]*$/.test(name)).slice(0, 3);

    return `${element.localName}${classes.map((name) => `.${name}`).join('')}`;
}

/**
 * Whether the selector picks one element on the real page, that is, the page
 * without the elements the tool added (they would shift :nth-child counts).
 */
function unique(selector) {
    try {
        return realPage().querySelectorAll(selector).length === 1;
    } catch {
        return false;
    }
}

let realPageCopy = null;

/**
 * A copy of the body without added elements, made once per report.
 */
function realPage() {
    if (!document.querySelector(`[${ADDED_ATTRIBUTE}]`)) {
        return document;
    }

    if (!realPageCopy) {
        realPageCopy = document.body.cloneNode(true);
        realPageCopy.querySelectorAll(`[${ADDED_ATTRIBUTE}]`).forEach((node) => node.remove());
        queueMicrotask(() => (realPageCopy = null));
    }

    return realPageCopy;
}

/**
 * Colours as hex (rgb(238, 242, 255) → #eef2ff) so both sides of "from → to" read alike.
 */
function tidy(value) {
    return value.replace(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+(1|1\.0+))?\s*\)/g, (match, r, g, b) =>
        `#${[r, g, b].map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`,
    );
}

function shorten(text, length) {
    return text.length <= length ? text : `${text.slice(0, length).replace(/\s+\S*$/, '')}…`;
}

function formatDate(date) {
    return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function safeComment(text) {
    return text.replace(/\*\//g, '* /');
}
