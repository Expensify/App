/**
 * Edit mode of the Spend expense table: starting and ending a session, and batching the drafted cell edits into debounced writes to the persisted EXPENSE_TABLE_EDIT key.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import debounce from 'lodash/debounce';
import Onyx from 'react-native-onyx';

/** Draft field names of the expense table cells. Each is the TransactionChanges key Save sends it as. */
const EXPENSE_DRAFT_FIELD = {
    MERCHANT: 'merchant',
    COMMENT: 'comment',
} as const satisfies Record<string, keyof ExpenseTableEditDraft>;

type PendingDrafts = Record<string, Partial<Record<keyof ExpenseTableEditDraft, string | null>>>;

/** Draft edits typed since the last write. The key is persisted, so keystrokes are batched instead of each writing to storage. */
let pendingDrafts: PendingDrafts = {};
let pendingSnapshotHashes: Record<string, number> = {};

const writePendingDrafts = debounce(
    () => {
        if (Object.keys(pendingDrafts).length === 0) {
            return;
        }
        const drafts = pendingDrafts;
        const snapshotHashes = pendingSnapshotHashes;
        pendingDrafts = {};
        pendingSnapshotHashes = {};
        Onyx.merge(ONYXKEYS.EXPENSE_TABLE_EDIT, {drafts, snapshotHashes});
    },
    CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME,
    // Like the composer draft, a long burst of typing still writes once per interval.
    {maxWait: CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME},
);

/** Drops edits that haven't been written yet, so they can't land after the session they belong to ended */
function cancelPendingDrafts() {
    writePendingDrafts.cancel();
    pendingDrafts = {};
    pendingSnapshotHashes = {};
}

/** Drops drafts a previous session left behind, e.g. from an editor that blurred after Discard. The session belongs to the search it starts on. */
function startExpenseTableEdit(queryHash: number) {
    cancelPendingDrafts();
    Onyx.set(ONYXKEYS.EXPENSE_TABLE_EDIT, {isActive: true, queryHash});
}

/** Ends edit mode and drops its drafts, after Discard, a successful Save, a switch to another search, or leaving the page */
function exitExpenseTableEdit() {
    cancelPendingDrafts();
    Onyx.set(ONYXKEYS.EXPENSE_TABLE_EDIT, null);
}

/** Drops the drafts of the given expenses and keeps edit mode, after a Save that couldn't send every draft */
function removeExpenseTableEditDrafts(transactionIDs: string[]) {
    const removed = Object.fromEntries(transactionIDs.map((transactionID) => [transactionID, null]));
    Onyx.merge(ONYXKEYS.EXPENSE_TABLE_EDIT, {drafts: removed, snapshotHashes: removed});
}

/** Null drops the draft, when the cell is back to its original value. The write is debounced, see waitForExpenseTableEditDrafts. */
function setExpenseTableEditDraft(transactionID: string, field: keyof ExpenseTableEditDraft, value: string | null, snapshotHash: number) {
    pendingDrafts = {...pendingDrafts, [transactionID]: {...pendingDrafts[transactionID], [field]: value}};
    pendingSnapshotHashes = {...pendingSnapshotHashes, [transactionID]: snapshotHash};
    writePendingDrafts();
}

/** Writes the pending drafts right away instead of after the debounce */
function flushExpenseTableEditDrafts() {
    writePendingDrafts.flush();
}

/**
 * Writes the pending drafts and resolves once they and every other draft write made so far in this tick are in the cache.
 * Onyx applies merges to a key made in one tick as one batch and returns the batch's promise from each, so an empty merge settles together with the others.
 */
function waitForExpenseTableEditDrafts(): Promise<void> {
    flushExpenseTableEditDrafts();
    return Onyx.merge(ONYXKEYS.EXPENSE_TABLE_EDIT, {});
}

export {EXPENSE_DRAFT_FIELD, exitExpenseTableEdit, flushExpenseTableEditDrafts, removeExpenseTableEditDrafts, setExpenseTableEditDraft, startExpenseTableEdit, waitForExpenseTableEditDrafts};
