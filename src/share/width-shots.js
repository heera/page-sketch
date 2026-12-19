/**
 * Pictures for the share file of the page at each width that has its own
 * changes (made in the screen sizes panel, page/at-width.js): the panel shows
 * the page at that width, scrolled to the first change there; one screenshot
 * of the tab is cut down to the frame, with numbered markers on the changes.
 */
import { ID_ATTRIBUTE, KEY_ATTRIBUTE } from '../config.js';
import { blurFrame } from '../draw/blur-cover.js';
import { layerHost, svg } from '../draw/layer.js';
import { screenshot } from '../export/png.js';
import { restoreScreenSizes, screenSizesSnapshot, showWidthForPicture } from '../ui/screen-sizes.js';
import { showToast, uiHost } from '../ui/toolbar.js';
import { nextFrames, wait } from '../util/dom.js';

/**
 * Chrome allows two screenshots a second.
 */
const BETWEEN_CAPTURES = 600;

/**
 * Room above the first change, so it is not glued to the top edge.
 */
const SCROLL_MARGIN = 40;

/**
 * [{ width, image, markers }] for each width with changes, widest first.
 * `capture` takes a screenshot of the tab (a data URL); `url` is for tests.
 * Returns what it has so far when the page cannot be shown in a frame.
 */
export async function widthShots(report, { capture = captureTab, url = location.href } = {}) {
    const widths = widthsIn(report);

    if (!widths.length) {
        return [];
    }

    const saved = screenSizesSnapshot();
    const shots = [];

    try {
        for (const width of widths) {
            const frame = await showWidthForPicture(width, { url });

            if (!frame) {
                break;
            }

            const targets = targetsAt(report, width, frame.contentDocument);

            scrollToFirst(frame.contentWindow, targets);
            await wait(400);
            await nextFrames(2);

            if (shots.length) {
                await wait(BETWEEN_CAPTURES);
            }

            // Last thing before the picture: the page in the frame may have built more meanwhile.
            if (!blurFrame(frame.contentDocument)) {
                showToast(`Picture at ${width}px left out: something you blurred could not be found there to blur it`);
                await wait(1500);
                continue;
            }

            await nextFrames(2);

            const picture = await capture();

            shots.push({ width, ...(await cropToFrame(picture, frame, targets)) });
        }
    } finally {
        restoreScreenSizes(saved);
    }

    return shots;
}

/**
 * Every width something was changed, moved or added at.
 */
export function widthsIn(report) {
    const widths = new Set();

    for (const change of report.changes) {
        (change.sizes ?? []).forEach((size) => widths.add(size.width));

        if (change.movedAt) {
            widths.add(change.movedAt);
        }
    }

    report.additions.forEach((addition) => addition.onlyAt && widths.add(addition.onlyAt));

    return [...widths].sort((a, b) => b - a);
}

/**
 * The changed elements inside the frame, labelled as in the report.
 */
function targetsAt(report, width, doc) {
    const targets = [];
    const find = (selector) => {
        try {
            return doc.querySelector(selector);
        } catch {
            return null;
        }
    };

    report.changes.forEach((change) => {
        const moved = change.movedAt === width;

        if (!moved && !(change.sizes ?? []).some((size) => size.width === width)) {
            return;
        }

        const element = moved
            ? find(`[${KEY_ATTRIBUTE}="${change.moveKey}"]`)
            : find(`[${ID_ATTRIBUTE}="${change.id}"]`) ?? find(change.selector);

        targets.push({ label: String(change.number), id: `c${change.number}-w${width}`, element });
    });

    report.additions.forEach((addition, index) => {
        if (addition.onlyAt === width) {
            targets.push({ label: '+', id: `a${index + 1}-w${width}`, element: find(`[${KEY_ATTRIBUTE}="${addition.key}"]`) });
        }
    });

    return targets.filter((target) => target.element);
}

function scrollToFirst(win, targets) {
    const tops = targets
        .map((target) => target.element.getBoundingClientRect())
        .filter((rect) => rect.width || rect.height)
        .map((rect) => rect.top + win.scrollY);

    win.scrollTo(0, tops.length ? Math.max(0, Math.min(...tops) - SCROLL_MARGIN) : 0);
}

/**
 * The frame's part of the tab screenshot, and the markers as percentages of it.
 */
async function cropToFrame(picture, frame, targets) {
    const image = await loadImage(picture);
    const pixels = image.naturalWidth / innerWidth;
    const box = frame.getBoundingClientRect();
    const crop = {
        left: Math.max(0, box.left),
        top: Math.max(0, box.top),
        right: Math.min(innerWidth, box.right),
        bottom: Math.min(innerHeight, box.bottom),
    };
    const width = Math.max(1, crop.right - crop.left);
    const height = Math.max(1, crop.bottom - crop.top);
    const canvas = Object.assign(document.createElement('canvas'), {
        width: Math.round(width * pixels),
        height: Math.round(height * pixels),
    });

    canvas
        .getContext('2d')
        .drawImage(image, crop.left * pixels, crop.top * pixels, width * pixels, height * pixels, 0, 0, canvas.width, canvas.height);

    // Inside the frame, sizes are the page's own; on the tab they are scaled to fit the panel.
    const scale = box.width / frame.contentWindow.innerWidth;
    const markers = [];

    for (const target of targets) {
        const rect = target.element.getBoundingClientRect();
        const x = box.left + rect.left * scale - crop.left;
        const y = box.top + rect.top * scale - crop.top;

        if ((!rect.width && !rect.height) || y + rect.height * scale < 0 || y > height) {
            continue;
        }

        markers.push({
            label: target.label,
            id: target.id,
            x: clampPercent(x / width),
            y: clampPercent(y / height),
            width: ((rect.width * scale) / width) * 100,
            height: ((rect.height * scale) / height) * 100,
        });
    }

    return { image: canvas.toDataURL('image/webp', 0.9), markers };
}

/**
 * The tab as it looks, with only the panel's frame showing of our own things.
 */
async function captureTab() {
    uiHost.setAttribute('data-capturing-frame', '');
    layerHost.style.setProperty('visibility', 'hidden', 'important');
    svg.classList.add('capturing');

    try {
        await nextFrames(2);

        return await screenshot();
    } finally {
        uiHost.removeAttribute('data-capturing-frame');
        layerHost.style.removeProperty('visibility');
        svg.classList.remove('capturing');
    }
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('could not read the screenshot'));
        image.src = src;
    });
}

function clampPercent(fraction) {
    return Math.min(Math.max(fraction * 100, 0), 100);
}
