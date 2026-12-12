/**
 * Editing text in place.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { findTarget, overrideFor, ownText, putText, restore, snapshot } from './overrides.js';

/**
 * Makes the clicked element editable until it loses focus, then keeps the
 * new text as an override so a framework re-render cannot undo it.
 */
export function beginTextEdit(element, point = null) {
    if (element.isContentEditable) {
        return;
    }

    // Clicking empty space on a container should end editing, not open the whole section.
    if (!hasOwnText(element)) {
        document.activeElement?.blur();
        return;
    }

    const override = overrideFor(element);
    const before = snapshot(override);
    const originalText = override.originalText ?? ownText(element);
    const attribute = element.getAttribute('contenteditable');

    // Keep every keystroke, so a re-render while typing puts the text straight back.
    const keepTyping = () => {
        override.originalText = originalText;
        override.text = ownText(element);
        override.caret = getSelection().focusOffset;
    };

    element.setAttribute('contenteditable', 'true');
    element.addEventListener('input', keepTyping);
    state.editingElement = element;
    element.focus();
    placeCaret(element, point);

    element.addEventListener(
        'focusout',
        () => {
            state.editingElement = null;
            element.removeEventListener('input', keepTyping);
            attribute === null
                ? element.removeAttribute('contenteditable')
                : element.setAttribute('contenteditable', attribute);

            if ((override.text ?? originalText) === (before.text ?? originalText)) {
                restore(override, before);
                return;
            }

            record(() => {
                const element = findTarget(override);
                const shown = override.text;

                restore(override, before);

                if (element && ownText(element) === shown) {
                    putText(element, before.text ?? originalText);
                }
            });
        },
        { once: true },
    );
}

export function placeCaret(element, point) {
    if (!point) {
        return;
    }

    const position = document.caretPositionFromPoint?.(point.x, point.y);
    const range = position ? null : document.caretRangeFromPoint?.(point.x, point.y);
    const node = position?.offsetNode ?? range?.startContainer;
    const offset = position?.offset ?? range?.startOffset;

    if (node && element.contains(node)) {
        getSelection().collapse(node, offset);
    }
}

export function hasOwnText(element) {
    return [...element.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
}
