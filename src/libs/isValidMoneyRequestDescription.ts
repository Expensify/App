import CONST from '@src/CONST';

import {getParsedComment} from './ReportUtils';
import StringUtils from './StringUtils';
import {isValidInputLength} from './ValidationUtils';

/** Auth limits the submitted HTML, not the Markdown entered in the description editor. */
function isValidMoneyRequestDescription(description: string): boolean {
    const normalizedDescription = StringUtils.removeInvisibleCharacters(description);
    const parsedComment = getParsedComment(normalizedDescription);
    return isValidInputLength(parsedComment, CONST.DESCRIPTION_LIMIT).isValid;
}

export default isValidMoneyRequestDescription;
