/**
 * Everything that teaches the tool: instant tooltips on toolbar buttons,
 * the Help menu (how it works + shortcuts) and the one-time welcome card.
 */
import { platformKeys } from '../util/keys.js';
import { DEMO_URL, SHORTCUTS } from '../config.js';
import { canPersist } from '../core/persist.js';

/**
 * The welcome card: only what the first minute needs. The rest is under ? (STEPS).
 */
const FIRST_STEPS = [
    ['Change', 'Click anything and drag it, or double-click text to edit it. Styles (S) changes colours and sizes.'],
    ['Compare', 'Hold O to see the original page.'],
    ['Hand it over', 'Share & export: <b>Copy for AI agent</b> for Claude Code, Cursor or Copilot, or a share file or notes for a developer.'],
];

/**
 * The four things to know, shown in the Help menu.
 */
const STEPS = [
    ['Change', 'Select anything (V) and drag it (Shift+drag puts it before or after another element), resize it from any side, or double-click text to edit it. Hold Alt and point to measure. Styles (S) changes colours, sizes and spacing, also just for hover, focus or pressed.'],
    ['Add', 'Add ready-made pieces or your own HTML; copy and paste elements; drop an image onto the page, or onto a picture to replace it.'],
    ['Explain', 'Draw arrows, boxes and notes (A, R, N) to say why; Blur (K) hides private details. Screen sizes (W) shows it on a phone; Edit there changes only that width and narrower.'],
    ['Share', 'Share & export: a task for your AI coding agent, a share file anyone can open, notes to paste in an issue or chat, a picture (also before/after side by side), or a screen recording.'],
];

const PRIVACY = 'Your sketch is saved only in this browser, for this page, and comes back when you open the tool again. Nothing is sent anywhere.';

let ui;
let tip;
let showTimer = 0;

/**
 * Builds the tooltip, Help menu and welcome card inside the toolbar's shadow root.
 */
export function createHelp(shadowRoot, bar) {
    ui = shadowRoot;
    tip = Object.assign(document.createElement('div'), { className: 'tip-pop' });
    tip.setAttribute('role', 'tooltip');
    bar.append(tip);

    const menu = ui.querySelector('.menu.help');

    menu.innerHTML = `
        <h3>How it works</h3>
        <ol class="steps">${stepsHtml(STEPS)}</ol>
        <p class="privacy">${PRIVACY}</p>
        <h3>Keyboard shortcuts</h3>
        <table>${SHORTCUTS.map(([keys, text]) => `<tr><td><kbd>${keys}</kbd></td><td>${text}</td></tr>`).join('')}</table>
        <button class="welcome-again">Show the welcome card again</button>`;
    menu.querySelector('.welcome-again').addEventListener('click', () => {
        menu.classList.remove('open');
        showWelcome();
    });

    for (const button of bar.querySelectorAll('[data-tip]')) {
        button.addEventListener('pointerenter', () => queueTip(button));
        button.addEventListener('pointerleave', hideTip);
        button.addEventListener('pointerdown', hideTip);
    }

    showWelcomeOnce();
}

/**
 * Marks a toolbar button for the tooltip: its name, its key and one line on what it does.
 */
export function describe(button, name, key = '', detail = '') {
    key = platformKeys(key);
    detail = platformKeys(detail);
    button.dataset.tip = name;
    button.dataset.key = key;
    button.dataset.detail = detail;
    button.removeAttribute('title');
    button.setAttribute('aria-label', key ? `${name} (${key})` : name);
}

function queueTip(button) {
    clearTimeout(showTimer);

    // Instant once one tip is showing, so moving along the bar reads like a list.
    showTimer = setTimeout(() => showTip(button), tip.classList.contains('show') ? 0 : 250);
}

function showTip(button) {
    if (ui.querySelector('.menu.open')) {
        return;
    }

    const { tip: name, key, detail } = button.dataset;

    tip.innerHTML = `<strong>${name}</strong>${key ? `<kbd>${key}</kbd>` : ''}${detail ? `<span>${detail}</span>` : ''}`;
    tip.classList.add('show');

    const bar = tip.parentElement.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    const center = box.left + box.width / 2 - bar.left;

    tip.style.left = `${Math.min(Math.max(center, half), bar.width - half)}px`;
}

function hideTip() {
    clearTimeout(showTimer);
    tip.classList.remove('show');
}

function stepsHtml(steps) {
    return steps.map(([name, text]) => `<li><strong>${name}</strong> ${text}</li>`).join('');
}

/**
 * The first time the tool opens (as the extension), a short card says what it does.
 */
async function showWelcomeOnce() {
    if (!canPersist()) {
        return;
    }

    const { welcomed } = await chrome.storage.local.get('welcomed');

    if (!welcomed) {
        showWelcome();
        chrome.storage.local.set({ welcomed: true });
    }
}

export function showWelcome() {
    ui.querySelector('.welcome')?.remove();

    const card = document.createElement('div');

    card.className = 'welcome';
    card.innerHTML = `
        <h2>Change this page, then hand it to your AI agent or a developer</h2>
        <p>Only you see the changes. They stay in this browser and nothing is sent anywhere.</p>
        <ol class="steps">${stepsHtml(FIRST_STEPS)}</ol>
        <div class="actions">
            <a class="demo" href="${DEMO_URL}" target="_blank" rel="noopener">Try it on a demo page</a>
            <button class="ok">Got it</button>
        </div>
        <p class="after">The demo opens in a new tab: click the Page Sketch icon there too. Help is under <b>?</b>.</p>`;

    // Already there: the page itself says what to do.
    card.querySelector('.demo').hidden = location.href.startsWith(DEMO_URL);
    card.querySelector('.after').hidden = location.href.startsWith(DEMO_URL);
    card.querySelector('.ok').addEventListener('click', () => card.remove());
    ui.querySelector('.bar').append(card);
    card.querySelector('.ok').focus();
}
