import {act, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {openReport} from '@libs/actions/Report';
import {WRITE_COMMANDS} from '@libs/API/types';

import SplitReportDataGuard from '@pages/inbox/report/SplitReportDataGuard';
import withReportAndReportActionOrNotFound from '@pages/inbox/report/withReportAndReportActionOrNotFound';
import type {WithReportAndReportActionOrNotFoundProps} from '@pages/inbox/report/withReportAndReportActionOrNotFound';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    openReport: jest.fn(),
}));
jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    canAccessReport: () => true,
}));
jest.mock('@components/FullscreenLoadingIndicator', () => {
    const {View: NativeView} = jest.requireActual<{View: typeof View}>('react-native');
    return () => <NativeView testID="loading" />;
});
jest.mock('@pages/ErrorPage/NotFoundPage', () => {
    const {View: NativeView} = jest.requireActual<{View: typeof View}>('react-native');
    return () => <NativeView testID="notFound" />;
});
let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: mockIsOffline})}));
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => {
    const {View: NativeView} = jest.requireActual<{View: typeof View}>('react-native');
    return ({children}: {children: React.ReactNode}) => (mockIsOffline ? <NativeView testID="offline" /> : children);
});

const REPORT_ID = '10';
const ACTION_ID = '20';
const TRANSACTION_ID = '30';
const mockOpenReport = jest.mocked(openReport);
const action = createMock<ReportAction>({
    reportActionID: ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    message: {type: CONST.IOU.REPORT_ACTION_TYPE.SPLIT, IOUTransactionID: TRANSACTION_ID},
});

function Content() {
    return <View testID="details" />;
}
const ContentWithReport = withReportAndReportActionOrNotFound(Content);

function WrappedContent(props: WithReportAndReportActionOrNotFoundProps) {
    return (
        <SplitReportDataGuard
            reportID={props.route.params.reportID}
            reportActionID={props.route.params.reportActionID}
        >
            <ContentWithReport {...props} />
        </SplitReportDataGuard>
    );
}

function renderSplit(reportActionID = ACTION_ID) {
    return render(
        <OnyxListItemProvider>
            <WrappedContent
                {...createMock<WithReportAndReportActionOrNotFoundProps>({
                    route: {params: {reportID: REPORT_ID, reportActionID}},
                })}
            />
        </OnyxListItemProvider>,
    );
}

async function seedReportAndAction() {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: action});
}

async function completeAttempt(result: 'loaded' | 'error' = 'loaded') {
    const recoveryID = mockOpenReport.mock.calls.at(-1)?.[0].splitDetailsRecoveryID;
    if (!recoveryID) {
        throw new Error('Expected a recovery attempt');
    }
    await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {splitDetailsRecoveryResults: {[recoveryID]: result}});
}

describe('split details report/action wrapper', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        mockOpenReport.mockReset();
        mockIsOffline = false;
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        await seedReportAndAction();
        await waitForBatchedUpdatesWithAct();
    });

    it('fetches a missing live transaction even with a stranded loading flag, without marking the chat read', async () => {
        // Given Search restored a split action, but no real report request exists behind its stale loading flag
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});

        // When the split is opened without first visiting its DM
        renderSplit();
        await waitForBatchedUpdatesWithAct();

        // Then recovery starts once, with no not-found frame and without consuming the chat's unread state
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, reportActionID: ACTION_ID, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true}));
        expect(screen.queryByTestId('notFound')).toBeNull();
        expect(screen.getByTestId('loading')).toBeTruthy();

        // When the response restores the actual transaction, the real shared wrapper allows details to mount
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {transactionID: TRANSACTION_ID, reportID: CONST.REPORT.SPLIT_REPORT_ID});
            await completeAttempt();
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('details')).toBeTruthy();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('waits for a queued report request, then makes one targeted attempt if data is still missing', async () => {
        // Given a genuine request for the same chat is waiting
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: REPORT_ID}}]);

        // When split details opens
        renderSplit();
        await waitForBatchedUpdatesWithAct();

        // Then it waits rather than replacing the pending request
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(screen.getByTestId('loading')).toBeTruthy();

        // When the previous request finishes without the transaction
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        });
        await waitForBatchedUpdatesWithAct();

        // Then an action-anchored recovery is dispatched exactly once
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport.mock.calls[0]?.[0].reportActionID).toBe(ACTION_ID);
    });

    it.each(['transaction', 'action', 'report'] as const)('settles an immediately completed empty response with missing %s instead of spinning or retrying', async (missing) => {
        // Given the requested dependency is absent and the response completes without an observable pending render
        if (missing === 'action') {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {});
        } else if (missing === 'report') {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        }
        mockOpenReport.mockImplementation(() => {
            completeAttempt();
        });

        // When the wrapper tries recovery
        renderSplit();
        await waitForBatchedUpdatesWithAct();

        // Then even an empty action collection becomes terminal rather than the legacy infinite loader
        expect(screen.getByTestId('notFound')).toBeTruthy();
        expect(screen.queryByTestId('loading')).toBeNull();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('targets an older missing action rather than accepting another cached action', async () => {
        // Given only a different action is cached
        const olderActionID = '21';

        // When the older split is opened
        renderSplit(olderActionID);
        await waitForBatchedUpdatesWithAct();

        // Then the request is anchored to that exact action
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportActionID: olderActionID}));
        expect(screen.queryByTestId('details')).toBeNull();
    });

    it('waits through the observed request flush and settles a failed recovery when its loading flag clears', async () => {
        // Given the guard started its own fetch and observed it in the real pending hook
        renderSplit();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: REPORT_ID}}]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true});
        });
        await waitForBatchedUpdatesWithAct();

        // When the failed request leaves the queue before its post-flush loading clear
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await completeAttempt('error');
        });
        await waitForBatchedUpdatesWithAct();

        // Then the bridge keeps the spinner until the failure update clears it, including for admin-required responses
        expect(screen.getByTestId('loading')).toBeTruthy();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('notFound')).toBeTruthy();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('shows the offline blocker for unavailable data and does not duplicate recovery on reconnect', async () => {
        // Given the transaction is absent while offline
        mockIsOffline = true;

        // When the split opens
        const view = renderSplit();
        await waitForBatchedUpdatesWithAct();

        // Then no request starts until the app reconnects
        expect(screen.getByTestId('offline')).toBeTruthy();
        expect(mockOpenReport).not.toHaveBeenCalled();

        mockIsOffline = false;
        // Updating a subscribed key also wakes the compiled child; the real network hook supplies that subscription.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        });
        view.rerender(
            <OnyxListItemProvider>
                <WrappedContent {...createMock<WithReportAndReportActionOrNotFoundProps>({route: {params: {reportID: REPORT_ID, reportActionID: ACTION_ID}}})} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        });
        await waitForBatchedUpdatesWithAct();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('keeps complete cached details usable offline without recovery', async () => {
        // Given all dependencies are cached while offline
        mockIsOffline = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {transactionID: TRANSACTION_ID});

        // When the details opens
        renderSplit();
        await waitForBatchedUpdatesWithAct();

        // Then no network-dependent blocker replaces the cached content
        expect(screen.getByTestId('details')).toBeTruthy();
        expect(mockOpenReport).not.toHaveBeenCalled();
    });
});
