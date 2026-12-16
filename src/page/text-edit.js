/**
 * Editing text in place.
 */
import { stopStress } from './stress.js';
import { state } from '../state.js';
import { record } from '../core/history.js';
import { overrideFor, ownText, restore, snapshot } from './overrides.js';

/**
 * Makes the clicked element editable until it loses focus, then keeps the
 * new text as an override so a framework re-render cannot undo it.
 */
export function beginTextEdit(element, point = null) {
    if (element.isContentEditable) {
        return;
    }

    // Typing into stretched or emptied text would save the stress test as an edit.
    stopStress();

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

    const finish = () => {
        element.removeEventListener('focusout', finish);
        endEdit = null;
        state.editingElement = null;
        element.removeEventListener('input', keepTyping);
        attribute === null
            ? element.removeAttribute('contenteditable')
            : element.setAttribute('contenteditable', attribute);

        if ((override.text ?? originalText) === (before.text ?? originalText)) {
            restore(override, before);
            return;
        }

        record();
    };

    endEdit = finish;
    element.addEventListener('focusout', finish);
}

/**
 * Ends the edit in progress, if any.
 */
let endEdit = null;

/**
 * The text being edited, or null. An edit whose text has left the page (the site
 * drew it again) ends here: Firefox sends no focusout for a removed element.
 */
export function textBeingEdited() {
    if (state.editingElement && !state.editingElement.isConnected) {
        endEdit?.();
    }

    return state.editingElement;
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
