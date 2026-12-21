import {act, renderHook, waitFor} from '@testing-library/react-native';

import useShouldShowEmptyReportConfirmation, {reportIDsWithActiveTransactionsSelector} from '@hooks/useShouldShowEmptyReportConfirmation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workspace-001';
const ACCOUNT_ID = 987654;

function buildReport(reportID: string, overrides: Partial<Report> = {}): Report {
    return {
        reportID,
        policyID: POLICY_ID,
        ownerAccountID: ACCOUNT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        total: 0,
        nonReimbursableTotal: 0,
        pendingAction: null,
        errors: undefined,
        ...overrides,
    };
}

describe('useShouldShowEmptyReportConfirmation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('returns false when policyID is undefined', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report-1`, buildReport('report-1'));

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(undefined));

        await waitFor(() => {
            expect(result.current).toBe(false);
        });
    });

    it('returns false when there are no reports', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));

        await waitFor(() => {
            expect(result.current).toBe(false);
        });
    });

    it('returns true when an owned open expense report has no transactions', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}empty-report`, buildReport('empty-report'));

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));

        await waitFor(() => {
            expect(result.current).toBe(true);
        });
    });

    it('returns false when reports belong to a different policy', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report-1`, buildReport('report-1', {policyID: 'other-policy'}));

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));

        await waitFor(() => {
            expect(result.current).toBe(false);
        });
    });

    it('returns false when reports belong to a different owner', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report-1`, buildReport('report-1', {ownerAccountID: 111111}));

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));

        await waitFor(() => {
            expect(result.current).toBe(false);
        });
    });

    it('returns false when confirmation has been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}empty-report`, buildReport('empty-report'));
        await Onyx.merge(ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED, true);

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));

        await waitFor(() => {
            expect(result.current).toBe(false);
        });
    });

    it('updates when report data changes in Onyx', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});

        const {result} = renderHook(() => useShouldShowEmptyReportConfirmation(POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        expect(result.current).toBe(false);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}new-report`, buildReport('new-report'));
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current).toBe(true);
    });
});

describe('reportIDsWithActiveTransactionsSelector', () => {
    it('returns no report IDs when the transactions collection has not loaded', () => {
        // Given the transactions collection is missing, as it is before Onyx has loaded it

        // When the selector reads it
        const reportIDs = reportIDsWithActiveTransactionsSelector(undefined);

        // Then no report is treated as having an expense
        expect(reportIDs).toEqual({});
    });

    it('counts the loaded expenses of each report and whether any of them is not being deleted', () => {
        // Given one report whose only expense is being deleted, and another with one kept and one deleted expense, the kept one first
        const transactions: OnyxCollection<Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: {...createRandomTransaction(1), reportID: 'deleting', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}2`]: {...createRandomTransaction(2), reportID: 'mixed', pendingAction: null},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: {...createRandomTransaction(3), reportID: 'mixed', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        };

        // When the selector reads them
        const reportIDs = reportIDsWithActiveTransactionsSelector(transactions);

        // Then each report gets its loaded count, and only the mixed report has an expense that isn't being deleted, because the later deleted expense doesn't override the kept one
        expect(reportIDs).toEqual({deleting: {count: 1, hasExpenseNotBeingDeleted: false}, mixed: {count: 2, hasExpenseNotBeingDeleted: true}});
    });
});
