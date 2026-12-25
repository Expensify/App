import {render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ReportNotFoundGuard from '@pages/inbox/ReportNotFoundGuard';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import {actionR14932} from '../../__mocks__/reportData/actions';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '1';
const CHILD_TEST_ID = 'report-content';
const NOT_FOUND_TEST_ID = 'FullPageNotFoundView';

let mockRouteParams: {reportID: string; isPendingCreation?: string} = {reportID: REPORT_ID};
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useRoute: () => ({key: 'report', name: 'Report', params: mockRouteParams}),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

// FullPageNotFoundView lazy-loads the ToddBehindCloud illustration; stub it so the blocking view renders synchronously.
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({}),
    useMemoizedLazyExpensifyIcons: () => ({}),
}));

function renderGuard() {
    return render(
        <OnyxListItemProvider>
            <ReportNotFoundGuard>
                <View testID={CHILD_TEST_ID} />
            </ReportNotFoundGuard>
        </OnyxListItemProvider>,
    );
}

const isContentVisible = () => screen.queryByTestId(CHILD_TEST_ID) !== null;
const isNotFoundVisible = () => screen.queryByTestId(NOT_FOUND_TEST_ID) !== null;

/**
 * Regression tests for the ReportNotFoundGuard race in issue #92920.
 *
 * `isLoadingInitialReportActions` lives in a memory-only Onyx key that is not reset between in-app
 * navigations. A leaked `false` from a previous report can make the guard decide "not here" before the
 * report is fetched. The guard must only infer not-found after it has observed a real loading phase for
 * the current reportID.
 */
describe('ReportNotFoundGuard', () => {
    beforeEach(async () => {
        mockRouteParams = {reportID: REPORT_ID};
        mockIsOffline = false;
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
        });
        await waitForBatchedUpdates();
    });

    it('does NOT show the not-found page when a stale "not loading" flag is leaked and the report is absent (the #92920 race)', async () => {
        // Simulate the leaked memory-only flag from a previous report, with the current report not yet in Onyx.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        renderGuard();
        await waitForBatchedUpdates();

        // No loading phase has been observed yet for this reportID, so the guard must wait instead of
        // showing "not here". Pre-fix this rendered the not-found page.
        expect(isContentVisible()).toBe(true);
        expect(isNotFoundVisible()).toBe(false);
    });

    it('shows the not-found page once a real loading phase has completed and the report is still absent (no regression)', async () => {
        // A genuine fetch is in flight for this reportID.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        renderGuard();
        await waitForBatchedUpdates();

        // While loading, the not-found page must not show.
        expect(isNotFoundVisible()).toBe(false);
        expect(isContentVisible()).toBe(true);

        // The fetch resolves with no report (genuinely inaccessible) -> not-found should now show.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        expect(isNotFoundVisible()).toBe(true);
        expect(isContentVisible()).toBe(false);
    });

    it('does NOT show the not-found page offline for a pre-mounted report that is still pending creation (#100785)', async () => {
        // Given the route carries isPendingCreation and the device is offline, so the actions-loading term is ignored
        mockRouteParams = {reportID: REPORT_ID, isPendingCreation: 'true'};
        mockIsOffline = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the app finishes loading before the optimistic report row exists
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: true,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: true,
        });
        renderGuard();
        await waitForBatchedUpdates();
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
        });
        await waitForBatchedUpdates();

        // Then the guard keeps rendering the loading content instead of flashing "not here"
        expect(isContentVisible()).toBe(true);
        expect(isNotFoundVisible()).toBe(false);
    });

    it('still shows the not-found page for an invalid reportID even when isPendingCreation is set', async () => {
        // Given a malformed report path that also carries the pending-creation flag
        mockRouteParams = {reportID: '0', isPendingCreation: 'true'};

        // When the guard renders
        renderGuard();
        await waitForBatchedUpdates();

        // Then the invalid path wins, since no submit can ever create a report under it
        expect(isNotFoundVisible()).toBe(true);
        expect(isContentVisible()).toBe(false);
    });

    it('renders the report content when the report exists', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        renderGuard();
        await waitForBatchedUpdates();

        expect(isContentVisible()).toBe(true);
        expect(isNotFoundVisible()).toBe(false);
    });

    describe('an expense thread the server refuses to open', () => {
        async function storeRefusedThread(lastReadTime?: string) {
            // An expense report with the IOU action of the expense, and the expense's thread with the refusal on it
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}expense1`, {reportID: 'expense1', type: CONST.REPORT.TYPE.EXPENSE});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}expense1`, {a1: {...actionR14932, reportActionID: 'a1', childReportID: REPORT_ID}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: 'expense1',
                parentReportActionID: 'a1',
                chatReportID: 'expense1',
                lastReadTime,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});
            await waitForBatchedUpdates();
        }

        async function refuse() {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {errorFields: {notFound: {error: 'Not found'}}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
            await waitForBatchedUpdates();
        }

        it('shows the expense while it loads and the not-found page once the server refuses a thread that was never loaded', async () => {
            // Given a thread set from the stored IOU action before its first load, so it has no read time
            await storeRefusedThread();
            renderGuard();
            await waitForBatchedUpdates();

            // Then the expense shows while OpenReport runs
            expect(isContentVisible()).toBe(true);
            expect(isNotFoundVisible()).toBe(false);

            // When the server refuses it
            await refuse();

            // Then the not-found page shows, as it does when the thread was not stored at all, since the thread exists only on this device
            expect(isNotFoundVisible()).toBe(true);
            expect(isContentVisible()).toBe(false);
        });

        it('keeps showing a thread that was loaded before', async () => {
            // Given a thread loaded on an earlier visit, so it has its read time
            await storeRefusedThread('2026-01-01 09:00:00.000');
            renderGuard();
            await waitForBatchedUpdates();

            // When the server refuses it now
            await refuse();

            // Then the stored thread still shows, as before this check existed
            expect(isContentVisible()).toBe(true);
            expect(isNotFoundVisible()).toBe(false);
        });
    });

    it('shows the not-found page for a bill when the user does not have the newDotBillPay beta', async () => {
        // Given a loaded bill and a user without the newDotBillPay beta
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.BILL});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        // When the guard renders
        renderGuard();
        await waitForBatchedUpdates();

        // Then the user sees the not-found page, because NewDot only shows bills behind the beta
        expect(isNotFoundVisible()).toBe(true);
        expect(isContentVisible()).toBe(false);
    });

    it('renders a bill when the user has the newDotBillPay beta', async () => {
        // Given a loaded bill and a user with the newDotBillPay beta
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.BILL});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        // When the guard renders
        renderGuard();
        await waitForBatchedUpdates();

        // Then the bill content renders
        expect(isContentVisible()).toBe(true);
        expect(isNotFoundVisible()).toBe(false);
    });
});
