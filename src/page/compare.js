/**
 * Before/after: shows the page as it was, then puts the sketch back.
 * Used by the O key (hold), the toolbar button, and the share file's "before" picture.
 */
import { state } from '../state.js';
import { root } from '../draw/layer.js';
import { insertions } from './insert.js';
import { findTarget, overrideStyle, overrides, pauseOverrides, putText, scheduleOverrideCheck } from './overrides.js';
import { imageStyle } from './replace-image.js';
import { showComparing } from '../ui/toolbar.js';

/**
 * What showOriginal() changed, so showSketch() can put exactly that back.
 */
let shown = null;

/**
 * The page as it was: our stylesheet off, added elements out, original texts
 * back, drawings hidden. Re-renders are not corrected until showSketch().
 * `byKey`: shown while O is held, so the badge says to let go.
 */
export function showOriginal(byKey = true) {
    if (shown) {
        return;
    }

    shown = {
        edited: [...overrides.values()].filter((override) => override.text !== null),
        drawingsHidden: root.classList.contains('hidden'),
    };

    state.comparing = true;
    pauseOverrides(true);
    overrideStyle.media = 'not all';
    imageStyle.media = 'not all';
    insertions.filter((item) => !item.removed && item.element.isConnected).forEach((item) => item.element.remove());

    for (const override of shown.edited) {
        putText(findTarget(override), override.originalText);
    }

    root.classList.add('hidden');
    showComparing(true, byKey);
}

export function showSketch() {
    if (!shown) {
        return;
    }

    const { edited, drawingsHidden } = shown;

    shown = null;
    overrideStyle.media = '';
    imageStyle.media = '';
    root.classList.toggle('hidden', drawingsHidden);

    for (const override of edited) {
        putText(findTarget(override), override.text);
    }

    pauseOverrides(false);
    state.comparing = false;
    showComparing(false);
    // Puts the added elements back where they belong.
    scheduleOverrideCheck();
}

export function toggleCompare() {
    shown ? showSketch() : showOriginal(false);
}
