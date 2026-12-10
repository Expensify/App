/**
 * Expense rules of table edit mode. A cell cleans up and validates its draft on blur, reverting an invalid one, so
 * Save sends a row's drafts as they are, as the changes for one UpdateMoneyRequest.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import {getInlineDescriptionErrorMessage} from './isValidMoneyRequestDescription';
import StringUtils from './StringUtils';
import {getInlineMerchantErrorMessage} from './ValidationUtils';

/** Draft field names of the expense table cells. Each is the TransactionChanges key Save sends it as. */
const EXPENSE_DRAFT_FIELD = {
    MERCHANT: 'merchant',
    COMMENT: 'comment',
} as const satisfies Record<string, keyof ExpenseTableEditDraft>;

/** What a cell shows after blur: the cleaned-up draft, or the original value with the reason when the draft is invalid. */
type DraftOnBlur = {
    value: string;
    error?: string;
};

/** An empty merchant isn't allowed, so it quietly goes back to the original. */
function getMerchantDraftOnBlur(translate: LocalizedTranslate, draft: string, original: string): DraftOnBlur {
    const merchant = draft.trim();
    if (!merchant) {
        return {value: original};
    }
    const error = getInlineMerchantErrorMessage(translate, merchant, true);
    return error ? {value: original, error} : {value: merchant};
}

function getDescriptionDraftOnBlur(translate: LocalizedTranslate, draft: string, original: string): DraftOnBlur {
    const description = StringUtils.removeInvisibleCharacters(draft);
    const error = getInlineDescriptionErrorMessage(translate, description);
    return error ? {value: original, error} : {value: description};
}

export {EXPENSE_DRAFT_FIELD, getDescriptionDraftOnBlur, getMerchantDraftOnBlur};
