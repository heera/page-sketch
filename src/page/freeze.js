/**
 * Freeze: keep menus, dropdowns and tooltips open while editing them.
 */
import { FROZEN_STATES, HOVER_EVENTS } from '../config.js';
import { state } from '../state.js';
import { bubble, freezeButton, showToast } from '../ui/toolbar.js';
import { isOurs } from '../util/dom.js';
import { textBeingEdited } from './text-edit.js';

export let freezeStyle;

/**
 * Adds the (empty) stylesheet that holds frozen :hover/:focus rules; called once by main.js.
 */
export function createFreezeStyle() {
    freezeStyle = document.createElement('style');
    freezeStyle.id = 'page-sketch-freeze';
    document.documentElement.appendChild(freezeStyle);
}

/**
 * Two things close a menu: CSS (:hover, :focus-within) and scripts
 * (mouseleave, blur, clicks outside). Freezing copies the page's
 * :hover/:focus rules onto attributes set on the elements that are
 * hovered or focused right now, and holds back the events scripts
 * listen to. Tooltips usually ignore the pointer; frozen ones are
 * made clickable so they can be selected and edited.
 */
export function freeze() {
    const states = [
        [':hover', 'hover'],
        [':focus-within', 'focus-within'],
        [':focus', 'focus'],
    ];

    for (const [selector, name] of states) {
        for (const element of document.querySelectorAll(selector)) {
            if (element.localName !== 'page-sketch') {
                element.setAttribute(`data-ps-${name}`, '');
            }
        }
    }

    for (const element of floatingUnclickables()) {
        element.setAttribute('data-ps-pick', '');
    }

    freezeStyle.textContent = [
        ...frozenStateRules(),
        '[data-ps-pick], [data-ps-pick] * { pointer-events: auto !important; }',
    ].join('\n');

    state.frozen = true;
    freezeButton.classList.add('on');
    bubble.classList.add('frozen');
    showToast('Frozen: menus and tooltips stay open · F to release');
}

export function unfreeze() {
    clearTimeout(state.freezeTimer);
    state.freezeTimer = 0;

    for (const element of document.querySelectorAll('[data-ps-hover], [data-ps-focus-within], [data-ps-focus], [data-ps-pick]')) {
        ['data-ps-hover', 'data-ps-focus-within', 'data-ps-focus', 'data-ps-pick'].forEach((name) =>
            element.removeAttribute(name),
        );
    }

    freezeStyle.textContent = '';
    if (state.frozen) {
        showToast('Released');
    }

    state.frozen = false;
    freezeButton.classList.remove('on');
    bubble.classList.remove('frozen');
}

/**
 * The button needs the pointer, which closes hover menus; so it waits
 * three seconds for you to point at the menu again.
 */
export function freezeAfterCountdown() {
    let seconds = 3;

    const tick = () => {
        if (seconds === 0) {
            state.freezeTimer = 0;
            freeze();
            return;
        }

        showToast(`Point at the menu · freezing in ${seconds--}…`);
        state.freezeTimer = setTimeout(tick, 1000);
    };

    tick();
}

export function toggleFreeze() {
    state.frozen ? unfreeze() : freeze();
}

export function blockWhileFrozen(event) {
    if (!state.frozen || isOurs(event)) {
        return;
    }

    if (event.target instanceof Node && textBeingEdited()?.contains(event.target)) {
        return;
    }

    event.stopImmediatePropagation();
}

/**
 * A tool on (not Interact): the page's scripts hear no hover or pointer movement.
 * Otherwise a site lays its own preview or popup over what is pointed at
 * (youtube.com), and that is what gets picked. Interact gives hover back, to
 * open a menu before freezing it. Listens on the document, so our own window
 * listeners (outlines, drags) still hear everything first.
 */
export function holdHover(event) {
    // The Freeze countdown is for pointing at a menu to open it: hover gets through then too.
    const open = state.mode === 'browse' || state.freezeTimer;

    if (!state.active || state.minimized || open || !HOVER_EVENTS.has(event.type) || isOurs(event)) {
        return;
    }

    if (event.target instanceof Node && textBeingEdited()?.contains(event.target)) {
        return;
    }

    event.stopImmediatePropagation();
}

/**
 * Every :hover / :focus / :active rule the page has, rewritten to match our
 * attributes instead, inside the same @media / @supports wrappers.
 * Stylesheets from other domains cannot be read and are skipped.
 */
export function frozenStateRules() {
    const rules = [];
    const swap = (match, name) => `[data-ps-${name === 'focus-visible' ? 'focus' : name}]`;

    const walk = (list, wrap) => {
        for (const rule of list) {
            if (rule instanceof CSSStyleRule) {
                if (/:(hover|focus|active)/.test(rule.selectorText)) {
                    rules.push(wrap(`${rule.selectorText.replace(FROZEN_STATES, swap)} { ${rule.style.cssText} }`));
                }
            } else if (rule instanceof CSSMediaRule) {
                walk(rule.cssRules, (text) => wrap(`@media ${rule.conditionText} { ${text} }`));
            } else if (rule instanceof CSSSupportsRule) {
                walk(rule.cssRules, (text) => wrap(`@supports ${rule.conditionText} { ${text} }`));
            } else if (rule.cssRules) {
                walk(rule.cssRules, wrap);
            }
        }
    };

    for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) {
        try {
            walk(sheet.cssRules, (text) => text);
        } catch {
            // Cross-origin stylesheet.
        }
    }

    return rules;
}

/**
 * Visible floating boxes (tooltips, popovers) that ignore the pointer.
 */
export function floatingUnclickables() {
    return [...document.body.querySelectorAll('*')].filter((element) => {
        const style = getComputedStyle(element);

        if (style.pointerEvents !== 'none' || !['absolute', 'fixed'].includes(style.position)) {
            return false;
        }

        const rect = element.getBoundingClientRect();

        return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    });
}
