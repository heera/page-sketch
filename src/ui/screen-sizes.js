/**
 * Screen sizes: the page at phone or tablet width, with the sketch applied,
 * in a floating panel (drag its top bar; double-click puts it back). Keep editing the full page; the panel
 * follows each change. Edit (in the panel's top bar) edits inside the frame instead: those changes apply at
 * that width and narrower (page/at-width.js).
 *
 * The panel holds a same-address frame. Page Sketch runs inside it in
 * preview mode (main.js startPreview: no toolbar, never saves) and gets the
 * sketch from here by postMessage, so nothing is applied twice and the saved
 * sketch is never touched from the frame.
 */
import { blurFrame } from '../draw/blur-cover.js';
import { blurs } from '../draw/layer.js';
import { state } from '../state.js';
import { showSketch, sketchSnapshot } from '../core/persist.js';
import { record, redo, undo } from '../core/history.js';
import { activate } from '../core/lifecycle.js';
import { applyFrameSketch, flattenSketch } from '../page/at-width.js';
import { closeStylesPanel } from './styles-panel.js';
import { bar, closeMenus, guidesBox, hoverBox, icon, selBox, toolbarMoves, ui } from './toolbar.js';

export const PREVIEW_NAME = 'page-sketch-preview';

/**
 * Common screens in CSS px. Phones and tablets (`turns`) start upright and rotate;
 * laptops and desktops are always landscape.
 */
export const DEVICES = [
    { id: 'phone-small', label: 'Small phone (Android)', width: 360, height: 780, turns: true },
    { id: 'phone', label: 'iPhone', width: 390, height: 844, turns: true },
    { id: 'phone-large', label: 'Large phone', width: 430, height: 932, turns: true },
    { id: 'tablet', label: 'Tablet (iPad)', width: 768, height: 1024, turns: true },
    { id: 'tablet-large', label: 'Large tablet (iPad Pro)', width: 1024, height: 1366, turns: true },
    // Default "looks like" sizes, not the panels' pixels: a 13" MacBook Air shows 1470 wide.
    { id: 'laptop-small', label: 'Small laptop', width: 1280, height: 800 },
    { id: 'laptop', label: 'Windows laptop', width: 1366, height: 768 },
    { id: 'macbook-13', label: 'MacBook Air 13"', width: 1470, height: 956 },
    { id: 'macbook-15', label: 'MacBook Air 15"', width: 1710, height: 1112 },
    { id: 'desktop', label: 'Desktop', width: 1920, height: 1080 },
];

/**
 * How long the page may take to load before the panel says it could not.
 */
const READY_TIMEOUT = 15000;

/**
 * Where the panel was dragged to, kept for every page.
 */
const POSITION_KEY = 'ui:screen-sizes-position';

let panel;
let frame;
let device = DEVICES[1];
let rotated = false;
// A custom width fills the panel's height; a device keeps its own screen shape.
let width = 390;
let height = 0;
let ready = false;
let readyTimer = 0;
let sendTimer = 0;
// The frame already shows what it just sent us: no need to send it back.
let skipNextSend = false;

export function screenSizesOpen() {
    return Boolean(panel && !panel.hidden);
}

export function toggleScreenSizes() {
    if (screenSizesOpen()) {
        closeScreenSizes();
    } else {
        openScreenSizes();
    }
}

/**
 * Opens the panel at `size` px wide. `url` is for tests (the page itself otherwise).
 */
export function openScreenSizes(size = device?.id ?? width, { url = location.href } = {}) {
    build();
    panel.hidden = false;
    state.screenSizes = true;

    if (typeof size === 'number') {
        setWidth(size);
    } else {
        setDevice(size);
    }

    if (!frame.src || frame.dataset.url !== url) {
        load(url);
    }
}

/**
 * For a picture at `size` px (share file, width-shots.js): the panel at that
 * width, as a device when one is that wide, with the latest sketch in it.
 * Returns the frame, or null when the page cannot be shown in a frame.
 */
export async function showWidthForPicture(size, { url = location.href } = {}) {
    const same = DEVICES.find((item) => item.width === size);

    openScreenSizes(same ? same.id : size, { url });

    if (same) {
        setDevice(same.id, false);
    }

    for (let waited = 0; !ready && waited < READY_TIMEOUT; waited += 100) {
        await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (!ready) {
        return null;
    }

    send();

    return frame;
}

/**
 * How the panel is now, to put it back with restoreScreenSizes().
 */
export function screenSizesSnapshot() {
    return { open: screenSizesOpen(), device: device?.id ?? null, rotated, width, url: frame?.dataset.url ?? null };
}

export function restoreScreenSizes(saved) {
    if (!saved.open) {
        closeScreenSizes();
        return;
    }

    openScreenSizes(saved.device ?? saved.width, { url: saved.url ?? location.href });

    if (saved.device) {
        setDevice(saved.device, saved.rotated);
    }
}

export function closeScreenSizes() {
    if (!panel) {
        return;
    }

    setFrameEditing(false);

    panel.hidden = true;
    state.screenSizes = false;
    clearTimeout(readyTimer);
    ready = false;
    // The copy of the page stops running (its timers, video, requests).
    frame.removeAttribute('src');
    delete frame.dataset.url;
}

/**
 * Called after every change (persist.js saveSoon): the panel shows it a moment later.
 */
export function sendSketchToPreview() {
    if (!screenSizesOpen() || !ready) {
        return;
    }

    if (skipNextSend) {
        skipNextSend = false;
        return;
    }

    clearTimeout(sendTimer);
    sendTimer = setTimeout(send, 150);
}

/**
 * The sketch as it looks at the frame's width (per-width changes merged in),
 * and whether the frame is being edited, at which width.
 */
function send() {
    clearTimeout(sendTimer);
    frame.contentWindow?.postMessage(
        {
            type: 'page-sketch:preview-sketch',
            sketch: flattenSketch(sketchSnapshot(), width),
            editAt: state.frameEditing ? width : null,
        },
        location.origin,
    );
    // Once the frame has drawn it: what is blurred on the page is private there too.
    clearTimeout(blurTimer);
    blurTimer = setTimeout(blurFrameNow, 150);
}

let blurTimer = 0;

/**
 * Again every second while something is blurred: the page in the frame loads and rebuilds its parts.
 */
function blurFrameNow() {
    if (!screenSizesOpen()) {
        return;
    }

    try {
        blurFrame(frame.contentDocument);
    } catch {
        // The frame left for another site, or is loading.
    }

    if (blurs.children.length) {
        blurTimer = setTimeout(blurFrameNow, 1000);
    }
}

/**
 * Edit inside the frame (its own toolbar shows in place of this page's), or stop.
 */
export function setFrameEditing(on) {
    if (Boolean(on) === state.frameEditing) {
        return;
    }

    state.frameEditing = Boolean(on);
    panel.querySelector('.edit').classList.toggle('on', state.frameEditing);
    panel.querySelector('.edit').textContent = state.frameEditing ? 'Done' : 'Edit';
    pauseThisPage(state.frameEditing);

    if (ready) {
        send();
    }
}

/**
 * While the frame is edited, this page's own toolbar and outlines step aside
 * and its tool ignores the page (the panel stays).
 */
function pauseThisPage(on) {
    for (const node of [bar, hoverBox, selBox, guidesBox]) {
        node.style.visibility = on ? 'hidden' : '';
    }

    if (on) {
        closeMenus();
        closeStylesPanel();
        Object.assign(state, { selected: null, hovered: null, drag: null, active: false });
    } else {
        activate();
    }
}

/**
 * A change made in the frame: kept for its width and smaller, as one undo step here.
 */
function applyFrameEdit(frameSketch) {
    const now = sketchSnapshot();
    const result = applyFrameSketch(now, frameSketch, width);

    if (JSON.stringify([result.sketch.overrides, result.sketch.insertions]) === JSON.stringify([now.overrides, now.insertions])) {
        if (result.refused.length) {
            send();
        }
    } else {
        skipNextSend = !result.resend;
        showSketch(result.sketch);
        record();
    }

    frame.contentWindow?.postMessage({ type: 'page-sketch:frame-applied', everySize: result.everySize, refused: result.refused }, location.origin);
}

function load(url) {
    ready = false;
    showEditable();
    showMessage('');
    frame.dataset.url = url;
    frame.src = url;
    clearTimeout(readyTimer);
    readyTimer = setTimeout(() => {
        if (!ready) {
            showMessage('This page did not load in the preview in time, or Page Sketch could not run inside it. Try ↻.');
        }
    }, READY_TIMEOUT);
}

/**
 * Each load of the frame (also after a link click inside it) gets Page Sketch again.
 */
function onFrameLoad() {
    if (!frame.dataset.url) {
        return;
    }

    ready = false;
    showEditable();
    // A toolbar the page before this one lent us (it left while being edited).
    document.querySelectorAll('page-sketch[data-frame-toolbar]').forEach((host) => host.remove());

    // A site that refuses frames (X-Frame-Options, frame-ancestors) leaves an error page we cannot read.
    let document_ = null;

    try {
        document_ = frame.contentDocument;
    } catch {
        // Cross-origin: blocked, or the page sent the frame elsewhere.
    }

    if (!document_ || document_.URL === 'about:blank') {
        clearTimeout(readyTimer);
        showMessage('This site does not allow itself to be shown in a frame, so screen sizes cannot preview it. Try your browser\'s device mode (DevTools) instead.');
        return;
    }

    // Edits belong to this tab's page: another page in the frame is only to look at.
    samePage = pageOf(document_.URL) === pageOf(frame.dataset.url);

    if (!samePage) {
        setFrameEditing(false);
    }

    showEditable();

    if (globalThis.chrome?.runtime?.id) {
        chrome.runtime.sendMessage({ type: 'page-sketch:preview' }).catch(() => {});
    } else {
        // Without the extension (the self-test), the module is loaded into the frame directly.
        const script = document_.createElement('script');

        script.type = 'module';
        script.textContent = `import(${JSON.stringify(new URL('../main.js', import.meta.url).href)}).then((tool) => tool.startPreview());`;
        document_.head.append(script);
    }
}

/**
 * A page address without the part after #, as the saved sketch counts pages.
 */
function pageOf(url) {
    const { origin, pathname, search } = new URL(url, location.href);

    return `${origin}${pathname}${search}`;
}

function onMessage(event) {
    if (event.source !== frame?.contentWindow || event.origin !== location.origin) {
        return;
    }

    const type = event.data?.type;

    if (type === 'page-sketch:frame-edit' && state.frameEditing) {
        applyFrameEdit(event.data.sketch);
    } else if (type === 'page-sketch:frame-undo' && state.frameEditing) {
        undo();
    } else if (type === 'page-sketch:frame-redo' && state.frameEditing) {
        redo();
    } else if (type === 'page-sketch:frame-done') {
        setFrameEditing(false);
    }

    if (type !== 'page-sketch:preview-ready') {
        return;
    }

    ready = true;
    clearTimeout(readyTimer);
    showEditable();
    showMessage('');
    send();
}

/**
 * A device from DEVICES by id, upright or turned (rotate).
 */
export function setDevice(id, turn = rotated) {
    device = DEVICES.find((item) => item.id === id) ?? DEVICES[1];
    // Turned stays turned from phone to tablet; a laptop is never on its side.
    rotated = Boolean(device.turns && turn);
    width = rotated ? device.height : device.width;
    height = rotated ? device.width : device.height;
    show();
}

/**
 * Any width; the height is the panel's.
 */
export function setWidth(size) {
    device = null;
    width = Math.max(240, Math.min(2560, Math.round(Number(size) || 390)));
    height = 0;
    show();
}

export function rotate() {
    if (device?.turns) {
        setDevice(device.id, !rotated);
    }
}

function show() {
    panel.querySelector('select').value = device?.id ?? 'custom';
    panel.querySelector('input').value = width;
    panel.querySelector('.rotate').disabled = !device?.turns;
    panel.querySelector('.rotate').classList.toggle('on', rotated && Boolean(device));
    fit();

    // A new width: the frame needs the look for it (and edits go to the new width).
    if (ready) {
        send();
    }
}

/**
 * The frame is `width` px wide inside; shrunk to fit when that is more than half the window.
 */
function fit() {
    if (!screenSizesOpen()) {
        return;
    }

    const room = Math.max(260, innerWidth * 0.5 - 24);
    const tall = innerHeight - panel.querySelector('header').offsetHeight - panel.querySelector('.note').offsetHeight - 36;

    sizeTo(room, tall);

    // The toolbar right under the panel would hide its bottom (the size line): end above it.
    // Measured again after each try, as the size line may wrap onto another line.
    const barBox = bar.getBoundingClientRect();
    let fitted = tall;

    for (let tries = 0; tries < 3; tries++) {
        const box = panel.getBoundingClientRect();
        const under = barBox.width > 0 && barBox.left < box.right && box.left < barBox.right && barBox.top < box.bottom + 8 && barBox.top > box.top;

        if (!under || fitted <= 160) {
            return;
        }

        fitted = Math.max(160, fitted - (box.bottom + 8 - barBox.top));
        sizeTo(room, fitted);
    }
}

/**
 * Sizes the frame and the panel around it: at most `room` wide, `tall` high.
 */
function sizeTo(room, tall) {
    // A device keeps its shape (both sides fit); a custom width takes the full height.
    const scale = Math.min(1, room / width, height ? tall / height : 1);
    const frameHeight = height || tall / scale;

    Object.assign(frame.style, { width: `${width}px`, height: `${frameHeight}px`, transform: `scale(${scale})` });
    Object.assign(panel.querySelector('.stage').style, {
        width: `${Math.ceil(width * scale)}px`,
        height: `${Math.ceil(frameHeight * scale)}px`,
    });
    // The panel is as wide as the screen it shows; its controls wrap to fit.
    panel.style.width = `${Math.ceil(width * scale) + 26}px`;
    panel.querySelector('.scale').textContent = `${width} × ${height || Math.round(frameHeight)}${scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''}`;
}

/**
 * Whether the page in the frame is this tab's page (another one is only to look at).
 */
let samePage = true;

/**
 * Edit works once Page Sketch runs in the frame (not while loading, nor on a site that
 * refuses frames or where the tool could not start), on this tab's page.
 */
function showEditable() {
    const edit = panel.querySelector('.edit');

    edit.disabled = !ready || !samePage;
    edit.title = !samePage
        ? 'Edit works on the page this tab shows: go back to it in the panel (or ↻)'
        : ready
            ? 'Edit here: changes apply at this width and narrower, the full page keeps its look'
            : 'Edit works once the page shows in this panel with Page Sketch running in it';
}

function showMessage(text) {
    const message = panel.querySelector('.message');

    message.textContent = text;
    message.hidden = !text;
}

function build() {
    if (panel) {
        return;
    }

    panel = document.createElement('div');
    panel.className = 'screens';
    panel.hidden = true;
    panel.innerHTML = `
        <header>
            <select aria-label="Screen">
                ${DEVICES.map((item) => `<option value="${item.id}">${item.label} · ${item.width}×${item.height}</option>`).join('')}
                <option value="custom">Custom width</option>
            </select>
            <button class="rotate" title="Portrait / landscape">${icon('rotate')}</button>
            <label class="custom"><input type="number" min="240" max="2560" step="10" aria-label="Width in px"> px</label>
            <button class="edit" title="Edit here: changes apply at this width and narrower, the full page keeps its look">Edit</button>
            <button class="reload" title="Load the page again">${icon('reset')}</button>
            <button class="close" title="Close (W or Esc)">${icon('close')}</button>
        </header>
        <div class="stage">
            <iframe name="${PREVIEW_NAME}" title="This page at another screen width"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
            <p class="message" hidden></p>
        </div>
        <p class="note"><span class="scale"></span> · Your changes at this size. Drawings stay on the full page.</p>`;
    frame = panel.querySelector('iframe');
    frame.addEventListener('load', onFrameLoad);
    panel.querySelector('select').addEventListener('change', (event) => {
        if (event.target.value === 'custom') {
            setWidth(width);
            panel.querySelector('input').focus();
        } else {
            setDevice(event.target.value);
        }
    });
    panel.querySelector('.rotate').addEventListener('click', rotate);
    panel.querySelector('input').addEventListener('change', (event) => setWidth(event.target.value));
    panel.querySelector('.edit').addEventListener('click', () => setFrameEditing(!state.frameEditing));
    panel.querySelector('.reload').addEventListener('click', () => load(frame.dataset.url ?? location.href));
    panel.querySelector('.close').addEventListener('click', closeScreenSizes);
    makeMovable(panel.querySelector('header'));

    try {
        chrome.storage.local.get(POSITION_KEY).then((items) => items[POSITION_KEY] && place(items[POSITION_KEY])).catch(() => {});
    } catch {
        // No extension storage: it starts at the top left.
    }
    window.addEventListener('message', onMessage);
    window.addEventListener('resize', fit);
    // The toolbar moved (toolbar.js): out of the way, or now over the panel.
    toolbarMoves.addEventListener('moved', fit);
    ui.append(panel);
}

/**
 * Puts the panel at `left`/`top`, always with its top bar inside the window.
 */
function place({ left, top }) {
    const box = panel.getBoundingClientRect();

    panel.style.left = `${Math.max(0, Math.min(innerWidth - Math.min(box.width, 120), left))}px`;
    panel.style.top = `${Math.max(0, Math.min(innerHeight - 40, top))}px`;
}

/**
 * Drag the top bar (not its controls) to move the panel; double-click puts it back.
 */
function makeMovable(header) {
    header.addEventListener('pointerdown', (event) => {
        if (event.target.closest('button, select, input, label')) {
            return;
        }

        event.preventDefault();

        const box = panel.getBoundingClientRect();
        const offset = { x: event.clientX - box.left, y: event.clientY - box.top };
        const move = (moveEvent) => place({ left: moveEvent.clientX - offset.x, top: moveEvent.clientY - offset.y });
        const stop = () => {
            window.removeEventListener('pointermove', move, true);
            window.removeEventListener('pointerup', stop, true);
            remember({ left: parseFloat(panel.style.left), top: parseFloat(panel.style.top) });
            fit();
        };

        window.addEventListener('pointermove', move, true);
        window.addEventListener('pointerup', stop, true);
    });

    header.addEventListener('dblclick', (event) => {
        if (!event.target.closest('button, select, input, label')) {
            panel.style.removeProperty('left');
            panel.style.removeProperty('top');
            remember(null);
            fit();
        }
    });
}

function remember(position) {
    try {
        (position ? chrome.storage.local.set({ [POSITION_KEY]: position }) : chrome.storage.local.remove(POSITION_KEY)).catch(() => {});
    } catch {
        // No extension storage: kept for this visit.
    }
}
