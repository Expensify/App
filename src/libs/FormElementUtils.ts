/** Focused form elements that shortcuts and focus handling leave alone. A range input isn't one. */
import CONST from '@src/CONST';

import isHTMLElement from './isHTMLElement';
import {isRangeInput} from './RangeInputUtils';

/** A textarea or any input but a range input, checkboxes included. */
function isNonRangeInputOrTextarea(target: EventTarget | null | undefined): boolean {
    if (!isHTMLElement(target)) {
        return false;
    }

    return (target.nodeName === CONST.ELEMENT_NAME.INPUT && !isRangeInput(target)) || target.nodeName === CONST.ELEMENT_NAME.TEXTAREA;
}

/** The same, or a contenteditable element. */
function isNonRangeInputOrEditable(target: EventTarget | null | undefined): boolean {
    return isNonRangeInputOrTextarea(target) || (isHTMLElement(target) && target.contentEditable === 'true');
}

export {isNonRangeInputOrEditable, isNonRangeInputOrTextarea};
