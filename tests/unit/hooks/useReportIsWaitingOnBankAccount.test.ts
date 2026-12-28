import {renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useReportIsWaitingOnBankAccount from '@hooks/useReportIsWaitingOnBankAccount';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';
import type {SearchReport} from '@src/types/onyx/SearchResults';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const REPORT_ID = '1';
const SEARCH_HASH = 42;
const NAME_VALUE_PAIRS_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}` as const;
const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const;

const WAITING_SEARCH_REPORT: SearchReport = {reportID: REPORT_ID, isWaitingOnBankAccount: true};

const CASES_WITHOUT_WAITING_ENTRY: Array<[string, ReportNameValuePairs]> = [
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
    ['null', {expensify_waitingOnEmployeeBankAccount: null}],
    ['missing', {}],
];

/** A Search screen that reads the snapshot under SEARCH_HASH */
function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);
    return React.createElement(SearchScopeProvider, null, React.createElement(SearchQueryContext.Provider, {value: queryContextWithHash}, children));
}

async function setNameValuePairs(reportNameValuePairs: ReportNameValuePairs) {
    await Onyx.set(NAME_VALUE_PAIRS_KEY, reportNameValuePairs);
    await waitForBatchedUpdates();
}

describe('useReportIsWaitingOnBankAccount', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('returns true when the name value pairs hold the stored payment details', async () => {
        // Given name value pairs whose waiting entry holds the stored payment details
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
        await setNameValuePairs({expensify_waitingOnEmployeeBankAccount: {reimbursementID: '1'}});

        // When the hook reads the report
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID));

        // Then the report is waiting on a bank account
        expect(result.current).toBe(true);
    });

    it('returns true for a legacy plain value', async () => {
        // Given name value pairs from an older row, which store the waiting entry as a plain value
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
        await setNameValuePairs({expensify_waitingOnEmployeeBankAccount: '1'});

        // When the hook reads the report
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID));

        // Then the report is waiting on a bank account
        expect(result.current).toBe(true);
    });

    it.each(CASES_WITHOUT_WAITING_ENTRY)('returns false when the waiting entry is %s', async (_, reportNameValuePairs) => {
        // Given name value pairs without a waiting entry
        await setNameValuePairs(reportNameValuePairs);

        // When the hook reads the report
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID));

        // Then the report is not waiting on a bank account
        expect(result.current).toBe(false);
    });

    it('returns false without a reportID', () => {
        // Given a caller without a reportID, such as a component whose report has not loaded
        const reportID = undefined;

        // When the hook reads it
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(reportID));

        // Then nothing is waiting on a bank account
        expect(result.current).toBe(false);
    });

    it('ignores the Search snapshot report flag off Search', async () => {
        // Given a Search snapshot whose report says it is waiting, and no waiting entry in the live name value pairs
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[REPORT_KEY]: WAITING_SEARCH_REPORT}});
        await waitForBatchedUpdates();

        // When the hook reads the report outside Search
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID));

        // Then the snapshot flag is not used
        expect(result.current).toBe(false);
    });

    it('reads the Search snapshot report flag on Search', async () => {
        // Given a Search snapshot whose report says it is waiting, without a waiting entry in its name value pairs
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[REPORT_KEY]: WAITING_SEARCH_REPORT}});
        await waitForBatchedUpdates();

        // When the hook reads the report on Search
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID), {wrapper: SearchScreen});
        await waitForBatchedUpdates();

        // Then the snapshot report flag says it is waiting
        expect(result.current).toBe(true);
    });

    it('reads the Search snapshot name value pairs on Search', async () => {
        // Given a Search snapshot whose name value pairs hold the waiting entry
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
            // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
            data: {[NAME_VALUE_PAIRS_KEY]: {expensify_waitingOnEmployeeBankAccount: {reimbursementID: '1'}}},
        });
        await waitForBatchedUpdates();

        // When the hook reads the report on Search
        const {result} = renderHook(() => useReportIsWaitingOnBankAccount(REPORT_ID), {wrapper: SearchScreen});
        await waitForBatchedUpdates();

        // Then the report is waiting on a bank account
        expect(result.current).toBe(true);
    });
});
