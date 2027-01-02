/** Focused elements that take typing, which shortcuts and focus handling leave alone. A range input doesn't. */
import isHTMLElement from '@libs/isHTMLElement';
import {isRangeInput} from '@libs/RangeInputUtils';

import CONST from '@src/CONST';

import type {IsTextEntryElement, IsTextFieldElement} from './types';

const isTextFieldElement: IsTextFieldElement = (target) => {
    if (!isHTMLElement(target)) {
        return false;
    }

    return (target.nodeName === CONST.ELEMENT_NAME.INPUT && !isRangeInput(target)) || target.nodeName === CONST.ELEMENT_NAME.TEXTAREA;
};

const isTextEntryElement: IsTextEntryElement = (target) => isTextFieldElement(target) || (isHTMLElement(target) && target.contentEditable === 'true');

export {isTextEntryElement, isTextFieldElement};
