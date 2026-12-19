/**
 * Export: PNG of the page as it looks now, without our toolbar: the visible
 * area, the full page (or the scrolling panel on app-style pages), or just
 * the selected element.
 */
import { state } from '../state.js';
import { holdBlurs } from '../draw/blur-cover.js';
import { layerHost, svg } from '../draw/layer.js';
import { throwIfStopped } from '../page/compare.js';
import { showToast, uiHost } from '../ui/toolbar.js';
import { nextFrames, wait } from '../util/dom.js';

/**
 * Browsers cannot make a canvas much taller than this.
 */
const MAX_CANVAS_HEIGHT = 32000;

/**
 * Chrome allows two screenshots a second.
 */
const SHOT_INTERVAL = 550;

/**
 * Screenshots come from the background worker (chrome.tabs.captureVisibleTab),
 * so export only exists when running as the extension, not as a pasted script.
 */
export function canCapture() {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
}

/**
 * kind: visible | full | element (save a file) or copy | copy-element (clipboard).
 */
export async function exportPng(kind) {
    const element = state.selected?.isConnected ? state.selected : null;

    if ((kind === 'element' || kind === 'copy-element') && !element) {
        showToast('Select an element first (V), then export it');
        return;
    }

    try {
        if (kind === 'copy' || kind === 'copy-element') {
            const png = kind === 'copy' ? grabViewport().then(dataUrlToBlob) : captureElement(element);

            await copyPicture(png, 'Copied · paste it into chat, mail or a doc');
            return;
        }

        const blobs = {
            visible: async () => dataUrlToBlob(await grabViewport()),
            full: captureFullPage,
            element: () => captureElement(element),
        };

        showToast(`Saved ${savePicture(await blobs[kind]())}`);
    } catch (error) {
        showToast(`Could not export: ${error.message}`);
    }
}

/**
 * Puts a picture (a promise of a PNG blob) on the clipboard. Where the page has
 * no clipboard for pictures (http:// sites) or forbids it, saves it as a file.
 * Fails only when the picture itself does.
 */
export async function copyPicture(picture, done, label = '') {
    // Its own failure is reported below, not as an unhandled one.
    picture.catch(() => {});

    try {
        // Focus may be in a frame (screen sizes); the clipboard wants it here.
        window.focus();
        // Handing the clipboard a promise keeps the click's permission while we capture.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
        showToast(done);
    } catch {
        showToast(`Copying was not allowed here, so the picture was saved: ${savePicture(await picture, label)}`);
    }
}

/**
 * Saves a PNG as a download and returns its name.
 */
function savePicture(blob, label = '') {
    const name = `page-sketch-${label}${location.hostname}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.png`;
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });

    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);

    return name;
}

/**
 * How long the browser gets for one screenshot; tests shorten it.
 */
export const patience = { screenshot: 10000 };

/**
 * A screenshot of the tab as it is, from the background worker. Gives up when
 * the browser never answers, so the toolbar and the sketch always come back.
 */
export async function screenshot() {
    const response = await Promise.race([
        chrome.runtime.sendMessage({ type: 'page-sketch:capture' }),
        wait(patience.screenshot).then(() => ({ error: 'the browser did not answer, try again' })),
    ]);

    if (!response?.dataUrl) {
        throw new Error(response?.error ?? 'no screenshot returned');
    }

    return response.dataUrl;
}

/**
 * One screenshot of the viewport with the toolbar and outlines hidden.
 */
export async function grabViewport() {
    throwIfStopped();
    uiHost.style.setProperty('visibility', 'hidden', 'important');
    svg.classList.add('capturing');

    try {
        await nextFrames(2);

        const picture = await screenshot();

        throwIfStopped();

        return picture;
    } finally {
        uiHost.style.removeProperty('visibility');
        svg.classList.remove('capturing');
    }
}

/**
 * The whole page. Pages whose window does not scroll (app layouts where a
 * panel scrolls instead) export that panel from top to bottom.
 */
export async function captureFullPage() {
    return (await captureFullPageDetailed()).blob;
}

/**
 * The full page plus where it came from, so callers can place markers on it
 * (see pointInCapture). `type` may be 'image/webp' for a smaller file.
 */
export async function captureFullPageDetailed(type = 'image/png') {
    const scroller = pageScroller();

    if (scroller === window) {
        const total = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);

        return captureRegion(window, { left: scrollX, top: 0, width: innerWidth, height: total }, { keepBarsFirst: true, type });
    }

    showToast('This page scrolls inside a panel: capturing that panel');

    return captureRegion(scroller, {
        left: scroller.scrollLeft,
        top: 0,
        width: scroller.clientWidth,
        height: scroller.scrollHeight,
    }, { keepBarsFirst: true, type });
}

/**
 * Where a box on screen (getBoundingClientRect) sits in a capture, in CSS pixels
 * from the capture's top-left corner.
 */
export function boxInCapture(capture, rect) {
    const view = viewOf(capture.scroller);
    const position = scrollPosition(capture.scroller);

    return {
        x: rect.left - view.left + position.x - capture.region.left,
        y: rect.top - view.top + position.y - capture.region.top,
        width: rect.width,
        height: rect.height,
    };
}

/**
 * Just the element, cropped to its box; scrolls when it is taller than the screen.
 */
export async function captureElement(element) {
    return (await captureElementDetailed(element)).blob;
}

async function captureElementDetailed(element) {
    const scroller = scrollerOf(element);
    const rect = element.getBoundingClientRect();
    const view = viewOf(scroller);
    const offset = scroller === window ? { x: scrollX, y: scrollY } : { x: scroller.scrollLeft, y: scroller.scrollTop };

    return captureRegion(scroller, {
        left: rect.left - view.left + offset.x,
        top: rect.top - view.top + offset.y,
        width: rect.width,
        height: rect.height,
    }, { keepBarsFirst: false, keep: element });
}

/**
 * Scrolls `scroller` through `region` (in its content coordinates), takes a
 * screenshot per step and stitches the slices into one PNG.
 *
 * Fixed and sticky bars are hidden so they do not repeat down the image:
 * after the first shot for a full page (the header stays at the top), from
 * the start for an element (so a header never covers it). Elements around
 * or inside `keep` are never hidden.
 */
async function captureRegion(scroller, region, { keepBarsFirst, keep = null, type = 'image/png' }) {
    const view = viewOf(scroller);
    const start = scrollPosition(scroller);
    const hider = document.createElement('style');
    const bottom = region.top + region.height;
    const shots = [];
    // Blurred details in a fixed header or a scrolling panel move over the page while we scroll.
    const releaseBlurs = holdBlurs();

    try {
        if (!keepBarsFirst) {
            hideFixedBars(hider, keep);
        }

        let y = region.top;

        while (y < bottom - 0.5) {
            scrollTo(scroller, start.x, y);
            await nextFrames(2);

            const position = scrollPosition(scroller);
            const sliceEnd = Math.min(position.y + view.height, bottom);

            // Could not scroll far enough to show anything new: stop.
            if (sliceEnd <= y) {
                break;
            }

            showToast(`Capturing ${Math.round(((sliceEnd - region.top) / region.height) * 100)}%…`);

            const image = await createImageBitmap(dataUrlToBlob(await grabViewport()));

            shots.push({ image, from: y, to: sliceEnd, scrolledTo: position });
            y = sliceEnd;

            if (shots.length === 1 && keepBarsFirst) {
                hideFixedBars(hider, keep);
            }

            if (y < bottom - 0.5) {
                await wait(SHOT_INTERVAL);
            }
        }
    } finally {
        releaseBlurs();
        hider.remove();
        document.querySelectorAll('[data-ps-fixed]').forEach((element) => element.removeAttribute('data-ps-fixed'));
        scrollTo(scroller, start.x, start.y);
    }

    if (!shots.length) {
        throw new Error('nothing to capture');
    }

    // Only as tall as what was captured (a page may report more than it can scroll).
    const captured = { ...region, height: shots[shots.length - 1].to - region.top };

    return { blob: await stitch(shots, captured, view, type), region: captured, scroller };
}

function stitch(shots, region, view, type) {
    const scale = shots[0].image.width / innerWidth;
    const canvas = document.createElement('canvas');

    canvas.width = Math.max(1, Math.round(region.width * scale));
    canvas.height = Math.max(1, Math.min(Math.round(region.height * scale), MAX_CANVAS_HEIGHT));

    const context = canvas.getContext('2d');

    for (const shot of shots) {
        // Where the slice sits on the screen when the shot was taken.
        const screenLeft = view.left + (region.left - shot.scrolledTo.x);
        const screenTop = view.top + (shot.from - shot.scrolledTo.y);
        const height = shot.to - shot.from;

        context.drawImage(
            shot.image,
            Math.round(screenLeft * scale),
            Math.round(screenTop * scale),
            Math.round(region.width * scale),
            Math.round(height * scale),
            0,
            Math.round((shot.from - region.top) * scale),
            Math.round(region.width * scale),
            Math.round(height * scale),
        );
    }

    if (region.height * scale > MAX_CANVAS_HEIGHT) {
        showToast('Very long page: the image stops at the browser limit');
    }

    return new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
}

/**
 * The window when the document scrolls; otherwise the biggest scrolling panel.
 */
function pageScroller() {
    const page = document.documentElement;

    if (windowScrolls() && Math.max(page.scrollHeight, document.body?.scrollHeight ?? 0) > innerHeight + 4) {
        return window;
    }

    let best = window;
    let bestArea = 0;

    for (const element of document.body.querySelectorAll('*')) {
        if (!scrolls(element)) {
            continue;
        }

        const rect = element.getBoundingClientRect();
        const area = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0))
            * Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));

        if (area > bestArea) {
            best = element;
            bestArea = area;
        }
    }

    return best;
}

/**
 * False when the page switched window scrolling off (overflow hidden/clip on
 * <html>, or on <body> when <html> leaves it visible), as app layouts do.
 */
function windowScrolls() {
    const html = getComputedStyle(document.documentElement).overflowY;
    const viewport = html !== 'visible' || !document.body ? html : getComputedStyle(document.body).overflowY;

    return !/(hidden|clip)/.test(viewport);
}

/**
 * The nearest scrolling ancestor of `element`, or the window.
 */
function scrollerOf(element) {
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
        if (scrolls(node)) {
            return node;
        }
    }

    return window;
}

function scrolls(element) {
    if (element.scrollHeight <= element.clientHeight + 4 || element === layerHost || element === uiHost) {
        return false;
    }

    return /(auto|scroll|overlay)/.test(getComputedStyle(element).overflowY);
}

/**
 * The scroller's visible box on screen (inside its borders).
 */
function viewOf(scroller) {
    if (scroller === window) {
        return { left: 0, top: 0, width: innerWidth, height: innerHeight };
    }

    const rect = scroller.getBoundingClientRect();

    return {
        left: rect.left + scroller.clientLeft,
        top: rect.top + scroller.clientTop,
        width: scroller.clientWidth,
        height: scroller.clientHeight,
    };
}

function scrollPosition(scroller) {
    return scroller === window ? { x: scrollX, y: scrollY } : { x: scroller.scrollLeft, y: scroller.scrollTop };
}

function scrollTo(scroller, x, y) {
    scroller.scrollTo({ left: x, top: y, behavior: 'instant' });
}

/**
 * Hides fixed and sticky elements, except ones around or inside `keep`.
 */
export function hideFixedBars(style, keep = null) {
    for (const element of document.body.querySelectorAll('*')) {
        if (keep && (element.contains(keep) || keep.contains(element))) {
            continue;
        }

        const position = getComputedStyle(element).position;

        if (position === 'fixed' || position === 'sticky') {
            element.setAttribute('data-ps-fixed', '');
        }
    }

    style.textContent = '[data-ps-fixed] { visibility: hidden !important; }';
    document.documentElement.appendChild(style);
}

export function dataUrlToBlob(dataUrl) {
    const bytes = atob(dataUrl.split(',')[1]);
    const buffer = new Uint8Array(bytes.length);

    for (let index = 0; index < bytes.length; index++) {
        buffer[index] = bytes.charCodeAt(index);
    }

    return new Blob([buffer], { type: 'image/png' });
}
