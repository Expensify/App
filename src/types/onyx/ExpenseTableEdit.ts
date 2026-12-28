import type {TransactionChanges} from './Transaction';

/** Unsaved edits of one expense in table edit mode, keyed like the changes Save sends for it */
type ExpenseTableEditDraft = Pick<TransactionChanges, 'merchant' | 'comment'>;

/** Edit mode of the Spend expense table. It is persisted, so the session and its drafts survive a reload until Save, Discard, a switch to another search, or leaving the page. */
type ExpenseTableEdit = {
    /** The user started edit mode and has not saved or discarded it yet */
    isActive?: boolean;

    /** recentSearchHash of the search the session started on. Sorting keeps it, so a sort doesn't end the session. */
    queryHash?: number;

    /** Unsaved edits, keyed by transactionID */
    drafts?: Record<string, ExpenseTableEditDraft>;

    /**
     * Hash of the search snapshot each drafted expense was last edited in, keyed by transactionID. A sort loads a
     * new first page, so Save reads an expense the new page doesn't hold from this snapshot.
     */
    snapshotHashes?: Record<string, number>;
};

export default ExpenseTableEdit;
export type {ExpenseTableEditDraft};
