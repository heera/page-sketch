/**
 * Keyboard shortcuts.
 */
import { screenSizesOpen, toggleScreenSizes } from '../ui/screen-sizes.js';
import { CUT_SHAPES, MODES } from '../config.js';
import { state } from '../state.js';
import { redo, undo } from '../core/history.js';
import { setMode } from '../core/lifecycle.js';
import { clearPendingCut, cutPending } from '../page/cut.js';
import { toggleFreeze } from '../page/freeze.js';
import { duplicateSelected } from '../page/insert.js';
import { hide, nudge } from '../page/move.js';
import { resizeBy } from '../page/resize.js';
import { pickable, stepInto } from '../page/select.js';
import { textBeingEdited } from '../page/text-edit.js';
import { toggleStylesPanel } from '../ui/styles-panel.js';
import { closeMenus, openToolPop, setCutShape, ui } from '../ui/toolbar.js';
import { isOurs, leaveOurFields } from '../util/dom.js';
import { shapeKey } from '../draw/shape-select.js';
import { isTakingPictures, showOriginal, showSketch, stopPictures } from '../page/compare.js';
import { clearMeasure, updateMeasure } from '../page/measure.js';

/**
 * The steps U took ({ from, to }), newest last: I retraces them while the
 * selection is still where U left it.
 */
const upSteps = [];

/**
 * Keys pressed as shortcuts and not let go yet: held down while a text box
 * opens (V, then double-click a drawing), their repeats must not type into it.
 */
const held = new Set();

export function onKeyDown(event) {
    if (!state.active || state.minimized) {
        return;
    }

    // Alt pressed while pointing at something: measure right away, without waiting for a move.
    if (event.key === 'Alt' && !event.repeat) {
        updateMeasure(true);
    }

    const target = event.composedPath()[0];
    // A field of the page can keep the keyboard from before the tool was on (a search box): only Interact types in it.
    const typing = (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? ''))
        && (state.mode === 'browse' || isOurs(event) || textBeingEdited()?.contains(target));

    // Keep site shortcuts (e.g. "s" for search) from firing while typing in a note.
    // Stopping here also keeps the key from our own fields, so those that need
    // keys (the styles panel) get them through `onPageSketchKey`.
    if (isOurs(event)) {
        event.stopImmediatePropagation();
        target?.onPageSketchKey?.(event);

        if (event.defaultPrevented) {
            return;
        }
    }

    if (!event.repeat) {
        typing ? held.delete(event.code) : held.add(event.code);
    }

    if (typing && event.repeat && held.has(event.code)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }

    // Undo is the sketch's unless there is typing in this text to take back.
    if (typing && isUndoKey(event) && state.mode !== 'browse' && !(typed.has(target) && (target.value ?? target.textContent))) {
        textBeingEdited()?.blur();
        leaveOurFields();
        handleKey(event);
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }

    if (typing) {
        if (event.key === 'Escape') {
            target.blur();
        }

        // Page text we are editing: the keys type into it, but the site's own handlers never
        // hear them (on youtube.com they left the video for the home page).
        if (textBeingEdited()?.contains(target)) {
            event.stopImmediatePropagation();
        }

        return;
    }

    if (handleKey(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
}

/**
 * Texts and fields typed in since they got the keyboard.
 */
const typed = new WeakSet();

export function onTyped(event) {
    if (event.inputType) {
        typed.add(event.composedPath()[0]);
    }
}

export function onFocus(event) {
    typed.delete(event.composedPath()[0]);
}

function isUndoKey(event) {
    return (event.metaKey || event.ctrlKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase());
}

export function onKeyUp(event) {
    held.delete(event.code);

    if (state.active && textBeingEdited()?.contains(event.composedPath()[0])) {
        event.stopImmediatePropagation();
    }

    // Alt let go after measuring: on Windows and Linux it would otherwise open the browser's menu bar.
    if (event.key === 'Alt' && clearMeasure()) {
        event.preventDefault();
    }

    if (state.comparing && event.key.toLowerCase() === 'o') {
        event.stopImmediatePropagation();
        showSketch();
    }
}

/**
 * Returns true when the key was one of ours.
 */
export function handleKey(event) {
    const key = event.key;
    const plain = !(event.metaKey || event.ctrlKey || event.altKey);

    // Half a second of pictures: a key now would end up in one of them.
    if (isTakingPictures()) {
        if (key === 'Escape') {
            stopPictures();
        }

        return plain;
    }

    if (plain && (key.toLowerCase() === 'w' || (key === 'Escape' && screenSizesOpen()))) {
        toggleScreenSizes();
        return true;
    }

    // Hold O for the original page; letting go (onKeyUp) brings the sketch back.
    if (plain && key.toLowerCase() === 'o') {
        if (!event.repeat) {
            showOriginal();
        }

        return true;
    }

    // Nothing changes while the original shows: every other key is held back, Esc goes back.
    if (state.comparing) {
        if (key === 'Escape') {
            showSketch();
        }

        return true;
    }

    if ((event.metaKey || event.ctrlKey) && ((key.toLowerCase() === 'z' && event.shiftKey) || key.toLowerCase() === 'y')) {
        redo();
        return true;
    }

    if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'z') {
        undo();
        return true;
    }

    // Select all would paint the whole page blue; it only makes sense in Interact mode.
    if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'a' && state.mode !== 'browse') {
        return true;
    }

    if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'd' && state.selected) {
        duplicateSelected();
        return true;
    }

    if (shapeKey(event)) {
        return true;
    }

    if (state.pendingCut && (key === 'Delete' || key === 'Backspace')) {
        cutPending();
        return true;
    }

    if (state.pendingCut && key === 'Escape') {
        clearPendingCut();
        return true;
    }

    const selected = state.mode === 'move' ? state.selected : null;
    const step = event.shiftKey ? 10 : 1;
    const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };

    if (selected && event.altKey && arrows[key]) {
        resizeBy(selected, ...arrows[key]);
        return true;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) {
        return false;
    }

    if (selected && arrows[key]) {
        nudge(selected, ...arrows[key]);
        return true;
    }

    // The Cut tool with nothing marked: Delete takes the whole selection, as in Select.
    const deletable = state.mode === 'move' || state.mode === 'cut' ? state.selected : null;

    if (deletable && (key === 'Delete' || key === 'Backspace')) {
        hide(deletable);
        return true;
    }

    if (selected && key.toLowerCase() === 'u') {
        state.selected = pickable(selected.parentElement) ?? selected;

        // Remembered, so I goes back down the same way.
        if (state.selected !== selected) {
            upSteps.push({ from: selected, to: state.selected });
        }

        return true;
    }

    if (selected && key.toLowerCase() === 'i') {
        const back = upSteps.at(-1);

        if (back?.to === selected && back.from.isConnected) {
            upSteps.pop();
            state.selected = back.from;
            return true;
        }

        upSteps.length = 0;

        const target = state.deepest?.isConnected && selected.contains(state.deepest) ? state.deepest : null;

        state.selected = target && target !== selected ? stepInto(selected, target) : selected.firstElementChild ?? selected;
        return true;
    }

    if (key.toLowerCase() === 's') {
        toggleStylesPanel();
        return true;
    }

    // X again while cutting switches the shape: rectangle → circle → freehand.
    // K again while blurring switches the shape the same way.
    if ((key.toLowerCase() === 'x' && state.mode === 'cut') || (key.toLowerCase() === 'k' && state.mode === 'blur')) {
        const index = CUT_SHAPES.findIndex((shape) => shape.id === (state.mode === 'blur' ? state.blurShape : state.cutShape));

        setCutShape(CUT_SHAPES[(index + 1) % CUT_SHAPES.length].id);
        openToolPop();
        return true;
    }

    if (key.toLowerCase() === 'f') {
        toggleFreeze();
        return true;
    }

    if (key === 'Escape') {
        if (ui.querySelector('.menu.open')) {
            closeMenus();
        } else {
            state.selected ? (state.selected = null) : setMode('move');
        }

        return true;
    }

    const mode = MODES.find((item) => item.key === key.toLowerCase());

    if (mode) {
        setMode(mode.id);
        return true;
    }

    return false;
}
