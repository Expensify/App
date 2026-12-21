/**
 * Cleanup and checks of the Merchant and Description values drafted in the Spend expense table's edit mode. Like inline
 * edit, blur shows the error of an invalid value and keeps it, and Save sends nothing while any stored draft is invalid.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import {getInlineDescriptionErrorMessage} from './isValidMoneyRequestDescription';
import StringUtils from './StringUtils';
import {getInlineMerchantErrorMessage} from './ValidationUtils';

/** Inline edit, blur and Save clean values the same way, so a whitespace-only edit sends no update */
function normalizeMerchantOrDescription(value: string, isDescription: boolean | undefined) {
    return isDescription ? StringUtils.removeInvisibleCharacters(value) : value.trim();
}

/** Inline edit and table edit mode must agree on whether a value changed */
function isSameMerchantOrDescription(value: string, originalValue: string, isDescription: boolean | undefined) {
    return normalizeMerchantOrDescription(value, isDescription) === normalizeMerchantOrDescription(originalValue, isDescription);
}

/** The error for a cleaned-up value, or `undefined` when it can be saved. Edit mode never clears a merchant, so an empty one has no error and is reverted instead. */
function getMerchantOrDescriptionDraftError(translate: LocalizedTranslate, value: string, isDescription: boolean | undefined) {
    return isDescription ? getInlineDescriptionErrorMessage(translate, value) : getInlineMerchantErrorMessage(translate, value, true);
}

/** The changes Save sends: each stored draft cleaned up the way blur does, without the expenses left with no change */
function getExpenseTableEditChanges(drafts: Record<string, ExpenseTableEditDraft> | undefined) {
    const changesByTransactionID: Record<string, TransactionChanges> = {};
    for (const [transactionID, draft] of Object.entries(drafts ?? {})) {
        const changes: TransactionChanges = {};
        const merchant = draft.merchant === undefined ? undefined : normalizeMerchantOrDescription(draft.merchant, false);
        // Edit mode never clears a merchant, so an empty one is left unchanged, as its blur reverts it.
        if (merchant) {
            changes.merchant = merchant;
        }
        if (draft.comment !== undefined) {
            changes.comment = normalizeMerchantOrDescription(draft.comment, true);
        }
        if (Object.keys(changes).length > 0) {
            changesByTransactionID[transactionID] = changes;
        }
    }
    return changesByTransactionID;
}

/** The error of the first invalid value among the changes, or `undefined` when Save can send them all */
function getExpenseTableEditChangesError(translate: LocalizedTranslate, changesByTransactionID: Record<string, TransactionChanges>) {
    for (const changes of Object.values(changesByTransactionID)) {
        const error =
            (changes.merchant === undefined ? undefined : getMerchantOrDescriptionDraftError(translate, changes.merchant, false)) ??
            (changes.comment === undefined ? undefined : getMerchantOrDescriptionDraftError(translate, changes.comment, true));
        if (error) {
            return error;
        }
    }
    return undefined;
}

export {getExpenseTableEditChanges, getExpenseTableEditChangesError, getMerchantOrDescriptionDraftError, isSameMerchantOrDescription, normalizeMerchantOrDescription};
