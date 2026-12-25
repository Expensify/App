/**
 * An index from reportID to its {transactions, violations}, built over the transaction and violation collections and
 * shared by every consumer. The first call builds it. Each later call diffs the two collection snapshots against the ones behind the
 * last index and updates only the reports that the changed transactions left or joined. A report nothing happened to
 * keeps its bucket object, and the index keeps its reference when no report changed.
 */
import getCollectionDelta from '@libs/getCollectionDelta';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportTransactionsAndViolations, ReportTransactionsAndViolationsByReportID, Transaction, TransactionViolations} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

type TransactionsCollection = NonNullable<OnyxCollection<Transaction>>;
type ViolationsCollection = NonNullable<OnyxCollection<TransactionViolations>>;

type IndexBuild = {
    transactions: TransactionsCollection;
    violations: ViolationsCollection | undefined;
    index: ReportTransactionsAndViolationsByReportID;
};

const EMPTY_INDEX: ReportTransactionsAndViolationsByReportID = {};
const EMPTY_REPORT_TRANSACTIONS_AND_VIOLATIONS: ReportTransactionsAndViolations = {transactions: {}, violations: {}};
const NO_VIOLATIONS: ViolationsCollection = {};

let indexesByTransactions = new WeakMap<TransactionsCollection, WeakMap<ViolationsCollection, ReportTransactionsAndViolationsByReportID>>();

// The build the next one diffs against. It is never answered from directly, so inputs that take turns, say a Search
// snapshot and live data, only cost a diff of what differs between them.
let lastBuild: IndexBuild | undefined;

function getCachedIndex(transactions: TransactionsCollection, violations: ViolationsCollection | undefined) {
    return indexesByTransactions.get(transactions)?.get(violations ?? NO_VIOLATIONS);
}

function cacheIndex(build: IndexBuild) {
    let indexesByViolations = indexesByTransactions.get(build.transactions);
    if (!indexesByViolations) {
        indexesByViolations = new WeakMap();
        indexesByTransactions.set(build.transactions, indexesByViolations);
    }
    indexesByViolations.set(build.violations ?? NO_VIOLATIONS, build.index);
    lastBuild = build;
}

function getFilingReportID(transaction: Transaction | null | undefined): string | undefined {
    // A reject the server refused leaves a stale local copy behind. It stays on the original report so the user can
    // see the error and dismiss it.
    return transaction?.rejectFailedFromReportID ?? transaction?.reportID;
}

/** Copies a bucket and its two maps at most once per build, so the buckets and maps of the previous index are never mutated. */
function createIndexWriter(previousIndex: ReportTransactionsAndViolationsByReportID) {
    let nextIndex: ReportTransactionsAndViolationsByReportID | undefined;
    const copiedBuckets = new Set<string>();
    const copiedTransactions = new Set<string>();
    const copiedViolations = new Set<string>();

    function getWritableBucket(reportID: string): ReportTransactionsAndViolations {
        nextIndex ??= {...previousIndex};
        if (copiedBuckets.has(reportID)) {
            return nextIndex[reportID];
        }
        const bucket = previousIndex[reportID];
        const writableBucket = bucket ? {...bucket} : {transactions: {}, violations: {}};
        if (!bucket) {
            copiedTransactions.add(reportID);
            copiedViolations.add(reportID);
        }
        nextIndex[reportID] = writableBucket;
        copiedBuckets.add(reportID);
        return writableBucket;
    }

    function writeTransaction(reportID: string, transactionKey: string, transaction: Transaction | undefined) {
        const transactions = (nextIndex ?? previousIndex)[reportID]?.transactions;
        if (transaction ? transactions?.[transactionKey] === transaction : !transactions || !(transactionKey in transactions)) {
            return;
        }
        const bucket = getWritableBucket(reportID);
        if (!copiedTransactions.has(reportID)) {
            bucket.transactions = {...bucket.transactions};
            copiedTransactions.add(reportID);
        }
        if (transaction) {
            bucket.transactions[transactionKey] = transaction;
        } else {
            delete bucket.transactions[transactionKey];
        }
    }

    function writeViolations(reportID: string, violationsKey: string, violations: TransactionViolations | undefined) {
        const bucket = (nextIndex ?? previousIndex)[reportID];
        if (violations ? bucket?.violations[violationsKey] === violations : !bucket || !(violationsKey in bucket.violations)) {
            return;
        }
        const writableBucket = getWritableBucket(reportID);
        if (!copiedViolations.has(reportID)) {
            writableBucket.violations = {...writableBucket.violations};
            copiedViolations.add(reportID);
        }
        if (violations) {
            writableBucket.violations[violationsKey] = violations;
        } else {
            delete writableBucket.violations[violationsKey];
        }
    }

    return {writeTransaction, writeViolations, getResult: () => nextIndex ?? previousIndex};
}

function getChangedTransactionKeys(transactions: TransactionsCollection, violations: ViolationsCollection | undefined, previousBuild: IndexBuild | undefined): Iterable<string> {
    if (!previousBuild) {
        return Object.keys(transactions);
    }
    const changedTransactionKeys = new Set(Object.keys(getCollectionDelta(transactions, previousBuild.transactions) ?? {}));
    for (const violationsKey of Object.keys(getCollectionDelta(violations, previousBuild.violations) ?? {})) {
        changedTransactionKeys.add(violationsKey.replace(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, ONYXKEYS.COLLECTION.TRANSACTION));
    }
    return changedTransactionKeys;
}

/**
 * Returns the transactions and non-empty violations of every report, keyed by reportID, or undefined before `Onyx.init`
 * has seeded the transactions. A transaction is filed under `rejectFailedFromReportID` when it has one, and a transaction
 * without a report is left out. A report keeps an empty bucket after its last transaction leaves, until the
 * transactions are cleared.
 */
function getReportTransactionsAndViolationsIndex(
    transactions: OnyxCollection<Transaction>,
    violations: OnyxCollection<TransactionViolations>,
): ReportTransactionsAndViolationsByReportID | undefined {
    if (!transactions) {
        return undefined;
    }
    const cachedIndex = getCachedIndex(transactions, violations ?? undefined);
    if (cachedIndex) {
        // Onyx reuses its empty collection objects, so a sign out can land here and must still reset the diff base.
        if (cachedIndex === EMPTY_INDEX) {
            lastBuild = {transactions, violations: violations ?? undefined, index: EMPTY_INDEX};
        }
        return cachedIndex;
    }

    // No transactions means Onyx was cleared (sign out) or the account has none, so the next build starts from scratch.
    if (isEmptyObject(transactions)) {
        cacheIndex({transactions, violations: violations ?? undefined, index: EMPTY_INDEX});
        return EMPTY_INDEX;
    }

    const previousBuild = lastBuild;
    const writer = createIndexWriter(previousBuild?.index ?? EMPTY_INDEX);
    for (const transactionKey of getChangedTransactionKeys(transactions, violations ?? undefined, previousBuild)) {
        const transaction = transactions[transactionKey] ?? undefined;
        const reportID = getFilingReportID(transaction);
        const previousReportID = getFilingReportID(previousBuild?.transactions[transactionKey]);

        if (previousReportID && previousReportID !== reportID) {
            writer.writeTransaction(previousReportID, transactionKey, undefined);
            const transactionID = transactionKey.replace(ONYXKEYS.COLLECTION.TRANSACTION, '');
            if (transactionID) {
                writer.writeViolations(previousReportID, `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, undefined);
            }
        }

        if (!transaction || !reportID) {
            continue;
        }

        const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`;
        const transactionViolations = violations?.[violationsKey] ?? undefined;
        writer.writeViolations(reportID, violationsKey, transactionViolations && transactionViolations.length > 0 ? transactionViolations : undefined);
        writer.writeTransaction(reportID, transactionKey, transaction);
    }

    const index = writer.getResult();
    cacheIndex({transactions, violations: violations ?? undefined, index});
    return index;
}

/** Returns one report's transactions and violations from the index, an empty bucket when it has none, or undefined before `Onyx.init`. */
function getReportTransactionsAndViolations(index: ReportTransactionsAndViolationsByReportID | undefined, reportID: string | undefined): ReportTransactionsAndViolations | undefined {
    if (!index) {
        return undefined;
    }
    return (reportID ? index[reportID] : undefined) ?? EMPTY_REPORT_TRANSACTIONS_AND_VIOLATIONS;
}

/** Returns one report's transactions as a list, empty when the index is missing or has nothing for the report. */
function getReportTransactionsList(index: ReportTransactionsAndViolationsByReportID | undefined, reportID: string | undefined): Transaction[] {
    return Object.values(getReportTransactionsAndViolations(index, reportID)?.transactions ?? {}).filter((transaction): transaction is Transaction => !!transaction);
}

/**
 * Returns one report's transactions as a list, straight from the two collections. For save handlers that read both once at
 * event time (inside `Onyx.multiGet`) instead of subscribing, so every caller builds the list the same way.
 */
function getReportTransactionsFromCollections(transactions: OnyxCollection<Transaction>, violations: OnyxCollection<TransactionViolations>, reportID: string | undefined): Transaction[] {
    return getReportTransactionsList(getReportTransactionsAndViolationsIndex(transactions, violations), reportID);
}

/** True once `Onyx.init` has seeded the transactions collection, also when it has no members. */
function areTransactionsLoadedSelector(state: OnyxStateView): boolean {
    return state[ONYXKEYS.COLLECTION.TRANSACTION] !== undefined;
}

/** Drops the cached builds, so tests that reuse collection objects start from scratch. */
function resetReportTransactionsAndViolationsIndex() {
    indexesByTransactions = new WeakMap();
    lastBuild = undefined;
}

export {
    areTransactionsLoadedSelector,
    getReportTransactionsAndViolations,
    getReportTransactionsAndViolationsIndex,
    getReportTransactionsFromCollections,
    getReportTransactionsList,
    resetReportTransactionsAndViolationsIndex,
};
