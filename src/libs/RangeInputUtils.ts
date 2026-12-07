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

type KeyModifiers = Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

/** The parts of a keyboard event that the range input and resize handle key checks read. */
type KeyPress = KeyModifiers & Pick<KeyboardEvent, 'key'>;

function isRangeInput(target: EventTarget | null | undefined): target is HTMLInputElement {
    // `isHTMLElement` first, since `HTMLInputElement` doesn't exist on native, where `instanceof` would throw.
    return isHTMLElement(target) && target instanceof HTMLInputElement && target.type === 'range';
}

/** The range input inside a resize handle, which takes its keyboard focus. */
function getRangeInput(element: Element): HTMLInputElement | null {
    return element.querySelector('input[type="range"]');
}

/** Modified keys belong to the browser, the OS and global shortcuts. */
function hasKeyModifier({altKey, ctrlKey, metaKey, shiftKey}: KeyModifiers): boolean {
    return altKey || ctrlKey || metaKey || shiftKey;
}

/** Whether the key moves a range input's own value. */
function isRangeInputKey(event: KeyPress): boolean {
    return !hasKeyModifier(event) && RANGE_INPUT_KEYS.has(event.key);
}

/** Whether the element is a text input or a textarea. A range input isn't one, since nothing gets typed into it. */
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

export type {KeyPress};
export {RANGE_INPUT_KEYS, getRangeInput, hasKeyModifier, isRangeInput, isRangeInputKey, isTextEntryElement, isTextFieldElement};
