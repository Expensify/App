import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import Onyx from 'react-native-onyx';

/** Draft field names of the expense table cells. Each is the TransactionChanges key Save sends it as. */
const EXPENSE_DRAFT_FIELD = {
    MERCHANT: 'merchant',
    COMMENT: 'comment',
} as const satisfies Record<string, keyof ExpenseTableEditDraft>;

/** Drops drafts a previous session left behind, e.g. from an editor that blurred after Discard */
function startExpenseTableEdit() {
    Onyx.set(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {isActive: true});
}

/** Ends edit mode and drops its drafts, after Discard or a successful Save */
function exitExpenseTableEdit() {
    Onyx.set(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, null);
}

/** Null drops the draft, when the cell is back to its original value */
function setExpenseTableEditDraft(transactionID: string, field: keyof ExpenseTableEditDraft, value: string | null) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {drafts: {[transactionID]: {[field]: value}}});
}

/**
 * Resolves once every draft written so far in this tick is in the cache. Onyx applies merges to a key made in one tick
 * as one batch and returns the batch's promise from each, so an empty merge settles together with the others.
 */
function waitForExpenseTableEditDrafts(): Promise<void> {
    return Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {});
}

export {EXPENSE_DRAFT_FIELD, exitExpenseTableEdit, setExpenseTableEditDraft, startExpenseTableEdit, waitForExpenseTableEditDrafts};
