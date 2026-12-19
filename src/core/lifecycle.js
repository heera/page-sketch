/**
 * Turning the tool on and off, minimizing, and switching tools.
 */
import { DRAW_MODES, LINE_MODES, MODES } from '../config.js';
import { state } from '../state.js';
import { root, sizeLayer } from '../draw/layer.js';
import { clearPendingCut } from '../page/cut.js';
import { unfreeze } from '../page/freeze.js';
import { clearForcedState } from '../page/force-state.js';
import { showSketch, stopPictures } from '../page/compare.js';
import { stopGuides } from '../page/guides.js';
import { stopStress } from '../page/stress.js';
import { paintOutlines } from '../ui/outlines.js';
import { bar, boxHost, bubble, closeMenus, cutOptions, hint, keepBubbleInView, lineOptions, markShape, modeButtons, openToolPop, uiHost } from '../ui/toolbar.js';

/**
 * Shows the toolbar and turns the current mode back on.
 */
export function activate() {
    state.active = true;
    uiHost.style.display = '';
    boxHost?.style.removeProperty('display');
    sizeLayer();
    setMode(state.mode);
    state.frame ||= requestAnimationFrame(paintOutlines);
}

/**
 * Hides the toolbar but leaves every change on the page.
 */
export function deactivate() {
    // Closing while the original shows keeps the sketch on the page, as closing always does.
    stopPictures();
    showSketch();
    stopStress();
    state.active = false;
    // Opening again starts in Select: a click should never draw by surprise (minimize keeps the tool).
    state.mode = 'move';
    state.drag = null;
    stopGuides();
    state.hovered = null;
    state.selected = null;
    uiHost.style.display = 'none';
    boxHost?.style.setProperty('display', 'none', 'important');
    root.classList.remove('drawing', 'erasing');
    unfreeze();
    clearForcedState();
    holdFrames();
}

/**
 * Gets the toolbar out of the way: the page works normally, changes and
 * drawings stay, and a small round button brings the toolbar back.
 */
export function minimize() {
    stopPictures();
    showSketch();
    closeMenus();
    state.modeBeforeMinimize = state.mode;
    setMode('browse');
    state.minimized = true;
    bar.classList.add('minimized');
    bubble.classList.add('show');
    keepBubbleInView();
}

export function restoreFromMinimized() {
    state.minimized = false;
    bar.classList.remove('minimized');
    bubble.classList.remove('show');
    setMode(state.modeBeforeMinimize);
}

/**
 * Flips between active and closed; called when the script is injected again.
 */
export function toggle() {
    state.active ? deactivate() : activate();
}

/**
 * Switches tools and updates the toolbar to match.
 */
export function setMode(mode) {
    state.mode = mode;
    state.hovered = null;
    clearPendingCut();

    // Cut works on the selection, so switching to it keeps what is selected.
    if (mode !== 'move' && mode !== 'cut') {
        state.selected = null;
    }

    // Cut and Blur share the shape row; each keeps its own choice.
    cutOptions.hidden = mode !== 'cut' && mode !== 'blur';
    markShape();
    lineOptions.hidden = !LINE_MODES.has(mode);

    root.classList.toggle('drawing', DRAW_MODES.has(mode));
    root.classList.toggle('erasing', mode === 'erase');

    for (const [id, button] of modeButtons) {
        button.classList.toggle('on', id === mode);
    }

    openToolPop();

    hint.textContent = MODES.find((item) => item.id === mode).hint;
    holdFrames();
}

/**
 * Embedded frames (a video player, a map, a form from another site) take the
 * mouse into their own page, so ours never hears it and nothing gets picked.
 * While a tool is on, the mouse passes through them to the page; Interact and
 * closing give it back, so the player works again.
 */
function holdFrames() {
    const on = state.active && state.mode !== 'browse';
    let style = document.getElementById(FRAMES_STYLE_ID);

    if (!on) {
        style?.remove();
        return;
    }

    if (!style) {
        style = document.createElement('style');
        style.id = FRAMES_STYLE_ID;
        style.textContent = 'iframe, embed, object { pointer-events: none !important; }';
    }

    if (!style.isConnected) {
        document.documentElement.append(style);
    }
}

const FRAMES_STYLE_ID = 'page-sketch-frames';

export function pageModeOn() {
    return state.active && (state.mode === 'move' || state.mode === 'text');
}
