import getReportTransactionsFromIndex from '@libs/getReportTransactionsFromIndex';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportTransactionsAndViolationsByReportID, Transaction} from '@src/types/onyx';

import createRandomTransaction from '../utils/collections/transaction';

describe('getReportTransactionsFromIndex', () => {
    const reportID = 'report1';
    const otherReportID = 'report2';
    const transaction: Transaction = {...createRandomTransaction(1), transactionID: '1', reportID};
    const otherTransaction: Transaction = {...createRandomTransaction(3), transactionID: '3', reportID: otherReportID};

    it('returns only the transactions of the given report', () => {
        // Given an index that holds two reports, each with its own transactions
        const index: ReportTransactionsAndViolationsByReportID = {
            [reportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: transaction}, violations: {}},
            [otherReportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: otherTransaction}, violations: {}},
        };

        // When the transactions of one report are picked
        const result = getReportTransactionsFromIndex(index, reportID);

        // Then only that report's transactions come back, because the map is keyed by reportID
        expect(result).toEqual([transaction]);
    });

    it('returns an empty list when the report ID is missing or the index has no entry for it', () => {
        // Given an index that only holds another report
        const index: ReportTransactionsAndViolationsByReportID = {
            [otherReportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: otherTransaction}, violations: {}},
        };

        // When the lookup uses an undefined report ID, an unknown report ID, or an undefined index
        // Then each returns an empty list, so callers never have to guard the result
        expect(getReportTransactionsFromIndex(index, undefined)).toEqual([]);
        expect(getReportTransactionsFromIndex(index, reportID)).toEqual([]);
        expect(getReportTransactionsFromIndex(undefined, reportID)).toEqual([]);
    });
});
