import CONST from '@src/CONST';

import {getParsedComment} from './ReportUtils';
import {isValidInputLength} from './ValidationUtils';

/** Auth limits the submitted HTML, so callers pass the Markdown with the same normalization they use when saving. */
function isValidMoneyRequestDescription(description: string): boolean {
    const parsedComment = getParsedComment(description);
    return isValidInputLength(parsedComment, CONST.DESCRIPTION_LIMIT).isValid;
}

export default isValidMoneyRequestDescription;
