/**
 * Copy before/after picture: what is on screen now, as it was (left) and as
 * sketched (right), in one picture for a chat, an issue or a pull request.
 * The share file does the same for the full page; this is the quick one.
 */
import { root } from '../draw/layer.js';
import { copyPicture, dataUrlToBlob, grabViewport } from '../export/png.js';
import { isTakingPictures, whileTakingPictures } from '../page/compare.js';
import { insertions } from '../page/insert.js';
import { findTarget, isActive, overrides } from '../page/overrides.js';
import { showToast } from '../ui/toolbar.js';
import { wait } from '../util/dom.js';
import { buildReport, isEmpty } from './report.js';

/**
 * Chrome allows two screenshots a second.
 */
const BETWEEN_SHOTS = 600;

/**
 * How often a shot is taken again when the page scrolls under it (a trackpad's momentum).
 */
const TRIES = 4;

/**
 * Widest each half gets, in picture pixels: readable when zoomed in, still small enough to paste.
 */
const MAX_HALF_WIDTH = 1600;

const NOTHING_ON_SCREEN = 'none of your changes are on screen, scroll to one first';

export async function copyBeforeAfter() {
    // A double click: the first one is on its way.
    if (isTakingPictures()) {
        return;
    }

    if (isEmpty(buildReport())) {
        showToast('Nothing to compare yet: change something, draw, or add a note');
        return;
    }

    try {
        await copyPicture(takePicture(), 'Before/after copied · paste it into chat, an issue or a doc', 'before-after-');
    } catch (error) {
        showToast(`Could not copy the picture: ${error.message}`);
    }
}

async function takePicture() {
    const scrolled = scrollPositions(changedElements());

    try {
        return await whileTakingPictures((showOriginal) => takeBoth(showOriginal, scrolled));
    } finally {
        // Without its added elements the page may have been too short for this position.
        scrollBack(scrolled);
    }
}

async function takeBoth(showOriginal, scrolled) {
    const changed = changedElements();
    let seen = changed.some(isOnScreen);
    const after = await shoot(scrolled);

    showOriginal();
    // Also gives the page's own components time to settle.
    await wait(BETWEEN_SHOTS);
    // A hidden or moved-away element counts where it was.
    seen ||= changed.some(isOnScreen);

    if (!seen) {
        throw new Error(NOTHING_ON_SCREEN);
    }

    const before = await shoot(scrolled);

    if (before === after) {
        throw new Error(NOTHING_ON_SCREEN);
    }

    return sideBySide(
        await createImageBitmap(dataUrlToBlob(before)),
        await createImageBitmap(dataUrlToBlob(after)),
    );
}

/**
 * A screenshot with everything scrolled as in `scrolled`. Only the window and the panels
 * around a change must stand still: a strip of logos may scroll itself forever.
 */
async function shoot(scrolled) {
    for (let attempt = 0; attempt < TRIES; attempt++) {
        if (attempt) {
            await wait(BETWEEN_SHOTS);
        }

        scrollBack(scrolled);

        // What it came to: the original page may be shorter.
        const before = positionsNow(scrolled);
        const picture = await grabViewport();

        if (positionsNow(scrolled) === before) {
            return picture;
        }
    }

    throw new Error('the page keeps scrolling, try again once it stands still');
}

/**
 * The window and every scrolled panel: { element (null for the window), left, top, matters }.
 */
function scrollPositions(changed) {
    const panels = [...document.querySelectorAll('body *')].filter((element) => element.scrollTop || element.scrollLeft);

    return [
        { element: null, left: scrollX, top: scrollY, matters: true },
        ...panels.map((element) => ({
            element,
            left: element.scrollLeft,
            top: element.scrollTop,
            matters: changed.some((item) => element.contains(item)),
        })),
    ];
}

function scrollBack(scrolled) {
    for (const { element, left, top } of scrolled) {
        (element ?? window).scrollTo({ left, top, behavior: 'instant' });
    }
}

function positionsNow(scrolled) {
    return scrolled.filter((item) => item.matters).map(({ element }) => (element ? [element.scrollLeft, element.scrollTop] : [scrollX, scrollY])).join();
}

/**
 * What the sketch changed or added, and the drawings. Collected while it shows.
 */
function changedElements() {
    return [
        ...[...overrides.values()].filter(isActive).map(findTarget).filter(Boolean),
        ...insertions.filter((item) => !item.removed).map((item) => item.element),
        ...root.querySelectorAll('.shape, .note, .label'),
    ];
}

function isOnScreen(element) {
    const rect = element.getBoundingClientRect();

    // A straight line has no width or no height.
    return Boolean(rect.width || rect.height) && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight;
}

/**
 * Both screenshots next to each other, each under its name.
 */
function sideBySide(before, after) {
    const scale = Math.min(1, MAX_HALF_WIDTH / after.width);
    const width = Math.round(after.width * scale);
    const height = Math.round(after.height * scale);
    const gap = Math.max(8, Math.round(width * 0.015));
    const title = Math.max(28, Math.round(width * 0.04));
    const canvas = document.createElement('canvas');

    canvas.width = width * 2 + gap * 3;
    canvas.height = height + title + gap;

    const context = canvas.getContext('2d');

    context.fillStyle = '#52525b';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = `600 ${Math.round(title * 0.5)}px system-ui, sans-serif`;
    context.textBaseline = 'middle';
    context.imageSmoothingQuality = 'high';

    [['Before', before], ['After', after]].forEach(([name, image], index) => {
        const left = gap + index * (width + gap);

        context.fillStyle = '#fafafa';
        context.fillText(name, left, title / 2);
        context.drawImage(image, left, title, width, height);
    });

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('the browser could not make the picture'))), 'image/png');
    });
}
