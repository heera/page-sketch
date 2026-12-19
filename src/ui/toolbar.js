/**
 * The toolbar, its menus and toast, and the minimized bubble (fixed to the viewport).
 */
import { toggleRecording } from '../share/record.js';
import { toggleScreenSizes } from './screen-sizes.js';
import { platformKeys } from '../util/keys.js';
import { TOOLBAR_STYLES } from './toolbar-styles.js';
import { CUT_SHAPES, ICONS, INSERT_POSITIONS, INSERT_PRESETS, LINE_WIDTHS, MODES, Z_TOOLBAR } from '../config.js';
import { state } from '../state.js';
import { redo, undo } from '../core/history.js';
import { resetSketch, startFresh } from '../core/persist.js';
import { createHelp, describe } from './help.js';
import { deactivate, minimize, restoreFromMinimized, setMode } from '../core/lifecycle.js';
import { root } from '../draw/layer.js';
import { createKeepUi } from './keep-panel.js';
import { canCapture, exportPng } from '../export/png.js';
import { copyBeforeAfter } from '../share/before-after.js';
import { copyNotes } from '../share/notes.js';
import { copyAgentTask } from '../share/agent-task.js';
import { saveShareFile } from '../share/share-file.js';
import { freezeAfterCountdown, unfreeze } from '../page/freeze.js';
import { duplicateSelected, insertHtml } from '../page/insert.js';
import { resetSize, startResize } from '../page/resize.js';
import { makeHost } from '../util/dom.js';
import { toggleStylesPanel } from './styles-panel.js';
import { finishRestyle, restyleSelectedShape } from '../draw/shape-select.js';
import { toggleCompare } from '../page/compare.js';
import { STRESS_MODES, stressMode, toggleStress } from '../page/stress.js';

export let uiHost;
export let ui;
export let bar;
export let tools;
export let hoverBox;
export let selBox;
export let hint;
export let crumbs;
export let toast;
export let bubble;
export let modeButtons;
export let colorInput;
export let undoButton;
export let redoButton;
export let lineOptions;
export let freezeButton;
export let exportButton;
export let moreButton;
export let addButton;
export let stylesButton;
export let cutOptions;
export let compareButton;
export let guidesBox;

/**
 * Builds the toolbar and outlines; called once by main.js.
 */
export function createToolbar() {
    uiHost = makeHost('position:fixed;top:0;left:0;width:0;height:0;', Z_TOOLBAR);
    ui = uiHost.attachShadow({ mode: 'open' });

    ui.innerHTML = `
        <style>${TOOLBAR_STYLES}</style>
        <div class="box hover"></div>
        <div class="box sel">
            <span class="tag"></span>
            <span class="handle" data-dir="n" title="Drag to change height · double-click resets"></span>
            <span class="handle" data-dir="e" title="Drag to change width · double-click resets"></span>
            <span class="handle" data-dir="s" title="Drag to change height · double-click resets"></span>
            <span class="handle" data-dir="w" title="Drag to change width · double-click resets"></span>
            <span class="handle" data-dir="ne" title="Drag to resize · Shift keeps the shape · double-click resets"></span>
            <span class="handle" data-dir="se" title="Drag to resize · Shift keeps the shape · double-click resets"></span>
            <span class="handle" data-dir="sw" title="Drag to resize · Shift keeps the shape · double-click resets"></span>
            <span class="handle" data-dir="nw" title="Drag to resize · Shift keeps the shape · double-click resets"></span>
        </div>
        <div class="guides"></div>
        <div class="compare-badge"><b>Original page</b> · <span class="how"></span></div>
        <button class="bubble" title="Open Page Sketch · drag to move it out of the way">${icon('sketch')}<span class="dot"></span></button>
        <div class="bar">
            <div class="tools">
                <button class="grip" title="Drag to move the toolbar">${icon('grip')}</button>
            </div>
            <div class="status">
                <div class="crumbs"></div>
                <div class="notice" hidden><span class="notice-text"></span><button class="notice-action" hidden></button><button class="notice-close" title="Dismiss">×</button></div>
                <div class="hint"></div>
            </div>
            <div class="tool-pop" hidden>
                <div class="options cut-options" hidden></div>
                <div class="options line-options" hidden></div>
            </div>
            <div class="toast"></div>
            <div class="menu export-menu">
                <button class="share-file" data-capture>Save share file<small>One file anyone can open: before/after, numbered changes, notes, CSS</small></button>
                <button class="copy-notes">Copy notes<small>What changed, from → to, notes and CSS, as text for an issue or chat</small></button>
                <button class="copy-agent">Copy for AI agent<small>A task for Claude Code, Cursor or Copilot: what to change, where in the code, with the page's tokens</small></button>
                <button class="record">Record screen<small>A video of this tab (or your screen) with every edit, drawing and blur you make while it runs</small></button>
                <hr data-capture>
                <button class="copy-before-after" data-capture>Copy before/after picture<small>The original and your version of what is on screen, side by side</small></button>
                <button data-export="copy" data-capture>Copy picture of visible area</button>
                <button data-export="copy-element" data-capture>Copy picture of selected element</button>
                <hr data-capture>
                <button data-export="visible" data-capture>Save visible area as PNG</button>
                <button data-export="full" data-capture>Save full page as PNG</button>
                <button data-export="element" data-capture>Save selected element as PNG</button>
                <p class="tip" data-no-capture>Pictures and the share file need the extension: click its icon in Chrome's toolbar.</p>
            </div>
            <div class="menu add-menu">
                <div class="where"><span>Put it</span></div>
                <button class="duplicate">Duplicate selected<kbd>${platformKeys('⌘D')}</kbd></button>
                <hr>
                <div class="presets"></div>
                <hr>
                <textarea class="html" spellcheck="false" placeholder="Paste or type HTML, e.g. <button>Buy</button>"></textarea>
                <button class="add-html">Add this HTML</button>
                <p class="tip">Tip: paste or drop an image straight onto the page.</p>
            </div>
            <div class="menu more-menu">
                <button class="keep">Keep on this site…<small>Your changes stay every time you visit, even with Page Sketch closed</small></button>
                <hr>
                <button class="marks">Show drawings<span class="check">✓</span></button>
                <button class="auto">Ask for text after drawing<span class="check">✓</span></button>
                <hr>
                <p class="menu-title">Stress test <span>· the selection, or the whole page</span></p>
                <div class="stress"></div>
                <hr>
                <button class="reset">Start fresh<small>Remove all changes and drawings on this page, and its saved sketch</small></button>
            </div>
            <div class="menu help"></div>
        </div>`;

    bar = ui.querySelector('.bar');
    tools = ui.querySelector('.tools');
    hoverBox = ui.querySelector('.box.hover');
    selBox = ui.querySelector('.box.sel');
    hint = ui.querySelector('.hint');
    crumbs = ui.querySelector('.crumbs');
    toast = ui.querySelector('.toast');
    bubble = ui.querySelector('.bubble');
    guidesBox = ui.querySelector('.guides');
    modeButtons = new Map();

    for (const handle of ui.querySelectorAll('.handle')) {
        handle.addEventListener('pointerdown', (event) => startResize(handle.dataset.dir, event));
        handle.addEventListener('dblclick', () => resetSize(handle.dataset.dir));
    }

    let lastGroup = null;

    for (const mode of MODES) {
        if (lastGroup && mode.group !== lastGroup) {
            tools.append(divider());
        }

        lastGroup = mode.group;
        // Clicking the tool in use again goes back to Select, as in most drawing apps.
        const pick = () => setMode(state.mode === mode.id && mode.id !== 'move' ? 'move' : mode.id);

        const button = toolButton(mode.id, mode.label, pick, mode.key.toUpperCase(), mode.hint);

        modeButtons.set(mode.id, button);
        button.addEventListener('pointerenter', () => state.mode === mode.id && openToolPop());
        button.addEventListener('pointerleave', () => closeToolPopSoon(POP_LEAVE));
    }

    tools.append(divider());

    const swatch = document.createElement('label');

    swatch.className = 'swatch';
    describe(swatch, 'Drawing colour', '', 'For pen, arrows, boxes, notes and text on drawings');
    // A painter's palette whose big paint dot is the current colour. Plain red shapes read as media
    // buttons (a dot as "record", a square as "stop"), a drop as an eyedropper; a palette only means colour.
    swatch.innerHTML = `
        <svg class="palette" viewBox="0 0 24 24" aria-hidden="true">
            <path class="outline" d="M12 2.5a9.5 9.5 0 1 0 0 19c1.4 0 2.2-.9 2.2-2 0-.6-.3-1.1-.6-1.5-.3-.4-.6-.9-.6-1.5 0-1.1.9-2 2-2h2.3c2.6 0 4.2-1.9 4.2-4.4C21.5 6 17.2 2.5 12 2.5Z"/>
            <circle class="dot" cx="7.6" cy="12.6" r="2.4"/>
            <circle cx="8.4" cy="7.4" r="1.3"/><circle cx="12.6" cy="5.8" r="1.3"/><circle cx="16.6" cy="8.2" r="1.3"/>
        </svg><input type="color">`;
    tools.append(swatch);

    colorInput = swatch.querySelector('input');
    const showColor = () => (swatch.querySelector('.dot').style.fill = state.color);

    colorInput.value = state.color;
    showColor();
    colorInput.addEventListener('input', () => {
        state.color = colorInput.value;
        showColor();
        restyleSelectedShape({ color: state.color });
    });
    colorInput.addEventListener('change', finishRestyle);

    undoButton = toolButton('undo', 'Undo', undo, '⌘Z', 'Takes back the last change, one step at a time');
    redoButton = toolButton('redo', 'Redo', redo, '⇧⌘Z', 'Brings back what Undo took away');
    toolButton('reset', 'Reset', resetSketch, '', 'Back to the original page: every change, addition and drawing goes, as one step that ⌘Z undoes');
    compareButton = toolButton('compare', 'Before / after', toggleCompare, 'O',
        'Hold O to see the page as it was; let go to see your sketch again. A click switches until clicked again.');
    compareButton.classList.add('compare');
    toolButton('screens', 'Screen sizes', toggleScreenSizes, 'W',
        'Your changes at phone and tablet width, side by side with the page; it follows every change');
    freezeButton = toolButton('freeze', 'Freeze', () => (state.frozen ? unfreeze() : freezeAfterCountdown()), 'F',
        'Keeps hover menus and tooltips open so you can change them. The button waits 3 s: open the menu meanwhile.');
    addButton = toolButton('add', 'Add', () => toggleMenu('.add-menu'), '',
        'A ready-made button, card or image, your own HTML, or a copy of the selected element');
    stylesButton = toolButton('styles', 'Styles', toggleStylesPanel, 'S',
        'Colours, sizes, spacing and fonts of the selected element, without DevTools');
    exportButton = toolButton('export', 'Share & export', () => toggleMenu('.export-menu'), '',
        'A task for your AI coding agent, a share file anyone can open, notes, or a picture');
    const helpButton = toolButton('help', 'Help', () => toggleMenu('.help'), '', 'How it works and keyboard shortcuts');
    moreButton = toolButton('more', 'More', () => toggleMenu('.more-menu'), '', 'Show or hide drawings, start fresh');

    exportButton.dataset.menu = 'export';
    addButton.dataset.menu = 'add';
    helpButton.dataset.menu = 'help';
    moreButton.dataset.menu = 'more';

    freezeButton.classList.add('freeze');
    undoButton.append(Object.assign(document.createElement('span'), { className: 'count' }));
    ui.querySelectorAll('[data-capture]').forEach((item) => (item.hidden = !canCapture()));
    ui.querySelectorAll('[data-no-capture]').forEach((item) => (item.hidden = canCapture()));
    ui.querySelector('.share-file').addEventListener('click', () => {
        closeMenus();
        saveShareFile();
    });
    ui.querySelector('.copy-notes').addEventListener('click', () => {
        closeMenus();
        copyNotes();
    });
    ui.querySelector('.copy-agent').addEventListener('click', () => {
        closeMenus();
        copyAgentTask();
    });
    ui.querySelector('.copy-before-after').addEventListener('click', () => {
        closeMenus();
        copyBeforeAfter();
    });
    ui.querySelector('.record').addEventListener('click', () => {
        closeMenus();
        toggleRecording();
    });
    tools.append(divider());
    toolButton('minimize', 'Minimize', minimize, '', 'Shrinks to a round button (drag it anywhere); one click brings the toolbar back, with your last tool');
    toolButton('close', 'Close', deactivate, '', 'Done for now: your changes stay and are saved. Reopen from the extension icon (often in the puzzle-piece menu)');

    ui.querySelector('.marks').classList.add('checked');
    ui.querySelector('.auto').classList.toggle('checked', state.autoLabel);
    ui.querySelector('.marks').addEventListener('click', (event) => {
        const hidden = root.classList.toggle('hidden');

        event.currentTarget.classList.toggle('checked', !hidden);
    });
    ui.querySelector('.auto').addEventListener('click', (event) => {
        state.autoLabel = !state.autoLabel;
        event.currentTarget.classList.toggle('checked', state.autoLabel);
    });
    for (const mode of STRESS_MODES) {
        const button = document.createElement('button');

        button.className = 'stress-mode';
        button.dataset.mode = mode.id;
        button.innerHTML = `${mode.label}<span class="check">✓</span><small>${mode.hint}</small>`;
        button.addEventListener('click', () => {
            closeMenus();
            toggleStress(mode.id);
        });
        ui.querySelector('.stress').append(button);
    }

    ui.querySelector('.reset').addEventListener('click', () => {
        closeMenus();
        startFresh();
    });

    for (const item of ui.querySelectorAll('[data-export]')) {
        item.addEventListener('click', () => {
            closeMenus();
            exportPng(item.dataset.export);
        });
    }

    makeBubbleDraggable();
    buildAddMenu();
    buildCutOptions();

    // A press anywhere except inside a menu or on the button that opened it closes open menus.
    window.addEventListener(
        'pointerdown',
        (event) => {
            const path = event.composedPath();
            const keep = path.some((node) => node.classList?.contains('menu') || node.dataset?.menu);

            if (!keep) {
                closeMenus();
            }
        },
        true,
    );
    makeToolbarDraggable(ui.querySelector('.grip'));
    describe(ui.querySelector('.grip'), 'Move the toolbar', '', 'Drag it anywhere on the screen; double-click puts it (and the minimized button) back');
    createHelp(ui, bar);
    createKeepUi(ui, bar);

}

/**
 * Where to put new elements, the ready-made list, and the HTML box.
 */
function buildAddMenu() {
    const menu = ui.querySelector('.add-menu');
    const where = menu.querySelector('.where');
    const presets = menu.querySelector('.presets');
    const html = menu.querySelector('.html');
    let position = 'after';

    for (const item of INSERT_POSITIONS) {
        const button = document.createElement('button');

        button.textContent = item.label;
        button.dataset.position = item.id;
        button.title = item.id === 'float' ? 'Floating, in the middle of the screen' : `${item.label} the selected element`;
        button.classList.toggle('on', item.id === position);
        button.addEventListener('click', () => {
            position = item.id;
            where.querySelectorAll('button').forEach((other) => other.classList.toggle('on', other === button));
        });
        where.append(button);
    }

    for (const preset of INSERT_PRESETS) {
        const button = document.createElement('button');

        button.textContent = preset.label;
        button.addEventListener('click', () => {
            closeMenus();
            insertHtml(preset.html, position);
        });
        presets.append(button);
    }

    menu.querySelector('.duplicate').addEventListener('click', () => {
        closeMenus();
        duplicateSelected();
    });
    menu.querySelector('.add-html').addEventListener('click', () => {
        if (!html.value.trim()) {
            html.focus();
            return;
        }

        closeMenus();

        if (insertHtml(html.value, position)) {
            html.value = '';
        }
    });
}

/**
 * Shape buttons shown under the toolbar while the Cut tool is on.
 */
function buildCutOptions() {
    cutOptions = ui.querySelector('.cut-options');

    for (const shape of CUT_SHAPES) {
        const button = document.createElement('button');

        button.innerHTML = icon(shape.icon);
        button.dataset.shape = shape.id;
        describe(button, shape.label);
        button.addEventListener('click', () => {
            setCutShape(shape.id);
            closeToolPop();
        });
        cutOptions.append(button);
    }

    const pop = ui.querySelector('.tool-pop');

    pop.addEventListener('pointerenter', () => clearTimeout(popTimer));
    pop.addEventListener('pointerleave', () => closeToolPopSoon(POP_LEAVE));
    setCutShape(state.cutShape);

    lineOptions = ui.querySelector('.line-options');

    for (const option of LINE_WIDTHS) {
        const button = document.createElement('button');

        // A sample of the line itself, so the choice needs no reading.
        button.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" style="stroke-width:${option.width}"/></svg>`;
        button.dataset.width = String(option.width);
        describe(button, `${option.label} line`);
        button.addEventListener('click', () => {
            setLineWidth(option.width);
            closeToolPop();

            if (restyleSelectedShape({ width: option.width })) {
                finishRestyle();
            }
        });
        lineOptions.append(button);
    }

    setLineWidth(state.lineWidth);
}

export function setLineWidth(width) {
    state.lineWidth = width;
    lineOptions.querySelectorAll('button').forEach((button) => button.classList.toggle('on', Number(button.dataset.width) === width));
}

/**
 * The shape for the tool that shows the shape row: Blur keeps its own, apart from Cut's.
 */
export function setCutShape(shape) {
    state[state.mode === 'blur' ? 'blurShape' : 'cutShape'] = shape;
    markShape();
}

export function markShape() {
    const shape = state.mode === 'blur' ? state.blurShape : state.cutShape;

    cutOptions.querySelectorAll('button').forEach((button) => button.classList.toggle('on', button.dataset.shape === shape));
}

/**
 * Adds an icon button to the toolbar row.
 */
export function toolButton(name, label, onClick, key = '', detail = '') {
    const button = document.createElement('button');

    button.innerHTML = icon(name);
    button.dataset.tool = name;
    describe(button, label, key, detail);
    button.addEventListener('click', onClick);
    tools.append(button);

    return button;
}

export function icon(name) {
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

export function divider() {
    return Object.assign(document.createElement('span'), { className: 'divider' });
}

export function toggleMenu(selector) {
    ui.querySelectorAll('.stress-mode').forEach((button) => button.classList.toggle('checked', button.dataset.mode === stressMode()));

    const menu = ui.querySelector(selector);
    const open = !menu.classList.contains('open');

    // Without a selection there is nothing to duplicate and nothing to put a piece next to: it floats.
    if (selector === '.add-menu') {
        const selected = Boolean(state.selected?.isConnected);

        menu.querySelector('.duplicate').disabled = !selected;
        menu.querySelectorAll('.where button:not([data-position="float"])').forEach((button) => (button.disabled = !selected));
        menu.querySelector('.where').title = selected ? '' : 'Select an element first to put the new piece next to it; without one it floats mid-screen';
    }

    closeMenus();
    menu.classList.toggle('open', open);
}

/**
 * Marks the toolbar while the original page shows: only Before / after (and the grip) stay usable.
 */
export function showComparing(on, byKey = true) {
    ui.querySelector('.compare-badge .how').textContent = byKey
        ? 'your sketch comes back when you let go of O'
        : 'click Before / after (or press Esc) to see your sketch';
    bar.classList.toggle('comparing', on);
    compareButton.classList.toggle('on', on);
    ui.querySelector('.compare-badge').classList.toggle('show', on);

    if (on) {
        closeMenus();
    }
}

export function closeMenus() {
    ui.querySelectorAll('.menu.open').forEach((menu) => menu.classList.remove('open'));
}

/**
 * A message that stays until dismissed (unlike a toast), with an optional button.
 */
export function showNotice(message, button = null) {
    const notice = ui.querySelector('.notice');
    const action = notice.querySelector('.notice-action');

    notice.querySelector('.notice-text').textContent = platformKeys(message);
    action.hidden = !button;
    action.textContent = button?.label ?? '';
    action.onclick = button
        ? () => {
            notice.hidden = true;
            button.action();
        }
        : null;
    notice.querySelector('.notice-close').onclick = () => (notice.hidden = true);
    notice.hidden = false;
}

/**
 * Hides the notice, or only one that starts with `prefix`, so another message stays.
 */
export function hideNotice(prefix = '') {
    const notice = ui.querySelector('.notice');

    if (notice.querySelector('.notice-text').textContent.startsWith(prefix)) {
        notice.hidden = true;
    }
}

export function showToast(message) {
    toast.textContent = platformKeys(message);
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2500);
}

/**
 * Takes a hint away once it no longer applies (the cut it asked for was made).
 */
export function hideToast() {
    clearTimeout(showToast.timer);
    toast.classList.remove('show');
}

/**
 * Tells when the toolbar was moved (dragged, or put back): the screen sizes panel keeps clear of it.
 * One for the module, so it outlives a toolbar made again.
 */
export const toolbarMoves = new EventTarget();

export function makeToolbarDraggable(grip) {
    grip.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);

        const rect = bar.getBoundingClientRect();
        const offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };

        const move = (moveEvent) => {
            Object.assign(bar.style, {
                left: `${moveEvent.clientX - offset.x}px`,
                top: `${moveEvent.clientY - offset.y}px`,
                bottom: 'auto',
                transform: 'none',
            });
            placeToolPop();
        };

        const stop = () => {
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', stop);
            toolbarMoves.dispatchEvent(new Event('moved'));
        };

        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', stop);
    });

    // Double-click: the toolbar back at the bottom centre, the round button back in its corner.
    grip.addEventListener('dblclick', () => {
        ['left', 'top', 'bottom', 'transform'].forEach((property) => bar.style.removeProperty(property));
        ['left', 'top', 'right', 'bottom'].forEach((property) => bubble.style.removeProperty(property));
        placeToolPop();
        toolbarMoves.dispatchEvent(new Event('moved'));

        try {
            chrome.storage.local.remove(BUBBLE_KEY).catch(() => {});
        } catch {
            // No extension storage: nothing saved to forget.
        }
    });
}

/**
 * Where the round button sits, kept for every page (it may cover something the person wants to see).
 */
const BUBBLE_KEY = 'ui:bubble-position';

/**
 * Pulls the round button back inside the window (set up in makeBubbleDraggable).
 */
export let keepBubbleInView = () => {};

/**
 * The minimized button: a click opens the toolbar, a drag moves it (and is remembered).
 */
function makeBubbleDraggable() {
    let start = null;
    let dragged = false;

    const place = ({ left, top }) => {
        const size = bubble.offsetWidth || 44;

        bubble.style.left = `${Math.max(4, Math.min(innerWidth - size - 4, left))}px`;
        bubble.style.top = `${Math.max(4, Math.min(innerHeight - size - 4, top))}px`;
        bubble.style.right = 'auto';
        bubble.style.bottom = 'auto';
    };

    bubble.addEventListener('pointerdown', (event) => {
        const rect = bubble.getBoundingClientRect();

        start = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
        dragged = false;

        try {
            bubble.setPointerCapture(event.pointerId);
        } catch {
            // A synthetic event has no pointer to capture.
        }
    });
    bubble.addEventListener('pointermove', (event) => {
        if (!start) {
            return;
        }

        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;

        // A few px of wobble is still a click.
        dragged ||= Math.hypot(dx, dy) > 4;

        if (dragged) {
            place({ left: start.left + dx, top: start.top + dy });
        }
    });
    bubble.addEventListener('pointerup', () => {
        if (start && dragged) {
            const rect = bubble.getBoundingClientRect();

            try {
                chrome.storage.local.set({ [BUBBLE_KEY]: { left: rect.left, top: rect.top } }).catch(() => {});
            } catch {
                // No extension storage: kept for this visit only.
            }
        }

        start = null;
    });
    bubble.addEventListener('click', () => {
        if (!dragged) {
            restoreFromMinimized();
        }

        dragged = false;
    });

    // A smaller window (or a spot saved on a bigger screen) never leaves it out of reach.
    keepBubbleInView = () => {
        if (bubble.style.left) {
            place({ left: parseFloat(bubble.style.left), top: parseFloat(bubble.style.top) });
        }
    };
    window.addEventListener('resize', keepBubbleInView);

    try {
        chrome.storage.local.get(BUBBLE_KEY).then((items) => items[BUBBLE_KEY] && place(items[BUBBLE_KEY])).catch(() => {});
    } catch {
        // No extension storage: it starts in the corner.
    }
}

/**
 * How long the choices stay, in ms: after the mouse left them (it crosses a gap
 * on its way from the button), and when they were opened with a key.
 */
const POP_LEAVE = 400;
const POP_KEY = 2000;

let popOpen = false;
let popTimer = 0;

/**
 * Shows the active tool's choices: when the tool is picked or pointed at.
 */
export function openToolPop() {
    popOpen = true;
    placeToolPop();
    closeToolPopSoon(POP_KEY);
}

/**
 * Hides them: a choice was made, or drawing started.
 */
export function closeToolPop() {
    clearTimeout(popTimer);
    popOpen = false;
    placeToolPop();
}

function closeToolPopSoon(delay) {
    clearTimeout(popTimer);
    popTimer = setTimeout(() => {
        const pointedAt = [ui.querySelector('.tool-pop'), modeButtons.get(state.mode)].some((element) => element?.matches(':hover'));

        // Still pointed at: leaving closes them.
        if (!pointedAt) {
            closeToolPop();
        }
    }, delay);
}

/**
 * The active tool's choices (shapes, line widths) in a small popup over its
 * button, so the toolbar keeps its height. Below the bar when the bar sits at
 * the top of the screen. Hidden while closed or when no choice applies.
 */
export function placeToolPop() {
    const pop = ui.querySelector('.tool-pop');
    const button = modeButtons.get(state.mode);
    const choices = [...pop.children].some((child) => !child.hidden);

    pop.hidden = !popOpen || !choices || !button;

    if (pop.hidden) {
        return;
    }

    const barBox = bar.getBoundingClientRect();
    const buttonBox = button.getBoundingClientRect();
    const centre = buttonBox.left + buttonBox.width / 2 - barBox.left;

    pop.classList.toggle('below', barBox.top < pop.offsetHeight + 24);
    pop.style.left = `${Math.max(0, Math.min(barBox.width - pop.offsetWidth, centre - pop.offsetWidth / 2))}px`;
}

/**
 * The selection outlines, apart from the toolbar once it has been moved
 * (moveToolbarTo): outlines stay with the page they outline.
 */
export let boxHost = null;

/**
 * Puts the toolbar, menus and styles panel into another same-origin document
 * (the tab, when this tool runs inside the screen sizes frame in edit mode),
 * keeping the outlines here. `doc` null brings them back.
 */
export function moveToolbarTo(doc) {
    if (!boxHost) {
        boxHost = makeHost('position:fixed;top:0;left:0;width:0;height:0;', Z_TOOLBAR);

        const boxes = boxHost.attachShadow({ mode: 'open' });

        boxes.innerHTML = `<style>${TOOLBAR_STYLES}</style>`;
        boxes.append(hoverBox, selBox, guidesBox, ui.querySelector('.compare-badge'));
    }

    (doc ?? document).documentElement.appendChild(uiHost);
    // Marked while it is away, so the tab can clear it if this page goes away first.
    uiHost.toggleAttribute('data-frame-toolbar', Boolean(doc));
}
