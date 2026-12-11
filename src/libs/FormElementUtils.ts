/** Focused elements that take typing, which shortcuts and focus handling leave alone. A range input doesn't. */
import CONST from '@src/CONST';

import isHTMLElement from './isHTMLElement';
import {isRangeInput} from './RangeInputUtils';

/** A textarea or any input but a range input, a checkbox included. */
function isTextFieldElement(target: EventTarget | null | undefined): boolean {
    if (!isHTMLElement(target)) {
        return false;
    }

    return (target.nodeName === CONST.ELEMENT_NAME.INPUT && !isRangeInput(target)) || target.nodeName === CONST.ELEMENT_NAME.TEXTAREA;
}

/** A text field or a contenteditable element. */
function isTextEntryElement(target: EventTarget | null | undefined): boolean {
    return isTextFieldElement(target) || (isHTMLElement(target) && target.contentEditable === 'true');
}

export {isTextEntryElement, isTextFieldElement};
