/**
 * The share file: one .html anyone can open in a browser, no extension or
 * account needed. Before/after pictures of the full page, numbered markers on
 * the changed elements, the matching list, notes, and the CSS to copy.
 */
import { state } from '../state.js';
import { root } from '../draw/layer.js';
import { boxInCapture, captureFullPageDetailed } from '../export/png.js';
import { insertions } from '../page/insert.js';
import { findTarget, overrideStyle, overrides, pauseOverrides, putText, scheduleOverrideCheck } from '../page/overrides.js';
import { showToast } from '../ui/toolbar.js';
import { buildReport, isEmpty, toMarkdown } from './report.js';
import { renderShareFile } from './share-template.js';
import { nextFrames, wait } from '../util/dom.js';

/**
 * Above this, the "before" picture is left out to keep the file easy to send.
 */
const MAX_FILE_BYTES = 15 * 1024 * 1024;

/**
 * Chrome allows two screenshots a second; pause between the two captures.
 */
const BETWEEN_CAPTURES = 600;

export async function saveShareFile() {
    const report = buildReport();

    if (isEmpty(report)) {
        showToast('Nothing to share yet: change something, draw, or add a note');
        return;
    }

    const selected = state.selected;

    try {
        state.selected = null;

        const after = await captureFullPageDetailed('image/webp');
        const markers = markersFor(report, after);
        const changesPage = report.changes.length > 0 || report.additions.length > 0;
        let before = null;

        if (changesPage) {
            await wait(BETWEEN_CAPTURES);
            before = await captureBefore();
        }

        const afterUrl = await toDataUrl(after.blob);
        let beforeUrl = before ? await toDataUrl(before.blob) : null;

        if (beforeUrl && afterUrl.length + beforeUrl.length > MAX_FILE_BYTES) {
            beforeUrl = null;
            showToast('Long page: the "before" picture was left out to keep the file small');
        }

        const html = renderShareFile(report, {
            after: afterUrl,
            before: beforeUrl,
            markers,
            markdown: toMarkdown(report),
        });

        download(new Blob([html], { type: 'text/html' }), `${fileStem()}.html`);
        showToast('Share file saved · send it anywhere, it opens in any browser');
    } catch (error) {
        showToast(`Could not make the share file: ${error.message}`);
    } finally {
        state.selected = selected?.isConnected ? selected : null;
    }
}

/**
 * Numbered markers at each changed element's top-left corner, as percentages
 * of the picture so they stay in place at any zoom. Hidden elements get none.
 */
function markersFor(report, capture) {
    const markers = [];
    const place = (label, id, element) => {
        const rect = element?.isConnected ? element.getBoundingClientRect() : null;

        if (!rect || (!rect.width && !rect.height)) {
            return;
        }

        const box = boxInCapture(capture, rect);

        if (box.y + box.height < 0 || box.y > capture.region.height) {
            return;
        }

        markers.push({
            label,
            id,
            x: clampPercent(box.x / capture.region.width),
            y: clampPercent(box.y / capture.region.height),
            width: (box.width / capture.region.width) * 100,
            height: (box.height / capture.region.height) * 100,
        });
    };

    report.changes.forEach((change) => place(String(change.number), `c${change.number}`, change.element));
    report.additions.forEach((addition, index) => place('+', `a${index + 1}`, addition.element));

    return markers;
}

/**
 * The page as it was: our stylesheet off, added elements out, original texts
 * back, drawings hidden. Everything is put back afterwards, also on failure.
 */
export async function captureBefore() {
    const edited = [...overrides.values()].filter((override) => override.text !== null);
    const added = insertions.filter((item) => !item.removed && item.element.isConnected);
    const drawingsHidden = root.classList.contains('hidden');

    pauseOverrides(true);

    try {
        overrideStyle.media = 'not all';
        added.forEach((item) => item.element.remove());

        for (const override of edited) {
            putText(findTarget(override), override.originalText);
        }

        root.classList.add('hidden');
        await nextFrames(2);

        return await captureFullPageDetailed('image/webp');
    } finally {
        overrideStyle.media = '';
        root.classList.toggle('hidden', drawingsHidden);

        for (const override of edited) {
            putText(findTarget(override), override.text);
        }

        pauseOverrides(false);
        // Puts the added elements back where they belong.
        scheduleOverrideCheck();
    }
}

function toDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.addEventListener('load', () => resolve(String(reader.result)));
        reader.addEventListener('error', () => reject(reader.error));
        reader.readAsDataURL(blob);
    });
}

function download(blob, name) {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });

    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function fileStem() {
    return `page-sketch-${location.hostname}-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}`;
}

function clampPercent(fraction) {
    return Math.min(Math.max(fraction * 100, 0), 100);
}
