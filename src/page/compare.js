/**
 * Before/after: shows the page as it was, then puts the sketch back.
 * Used by the O key (hold), the toolbar button, and the "before" pictures,
 * which hold the page still with whileTakingPictures().
 */
import { state } from '../state.js';
import { holdBlurs } from '../draw/blur-cover.js';
import { root } from '../draw/layer.js';
import { insertions } from './insert.js';
import { findTarget, overrideStyle, overrides, pauseOverrides, putText, scheduleOverrideCheck } from './overrides.js';
import { imageStyle } from './replace-image.js';
import { showComparing } from '../ui/toolbar.js';
import { nextFrames } from '../util/dom.js';

/**
 * What displayOriginal() changed, so displaySketch() can put exactly that back.
 */
let shown = null;

/**
 * Pictures are being taken: keys, the button and a lost focus switch nothing.
 */
let takingPictures = false;

/**
 * Esc or closing the tool while pictures are taken.
 */
let stopped = false;

/**
 * On while the page switches, so the other state shows at once instead of
 * through the page's own transitions.
 */
const stillStyle = document.createElement('style');

stillStyle.textContent = '*, *::before, *::after { transition: none !important; }';

/**
 * The page as it was. `byKey`: shown while O is held, so the badge says to let go.
 */
export function showOriginal(byKey = true) {
    if (!takingPictures) {
        displayOriginal(byKey);
    }
}

export function showSketch() {
    if (!takingPictures) {
        displaySketch();
    }
}

export function toggleCompare() {
    shown ? showSketch() : showOriginal(false);
}

export function isTakingPictures() {
    return takingPictures;
}

/**
 * Gives up on the pictures being taken and brings the sketch back now.
 */
export function stopPictures() {
    if (takingPictures) {
        stopped = true;
        displaySketch();
    }
}

/**
 * Called around every screenshot: ends the run once it was stopped.
 */
export function throwIfStopped() {
    if (stopped) {
        throw new Error('stopped');
    }
}

/**
 * Runs `take` (an async function that gets `original`, to call when it wants
 * the original page) with the sketch showing and nothing able to switch it.
 * Afterwards the sketch shows, also when `take` fails.
 */
export async function whileTakingPictures(take) {
    if (takingPictures) {
        throw new Error('the last picture is not finished yet');
    }

    takingPictures = true;
    stopped = false;

    try {
        displaySketch();
        await nextFrames(3);

        return await take(() => {
            throwIfStopped();
            displayOriginal(false);
        });
    } finally {
        displaySketch();
        // Added elements are back one frame later.
        await nextFrames(3);
        takingPictures = false;
        stopped = false;
    }
}

/**
 * Our stylesheet off, added elements out, original texts back, drawings
 * hidden. Re-renders are not corrected until displaySketch().
 */
function displayOriginal(byKey) {
    if (shown) {
        return;
    }

    const added = insertions.filter((item) => !item.removed && item.element.isConnected).map((item) => item.element);

    // Looked up while the added elements are still in: without them, an edited one would be
    // searched for by its path and the page's next element taken for it.
    shown = {
        edited: [...overrides.values()]
            .filter((override) => override.text !== null)
            .map((override) => ({ override, element: findTarget(override) }))
            .filter(({ element }) => element && !added.some((item) => item.contains(element))),
        drawingsHidden: root.classList.contains('hidden'),
        releaseBlurs: holdBlurs(),
    };

    state.comparing = true;
    pauseOverrides(true);
    document.documentElement.append(stillStyle);
    overrideStyle.media = 'not all';
    imageStyle.media = 'not all';
    added.forEach((element) => element.remove());
    shown.edited.forEach(({ override, element }) => putText(element, override.originalText));
    root.classList.add('hidden');
    showComparing(true, byKey);
}

function displaySketch() {
    if (!shown) {
        return;
    }

    const { edited, drawingsHidden, releaseBlurs } = shown;

    shown = null;
    overrideStyle.media = '';
    imageStyle.media = '';
    root.classList.toggle('hidden', drawingsHidden);

    // Elements the page rebuilt meanwhile are corrected by the check below.
    edited.forEach(({ override, element }) => element.isConnected && putText(element, override.text));
    pauseOverrides(false);
    state.comparing = false;
    showComparing(false);
    // Puts the added elements back where they belong.
    scheduleOverrideCheck();

    nextFrames(3).then(() => {
        releaseBlurs();

        if (!shown) {
            stillStyle.remove();
        }
    });
}
