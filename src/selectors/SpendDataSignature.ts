/**
 * Counters that move when local spend data changes. Nothing patches the Home and Insights snapshots, so their cards
 * watch these instead of fetching on every screen focus.
 */
import type {CardList, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type SpendDataSignature = {
    /** Moves on every change to any expense */
    expenses: number;

    /** Moves only on changes to expenses charged to one of the user's cards */
    cardExpenses: number;
};

const EMPTY_SIGNATURE: SpendDataSignature = {expenses: 0, cardExpenses: 0};

/** A first-seen expense the server stored this recently is new, like a Pusher push or a statement import. */
const NEW_EXPENSE_WINDOW_MS = 10 * 60 * 1000;

// The counters move on a change between two snapshots, so the last snapshot read is kept here and shared by every
// consumer: the first one to read a new snapshot counts the change, and the rest get the same object. A single slot
// is enough because the hook always reads live data, even on a Search screen, so snapshots only ever move forward.
let previousTransactions: NonNullable<OnyxCollection<Transaction>> | undefined;
let previousKeyCount = 0;
let previousAccountID: number | undefined;
let latestSignature = EMPTY_SIGNATURE;

/** Fields the card totals read. Edits land in the `modified` versions, so both are read. */
function getCardFingerprint(transaction: Transaction): string {
    return [
        transaction.amount,
        transaction.modifiedAmount,
        transaction.created,
        transaction.modifiedCreated,
        transaction.currency,
        transaction.modifiedCurrency,
        transaction.cardID,
        transaction.reportID,
    ].join('|');
}

/** A local write the server has not accepted yet: a new expense sets `pendingAction`, an edit only sets `pendingFields`. */
function hasPendingWrite(transaction: Transaction): boolean {
    return !!transaction.pendingAction || Object.values(transaction.pendingFields ?? {}).some((pendingField) => !!pendingField);
}

/** `inserted` is UTC in the DB format. A device clock behind the server reads as recent, which is the safe side. */
function isRecentlyInserted(transaction: Transaction): boolean {
    if (!transaction.inserted) {
        return false;
    }
    const insertedTime = Date.parse(`${transaction.inserted.replace(' ', 'T')}Z`);
    return !Number.isNaN(insertedTime) && Date.now() - insertedTime < NEW_EXPENSE_WINDOW_MS;
}

/**
 * The card fields, plus what the other cards filter or group by: reimbursable, merchant and category.
 * The pending flag moves it again once the server accepts a write, since a refetch sent before that can miss it.
 */
function getFingerprints(transaction: OnyxEntry<Transaction>): {fingerprint: string; cardFingerprint: string} | undefined {
    if (!transaction) {
        return undefined;
    }
    const cardFingerprint = getCardFingerprint(transaction);
    const fingerprint = [cardFingerprint, transaction.reimbursable, transaction.merchant, transaction.modifiedMerchant, transaction.category, hasPendingWrite(transaction)].join('|');
    return {fingerprint, cardFingerprint};
}

function getNextSignature(
    previous: NonNullable<OnyxCollection<Transaction>>,
    current: NonNullable<OnyxCollection<Transaction>>,
    currentKeys: string[],
    cardList: OnyxEntry<CardList>,
    signature: SpendDataSignature,
): SpendDataSignature {
    let hasChangedExpense = false;
    let hasChangedCardExpense = false;

    const countChange = (key: string) => {
        const transaction = current[key];
        const previousTransaction = previous[key];

        // A key seen for the first time is usually a load, like opening an expense the cards only know from their
        // snapshot, so only a local create or a just-stored expense counts.
        if (!previousTransaction && (!transaction || (!hasPendingWrite(transaction) && !isRecentlyInserted(transaction)))) {
            return;
        }

        const fingerprints = getFingerprints(transaction);
        const previousFingerprints = getFingerprints(previousTransaction);
        if (fingerprints?.fingerprint === previousFingerprints?.fingerprint) {
            return;
        }
        hasChangedExpense = true;

        // A deleted expense is gone from the current snapshot, so its card comes from the previous one.
        const cardID = transaction?.cardID ?? previousTransaction?.cardID;
        if (cardID !== undefined && !!cardList?.[String(cardID)] && fingerprints?.cardFingerprint !== previousFingerprints?.cardFingerprint) {
            hasChangedCardExpense = true;
        }
    };

    // Onyx keeps the reference of every member a write didn't touch, so comparing references finds what changed.
    let keptKeyCount = 0;
    for (const key of currentKeys) {
        if (previous[key]) {
            keptKeyCount++;
        }
        if (current[key] !== previous[key]) {
            countChange(key);
        }
    }
    // Walking the previous snapshot is as costly as the walk above, so it only runs when a key was removed.
    if (keptKeyCount < previousKeyCount) {
        for (const key of Object.keys(previous)) {
            if (!current[key]) {
                countChange(key);
            }
        }
    }

    if (!hasChangedExpense) {
        return signature;
    }
    return {
        expenses: signature.expenses + 1,
        cardExpenses: hasChangedCardExpense ? signature.cardExpenses + 1 : signature.cardExpenses,
    };
}

/**
 * The first read for an account only records the snapshot, so loading data doesn't look like a change. The consumers
 * refresh on mount anyway, so the value they mount with doesn't matter, only that it moves afterwards.
 */
function getSpendDataSignature(transactions: OnyxCollection<Transaction>, cardList: OnyxEntry<CardList>, accountID: number | undefined): SpendDataSignature {
    // With no session, Onyx is either still loading from disk, where the collection reads as empty, or was cleared on
    // sign-out. Neither is a snapshot to compare with, and dropping it frees the previous account's expenses.
    if (!accountID || !transactions) {
        previousTransactions = undefined;
        previousAccountID = undefined;
        return latestSignature;
    }
    if (accountID !== previousAccountID) {
        previousTransactions = undefined;
        previousAccountID = accountID;
    }
    if (transactions === previousTransactions) {
        return latestSignature;
    }

    const keys = Object.keys(transactions);
    if (previousTransactions) {
        latestSignature = getNextSignature(previousTransactions, transactions, keys, cardList, latestSignature);
    }
    previousTransactions = transactions;
    previousKeyCount = keys.length;
    return latestSignature;
}

export {getSpendDataSignature};
export type {SpendDataSignature};
