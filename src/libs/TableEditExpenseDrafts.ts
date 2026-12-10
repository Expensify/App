/**
 * Expense rules of table edit mode. A cell cleans up and validates its draft on blur, reverting an invalid one, so
 * Save only turns a row's drafts into the changes for one UpdateMoneyRequest.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {TransactionChanges} from '@src/types/onyx/Transaction';

import {getInlineDescriptionErrorMessage} from './isValidMoneyRequestDescription';
import StringUtils from './StringUtils';
import {getInlineMerchantErrorMessage} from './ValidationUtils';

/** Draft field names of the expense table cells. Each is the TransactionChanges key it writes. */
const EXPENSE_DRAFT_FIELD = {
    MERCHANT: 'merchant',
    COMMENT: 'comment',
} as const satisfies Record<string, keyof TransactionChanges>;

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

/** Blur already cleaned up every draft, so the values are sent as they are. */
function getExpenseDraftChanges(drafts: ReadonlyMap<string, unknown>): TransactionChanges {
    const changes: TransactionChanges = {};
    for (const [field, value] of drafts) {
        const text = typeof value === 'string' ? value : '';
        switch (field) {
            case EXPENSE_DRAFT_FIELD.MERCHANT:
                changes.merchant = text;
                break;
            case EXPENSE_DRAFT_FIELD.COMMENT:
                changes.comment = text;
                break;
            default:
                break;
        }
    }
    return changes;
}

export {EXPENSE_DRAFT_FIELD, getDescriptionDraftOnBlur, getExpenseDraftChanges, getMerchantDraftOnBlur};
