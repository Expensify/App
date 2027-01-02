import {render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ReportNotFoundGuard from '@pages/inbox/ReportNotFoundGuard';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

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

    describe('workspace chat the user cannot open', () => {
        const userAccountID = 5;
        const ownerAccountID = 6;
        const ownerParticipant = {[ownerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};
        const workspaceChat = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            participants: ownerParticipant,
        };

        /** Puts the report in Onyx and runs one full loading phase for it */
        async function renderAfterLoad(report: Report) {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: userAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});
            await waitForBatchedUpdates();
            renderGuard();
            await waitForBatchedUpdates();
            expect(isContentVisible()).toBe(true);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
            await waitForBatchedUpdates();
        }

        it('shows the not-found page when the user is not a participant', async () => {
            // Given the copy of a workspace chat sent with a report shared with the user
            // When loading it finishes
            await renderAfterLoad(workspaceChat);

            // Then the not-found page shows instead of loading forever
            expect(isNotFoundVisible()).toBe(true);
            expect(isContentVisible()).toBe(false);
        });

        it('shows the content when the user is a participant', async () => {
            // Given a workspace chat of another member that the user has access to
            // When loading it finishes
            await renderAfterLoad({...workspaceChat, participants: {...ownerParticipant, [userAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}}});

            // Then the chat shows
            expect(isContentVisible()).toBe(true);
            expect(isNotFoundVisible()).toBe(false);
        });

        it('shows the content of another report that has a not-found error', async () => {
            // Given a report kept after a failed wallet payment, which carries a not-found error
            // When loading it finishes
            await renderAfterLoad({reportID: REPORT_ID, type: CONST.REPORT.TYPE.IOU, participants: ownerParticipant, errorFields: {notFound: {[Date.now()]: 'Report not found'}}});

            // Then it still shows, so the user can see the failed payment
            expect(isContentVisible()).toBe(true);
            expect(isNotFoundVisible()).toBe(false);
        });
    });
});
