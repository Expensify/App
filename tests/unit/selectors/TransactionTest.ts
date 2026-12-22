import {renderHook} from '@testing-library/react-native';

import useOnyxState from '@hooks/useOnyxState';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import {getIndexedReportTransactions, originalTransactionIDSelector} from '@selectors/Transaction';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

describe('getIndexedReportTransactions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('should return the transactions of the report through the reportID index', async () => {
        // Given two transactions on one report and one on another
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {...createRandomTransaction(1), transactionID: '1', reportID: 'r1'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}2` as const]: {...createRandomTransaction(2), transactionID: '2', reportID: 'r1'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3` as const]: {...createRandomTransaction(3), transactionID: '3', reportID: 'r2'},
        });

        // When a selector reads the first report's transactions
        const {result} = renderHook(() => useOnyxState((state) => getIndexedReportTransactions(state, 'r1')));
        await waitForBatchedUpdatesWithAct();

        // Then only that report's transactions are returned
        expect(result.current.map((transaction) => transaction.transactionID).sort()).toEqual(['1', '2']);
    });

    it('should follow a transaction that moves to another report', async () => {
        // Given a transaction on the report a selector reads
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {...createRandomTransaction(1), transactionID: '1', reportID: 'r1'});
        const {result} = renderHook(() => useOnyxState((state) => getIndexedReportTransactions(state, 'r1')));
        await waitForBatchedUpdatesWithAct();

        // When the transaction moves to another report
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {reportID: 'r2'});
        await waitForBatchedUpdatesWithAct();

        // Then the report has no transactions left, because the index moved the transaction to its new group
        expect(result.current).toEqual([]);
    });

    it('should return no transactions without a report ID', () => {
        // Given no report ID
        // When the transactions are read
        const {result} = renderHook(() => useOnyxState((state) => getIndexedReportTransactions(state, undefined)));

        // Then nothing is returned, because a transaction without a report is not in the index
        expect(result.current).toEqual([]);
    });
});

describe('originalTransactionIDSelector', () => {
    it('returns the originalTransactionID of a split child', () => {
        const transaction: Transaction = {...createRandomTransaction(0), comment: {originalTransactionID: '789'}};
        expect(originalTransactionIDSelector(transaction)).toBe('789');
    });

    it('returns undefined when there is no originalTransactionID', () => {
        const transaction: Transaction = {...createRandomTransaction(0), comment: {}};
        expect(originalTransactionIDSelector(transaction)).toBeUndefined();
    });

    it('returns undefined when there is no comment', () => {
        const transaction: Transaction = {...createRandomTransaction(0), comment: undefined};
        expect(originalTransactionIDSelector(transaction)).toBeUndefined();
    });

    it('returns undefined when the transaction is undefined', () => {
        expect(originalTransactionIDSelector(undefined)).toBeUndefined();
    });
});
