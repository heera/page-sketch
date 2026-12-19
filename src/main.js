/**
 * Entry point: builds the tool and wires its listeners. Loaded by content.js.
 */
import { watchBlurs } from './draw/blur.js';
import { FREEZE_BLOCKED, HOVER_EVENTS, ISOLATED } from './config.js';
import { state } from './state.js';
import { activate, deactivate, toggle } from './core/lifecycle.js';
import { acceptFrameSketch, restoreSaved } from './core/persist.js';
import { resetHistory, startHistory } from './core/history.js';
import { createLayer, layerHost, sizeLayer } from './draw/layer.js';
import { watchScreens } from './draw/screens.js';
import { onFocus, onKeyDown, onKeyUp, onTyped } from './input/keyboard.js';
import { showSketch } from './page/compare.js';
import { onCopy, onDragOver, onDrop, onPaste, trackPointer } from './input/paste.js';
import { watchMaskPolicy } from './page/cut.js';
import { blockWhileFrozen, createFreezeStyle, holdHover } from './page/freeze.js';
import { overrideStyle, overrides, startOverrides } from './page/overrides.js';
import { onPagePointerDown, onPagePointerMove, onPagePointerUp, swallowPageEvent } from './page/pointer.js';
import { restoreStylesPanel, createStylesPanel } from './ui/styles-panel.js';
import { createToolbar, moveToolbarTo, showNotice, showToast, ui, uiHost } from './ui/toolbar.js';
import { closeStylesPanel } from './ui/styles-panel.js';

/**
 * Page Sketch: move elements, edit text, draw and pin notes on any page.
 *
 * Builds the toolbar and drawing layer, then listens on the window in the
 * capture phase, so our handlers run before the page's and can keep its
 * clicks, hovers and shortcuts quiet while you work.
 */
/**
 * What start() returned, so a second call reuses the running tool instead of
 * building a second toolbar (content.js guards this too; tests and pages that
 * import the module may not).
 */
let started = null;

export function start() {
    if (started) {
        activate();
        return started;
    }

    createToolbar();
    createStylesPanel();
    createLayer();
    watchBlurs();
    watchScreens();
    createFreezeStyle();
    startOverrides();
    watchMaskPolicy();

    window.addEventListener('pointerdown', onPagePointerDown, true);
    window.addEventListener('pointermove', onPagePointerMove, true);
    window.addEventListener('pointerup', onPagePointerUp, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('input', onTyped, true);
    window.addEventListener('focusin', onFocus, true);
    // The key-up never comes when the window loses focus while O is held (Cmd+Tab).
    window.addEventListener('blur', showSketch);
    window.addEventListener('resize', sizeLayer);
    window.addEventListener('copy', onCopy, true);
    window.addEventListener('paste', onPaste, true);
    window.addEventListener('pointermove', trackPointer, { capture: true, passive: true });
    window.addEventListener('dragover', onDragOver, true);
    window.addEventListener('drop', onDrop, true);

    for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'touchstart', 'touchend']) {
        window.addEventListener(type, swallowPageEvent, { capture: true, passive: false });
    }

    // Registered after our own handlers, so ours still run while the page's are held back.
    for (const type of FREEZE_BLOCKED) {
        window.addEventListener(type, blockWhileFrozen, true);
    }

    for (const type of HOVER_EVENTS) {
        document.addEventListener(type, holdHover, true);
    }

    // Clicks and focus on our toolbar or notes never reach the page, so its "click outside" code stays quiet.
    for (const host of [uiHost, layerHost]) {
        for (const type of ISOLATED) {
            host.addEventListener(type, (event) => event.stopPropagation());
        }
    }

    new ResizeObserver(sizeLayer).observe(document.documentElement);
    activate();
    startHistory();
    // The screen sizes frame gets the sketch from the tab it previews, not from storage.
    if (!state.preview) {
        restoreSaved();
        restoreStylesPanel();
    }

    started = {
        toggle,
        // For debugging in the console: what the tool is holding right now.
        inspect: () => ({ overrides: [...overrides.values()], css: overrideStyle.textContent, frozen: state.frozen }),
    };

    return started;
}

/**
 * Inside the screen sizes frame: the sketch only, sent by the tab that shows
 * the frame (ui/screen-sizes.js), already merged for this width. Never saved;
 * the page in the frame can be scrolled and clicked as usual.
 *
 * In edit mode (the panel's Edit button) the whole tool runs here, with its
 * toolbar and styles panel moved into the tab; each change goes to the tab,
 * which keeps it for this width and smaller (core/persist.js sendFrameEdit).
 */
export function startPreview() {
    state.preview = true;

    const tool = start();

    deactivate();
    layerHost.style.display = 'none';
    window.addEventListener('message', (event) => {
        if (event.source !== window.parent || event.origin !== location.origin) {
            return;
        }

        if (event.data?.type === 'page-sketch:preview-sketch') {
            acceptFrameSketch(event.data.sketch);
            resetHistory();
            editAt(event.data.editAt ?? null);
        }

        if (event.data?.type === 'page-sketch:frame-applied') {
            sayWhatApplied(event.data);
        }
    });
    // Leaving this page (a link, a reload): the toolbar lent to the tab goes with it.
    window.addEventListener('pagehide', () => {
        if (uiHost.hasAttribute('data-frame-toolbar')) {
            uiHost.remove();
        }
    });
    window.parent.postMessage({ type: 'page-sketch:preview-ready' }, location.origin);

    return tool;
}

/**
 * Tools that make no sense inside the frame: drawings stay on the full page,
 * sharing and resetting happen there, and closing is Done (the notice or the panel's Edit button).
 */
const FULL_PAGE_ONLY = ['pen', 'arrow', 'box', 'circle', 'note', 'label', 'blur', 'erase', 'reset', 'screens', 'export', 'more', 'minimize', 'close'];

function editAt(width) {
    const was = state.editAt;

    state.editAt = width;

    if (width && !was) {
        moveToolbarTo(window.parent.document);
        ui.querySelectorAll(FULL_PAGE_ONLY.map((name) => `[data-tool="${name}"]`).join(', ')).forEach((button) => (button.hidden = true));
        ui.querySelector('.swatch')?.setAttribute('hidden', '');
        activate();
    }

    if (width) {
        showNotice(`Editing at ${width}px and narrower: the full page keeps its own look.`, { label: 'Done', action: finishEditing });
    }

    if (!width && was) {
        closeStylesPanel();
        deactivate();
        moveToolbarTo(null);
    }
}

function finishEditing() {
    window.parent.postMessage({ type: 'page-sketch:frame-done' }, location.origin);
}

function sayWhatApplied({ everySize, refused }) {
    if (refused?.length) {
        showToast(`${refused.join(', ')} is set for every size: change it on the full page`);
    } else if (everySize) {
        showToast('Text, pictures and cuts change at every size, as do elements added on the full page');
    }
}
