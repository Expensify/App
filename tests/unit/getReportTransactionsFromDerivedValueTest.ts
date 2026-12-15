import getReportTransactionsFromDerivedValue from '@libs/getReportTransactionsFromDerivedValue';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type {ReportTransactionsAndViolationsDerivedValue} from '@src/types/onyx/DerivedValues';

import createRandomTransaction from '../utils/collections/transaction';

describe('getReportTransactionsFromDerivedValue', () => {
    const reportID = 'report1';
    const otherReportID = 'report2';
    const transaction: Transaction = {...createRandomTransaction(1), transactionID: '1', reportID};
    const otherTransaction: Transaction = {...createRandomTransaction(3), transactionID: '3', reportID: otherReportID};

    it('returns the transactions of the given report and skips empty entries', () => {
        // Given a derived value that holds two reports, one with an empty transaction entry
        const derivedValue = {
            [reportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: transaction, [`${ONYXKEYS.COLLECTION.TRANSACTION}2`]: undefined}, violations: {}},
            [otherReportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: otherTransaction}, violations: {}},
        } as unknown as ReportTransactionsAndViolationsDerivedValue;

        // When the transactions of one report are picked
        const result = getReportTransactionsFromDerivedValue(derivedValue, reportID);

        // Then only that report's real transactions come back, because the map is keyed by reportID
        expect(result).toEqual([transaction]);
    });

    it('returns an empty list when the report ID is missing or the derived value has no entry for it', () => {
        // Given a derived value that only holds another report
        const derivedValue = {
            [otherReportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: otherTransaction}, violations: {}},
        } as unknown as ReportTransactionsAndViolationsDerivedValue;

        // When the lookup uses an undefined report ID, an unknown report ID, or an undefined derived value
        // Then each returns an empty list, so callers never have to guard the result
        expect(getReportTransactionsFromDerivedValue(derivedValue, undefined)).toEqual([]);
        expect(getReportTransactionsFromDerivedValue(derivedValue, reportID)).toEqual([]);
        expect(getReportTransactionsFromDerivedValue(undefined, reportID)).toEqual([]);
    });
});
