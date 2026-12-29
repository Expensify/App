/** Suppresses app and browser focus outlines until keyboard navigation or genuine focus departure. */
import isHTMLElement from '@libs/isHTMLElement';

import CONST from '@src/CONST';

import type {IsFocusRingSuppressed, SuppressFocusRing} from './types';

// Excluding an element from the app's focus rule alone would restore the browser's default outline.
const SUPPRESSED_FOCUS_RING_DATA_ATTRIBUTE = 'data-suppressed-focus-ring';

/** Hides the focus ring until Tab navigation or focus leaves, preserving suppression during retained-focus window blur. */
const suppressFocusRing: SuppressFocusRing = (element) => {
    if (!isHTMLElement(element)) {
        return;
    }
    const el = element;
    el.setAttribute(SUPPRESSED_FOCUS_RING_DATA_ATTRIBUTE, 'true');
    function clear() {
        el.removeAttribute(SUPPRESSED_FOCUS_RING_DATA_ATTRIBUTE);
        el.removeEventListener('blur', clearSuppressionAfterFocusLeaves);
        el.removeEventListener('keydown', clearSuppressionOnTab);
    }
    function clearSuppressionAfterFocusLeaves() {
        // Switching tabs can blur the window without moving focus within the document.
        if (el.ownerDocument.activeElement === el) {
            return;
        }
        clear();
    }
    function clearSuppressionOnTab(event: KeyboardEvent) {
        // A one-control focus trap can prevent Tab and keep focus on the same element without blur.
        if (event.key !== CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
            return;
        }
        clear();
    }
    el.addEventListener('blur', clearSuppressionAfterFocusLeaves);
    el.addEventListener('keydown', clearSuppressionOnTab);
};

/** Lets tests and callers ask whether an element is currently hiding its focus ring. */
const isFocusRingSuppressed: IsFocusRingSuppressed = (element) => element instanceof Element && element.getAttribute(SUPPRESSED_FOCUS_RING_DATA_ATTRIBUTE) === 'true';

export default suppressFocusRing;
export {isFocusRingSuppressed};
