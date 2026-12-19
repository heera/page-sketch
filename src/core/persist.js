/**
 * Keeps the sketch after a reload: every change is saved (debounced) in the
 * extension's own storage on this computer, one entry per page address, and
 * restored when the tool opens on that page again. Nothing leaves the browser.
 *
 * Only as the extension (chrome.storage); the console copy used for
 * development does not save.
 */
import { leaveOurFields } from '../util/dom.js';
import { sendSketchToPreview } from '../ui/screen-sizes.js';
import { stopStress } from '../page/stress.js';
import { state } from '../state.js';
import { clearHistory, record } from './history.js';
import { arrowHead } from '../draw/shapes.js';
import { createLabel, labels } from '../draw/labels.js';
import { defs, root, svg } from '../draw/layer.js';
import { rememberTargets, SCREEN_ATTRIBUTE, showScreenDrawings, TARGET_ATTRIBUTE } from '../draw/screens.js';
import { createNote, notes } from '../draw/notes.js';
import { insertions, restoreInsertions } from '../page/insert.js';
import { findTarget, isActive, loadOverride, overrides, putText, reapplyOverrides, writeOverrides } from '../page/overrides.js';
import { showNotice, showToast } from '../ui/toolbar.js';

const FORMAT = 1;
const SAVE_DELAY = 800;

/**
 * Saved sketches older than this are dropped when the tool starts.
 */
const MAX_AGE_DAYS = 60;

let saveTimer = 0;
let restoring = false;

export function canPersist() {
    return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

/**
 * Saves a moment after the last change, so typing and dragging stay smooth.
 */
export function saveSoon() {
    // The screen sizes panel follows every change; its own copy never saves,
    // but in edit mode it hands each change to the tab.
    if (state.preview) {
        if (state.editAt) {
            sendFrameEdit();
        }

        return;
    }

    sendSketchToPreview();

    if (!canPersist() || restoring) {
        return;
    }

    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, SAVE_DELAY);
}

let lastFrameSketch = '';

/**
 * Inside the screen sizes frame in edit mode: the edited sketch goes to the
 * tab, which keeps it per width (at-width.js). Only when something changed.
 */
function sendFrameEdit() {
    const sketch = sketchSnapshot();
    const key = JSON.stringify([sketch.overrides, sketch.insertions]);

    if (key !== lastFrameSketch) {
        lastFrameSketch = key;
        window.parent.postMessage({ type: 'page-sketch:frame-edit', sketch }, location.origin);
    }
}

/**
 * What the tab just sent the frame: not an edit of its own.
 */
export function acceptFrameSketch(sketch) {
    showSketch(sketch);

    const now = sketchSnapshot();

    lastFrameSketch = JSON.stringify([now.overrides, now.insertions]);
}

async function save() {
    // While the original page shows, drawings would be tied to the wrong spots: they keep the last ones.
    if (!state.comparing) {
        rememberTargets();
    }

    const sketch = collect();

    try {
        if (isBlank(sketch)) {
            await chrome.storage.local.remove(pageKey());
        } else {
            await chrome.storage.local.set({ [pageKey()]: sketch });
        }
    } catch (error) {
        // Storage full or extension reloaded: keep working, just say it once.
        showNotice(`Could not save this sketch (${error.message}). It stays until you reload.`);
    }
}

/**
 * Brings back the sketch saved for this page, if any. Changes whose element
 * cannot be found (the page changed) are counted and reported, never forced.
 */
export async function restoreSaved() {
    if (!canPersist()) {
        return;
    }

    dropOldSketches();

    const key = pageKey();
    const sketch = (await chrome.storage.local.get(key))[key];

    if (!sketch || sketch.format !== FORMAT) {
        return;
    }

    restoring = true;

    try {
        for (const saved of sketch.overrides) {
            loadOverride(saved);
        }

        restoreDrawings(sketch);
        restoreInsertions(sketch.insertions);
        reapplyOverrides();
        writeOverrides();
    } finally {
        restoring = false;
    }

    // One undo step takes the whole restored sketch away again.
    record();

    // Give the page a moment to render what the changes point at, then report.
    setTimeout(() => {
        const wanted = [...overrides.values()].filter(isActive);
        const found = wanted.filter((override) => findTarget(override)).length;
        const missing = wanted.length - found;
        const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
        // A move is one changed element; its stand-in copy is not an addition.
        const added = insertions.filter((item) => !item.removed && !item.movedFrom).length;
        const drawings = svg.querySelectorAll('.shape:not(.other-screen)').length;
        const noteCount = root.querySelectorAll('.note:not(.other-screen)').length;
        const parts = [
            found && count(found, 'changed element'),
            added && count(added, 'added element'),
            drawings && count(drawings, 'drawing'),
            noteCount && count(noteCount, 'note'),
        ].filter(Boolean);

        showNotice(
            `Restored your sketch from ${timeAgo(sketch.savedAt)}${parts.length ? `: ${parts.join(', ')}` : ''}.`
                + (missing ? ` ${missing} could not be found (the page changed).` : ''),
            { label: 'Start fresh', action: startFresh },
        );
    }, 1500);
}

/**
 * The Reset button: takes every change, addition and drawing away as one
 * undo step, so ⌘Z brings it all back (unlike Start fresh, which also
 * forgets the history).
 */
export function resetSketch() {
    stopStress();

    if (isBlank(collect())) {
        showToast('Nothing to reset yet');
        return;
    }

    wipe();
    record();
    showToast('Reset to the original page · ⌘Z brings your sketch back');
}

/**
 * Removes every change and drawing and forgets the saved sketch for this page.
 */
export function startFresh() {
    stopStress();
    wipe();
    clearHistory();
    saveSoon();
    showNotice('Started fresh: this page has no saved sketch now.');
}

/**
 * The whole sketch as plain data, detached from the live objects (for redo).
 */
export function sketchSnapshot() {
    rememberTargets();

    return JSON.parse(JSON.stringify(collect({ typedLabels: false })));
}

/**
 * Replaces what is on the page with a snapshot from sketchSnapshot().
 */
export function showSketch(sketch) {
    restoring = true;

    try {
        wipe();

        for (const saved of sketch.overrides) {
            loadOverride(saved);
        }

        restoreDrawings(sketch);
        restoreInsertions(sketch.insertions);
        reapplyOverrides();
        writeOverrides();
    } finally {
        restoring = false;
    }
}

/**
 * Everything the tool added or changed, as plain data. Without typedLabels, a
 * label still being typed for the first time is left out: it is not a change yet.
 */
function collect({ typedLabels = true } = {}) {
    const shapes = [...svg.querySelectorAll('.shape')];

    return {
        format: FORMAT,
        savedAt: Date.now(),
        overrides: [...overrides.values()].map((override) => ({ ...override })),
        insertions: insertions
            .filter((item) => !item.removed && !item.gaveUp)
            .map((item) => ({
                key: item.key,
                onlyAt: item.onlyAt ?? null,
                html: item.element.outerHTML,
                position: item.position,
                anchorPath: item.anchorPath,
                anchorId: item.anchorId,
                point: item.point,
                movedFrom: item.movedFrom ?? null,
            })),
        defs: defs.innerHTML,
        shapes: shapes.map((shape) => shape.outerHTML),
        labels: [...root.querySelectorAll('.label')]
            .map((element) => labels.get(element))
            .filter((item) => item?.element.querySelector('.label-text').textContent.trim())
            .filter((item) => typedLabels || item.recorded)
            .map((item) => ({
                shape: item.shape ? shapes.indexOf(item.shape) : -1,
                text: item.element.querySelector('.label-text').textContent,
                left: item.element.style.left,
                top: item.element.style.top,
                anchor: item.anchor,
                color: item.element.style.getPropertyValue('--c'),
                screen: item.element.getAttribute(SCREEN_ATTRIBUTE),
                target: item.element.getAttribute(TARGET_ATTRIBUTE),
            })),
        notes: [...root.querySelectorAll('.note')]
            .map((element) => notes.get(element))
            .filter(Boolean)
            .map((item) => ({
                anchorX: item.anchorX,
                anchorY: item.anchorY,
                left: item.note.style.left,
                top: item.note.style.top,
                color: item.note.style.getPropertyValue('--c'),
                text: item.note.querySelector('.note-text').textContent,
                screen: item.note.getAttribute(SCREEN_ATTRIBUTE),
                target: item.note.getAttribute(TARGET_ATTRIBUTE),
            })),
    };
}

function isBlank(sketch) {
    return (
        !sketch.overrides.some((override) => isActive(override))
        && !sketch.insertions.length
        && !sketch.shapes.length
        && !sketch.labels.length
        && !sketch.notes.length
    );
}

function restoreDrawings(sketch) {
    // Arrowheads are <marker>s in <defs>; recreate them by colour rather than trusting saved markup.
    for (const match of sketch.defs.matchAll(/ps-arrow-([0-9a-f]{3,8})/gi)) {
        arrowHead(`#${match[1]}`);
    }

    const template = document.createElementNS(svg.namespaceURI, 'g');
    const shapes = sketch.shapes.map((markup) => {
        template.innerHTML = markup;

        const shape = template.firstElementChild;

        if (shape) {
            svg.appendChild(shape);
        }

        return shape;
    });

    for (const saved of sketch.labels) {
        const shape = saved.shape >= 0 ? shapes[saved.shape] ?? null : null;
        const anchor = saved.anchor ?? { x: 0, y: 0, side: 'right' };
        const item = createLabel({ shape, ...anchor, restored: saved });

        if (!shape && saved.color) {
            item.element.style.setProperty('--c', saved.color);
        }

        tagScreen(item.element, saved);
    }

    for (const saved of sketch.notes) {
        const item = createNote(saved.anchorX, saved.anchorY, 0, 0, saved.color || state.color, saved);

        tagScreen(item.note, saved);
        tagScreen(item.leader, saved);
    }

    showScreenDrawings();
}

/**
 * Puts back the screen a drawing was made on and what it points at. Drawings
 * saved before they knew their screen belong to the current one.
 */
function tagScreen(node, { screen, target }) {
    if (screen) {
        node.setAttribute(SCREEN_ATTRIBUTE, screen);
    }

    if (target) {
        node.setAttribute(TARGET_ATTRIBUTE, target);
    }
}

/**
 * Takes every change and drawing off the page (texts go back to the original).
 */
function wipe() {
    // Removing a text that has the keyboard would run its own ending in the middle of this.
    leaveOurFields();

    for (const override of overrides.values()) {
        if (override.text !== null) {
            putText(findTarget(override), override.originalText);
        }
    }

    overrides.clear();

    for (const item of insertions) {
        item.removed = true;
        item.element.remove();
    }

    svg.querySelectorAll('.shape, .leader').forEach((node) => node.remove());
    root.querySelectorAll('.label, .note').forEach((node) => node.remove());
    state.selected = null;
    writeOverrides();
}

/**
 * One entry per page address without the part after #. Apps that switch screens
 * with # (#dashboard, #/settings) share one sketch, as they do while the tool is
 * open: each change only shows where its element is. Fixed when the tool starts,
 * so switching screens never saves under another address.
 */
const PAGE_KEY = `sketch:${location.origin}${location.pathname}${location.search}`;

function pageKey() {
    return PAGE_KEY;
}

async function dropOldSketches() {
    const all = await chrome.storage.local.get(null);
    const limit = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    const old = Object.keys(all).filter((key) => key.startsWith('sketch:') && (all[key]?.savedAt ?? 0) < limit);

    if (old.length) {
        await chrome.storage.local.remove(old);
    }
}

function timeAgo(time) {
    const minutes = Math.round((Date.now() - time) / 60000);

    if (minutes < 1) {
        return 'just now';
    }

    if (minutes < 60) {
        return `${minutes} min ago`;
    }

    const hours = Math.round(minutes / 60);

    return hours < 24 ? `${hours} h ago` : new Date(time).toLocaleDateString();
}
