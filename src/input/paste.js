/**
 * Copy and paste of elements (⌘C / ⌘V), and images pasted or dropped onto the page.
 */
import { state } from '../state.js';
import { insertHtml, insertImageFile, pasteCopy } from '../page/insert.js';
import { showToast } from '../ui/toolbar.js';
import { imageAt, pictureIn, replaceImage } from '../page/replace-image.js';

/**
 * Starts copied HTML on the clipboard, so a paste knows it came from us
 * (also on another page or tab, where only the HTML can travel).
 */
const MARKER = '<!--page-sketch-copy-->';

/**
 * The element copied on this page; a paste here clones it with its changes.
 */
let copied = null;

/**
 * The pointer in page coordinates, where a paste without a selection goes.
 */
let pointer = null;

export function trackPointer(event) {
    pointer = { x: event.pageX, y: event.pageY };
}

/**
 * ⌘C with an element selected copies the element (not text). Its HTML goes on
 * the clipboard too, so it can be pasted into code or onto another page.
 */
export function onCopy(event) {
    const element = state.selected;

    if (!ready() || typingIn(event) || !element?.isConnected || hasTextSelection()) {
        return;
    }

    copied = element;
    event.clipboardData.setData('text/html', MARKER + element.outerHTML);
    event.clipboardData.setData('text/plain', element.outerHTML);
    event.preventDefault();
    event.stopImmediatePropagation();
    showToast('Element copied · ⌘V pastes it after the selection, or where the pointer is');
}

/**
 * Paste an image: it goes after the selection, or floats mid-screen.
 * Pasting into text fields and notes works as usual.
 */
export function onPaste(event) {
    if (!ready() || typingIn(event)) {
        return;
    }

    const html = event.clipboardData?.getData('text/html') ?? '';

    if (html.includes(MARKER)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        pasteElement(html.slice(html.indexOf(MARKER) + MARKER.length));
        return;
    }

    const images = imageFiles(event.clipboardData);

    if (!images.length) {
        return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    // A selected picture (or a card holding one): the pasted one takes its place.
    const picture = pictureIn(state.selected);

    if (picture) {
        replaceImage(picture, images[0]);
        return;
    }

    images.forEach((file) => insertImageFile(file, state.selected ? 'after' : 'float'));
}

/**
 * After the selection; with nothing selected, floating at the pointer.
 * The element copied on this page is cloned with its changes; from another
 * page only its HTML arrives, without that page's CSS.
 */
function pasteElement(html) {
    const anchor = state.selected?.isConnected ? state.selected : null;
    const point = anchor ? null : pointer;

    if (copied?.isConnected) {
        pasteCopy(copied, 'after', anchor, point);
        return;
    }

    insertHtml(html, anchor ? 'after' : 'float', point);
}

export function onDragOver(event) {
    if (ready() && [...(event.dataTransfer?.types ?? [])].includes('Files')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        event.dataTransfer.dropEffect = 'copy';
    }
}

/**
 * Drop an image: onto a picture it replaces it; elsewhere it floats where it was dropped.
 */
export function onDrop(event) {
    if (!ready()) {
        return;
    }

    const images = imageFiles(event.dataTransfer);

    if (!images.length) {
        return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    const target = imageAt(event.clientX, event.clientY);

    if (target) {
        replaceImage(target, images[0]);
        return;
    }

    images.forEach((file, index) =>
        insertImageFile(file, 'float', { x: event.pageX + index * 24, y: event.pageY + index * 24 }),
    );
}

function ready() {
    return state.active && !state.minimized;
}

function hasTextSelection() {
    const selection = getSelection();

    return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
}

function typingIn(event) {
    const target = event.composedPath()[0];

    return Boolean(target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? ''));
}

function imageFiles(transfer) {
    return [...(transfer?.files ?? [])].filter((file) => file.type.startsWith('image/'));
}
