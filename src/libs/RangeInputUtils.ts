/**
 * A focused range input is a slider, not a text field: nothing gets typed into it, but it moves its own value with the arrow
 * keys and Home, End, Page Up and Page Down. Code that stands down while the user types treats it as a non-text element,
 * and keyboard shortcuts leave those keys to it, the way they leave a text field's caret keys alone.
 */
import CONST from '@src/CONST';

import isHTMLElement from './isHTMLElement';

const RANGE_INPUT_KEYS = new Set<string>([
    CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey,
    CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey,
    CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey,
    CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey,
    'Home',
    'End',
    'PageUp',
    'PageDown',
]);

function isRangeInput(target: EventTarget | null | undefined): target is HTMLInputElement {
    return isHTMLElement(target) && target instanceof HTMLInputElement && target.type === 'range';
}

/** Whether the key moves a range input's own value. Modified keys stay with the browser, the OS and global shortcuts. */
function isRangeInputKey({key, altKey, ctrlKey, metaKey, shiftKey}: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): boolean {
    return !altKey && !ctrlKey && !metaKey && !shiftKey && RANGE_INPUT_KEYS.has(key);
}

/**
 * Whether the element is an input other than a slider, or a textarea: what the shortcut, focus and viewport checks that use it
 * treated as a text field before sliders were told apart. `isEditableElement` answers whether a soft keyboard opens, which
 * differs for e.g. checkboxes, read-only fields and contenteditable elements.
 */
function isTextFieldElement(target: EventTarget | null | undefined): boolean {
    if (!isHTMLElement(target)) {
        return false;
    }

    return (target.nodeName === CONST.ELEMENT_NAME.INPUT && !isRangeInput(target)) || target.nodeName === CONST.ELEMENT_NAME.TEXTAREA;
}

/** Whether keys pressed on the element type text into it: a text field or a contenteditable element. */
function isTextEntryElement(target: EventTarget | null | undefined): boolean {
    return isTextFieldElement(target) || (isHTMLElement(target) && target.contentEditable === 'true');
}

export {RANGE_INPUT_KEYS, isRangeInput, isRangeInputKey, isTextEntryElement, isTextFieldElement};
