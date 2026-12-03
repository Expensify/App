import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';

import containsHtmlTag from './containsHtmlTag';
import {getParsedComment} from './ReportUtils';
import {isValidInputLength} from './ValidationUtils';

/** Auth limits the submitted HTML, so callers pass the Markdown with the same normalization they use when saving. */
function isValidMoneyRequestDescription(description: string): boolean {
    const parsedComment = getParsedComment(description);
    return isValidInputLength(parsedComment, CONST.DESCRIPTION_LIMIT).isValid;
}

/**
 * The error for a description edited outside the description form, checked the way the form checks it, or `undefined`
 * when the description can be saved. HTML is checked first so a value that fails both shows the invalid character error.
 */
function getInlineDescriptionErrorMessage(translate: LocalizedTranslate, description: string): string | undefined {
    if (containsHtmlTag(description)) {
        return translate('common.error.invalidCharacter');
    }
    if (!isValidMoneyRequestDescription(description)) {
        return translate('iou.error.descriptionTooLong');
    }
    return undefined;
}

export default isValidMoneyRequestDescription;
export {getInlineDescriptionErrorMessage};
