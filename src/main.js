/**
 * Entry point: builds the tool and wires its listeners. Loaded by content.js.
 */
import { watchBlurs } from './draw/blur.js';
import { FREEZE_BLOCKED, ISOLATED } from './config.js';
import { state } from './state.js';
import { activate, deactivate, toggle } from './core/lifecycle.js';
import { restoreSaved, showSketch as showSavedSketch } from './core/persist.js';
import { startHistory } from './core/history.js';
import { createLayer, layerHost, sizeLayer } from './draw/layer.js';
import { watchScreens } from './draw/screens.js';
import { onKeyDown, onKeyUp } from './input/keyboard.js';
import { showSketch } from './page/compare.js';
import { onCopy, onDragOver, onDrop, onPaste, trackPointer } from './input/paste.js';
import { watchMaskPolicy } from './page/cut.js';
import { blockWhileFrozen, createFreezeStyle } from './page/freeze.js';
import { overrideStyle, overrides, startOverrides } from './page/overrides.js';
import { onPagePointerDown, onPagePointerMove, onPagePointerUp, swallowPageEvent } from './page/pointer.js';
import { restoreStylesPanel, createStylesPanel } from './ui/styles-panel.js';
import { createToolbar, uiHost } from './ui/toolbar.js';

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
 * the frame (ui/screen-sizes.js). No toolbar, no drawings, never saved; the
 * page in the frame can be scrolled and clicked as usual.
 */
export function startPreview() {
    state.preview = true;

    const tool = start();

    deactivate();
    layerHost.style.display = 'none';
    window.addEventListener('message', (event) => {
        if (event.source === window.parent && event.origin === location.origin && event.data?.type === 'page-sketch:preview-sketch') {
            showSavedSketch(event.data.sketch);
        }
    });
    window.parent.postMessage({ type: 'page-sketch:preview-ready' }, location.origin);

    return tool;
}
