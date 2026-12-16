/**
 * Styles panel: the selected element's current styles, editable, plus every
 * change on the page as CSS to copy. Lives in the toolbar's shadow root.
 */
import { ELEMENT_STATES, LENGTH_PROPERTIES, STYLE_GROUPS } from '../config.js';
import { state } from '../state.js';
import { record } from '../core/history.js';
import { insertions } from '../page/insert.js';
import { clearForcedState, forceState } from '../page/force-state.js';
import { findTarget, isActive, overrideFor, overrides, snapshot, stateChanges, writeOverrides } from '../page/overrides.js';
import { PANEL_STYLES } from './styles-panel-styles.js';
import { buildReport } from '../share/report.js';
import { copyText } from '../util/dom.js';
import { contrastOf, gradientTextColors } from '../util/contrast.js';
import { measureOnScreen, measuredContrast } from '../page/measure-contrast.js';
import { canCapture } from '../export/png.js';
import { collectPalette } from '../page/palette.js';
import { icon, showToast, stylesButton, ui } from './toolbar.js';

/**
 * Rows shown at once in "All properties"; typing in the search narrows the list.
 */
const MAX_ALL_ROWS = 120;

let panel;
let body;
let targetLabel;
let allSection;
let allSearch;
let allList;
let changesList;

let contrastLine;
let paletteSection;
let stateBar;
let stateNote;

let shownFor = null;
let dirty = true;
let edit = null;

/**
 * The state the panel shows and changes ('normal', 'hover', ...; see ELEMENT_STATES).
 */
let pickedState = 'normal';

/**
 * Builds the (hidden) panel; called once by main.js after the toolbar.
 */
export function createStylesPanel() {
    const style = document.createElement('style');

    style.textContent = PANEL_STYLES;
    panel = document.createElement('div');
    panel.className = 'panel';
    panel.hidden = true;
    panel.innerHTML = `
        <header>
            <span class="grip">Styles</span>
            <button class="close" title="Close (S)">${icon('close')}</button>
        </header>
        <div class="target"></div>
        <div class="states" role="group" aria-label="State">
            ${ELEMENT_STATES.map((item) => `<button data-state="${item.id}">${item.label}</button>`).join('')}
        </div>
        <p class="state-note" hidden></p>
        <div class="body"></div>
        <details class="all">
            <summary>All properties</summary>
            <input class="search" type="search" placeholder="Filter, or type a property to add" spellcheck="false">
            <div class="list"></div>
        </details>
        <section class="changes">
            <h3>Changes on this page <button class="copy" title="Copy every change as CSS">Copy CSS</button></h3>
            <div class="change-list"></div>
        </section>`;
    ui.append(style, panel);

    body = panel.querySelector('.body');
    targetLabel = panel.querySelector('.target');
    allSection = panel.querySelector('.all');
    allSearch = panel.querySelector('.search');
    allList = panel.querySelector('.list');
    changesList = panel.querySelector('.change-list');
    stateBar = panel.querySelector('.states');
    stateNote = panel.querySelector('.state-note');

    for (const button of stateBar.querySelectorAll('button')) {
        button.addEventListener('click', () => pickState(button.dataset.state));
    }

    showPickedState();

    for (const group of STYLE_GROUPS) {
        const section = document.createElement('section');

        section.innerHTML = `<h3>${group.title}</h3>`;

        for (const entry of group.properties) {
            const [property, kind] = Array.isArray(entry) ? entry : [entry, 'text'];

            section.append(createRow(property, kind));

            // Contrast sits right under the text colour: change either colour and see it move.
            if (property === 'color') {
                contrastLine = document.createElement('div');
                contrastLine.className = 'contrast';
                section.append(contrastLine);
            }
        }

        body.append(section);
    }

    paletteSection = document.createElement('section');
    paletteSection.className = 'palette';
    paletteSection.innerHTML = `
        <h3>Page palette
            <select class="palette-target" title="What a colour click sets">
                <option value="color">text colour</option>
                <option value="background-color">background</option>
                <option value="border-color">border colour</option>
            </select>
        </h3>
        <div class="swatches"></div>
        <div class="fonts"></div>`;
    body.append(paletteSection);

    panel.querySelector('.close').addEventListener('click', toggleStylesPanel);
    panel.querySelector('.copy').addEventListener('click', copyCss);
    allSection.addEventListener('toggle', () => (dirty = true));
    allSearch.addEventListener('input', renderAllProperties);
    makePanelDraggable(panel.querySelector('header'));
}

/**
 * Where the panel's open/closed choice is kept, for every page.
 */
const PANEL_KEY = 'ui:styles-panel-open';

/**
 * Opens the panel when it was open last time (the choice holds across pages and reloads).
 */
export async function restoreStylesPanel() {
    try {
        const open = (await chrome.storage.local.get(PANEL_KEY))[PANEL_KEY];

        if (open && panel.hidden) {
            toggleStylesPanel({ remember: false });
        }
    } catch {
        // No extension storage (a test page): the panel starts closed.
    }
}

/**
 * Closes the panel if it is open, without remembering that (leaving the screen sizes frame).
 */
export function closeStylesPanel() {
    if (panel && !panel.hidden) {
        toggleStylesPanel({ remember: false });
    }
}

export function toggleStylesPanel({ remember = true } = {}) {
    commitEdit();
    panel.hidden = !panel.hidden;
    stylesButton.classList.toggle('on', !panel.hidden);

    if (remember) {
        try {
            chrome.storage.local.set({ [PANEL_KEY]: !panel.hidden }).catch(() => {});
        } catch {
            // No extension storage: nothing to remember it in.
        }
    }

    // A closed panel leaves the page in its normal state.
    if (panel.hidden) {
        pickedState = 'normal';
        clearForcedState();
        showPickedState();
    } else {
        // Measured once per opening: the page's colours rarely change while the panel is open.
        renderPalette();
    }

    dirty = true;
}

/**
 * The page's colour variables first (a click writes var(--name)), then its
 * most used colours, then its fonts. Each click is one undo step.
 */
function renderPalette() {
    const { tokens, colors, fonts } = collectPalette();
    const swatches = paletteSection.querySelector('.swatches');
    const fontList = paletteSection.querySelector('.fonts');
    const target = () => paletteSection.querySelector('.palette-target').value;
    const swatch = (fill, value, title) => {
        const button = document.createElement('button');

        button.className = 'swatch-pick';
        button.style.background = fill;
        button.title = title;
        button.addEventListener('click', () => setStyle(target(), value));

        return button;
    };

    swatches.replaceChildren(
        ...tokens.map((token) => swatch(token.value, `var(${token.name})`, `${token.name}: ${token.hex}`)),
        ...colors.map((color) => swatch(color.value, color.value, `${color.value} · used ${color.count}×`)),
    );
    fontList.replaceChildren(
        ...fonts.map((font) => {
            const button = document.createElement('button');

            button.className = 'font-pick';
            button.textContent = font.name;
            button.style.fontFamily = font.stack;
            button.title = `${font.stack} · used ${font.count}×`;
            button.addEventListener('click', () => setStyle('font-family', font.stack));

            return button;
        }),
    );
    paletteSection.hidden = !tokens.length && !colors.length && !fonts.length;
}

/**
 * Sets one property on the selection as if typed into its row (undo, notes and CSS included).
 */
function setStyle(property, value) {
    const row = body.querySelector(`.row[data-property="${property}"]`);

    if (!row || !shownFor) {
        return;
    }

    beginEdit(property);
    row.querySelector('.value').value = value;
    applyValue(row, value);
    commitEdit();
}

/**
 * Shows and edits one state of the selected element: the page shows that look
 * (forced, as in DevTools) and changes apply only in that state.
 */
function pickState(stateId) {
    commitEdit();
    pickedState = stateId;
    forceState(shownFor, pickedState);
    showPickedState();
    dirty = true;
}

function showPickedState() {
    const item = ELEMENT_STATES.find((entry) => entry.id === pickedState);

    for (const button of stateBar.querySelectorAll('button')) {
        button.classList.toggle('on', button.dataset.state === pickedState);
    }

    stateNote.hidden = pickedState === 'normal';
    stateNote.textContent = `Changes apply ${item.words} only`;
}

export function stylesPanelOpen() {
    return Boolean(panel) && !panel.hidden;
}

/**
 * Marks the panel out of date; it redraws on the next frame.
 */
export function refreshStylesPanel() {
    dirty = true;
}

/**
 * Called every frame by the outline painter; redraws only when needed.
 */
export function syncStylesPanel() {
    if (!stylesPanelOpen()) {
        return;
    }

    const element = state.selected?.isConnected ? state.selected : null;

    if (element !== shownFor) {
        // Switching elements ends an edit in progress on the old one.
        commitEdit();
        shownFor = element;
        forceState(element, pickedState);
        dirty = true;
    }

    if (!dirty) {
        return;
    }

    dirty = false;
    render(element);
}

function render(element) {
    panel.classList.toggle('empty', !element);
    targetLabel.textContent = element ? labelOf(element) : 'Select an element to see and change its styles';

    markStatesWithChanges(element);

    if (element) {
        const computed = getComputedStyle(element);
        const authored = authoredStyles(element);

        for (const row of panel.querySelectorAll('.body .row')) {
            fillRow(row, computed, authored);
        }

        showContrast(element);

        if (allSection.open) {
            renderAllProperties();
        }
    }

    renderChanges();
}

/**
 * "Aa 4.8:1 · AA ✓ · AAA ✗": the text colour against what is really behind it (WCAG 2).
 * Over a photo or gradient, colours cannot tell: then it offers to measure from the screen.
 */
function showContrast(element) {
    const result = contrastOf(element);
    const measured = result.overImage ? measuredContrast(element) : null;
    const shown = measured ?? result;
    const minimums = shown.large ? 'AA 3:1, AAA 4.5:1 (large text)' : 'AA 4.5:1, AAA 7:1';
    const mark = (pass, level) => `<span class="${pass ? 'pass' : 'fail'}">${level} ${pass ? '✓' : '✗'}</span>`;
    const ratioText = (ratio) => `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`;

    if (result.overImage && !measured) {
        contrastLine.innerHTML = `
            <span class="label">contrast</span>
            <span class="sample image">Aa</span>
            ${canCapture() ? '<button class="measure">Measure on screen</button>' : '<span class="note">over an image</span>'}`;
        contrastLine.querySelector('.sample').style.color = result.text;
        paintGradient(contrastLine.querySelector('.sample'), result.gradient);
        contrastLine.title = 'A photo, video or gradient is behind the text, so its colours alone cannot tell the contrast.'
            + (canCapture() ? ' Measure takes one screenshot with the text hidden and checks the pixels behind it.' : '');
        contrastLine.querySelector('.measure')?.addEventListener('click', () => {
            measureOnScreen(element)
                .then(() => refreshStylesPanel())
                .catch((error) => showToast(`Could not measure: ${error.message}`));
        });
        return;
    }

    contrastLine.innerHTML = `
        <span class="label">contrast</span>
        <span class="sample">Aa</span>
        <b>${measured ? '≈' : ''}${ratioText(shown.ratio)}</b>
        ${mark(shown.aa, 'AA')}
        ${mark(shown.aaa, 'AAA')}`;
    contrastLine.querySelector('.sample').style.cssText = measured
        ? `color: ${result.text}`
        : `color: ${result.text}; background: ${result.background}`;
    paintGradient(contrastLine.querySelector('.sample'), result.gradient);

    contrastLine.querySelector('.sample').classList.toggle('image', Boolean(measured));
    contrastLine.title = (measured
        ? `Measured on screen: 90% of the background behind the text gives at least ${ratioText(measured.ratio)} (from ${ratioText(measured.worst)} to ${ratioText(measured.best)}). WCAG minimums: ${minimums}.`
        : `Text against what is behind it. WCAG minimums: ${minimums}.`)
        + (result.gradient ? ' Gradient text: its weakest colour counts.' : '');
}

/**
 * Gradient text: the sample is painted like the page paints it, the gradient through the letters.
 */
function paintGradient(sample, gradient) {
    if (!gradient) {
        return;
    }

    sample.style.backgroundImage = `linear-gradient(90deg, ${gradient.join(', ')})`;
    sample.style.backgroundClip = 'text';
    sample.style.webkitBackgroundClip = 'text';
    sample.style.color = 'transparent';
}

/**
 * A dot on each state button whose state has changes on this element.
 */
function markStatesWithChanges(element) {
    const id = element?.getAttribute('data-page-sketch');
    const override = id ? overrides.get(id) : null;
    const changed = new Set(override ? stateChanges(override).map(([item]) => item.id) : []);

    if (override && isActive(override) && Object.keys(authoredFor(override, 'normal')).length) {
        changed.add('normal');
    }

    for (const button of stateBar.querySelectorAll('button')) {
        button.classList.toggle('has', changed.has(button.dataset.state));
    }
}

/**
 * One editable line: property name (drag it to scrub numbers), value, reset.
 */
function createRow(property, kind) {
    const row = document.createElement('div');
    const options = Array.isArray(kind) ? kind : null;

    row.className = 'row';
    row.dataset.property = property;
    row.innerHTML = `
        <span class="name" title="${property}">${property}</span>
        <span class="field">
            ${kind === 'color' ? `${hasEyeDropper() ? `<button class="pick" title="Pick a colour from the page">${icon('eyedropper')}</button>` : ''}<input class="color" type="color" tabindex="-1">` : ''}
            <input class="value" spellcheck="false" ${options ? `list="ps-${property}"` : ''}>
            ${options ? `<datalist id="ps-${property}">${options.map((option) => `<option value="${option}">`).join('')}</datalist>` : ''}
        </span>
        <button class="reset" title="Undo this change">×</button>`;

    const input = row.querySelector('.value');
    const color = row.querySelector('.color');

    input.addEventListener('focus', () => beginEdit(property));
    input.addEventListener('input', () => applyValue(row, input.value));
    input.addEventListener('blur', commitEdit);
    // Keys reach our fields through keyboard.js, which stops them at the window.
    input.onPageSketchKey = (event) => onValueKey(event, row, input);

    color?.addEventListener('pointerdown', () => beginEdit(property));
    color?.addEventListener('input', () => {
        input.value = color.value;
        applyValue(row, color.value);
    });
    color?.addEventListener('change', commitEdit);

    row.querySelector('.pick')?.addEventListener('click', () => pickColor(row, input));

    row.querySelector('.reset').addEventListener('click', () => {
        beginEdit(property);
        applyValue(row, '');
        commitEdit();
    });
    makeScrubbable(row.querySelector('.name'), row, input);

    return row;
}

function fillRow(row, computed, authored) {
    const property = row.dataset.property;
    const input = row.querySelector('.value');
    const color = row.querySelector('.color');
    const changed = property in authored;
    // Gradient text: its colour is see-through, the letters show the gradient.
    const gradient = property === 'color' && !changed && shownFor ? gradientTextColors(shownFor) : null;
    const value = changed ? authored[property] : gradient ? `gradient: ${gradient.join(' → ')}` : computed.getPropertyValue(property);

    row.classList.toggle('changed', changed);

    // Never overwrite what the user is typing or picking. Only these two fields:
    // the eyedropper button keeps focus after a pick, and its row must still update.
    const busy = ui.activeElement === input || (color && ui.activeElement === color);

    if (color && ui.activeElement !== color) {
        // What was set, when something was: the page may still be animating to it.
        color.value = toHex(changed ? resolveColor(authored[property]) : gradient?.[0] ?? computed.getPropertyValue(property));
    }

    if (busy) {
        return;
    }

    input.value = value;
    input.classList.remove('invalid');
}

/**
 * "All properties": every computed style, filtered by the search box. A name
 * that is not in the list but is valid CSS (a shorthand, a --variable) gets a
 * row too, so any property can be added.
 */
function renderAllProperties() {
    const element = shownFor;

    allList.replaceChildren();

    if (!element) {
        return;
    }

    const computed = getComputedStyle(element);
    const authored = authoredStyles(element);
    const query = allSearch.value.trim().toLowerCase();
    const names = [...new Set([...Object.keys(authored), ...Array.from(computed)])].sort();
    const matches = names.filter((name) => name.includes(query));

    if (query && !matches.includes(query) && isPropertyName(query)) {
        matches.unshift(query);
    }

    for (const name of matches.slice(0, MAX_ALL_ROWS)) {
        const row = createRow(name, 'text');

        allList.append(row);
        fillRow(row, computed, authored);
    }

    if (matches.length > MAX_ALL_ROWS) {
        allList.append(Object.assign(document.createElement('p'), {
            className: 'more',
            textContent: `${matches.length - MAX_ALL_ROWS} more: type to filter`,
        }));
    }
}

/**
 * Every element we changed, with its changes in plain CSS. Click one to select it.
 */
function renderChanges() {
    const blocks = changeBlocks();

    changesList.replaceChildren();

    if (!blocks.length) {
        changesList.append(Object.assign(document.createElement('p'), { className: 'more', textContent: 'No changes yet' }));
        return;
    }

    for (const block of blocks) {
        const item = document.createElement('button');

        item.className = 'change';
        item.innerHTML = '<span class="who"></span><code></code>';
        item.querySelector('.who').textContent = block.label;
        item.querySelector('code').textContent = block.lines.join('\n');
        item.disabled = !block.element?.isConnected;
        item.addEventListener('click', () => {
            state.selected = block.element;
            block.element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        changesList.append(item);
    }
}

/**
 * One block per changed or added element: a label, its selector and CSS lines.
 */
function changeBlocks() {
    const blocks = [];

    for (const override of overrides.values()) {
        if (!isActive(override)) {
            continue;
        }

        const element = findTarget(override);
        const added = insertions.some((item) => item.element === element && !item.removed);
        const lines = [];

        if (override.hidden) {
            lines.push('display: none;');
        }

        if (override.width !== null) {
            lines.push(`width: ${Math.round(override.width)}px;`);
        }

        if (override.height !== null) {
            lines.push(`height: ${Math.round(override.height)}px;`);
        }

        if (override.translate) {
            lines.push(`translate: ${Math.round(override.translate.x)}px ${Math.round(override.translate.y)}px;`);
        }

        for (const [property, value] of Object.entries(override.styles)) {
            lines.push(`${property}: ${value};`);
        }

        for (const [item, styles] of stateChanges(override)) {
            lines.push(`&${item.pseudo} {`, ...Object.entries(styles).map(([property, value]) => `    ${property}: ${value};`), '}');
        }

        if (override.cuts.length) {
            lines.push(`/* ${override.cuts.length} part(s) cut away: preview only */`);
        }

        if (override.text !== null) {
            lines.push(`/* text: "${override.text.replace(/\*\//g, '* /')}" */`);
        }

        if (!added) {
            blocks.push({ label: override.description, selector: override.path, element, lines });
        }
    }

    for (const insertion of insertions) {
        if (insertion.removed) {
            continue;
        }

        const where = insertion.position === 'float' ? 'floating on the page' : `${insertion.position} ${insertion.anchorPath}`;
        const html = insertion.element.outerHTML
            .replace(/\s(data-page-sketch|data-ps-[\w-]+)(="[^"]*")?/g, '')
            // A pasted image's data: URL is thousands of characters; keep only its start.
            .replace(/(="data:[^"]{0,40})[^"]*"/g, '$1…"')
            .replace(/\*\//g, '* /');

        blocks.push({
            label: `Added: ${insertion.element.localName} (${where})`,
            selector: null,
            element: insertion.element,
            lines: [`/* added ${where}:\n${html.slice(0, 2000)}\n*/`],
        });
    }

    return blocks;
}

/**
 * The same CSS as in Copy notes and the share file.
 */
function copyCss() {
    const css = buildReport().css;

    if (!css) {
        showToast('No style changes to copy yet');
        return;
    }

    copyText(css).then(
        () => showToast('CSS copied'),
        () => showToast('Could not copy: the page blocks the clipboard'),
    );
}

/**
 * Whether the browser has an eyedropper (Chrome does, Firefox does not).
 * Without one, colour rows show no pick button at all.
 */
function hasEyeDropper() {
    return 'EyeDropper' in window;
}

/**
 * Eyedropper: picks any colour on screen (Chrome's built-in EyeDropper).
 */
async function pickColor(row, input) {
    const property = row.dataset.property;

    try {
        // @ts-ignore: EyeDropper is not in every TypeScript DOM library yet.
        const { sRGBHex } = await new window.EyeDropper().open();

        beginEdit(property);
        input.value = sRGBHex;
        applyValue(row, sRGBHex);
        commitEdit();
        showToast(`Picked ${sRGBHex}`);
    } catch (error) {
        // Esc closes the eyedropper without a colour (AbortError): nothing to say.
        if (error?.name !== 'AbortError') {
            showToast(`The eyedropper did not open: ${error?.message ?? error}`);
        }
    }
}

/**
 * Starts one undo step for a property of the shown element.
 */
function beginEdit(property) {
    const element = shownFor;

    if (!element || edit?.property === property) {
        return;
    }

    commitEdit();

    const override = overrideFor(element);

    edit = { property, override, before: snapshot(override) };
}

/**
 * Ends the edit: keeps it in the undo history if anything changed.
 */
function commitEdit() {
    if (!edit) {
        return;
    }

    const { override, before } = edit;

    edit = null;

    if (JSON.stringify(snapshot(override)) !== JSON.stringify(before)) {
        record();
    }
}

/**
 * Applies a typed value at once. Empty removes our change; invalid CSS is
 * marked red and not applied.
 */
function applyValue(row, raw) {
    const property = row.dataset.property;
    const input = row.querySelector('.value');

    if (!edit || edit.property !== property) {
        beginEdit(property);
    }

    if (!edit) {
        return;
    }

    const value = normalize(property, raw);
    const valid = value === '' || CSS.supports(property, value);

    input.classList.toggle('invalid', !valid);

    if (!valid) {
        return;
    }

    const override = edit.override;
    const normal = pickedState === 'normal';
    const styles = normal ? override.styles : (override.states[pickedState] ??= {});
    const originals = normal ? override.originalStyles : (override.originalStates[pickedState] ??= {});

    // Remember the page's own value the first time, for "from → to" in shared notes.
    // In a state, the element is forced into it, so this is the page's own look in that state.
    if (!(property in originals)) {
        originals[property] = getComputedStyle(shownFor).getPropertyValue(property);
    }

    if (value === '') {
        delete styles[property];
    } else {
        styles[property] = value;
    }

    if (!normal && !Object.keys(styles).length) {
        delete override.states[pickedState];
    }

    // Width/height from the resize handles count as this row's value; the row replaces or clears it.
    if (normal && (property === 'width' || property === 'height')) {
        override[property] = null;
    }

    writeOverrides();
}

/**
 * Enter commits; Arrow up/down step the number (Shift ×10, Alt ×0.1).
 */
function onValueKey(event, row, input) {
    if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
        return;
    }

    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
        return;
    }

    const stepped = stepNumber(input.value, (event.key === 'ArrowUp' ? 1 : -1) * stepSize(event));

    if (stepped !== null) {
        event.preventDefault();
        input.value = stepped;
        applyValue(row, stepped);
    }
}

/**
 * Drag a property name left/right to change its number.
 */
function makeScrubbable(handle, row, input) {
    handle.addEventListener('pointerdown', (event) => {
        if (stepNumber(input.value, 0) === null) {
            return;
        }

        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        beginEdit(row.dataset.property);

        const startX = event.clientX;
        const startValue = input.value;

        const move = (moveEvent) => {
            const delta = Math.round((moveEvent.clientX - startX) / 2) * stepSize(moveEvent);
            const value = stepNumber(startValue, delta);

            if (value !== null) {
                input.value = value;
                applyValue(row, value);
            }
        };

        const stop = () => {
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', stop);
            handle.removeEventListener('pointercancel', stop);
            commitEdit();
        };

        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
    });
}

function stepSize(event) {
    return event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
}

/**
 * Adds `delta` to the first number in `value`, keeping its unit and the rest
 * ("16px" → "17px", "0px 8px" → "1px 8px"). Null when there is no number.
 */
function stepNumber(value, delta) {
    const match = String(value).match(/-?\d*\.?\d+/);

    if (!match) {
        return null;
    }

    const next = Math.round((parseFloat(match[0]) + delta) * 100) / 100;

    return value.slice(0, match.index) + next + value.slice(match.index + match[0].length);
}

/**
 * A bare number on a length property means pixels.
 */
function normalize(property, raw) {
    const value = raw.trim().replace(/\s*!important\s*$/i, '').replace(/;+$/, '');

    if (LENGTH_PROPERTIES.has(property) && /^-?\d*\.?\d+$/.test(value) && value !== '0') {
        return `${value}px`;
    }

    return value;
}

/**
 * Our changes to the element in the picked state as CSS values, including a
 * size set by dragging (normal state only).
 */
function authoredStyles(element) {
    const id = element.getAttribute('data-page-sketch');
    const override = id ? overrides.get(id) : null;

    return override ? authoredFor(override, pickedState) : {};
}

function authoredFor(override, stateId) {
    if (stateId !== 'normal') {
        return { ...(override.states?.[stateId] ?? {}) };
    }

    const sizes = {};

    for (const side of ['width', 'height']) {
        if (override[side] !== null) {
            sizes[side] = `${Math.round(override[side])}px`;
        }
    }

    return { ...sizes, ...override.styles };
}

function isPropertyName(name) {
    return name.startsWith('--') ? /^--[\w-]+$/.test(name) : CSS.supports(name, 'initial');
}

function labelOf(element) {
    const rect = element.getBoundingClientRect();
    const id = element.id ? `#${element.id}` : '';
    const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/)[0] : '';

    return `${element.localName}${id}${className ? `.${className}` : ''}  ${Math.round(rect.width)}×${Math.round(rect.height)}`;
}

let colorProbe = null;

/**
 * Any CSS colour (#hex, a name, hsl(), a var()) as the browser's rgb(), read
 * from an element of ours that has no transitions. Unknown values give ''.
 */
function resolveColor(value) {
    colorProbe ??= ui.appendChild(Object.assign(document.createElement('span'), { hidden: true }));
    colorProbe.style.color = '';
    colorProbe.style.color = value;

    return colorProbe.style.color ? getComputedStyle(colorProbe).color : '';
}

/**
 * rgb()/rgba() from getComputedStyle to #rrggbb for the colour picker.
 */
function toHex(color) {
    const match = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);

    if (!match) {
        return '#000000';
    }

    return `#${match.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`;
}

function makePanelDraggable(header) {
    header.addEventListener('pointerdown', (event) => {
        if (event.target.closest('button')) {
            return;
        }

        event.preventDefault();
        header.setPointerCapture(event.pointerId);

        const rect = panel.getBoundingClientRect();
        const offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };

        const move = (moveEvent) => {
            const left = Math.min(Math.max(0, moveEvent.clientX - offset.x), innerWidth - 60);
            const top = Math.min(Math.max(0, moveEvent.clientY - offset.y), innerHeight - 40);

            Object.assign(panel.style, { left: `${left}px`, top: `${top}px`, right: 'auto' });
        };

        const stop = () => {
            header.removeEventListener('pointermove', move);
            header.removeEventListener('pointerup', stop);
        };

        header.addEventListener('pointermove', move);
        header.addEventListener('pointerup', stop);
    });
}
