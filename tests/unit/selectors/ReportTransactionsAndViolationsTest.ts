import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {
    getReportTransactionsAndViolations,
    getReportTransactionsAndViolationsIndex,
    getReportTransactionsFromCollections,
    getReportTransactionsList,
    resetReportTransactionsAndViolationsIndex,
} from '@selectors/ReportTransactionsAndViolations';

import createRandomTransaction from '../../utils/collections/transaction';

const txKey = (id: string) => `${ONYXKEYS.COLLECTION.TRANSACTION}${id}` as const;
const violationsKey = (id: string) => `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}` as const;
const makeTx = (id: string, reportID: string | undefined, overrides: Partial<Transaction> = {}): Transaction => ({
    ...createRandomTransaction(Number(id)),
    transactionID: id,
    reportID,
    rejectFailedFromReportID: undefined,
    ...overrides,
});
function deepFreeze(value: unknown) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) {
        return;
    }
    Object.freeze(value);
    for (const child of Object.values(value)) {
        deepFreeze(child);
    }
}
const duplicateViolations: TransactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION}];

describe('getReportTransactionsAndViolationsIndex', () => {
    beforeEach(() => {
        resetReportTransactionsAndViolationsIndex();
    });

    it('should place a transaction under its reportID', () => {
        // Given one transaction on reportA
        const transactions: OnyxCollection<Transaction> = {[txKey('1')]: makeTx('1', 'reportA')};

        // When the index is built
        const index = getReportTransactionsAndViolationsIndex(transactions, {});

        // Then the transaction is listed under its report
        expect(index?.reportA?.transactions[txKey('1')]).toBe(transactions[txKey('1')]);
    });

    it('should file a transaction whose reject failed under the report it was rejected from', () => {
        // Given a transaction the server refused to reject, still pointing at the report it was moved to
        const transactions: OnyxCollection<Transaction> = {[txKey('1')]: makeTx('1', 'reportMovedTo', {rejectFailedFromReportID: 'reportOriginal'})};

        // When the index is built
        const index = getReportTransactionsAndViolationsIndex(transactions, {});

        // Then it stays on the original report, so the user can see the error there
        expect(index?.reportOriginal?.transactions[txKey('1')]).toBeDefined();
        expect(index?.reportMovedTo).toBeUndefined();
    });

    it('should leave out a transaction without a report', () => {
        // Given a transaction with no reportID
        const transactions: OnyxCollection<Transaction> = {[txKey('1')]: makeTx('1', undefined)};

        // When the index is built
        const index = getReportTransactionsAndViolationsIndex(transactions, {});

        // Then no report lists it
        expect(index).toEqual({});
    });

    it('should return undefined before Onyx has loaded the transactions and an empty index when there are none', () => {
        // Given the transactions collection before and after Onyx seeded it

        // When the index is read for each
        const beforeLoad = getReportTransactionsAndViolationsIndex(undefined, undefined);
        const afterLoad = getReportTransactionsAndViolationsIndex({}, {});

        // Then consumers can tell "not loaded" apart from "no transactions"
        expect(beforeLoad).toBeUndefined();
        expect(afterLoad).toEqual({});
    });

    it('should move a transaction and its violations to the new report and keep an empty bucket on the old one', () => {
        // Given a transaction with violations on reportOld
        const violations: OnyxCollection<TransactionViolations> = {[violationsKey('2')]: duplicateViolations};
        getReportTransactionsAndViolationsIndex({[txKey('2')]: makeTx('2', 'reportOld')}, violations);

        // When it moves to reportNew
        const index = getReportTransactionsAndViolationsIndex({[txKey('2')]: makeTx('2', 'reportNew')}, violations);

        // Then it is listed only under the new report with its violations, and the old report keeps an empty bucket as the derived value did
        expect(index?.reportNew?.transactions[txKey('2')]).toBeDefined();
        expect(index?.reportNew?.violations[violationsKey('2')]).toBe(duplicateViolations);
        expect(index?.reportOld).toEqual({transactions: {}, violations: {}});
    });

    it('should attach non-empty violations to the transaction report and drop them when they clear', () => {
        // Given a transaction with a violation
        const transactions: OnyxCollection<Transaction> = {[txKey('3')]: makeTx('3', 'reportC')};
        const withViolations = getReportTransactionsAndViolationsIndex(transactions, {[violationsKey('3')]: duplicateViolations});
        expect(withViolations?.reportC?.violations[violationsKey('3')]).toHaveLength(1);

        // When its violations become an empty array
        const cleared = getReportTransactionsAndViolationsIndex(transactions, {[violationsKey('3')]: []});

        // Then the report no longer lists them
        expect(cleared?.reportC?.violations[violationsKey('3')]).toBeUndefined();
    });

    it('should remove a transaction from its report when the transaction is deleted', () => {
        // Given two transactions on reportD
        const transaction4 = makeTx('4', 'reportD');
        const transaction5 = makeTx('5', 'reportD');
        getReportTransactionsAndViolationsIndex({[txKey('4')]: transaction4, [txKey('5')]: transaction5}, {});

        // When one of them is deleted
        const index = getReportTransactionsAndViolationsIndex({[txKey('5')]: transaction5}, {});

        // Then only the other one is left
        expect(index?.reportD?.transactions).toEqual({[txKey('5')]: transaction5});
    });

    it('should add a new transaction to a report that already has one', () => {
        // Given reportE with one transaction
        const transaction6 = makeTx('6', 'reportE');
        getReportTransactionsAndViolationsIndex({[txKey('6')]: transaction6}, {});

        // When a second one is created on the same report
        const transaction7 = makeTx('7', 'reportE');
        const index = getReportTransactionsAndViolationsIndex({[txKey('6')]: transaction6, [txKey('7')]: transaction7}, {});

        // Then both are listed
        expect(index?.reportE?.transactions).toEqual({[txKey('6')]: transaction6, [txKey('7')]: transaction7});
    });

    it('should keep the bucket of a report nothing happened to', () => {
        // Given two reports with one transaction each
        const transaction8 = makeTx('8', 'reportF');
        const transaction9 = makeTx('9', 'reportG');
        const before = getReportTransactionsAndViolationsIndex({[txKey('8')]: transaction8, [txKey('9')]: transaction9}, {});

        // When only the reportF transaction is edited
        const after = getReportTransactionsAndViolationsIndex({[txKey('8')]: {...transaction8, amount: 999}, [txKey('9')]: transaction9}, {});

        // Then reportG's bucket is the same object, so its consumers don't re-render, while reportF's is new
        expect(after?.reportG).toBe(before?.reportG);
        expect(after?.reportF).not.toBe(before?.reportF);
        expect(after?.reportF?.transactions[txKey('8')]?.amount).toBe(999);
    });

    it('should keep the transactions map when only a violation changes', () => {
        // Given a report with one transaction
        const transactions: OnyxCollection<Transaction> = {[txKey('10')]: makeTx('10', 'reportH')};
        const before = getReportTransactionsAndViolationsIndex(transactions, {});

        // When that transaction gets a violation
        const after = getReportTransactionsAndViolationsIndex(transactions, {[violationsKey('10')]: duplicateViolations});

        // Then the bucket changes but its transactions map does not, so transaction-only consumers don't re-render
        expect(after?.reportH).not.toBe(before?.reportH);
        expect(after?.reportH?.transactions).toBe(before?.reportH?.transactions);
        expect(after?.reportH?.violations[violationsKey('10')]).toBe(duplicateViolations);
    });

    it('should return the same index when no report changed', () => {
        // Given an index holding one transaction
        const transactions: OnyxCollection<Transaction> = {[txKey('11')]: makeTx('11', 'reportI')};
        const before = getReportTransactionsAndViolationsIndex(transactions, {});

        // When a violation lands for a transaction that isn't in the collection
        const after = getReportTransactionsAndViolationsIndex(transactions, {[violationsKey('unknown')]: duplicateViolations});

        // Then the same object comes back, so consumers comparing by reference don't re-render
        expect(after).toBe(before);
    });

    it('should answer inputs that take turns from the cache and diff the next build from the last one', () => {
        // Given two pairs of snapshots built one after the other, as live data and a Search snapshot would be
        const violations: OnyxCollection<TransactionViolations> = {};
        const transactionsA: OnyxCollection<Transaction> = {[txKey('12')]: makeTx('12', 'reportJ')};
        const transactionsB: OnyxCollection<Transaction> = {[txKey('12')]: makeTx('12', 'reportJ', {amount: 1})};
        const indexA = getReportTransactionsAndViolationsIndex(transactionsA, violations);
        const indexB = getReportTransactionsAndViolationsIndex(transactionsB, violations);

        // When the first pair is read again, then a third pair arrives that only differs from the second by a move
        const indexAAgain = getReportTransactionsAndViolationsIndex(transactionsA, violations);
        const indexC = getReportTransactionsAndViolationsIndex({[txKey('12')]: makeTx('12', 'reportM', {amount: 1})}, violations);

        // Then the first pair gets its own index back, and the third reflects only its own snapshots
        expect(indexAAgain).toBe(indexA);
        expect(indexB).not.toBe(indexA);
        expect(indexC?.reportM?.transactions[txKey('12')]?.amount).toBe(1);
        expect(indexC?.reportJ).toEqual({transactions: {}, violations: {}});
    });

    it('should move a transaction when its failed reject is set and back when it clears', () => {
        // Given a transaction on the report it was moved to
        const moved = makeTx('17', 'reportMovedTo');
        const before = getReportTransactionsAndViolationsIndex({[txKey('17')]: moved}, {});
        expect(before?.reportMovedTo?.transactions[txKey('17')]).toBeDefined();

        // When the server refuses the reject
        const failed = getReportTransactionsAndViolationsIndex({[txKey('17')]: {...moved, rejectFailedFromReportID: 'reportOriginal'}}, {});

        // Then it shows on the original report only
        expect(failed?.reportOriginal?.transactions[txKey('17')]).toBeDefined();
        expect(failed?.reportMovedTo?.transactions[txKey('17')]).toBeUndefined();

        // When the error is dismissed and the field clears
        const cleared = getReportTransactionsAndViolationsIndex({[txKey('17')]: {...moved, amount: 5}}, {});

        // Then it is back on the report it was moved to
        expect(cleared?.reportMovedTo?.transactions[txKey('17')]).toBeDefined();
        expect(cleared?.reportOriginal?.transactions[txKey('17')]).toBeUndefined();
    });

    it('should drop the violations of a deleted transaction', () => {
        // Given a transaction with violations
        const violations: OnyxCollection<TransactionViolations> = {[violationsKey('18')]: duplicateViolations};
        getReportTransactionsAndViolationsIndex({[txKey('18')]: makeTx('18', 'reportN'), [txKey('19')]: makeTx('19', 'reportN')}, violations);

        // When the transaction is deleted while its violations are still stored
        const index = getReportTransactionsAndViolationsIndex({[txKey('19')]: makeTx('19', 'reportN')}, violations);

        // Then the report lists neither the transaction nor its violations
        expect(index?.reportN?.transactions[txKey('18')]).toBeUndefined();
        expect(index?.reportN?.violations[violationsKey('18')]).toBeUndefined();
    });

    it('should build the index when the violations collection is missing', () => {
        // Given transactions and no violations collection
        const transactions: OnyxCollection<Transaction> = {[txKey('20')]: makeTx('20', 'reportO')};

        // When the index is built twice from the same snapshot
        const first = getReportTransactionsAndViolationsIndex(transactions, undefined);
        const second = getReportTransactionsAndViolationsIndex(transactions, undefined);

        // Then the transaction is listed without violations and the second read is cached
        expect(first?.reportO).toEqual({transactions: {[txKey('20')]: transactions[txKey('20')]}, violations: {}});
        expect(second).toBe(first);
    });

    it('should never mutate the previous index', () => {
        // Given a frozen index holding a transaction with violations
        const transaction = makeTx('21', 'reportP');
        const violations: OnyxCollection<TransactionViolations> = {[violationsKey('21')]: duplicateViolations};
        const before = getReportTransactionsAndViolationsIndex({[txKey('21')]: transaction}, violations);
        const snapshot = structuredClone(before);
        deepFreeze(before);

        // When the transaction moves and loses its violations
        const after = getReportTransactionsAndViolationsIndex({[txKey('21')]: {...transaction, reportID: 'reportQ'}}, {});

        // Then the build wrote only to copies
        expect(before).toEqual(snapshot);
        expect(after?.reportQ?.transactions[txKey('21')]).toBeDefined();
    });

    it('should apply a transaction change and a violation change for another transaction that arrive together', () => {
        // Given two transactions on two reports
        const transactionA = makeTx('13', 'reportA', {amount: 100});
        const transactionB = makeTx('14', 'reportB', {amount: 200});
        getReportTransactionsAndViolationsIndex({[txKey('13')]: transactionA, [txKey('14')]: transactionB}, {});

        // When one update edits A and adds a violation to B
        const index = getReportTransactionsAndViolationsIndex({[txKey('13')]: {...transactionA, amount: 999}, [txKey('14')]: transactionB}, {[violationsKey('14')]: duplicateViolations});

        // Then neither change is dropped
        expect(index?.reportA?.transactions[txKey('13')]?.amount).toBe(999);
        expect(index?.reportB?.violations[violationsKey('14')]).toBe(duplicateViolations);
    });

    it('should start over after the transactions are cleared', () => {
        // Given an index holding a transaction
        getReportTransactionsAndViolationsIndex({[txKey('15')]: makeTx('15', 'reportK')}, {});

        // When Onyx is cleared and a new transaction arrives
        getReportTransactionsAndViolationsIndex({}, {});
        const index = getReportTransactionsAndViolationsIndex({[txKey('16')]: makeTx('16', 'reportL')}, {});

        // Then nothing from before the clear is left, not even an empty bucket
        expect(Object.keys(index ?? {})).toEqual(['reportL']);
    });

    it('should start over after the transactions are cleared to an empty collection it has seen before', () => {
        // Given the empty collections Onyx reuses were read at startup, then a transaction arrived
        const emptyTransactions: OnyxCollection<Transaction> = {};
        const emptyViolations: OnyxCollection<TransactionViolations> = {};
        getReportTransactionsAndViolationsIndex(emptyTransactions, emptyViolations);
        getReportTransactionsAndViolationsIndex({[txKey('22')]: makeTx('22', 'reportR')}, {});

        // When sign out clears Onyx back to the same empty objects and another account's transaction arrives
        getReportTransactionsAndViolationsIndex(emptyTransactions, emptyViolations);
        const index = getReportTransactionsAndViolationsIndex({[txKey('23')]: makeTx('23', 'reportS')}, {});

        // Then the previous account leaves nothing behind, not even an empty bucket
        expect(Object.keys(index ?? {})).toEqual(['reportS']);
    });
});

describe('getReportTransactionsAndViolations', () => {
    it('should return an empty bucket for a report without transactions and undefined before Onyx has loaded', () => {
        // Given a loaded index without reportZ and an index that hasn't loaded

        // When one report is read from each
        const loaded = getReportTransactionsAndViolations({}, 'reportZ');
        const beforeLoad = getReportTransactionsAndViolations(undefined, 'reportZ');

        // Then the loaded one answers with an empty bucket and the other with undefined
        expect(loaded).toEqual({transactions: {}, violations: {}});
        expect(beforeLoad).toBeUndefined();
    });
});

describe('getReportTransactionsList and getReportTransactionsFromCollections', () => {
    beforeEach(() => {
        resetReportTransactionsAndViolationsIndex();
    });

    it('should list only the transactions of the given report', () => {
        // Given an index that holds two reports, each with its own transaction
        const transactionA = makeTx('30', 'reportA');
        const transactionB = makeTx('31', 'reportB');
        const index = getReportTransactionsAndViolationsIndex({[txKey('30')]: transactionA, [txKey('31')]: transactionB}, {});

        // When the list of one report is picked
        const result = getReportTransactionsList(index, 'reportA');

        // Then only that report's transaction comes back, because the index is keyed by reportID
        expect(result).toEqual([transactionA]);
    });

    it('should return an empty list when the report ID, the report or the index is missing', () => {
        // Given an index that only holds reportA
        const index = getReportTransactionsAndViolationsIndex({[txKey('32')]: makeTx('32', 'reportA')}, {});

        // When the lookup uses an undefined report ID, an unknown report ID or an undefined index
        // Then each returns an empty list, so callers never have to guard the result
        expect(getReportTransactionsList(index, undefined)).toEqual([]);
        expect(getReportTransactionsList(index, 'unknown')).toEqual([]);
        expect(getReportTransactionsList(undefined, 'reportA')).toEqual([]);
    });

    it('should build the same list from the two collections', () => {
        // Given the transaction and violation collections of a report with two expenses
        const first = makeTx('33', 'reportC');
        const second = makeTx('34', 'reportC');
        const transactions: OnyxCollection<Transaction> = {[txKey('33')]: first, [txKey('34')]: second};
        const violations: OnyxCollection<TransactionViolations> = {[violationsKey('34')]: duplicateViolations};

        // When the list is read straight from the collections
        const result = getReportTransactionsFromCollections(transactions, violations, 'reportC');

        // Then both expenses are listed, as the save handlers need the whole report to decide its next step
        expect(result).toEqual([first, second]);
    });
});
