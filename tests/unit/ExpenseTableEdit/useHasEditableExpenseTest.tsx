import {renderHook} from '@testing-library/react-native';

import useHasEditableExpense from '@hooks/useHasEditableExpense';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

let mockSnapshotData: SearchResults['data'] | undefined;
jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: () => ({currentSearchResults: mockSnapshotData ? {data: mockSnapshotData} : undefined}),
}));

const REPORT_ID = '123';

function buildTransaction(transactionID: string, reportID: string): Transaction {
    return {transactionID, reportID, amount: -1000, currency: CONST.CURRENCY.USD, created: '2026-12-01', merchant: 'Coffee shop', comment: {}};
}

function setLoadedExpenses(transactions: Transaction[]) {
    const data: SearchResults['data'] = {};
    for (const transaction of transactions) {
        data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }
    mockSnapshotData = data;
}

function check() {
    const {result} = renderHook(() => useHasEditableExpense());
    return result.current();
}

describe('useHasEditableExpense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        mockSnapshotData = undefined;
        jest.restoreAllMocks();
    });

    it('finds nothing to edit before the results load', async () => {
        // Given no loaded results
        // When the user presses Edit
        // Then there is nothing to edit, so Edit shows the toast instead of an empty edit mode
        expect(await check()).toBe(false);
    });

    it('finds nothing to edit when no loaded expense allows inline edits', async () => {
        // Given only an expense on a report without the money request action that would let the user edit it
        setLoadedExpenses([buildTransaction('reported', REPORT_ID)]);

        // When the user presses Edit
        // Then there is nothing to edit, because the row would show read-only Merchant and Description cells
        expect(await check()).toBe(false);
    });

    it('stops at the first editable expense without reading the others', async () => {
        // Given an unreported expense the user owns, loaded before a read-only one
        setLoadedExpenses([buildTransaction('unreported', CONST.REPORT.UNREPORTED_REPORT_ID), buildTransaction('reported', REPORT_ID)]);
        const multiGet = jest.spyOn(Onyx, 'multiGet');

        // When the user presses Edit
        const hasEditableExpense = await check();

        // Then edit mode can start, and nothing was read, since the unreported expense needs no other data and ends the check
        expect(hasEditableExpense).toBe(true);
        expect(multiGet).not.toHaveBeenCalled();
    });

    it('finds an editable expense loaded after read-only ones', async () => {
        // Given a read-only expense loaded before an unreported one
        setLoadedExpenses([buildTransaction('reported', REPORT_ID), buildTransaction('unreported', CONST.REPORT.UNREPORTED_REPORT_ID)]);

        // When the user presses Edit
        // Then edit mode can start, because the check walks every loaded expense, not just the first
        expect(await check()).toBe(true);
    });
});
