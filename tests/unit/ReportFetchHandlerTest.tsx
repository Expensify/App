import {act, render} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {IsHiddenWideTabPreMountContext} from '@hooks/useIsHiddenWideTabPreMount';
import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';

import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';
import ReportFetchHandler from '@pages/inbox/ReportFetchHandler';

import type * as UserActionsReport from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

import type * as ReactNavigationNative from '@react-navigation/native';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '1';
const PUBLIC_ROOM_ID = '2';

// The real useRoute returns a stable object until the route actually changes, and the fetch effect keys off that
// identity. Mirror it here, or every re-render would look like a navigation and fire its own openReport.
let mockRoute: {key: string; name: string; params: Record<string, unknown>} = {key: 'report', name: 'Report', params: {reportID: REPORT_ID}};
const mockSetParams = jest.fn();

function setRouteParams(params: Record<string, unknown>) {
    mockRoute = {key: 'report', name: 'Report', params};
}

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useRoute: () => mockRoute,
    useNavigation: () => ({setParams: mockSetParams, addListener: jest.fn(() => jest.fn())}),
    useIsFocused: () => true,
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

const mockOpenReport = jest.fn<void, Parameters<typeof UserActionsReport.openReport>>();
const mockFlagReportNavigatedAway = jest.fn<void, Parameters<typeof UserActionsReport.flagReportNavigatedAway>>();
const mockClearReportNavigatedAway = jest.fn<void, Parameters<typeof UserActionsReport.clearReportNavigatedAway>>();
const mockUpdateLastVisitTime = jest.fn<void, Parameters<typeof UserActionsReport.updateLastVisitTime>>();
const mockReadNewestAction = jest.fn<void, Parameters<typeof UserActionsReport.readNewestAction>>();
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof UserActionsReport>('@userActions/Report'),
    openReport: (...args: Parameters<typeof UserActionsReport.openReport>) => {
        mockOpenReport(...args);
    },
    flagReportNavigatedAway: (...args: Parameters<typeof UserActionsReport.flagReportNavigatedAway>) => {
        mockFlagReportNavigatedAway(...args);
    },
    clearReportNavigatedAway: (...args: Parameters<typeof UserActionsReport.clearReportNavigatedAway>) => {
        mockClearReportNavigatedAway(...args);
    },
    updateLastVisitTime: (...args: Parameters<typeof UserActionsReport.updateLastVisitTime>) => {
        mockUpdateLastVisitTime(...args);
    },
    readNewestAction: (...args: Parameters<typeof UserActionsReport.readNewestAction>) => {
        mockReadNewestAction(...args);
    },
}));

function HandlerTree({isInPreloadedTab, isHiddenPreMount = false}: {isInPreloadedTab: boolean; isHiddenPreMount?: boolean}) {
    return (
        <IsInPreloadedTabContext.Provider value={isInPreloadedTab}>
            <IsHiddenWideTabPreMountContext.Provider value={isHiddenPreMount}>
                <OnyxListItemProvider>
                    <ReportFetchHandler />
                </OnyxListItemProvider>
            </IsHiddenWideTabPreMountContext.Provider>
        </IsInPreloadedTabContext.Provider>
    );
}

function renderHandler(isInPreloadedTab = false, isHiddenPreMount = false) {
    return render(
        <HandlerTree
            isInPreloadedTab={isInPreloadedTab}
            isHiddenPreMount={isHiddenPreMount}
        />,
    );
}

/** The action that links an expense to its existing thread. */
function buildExpenseAction(transactionID: string, pendingAction?: OnyxCommon.PendingAction, reportID = REPORT_ID) {
    return {
        ...createRandomReportAction(1),
        reportActionID: `iou${transactionID}`,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        childReportID: `thread${transactionID}`,
        pendingAction,
        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: transactionID, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
    };
}

/** Writes one expense of the report, together with the action that links it to its existing thread and the first message of that thread. */
async function addExpenseWithThread(transactionID = '5', pendingAction?: OnyxCommon.PendingAction, reportID = REPORT_ID) {
    const reportActionID = `iou${transactionID}`;
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}thread${transactionID}`, {created: {...createRandomReportAction(2), reportActionID: 'created'}});
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...createRandomTransaction(1), transactionID, reportID});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[reportActionID]: buildExpenseAction(transactionID, pendingAction, reportID)});
}

/** Stores the first answer the way the queue does: the expense, its thread and the end of the load in one update. */
async function deliverFirstAnswer({hasThreadMessages}: {hasThreadMessages: boolean}) {
    await Onyx.update([
        {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}5`, value: {...createRandomTransaction(1), transactionID: '5', reportID: REPORT_ID}},
        {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, value: {iou5: buildExpenseAction('5')}},
        ...(hasThreadMessages
            ? [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}thread5` as const, value: {created5: {...createRandomReportAction(2), reportActionID: 'created5'}}}]
            : []),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`,
            value: {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false},
        },
    ]);
    await waitForBatchedUpdates();
}

const pressLatestMessagesPillRef: {current?: () => void} = {};

/** The list's "Latest messages" pill, which leaves the linked message through the same screen as the fetch handler. */
function LatestMessagesPill() {
    const {jumpToNewestMessages} = useReportActionsNewActionLiveTail({
        reportID: REPORT_ID,
        reportScrollManager: {scrollToBottom: jest.fn(), scrollToIndex: jest.fn(), scrollToEnd: jest.fn(), scrollToOffset: jest.fn()},
        resetScrollOffset: jest.fn(),
        setIsFloatingMessageCounterVisible: jest.fn(),
        unreadMarkerReportActionID: null,
        hasNewerActions: true,
        linkedReportActionID: typeof mockRoute.params.reportActionID === 'string' ? mockRoute.params.reportActionID : undefined,
        hasNewestReportAction: false,
        sortedVisibleReportActions: [],
        jumpToNewestActions: jest.fn(),
    });
    useEffect(() => {
        pressLatestMessagesPillRef.current = jumpToNewestMessages;
    });
    return null;
}

function ScreenTree() {
    return (
        <OnyxListItemProvider>
            <ReportFetchHandler />
            <LatestMessagesPill />
        </OnyxListItemProvider>
    );
}

/** Regression tests for the guards that suppress openReport for a client-generated report ID that doesn't exist on the server yet. */
describe('ReportFetchHandler', () => {
    beforeEach(async () => {
        mockOpenReport.mockClear();
        mockFlagReportNavigatedAway.mockClear();
        mockClearReportNavigatedAway.mockClear();
        mockUpdateLastVisitTime.mockClear();
        mockReadNewestAction.mockClear();
        mockSetParams.mockClear();
        mockIsOffline = false;
        setRouteParams({reportID: REPORT_ID});
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
        });
        await waitForBatchedUpdates();
    });

    it('opens the report without a comment of one of its expense threads as the page cursor', async () => {
        // Given the route links a comment of one of the report's expense threads, which the route names
        setRouteParams({reportID: REPORT_ID, reportActionID: 'thread-comment', transactionThreadReportID: 'expense-thread'});

        // When the report screen fetches the report
        renderHandler();
        await waitForBatchedUpdates();

        // Then the report is opened from its newest actions, because the comment isn't one of them
        expect(mockOpenReport).toHaveBeenCalled();
        expect(mockOpenReport.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({reportID: REPORT_ID}));
        expect(mockOpenReport.mock.calls.at(-1)?.at(0)?.reportActionID).toBeUndefined();
    });

    it('opens the report around a linked comment of its own', async () => {
        // Given the route links one of the report's own comments
        setRouteParams({reportID: REPORT_ID, reportActionID: 'report-comment'});

        // When the report screen fetches the report
        renderHandler();
        await waitForBatchedUpdates();

        // Then the comment is the page cursor, so the report opens around it
        expect(mockOpenReport.mock.calls.at(-1)?.at(0)?.reportActionID).toBe('report-comment');
    });

    it('does NOT call openReport when isPendingCreation is set and the report does not exist locally yet', async () => {
        // Given an optimistic destination that has not been created locally yet
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});

        // When the pre-mounted destination starts handling report fetches
        renderHandler();
        await waitForBatchedUpdates();

        // Then fetching is deferred because the server cannot resolve the optimistic report ID
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it.each([false, true])('keeps an optimistic support ticket pending without fetching it when offline is %s', async (isOffline) => {
        // Given a support ticket that can render locally but has not been created on the server
        mockIsOffline = isOffline;
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isCreatingSupportTicket: true});
        await waitForBatchedUpdates();

        // When the customer opens the pending ticket
        renderHandler();
        await waitForBatchedUpdates();

        // Then the client neither requests a nonexistent report nor releases the pending route
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalledWith({isPendingCreation: undefined});
    });

    it('resumes fetching after the server creates an optimistic support ticket', async () => {
        // Given a mounted support ticket waiting for creation
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isCreatingSupportTicket: true});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler();
        await waitForBatchedUpdates();
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalledWith({isPendingCreation: undefined});

        // When creation succeeds, the pending route can be released
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isCreatingSupportTicket: false});
        await waitForBatchedUpdates();
        expect(mockSetParams).toHaveBeenCalledWith({isPendingCreation: undefined});
        setRouteParams({reportID: REPORT_ID});
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();

        // Then fetching the server-created report is safe
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it.each([false, true])('recovers a pending support ticket after reloading while offline is %s', async (isOffline) => {
        // Given a pending ticket whose creation request belongs to the current app session
        mockIsOffline = isOffline;
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isCreatingSupportTicket: true});
        await waitForBatchedUpdates();
        const {unmount} = renderHandler();
        await waitForBatchedUpdates();
        expect(mockOpenReport).not.toHaveBeenCalled();

        // When the app reloads, the report, URL, and stale persisted metadata survive.
        // RAM-only state and the in-flight request do not.
        unmount();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT_ID}`, {isOptimisticReport: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, null);
        await waitForBatchedUpdates();
        const {rerender} = renderHandler();
        await waitForBatchedUpdates();

        // Then the stale route is released and the report can resolve to server content or not-found once online
        expect(mockSetParams).toHaveBeenCalledWith({isPendingCreation: undefined});
        mockIsOffline = false;
        setRouteParams({reportID: REPORT_ID});
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('expires a stale isPendingCreation flag when the focused screen never receives a report row', async () => {
        // Given a restored route that still carries isPendingCreation but has no submit writing the report
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});
        jest.useFakeTimers();

        // When the focused screen waits without a report row
        renderHandler();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.STALE_PENDING_CREATION_ROUTE_TIMEOUT - 1);
        });
        expect(mockSetParams).not.toHaveBeenCalled();

        // Then the flag is cleared once the grace period elapses, so fetching and the not-found guard can resolve the screen
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(mockSetParams).toHaveBeenCalledWith({isPendingCreation: undefined});
        jest.useRealTimers();
    });

    it('calls openReport again once the pre-mounted report exists locally and isPendingCreation clears', async () => {
        // Given a pre-mounted report that has become locally available
        setRouteParams({reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();

        // When report fetching resumes after creation completes
        renderHandler();
        await waitForBatchedUpdates();

        // Then the real report is fetched because its optimistic guard is no longer needed
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('clears isPendingCreation once the report exists locally', async () => {
        // Given an optimistic route whose report has just become locally available
        setRouteParams({reportID: REPORT_ID, isPendingCreation: 'true'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();

        // When the handler observes the newly created report
        renderHandler();
        await waitForBatchedUpdates();

        // Then the temporary route guard is removed because future fetches are safe
        expect(mockSetParams).toHaveBeenCalledWith({isPendingCreation: undefined});
    });

    it('does NOT call openReport while the pre-mount marker is set, even though the report row exists', async () => {
        // Given a draft report pre-mounted only for speculative pre-mounting
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_PRE_MOUNTED_DRAFT}${REPORT_ID}`, true);
        await waitForBatchedUpdates();

        // When the handler sees the speculative report row
        renderHandler();
        await waitForBatchedUpdates();

        // Then fetching stays blocked because the report is not committed on the server
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('loads a hidden wide submit pre-mount without marking it read or clearing its manual unread marker', async () => {
        // Given a report that exists locally, mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();

        // When the handler fetches it
        renderHandler(false, true);
        await waitForBatchedUpdates();

        // Then it still loads, so the reveal is instant, but the read state waits for the user to actually see it
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true}));
    });

    it('does not flag a hidden wide submit pre-mount as navigated away when it unmounts unseen', async () => {
        // Given a report mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {unmount} = renderHandler(false, true);
        await waitForBatchedUpdates();

        // When the submit is cancelled and the hidden screen unmounts
        unmount();

        // Then the next real open is not treated as a return trip that clears a manual unread marker
        expect(mockFlagReportNavigatedAway).not.toHaveBeenCalled();
    });

    it('flags a revealed wide submit pre-mount as navigated away when it unmounts', async () => {
        // Given a hidden pre-mount that was then revealed to the user
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {rerender, unmount} = renderHandler(false, true);
        await waitForBatchedUpdates();
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // When the screen unmounts
        unmount();

        // Then it is flagged like any report the user left
        expect(mockFlagReportNavigatedAway).toHaveBeenCalledWith(REPORT_ID);
    });

    it('does not re-fetch a hidden wide submit pre-mount when the reveal rebuilds its route', async () => {
        // Given a report that the hidden pre-mount already fetched
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(false, true);
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the reveal replaces the route object with one that has the same key and params
        setRouteParams({reportID: REPORT_ID});
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // Then no return-trip fetch runs, so the manual unread marker and the newest page stay for this visit
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('fetches a revealed wide submit pre-mount again when the user navigates to a new route', async () => {
        // Given a hidden pre-mount that was revealed, with its rebuilt route skipped
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(false, true);
        await waitForBatchedUpdates();
        setRouteParams({reportID: REPORT_ID});
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the route changes again after the reveal
        setRouteParams({reportID: REPORT_ID});
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // Then the skip was spent on the reveal, so this navigation fetches like any other
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, shouldMarkAsRead: true}));
    });

    it('ends the return trip of a hidden wide submit pre-mount when it is revealed', async () => {
        // Given a report mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(false, true);
        await waitForBatchedUpdates();
        expect(mockClearReportNavigatedAway).not.toHaveBeenCalled();

        // When it is revealed
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // Then the visit starts now, so later fetches in it do not clear a manual unread marker as a return trip
        expect(mockClearReportNavigatedAway).toHaveBeenCalledWith(REPORT_ID);
    });

    it('keeps the return trip of a hidden wide submit pre-mount that unmounts unseen', async () => {
        // Given a report mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {unmount} = renderHandler(false, true);
        await waitForBatchedUpdates();

        // When the submit is cancelled and the hidden screen unmounts
        unmount();

        // Then the next real open still counts as a return trip and clears a marker the user left
        expect(mockClearReportNavigatedAway).not.toHaveBeenCalled();
    });

    it('records the visit of a hidden wide submit pre-mount only once it is revealed', async () => {
        // Given a report mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(false, true);
        await waitForBatchedUpdates();

        // Then the user has not visited it yet
        expect(mockUpdateLastVisitTime).not.toHaveBeenCalled();

        // When it is revealed
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // Then the visit is recorded
        expect(mockUpdateLastVisitTime).toHaveBeenCalledWith(REPORT_ID);
    });

    it('marks a hidden wide submit pre-mount task report read only once it is revealed', async () => {
        // Given a task report with no read time, mounted hidden under the screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.TASK});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(false, true);
        await waitForBatchedUpdates();

        // Then the read state waits for the user to see it
        expect(mockReadNewestAction).not.toHaveBeenCalled();

        // When it is revealed
        rerender(
            <HandlerTree
                isInPreloadedTab={false}
                isHiddenPreMount={false}
            />,
        );
        await waitForBatchedUpdates();

        // Then it is marked read like any opened task report
        expect(mockReadNewestAction).toHaveBeenCalledWith(REPORT_ID, expect.anything());
    });

    it('marks a visible report read when fetching it', async () => {
        // Given a report that exists locally, on a screen the user is looking at
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();

        // When the handler fetches it
        renderHandler();
        await waitForBatchedUpdates();

        // Then the fetch marks it read like opening any report does
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, shouldMarkAsRead: true, shouldKeepManualUnreadMarker: false}));
    });

    it('calls openReport again once the pre-mount marker is cleared', async () => {
        // Given a pre-mounted report that has completed its speculative lifecycle
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_PRE_MOUNTED_DRAFT}${REPORT_ID}`, null);
        await waitForBatchedUpdates();

        // When the handler observes that the pre-mount is complete
        renderHandler();
        await waitForBatchedUpdates();

        // Then normal fetching resumes because the report is now safe to request
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('calls openReport again when the memory-only loaded stamp is wiped underneath a mounted screen', async () => {
        // Given a mounted report whose actions have already loaded once
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When "Clear cache and restart" drops the memory-only loading state without remounting the screen
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, null);
        await waitForBatchedUpdates();

        // Then the report is fetched again so the loading state can settle instead of staying armed forever
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('does NOT re-fetch when the loaded stamp is wiped while offline', async () => {
        // Given a mounted report whose actions have already loaded once, on a device that has since gone offline
        mockIsOffline = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the memory-only loading state is dropped
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, null);
        await waitForBatchedUpdates();

        // Then nothing is requested, because the fetch would only sit in the queue until connectivity returns
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('does NOT re-fetch for a report whose actions simply never loaded', async () => {
        // Given a report that has been opened but has never recorded a loaded stamp
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When its initial load resolves without ever succeeding, the way a failed fetch leaves it
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();

        // Then nothing re-fetches, because a stamp that was never there is not a stamp that was wiped
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('does NOT fetch the report again when the first answer brings the thread of its only expense', async () => {
        // Given an expense report whose messages are not cached, so the screen can't know the expense thread yet
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        // When the answer arrives with the expense and the messages of its thread
        await deliverFirstAnswer({hasThreadMessages: true});

        // Then nothing is requested again, because a second answer would only repeat the first one and hold up the write queue
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('fetches the report again when the first answer leaves out the messages of its only expense', async () => {
        // Given an expense report with nothing cached, so the screen can't see that an expense was removed elsewhere while it loads
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the answer was sent for two expenses, and only the other one is left once it is stored
        await deliverFirstAnswer({hasThreadMessages: false});

        // Then the report is fetched again, because the messages of the remaining expense are still missing
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('fetches the report again when the user adds an existing expense before the first load finishes', async () => {
        // Given an open empty report whose first load is still on its way
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the user adds an expense that already has a thread, and the server hasn't confirmed it yet
        await addExpenseWithThread('5', CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
        await waitForBatchedUpdates();

        // Then the report is fetched again, because the pending answer may be for the report without this expense and its comments
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('fetches the report again when an expense thread appears after the first load', async () => {
        // Given an open expense report that loaded once without any expense, and is loading again
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When its first expense is added
        await addExpenseWithThread();
        await waitForBatchedUpdates();

        // Then the report is fetched again, because the earlier answer could not include this expense
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('fetches the report again when one of two expenses is deleted before the first load finishes', async () => {
        // Given a cached report with two expenses, whose first load is still on its way
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await addExpenseWithThread('5');
        await addExpenseWithThread('6');
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the user deletes one of them
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}5`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        await waitForBatchedUpdates();

        // Then the report is fetched again, because the pending answer is for two expenses and may not include the thread of the one that is left
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('fetches the report again when an expense is deleted before the first load brings the thread of the one that is left', async () => {
        // Given a report with two cached expenses but no cached messages, whose first load is still on its way
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}5`, {...createRandomTransaction(1), transactionID: '5', reportID: REPORT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}6`, {...createRandomTransaction(1), transactionID: '6', reportID: REPORT_ID});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the user deletes one of them, and the answer then brings the thread of the other one
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}5`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        await waitForBatchedUpdates();
        await addExpenseWithThread('6');
        await waitForBatchedUpdates();

        // Then the report is fetched again, because that answer was for two expenses and may not include the messages of the one that is left
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('does NOT fetch the next report again because an expense of the previous one was deleted', async () => {
        // Given two cached expenses in a report that is still loading, one of which the user deletes
        const OTHER_REPORT_ID = '3';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, {reportID: OTHER_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await addExpenseWithThread('5');
        await addExpenseWithThread('6');
        await waitForBatchedUpdates();
        const {rerender} = renderHandler();
        await waitForBatchedUpdates();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}5`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        await waitForBatchedUpdates();

        // When the same screen opens another report, and its first answer brings its only expense
        setRouteParams({reportID: OTHER_REPORT_ID});
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();
        await addExpenseWithThread('7', undefined, OTHER_REPORT_ID);
        await waitForBatchedUpdates();

        // Then nothing is requested again, because the deletion says nothing about what this report's answer included
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('fetches the report again when an expense thread appears after the first load failed', async () => {
        // Given an open expense report whose first load failed, which ends the loading without marking the report as loaded
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When an expense shows up
        await addExpenseWithThread();
        await waitForBatchedUpdates();

        // Then the report is fetched again, because no answer has arrived for it yet
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('does NOT fetch the report again when the first answer brings the linked message', async () => {
        // Given a link to a message that is not cached
        setRouteParams({reportID: REPORT_ID, reportActionID: 'linked'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        await waitForBatchedUpdates();
        renderHandler();
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        // When the answer arrives with the linked message and the start of the chat
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            created: {...createRandomReportAction(1), reportActionID: 'created', actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, created: '2026-01-01 10:00:00.000'},
            linked: {...createRandomReportAction(2), reportActionID: 'linked', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-01-01 10:01:00.000'},
        });
        await waitForBatchedUpdates();

        // Then nothing is requested again, because the page around the message is already here
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    describe('when the link points to the expense of a report with one expense', () => {
        const THREAD_ID = 'thread5';
        const EXPENSE_ACTION_ID = 'iou5';
        const NEWEST_PAGE = [CONST.PAGINATION_START_ID, EXPENSE_ACTION_ID, CONST.PAGINATION_END_ID];

        /** Opens the link and delivers the expense, which makes the handler ask to clear the link. Without answeredPage, the expense arrives before any page. */
        async function openExpenseLink({answeredPage, isInPreloadedTab = false}: {answeredPage?: string[]; isInPreloadedTab?: boolean}) {
            setRouteParams({reportID: REPORT_ID, reportActionID: EXPENSE_ACTION_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
            await waitForBatchedUpdates();
            const {rerender} = renderHandler(isInPreloadedTab);
            await waitForBatchedUpdates();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, {
                reportID: THREAD_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: REPORT_ID,
                parentReportActionID: EXPENSE_ACTION_ID,
            });
            if (answeredPage) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`, [answeredPage]);
            }
            await addExpenseWithThread();
            await waitForBatchedUpdates();
            expect(mockSetParams).toHaveBeenCalledWith({reportActionID: ''});
            return rerender;
        }

        it('does NOT fetch the report again if the answer included the newest page', async () => {
            // Given a link whose answer reaches the newest message of the report
            const rerender = await openExpenseLink({answeredPage: NEWEST_PAGE});
            expect(mockOpenReport).toHaveBeenCalledTimes(1);

            // When the link is cleared from the route
            setRouteParams({reportID: REPORT_ID, reportActionID: ''});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then nothing is requested again, because the newest page is already here
            expect(mockOpenReport).toHaveBeenCalledTimes(1);
        });

        it('fetches the report when the user comes back to it after the skipped fetch', async () => {
            // Given a link whose answer included the newest page, so the fetch after clearing the link was skipped
            const rerender = await openExpenseLink({answeredPage: NEWEST_PAGE});
            setRouteParams({reportID: REPORT_ID, reportActionID: ''});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // When the user opens another report on the same screen and comes back
            setRouteParams({reportID: '3'});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();
            mockOpenReport.mockClear();
            setRouteParams({reportID: REPORT_ID});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then the report is fetched, because the skip is only for the visit that came from the link
            expect(mockOpenReport.mock.calls.filter(([params]) => params.reportID === REPORT_ID)).toHaveLength(1);
        });

        it('fetches the newest page if the answer did not include it', async () => {
            // Given a link whose answer stops before the newest message of the report
            const rerender = await openExpenseLink({answeredPage: [EXPENSE_ACTION_ID, CONST.PAGINATION_END_ID]});

            // When the link is cleared from the route
            setRouteParams({reportID: REPORT_ID, reportActionID: ''});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then the report is fetched again without the link, because the newest messages are still missing
            expect(mockOpenReport).toHaveBeenCalledTimes(2);
            expect(mockOpenReport.mock.calls.at(-1)?.at(0)?.reportActionID).toBe('');
        });

        it('fetches the newest page if the expense arrived before the answer', async () => {
            // Given stored pages that once reached the newest message, and an expense that arrives while the link is still being fetched
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`, [NEWEST_PAGE]);
            const rerender = await openExpenseLink({});

            // When the link is cleared from the route
            setRouteParams({reportID: REPORT_ID, reportActionID: ''});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then the newest page is fetched, because the stored pages may be old and the answer is not known yet
            expect(mockOpenReport).toHaveBeenCalledTimes(2);
        });

        it('fetches the report if the link was never fetched', async () => {
            // Given a link in a preloaded tab, where fetches are held, and an expense that arrives with a page from another request
            const rerender = await openExpenseLink({answeredPage: NEWEST_PAGE, isInPreloadedTab: true});
            expect(mockOpenReport).not.toHaveBeenCalled();

            // When the link is cleared from the route and the user opens the tab
            setRouteParams({reportID: REPORT_ID, reportActionID: ''});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then the report is fetched, because nothing has requested it for this visit
            expect(mockOpenReport).toHaveBeenCalledTimes(1);
        });

        it('fetches another report opened before the link is cleared', async () => {
            // Given a link whose answer included the newest page, so the next fetch of this report can be skipped
            const OTHER_REPORT_ID = '3';
            const rerender = await openExpenseLink({answeredPage: NEWEST_PAGE});
            mockOpenReport.mockClear();

            // When the user opens another report before the cleared link reaches the screen
            setRouteParams({reportID: OTHER_REPORT_ID});
            rerender(<HandlerTree isInPreloadedTab={false} />);
            await waitForBatchedUpdates();

            // Then the other report is fetched, because the skip only applies to the report that was loaded through the link
            expect(mockOpenReport.mock.calls.filter(([params]) => params.reportID === OTHER_REPORT_ID)).toHaveLength(1);
        });
    });

    it('does NOT treat switching from a loaded report to an unloaded one as a wiped stamp', async () => {
        // Given a mounted report whose actions have already loaded once, and another report that has never loaded
        const OTHER_REPORT_ID = '3';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, {reportID: OTHER_REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler();
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the same screen is re-parameterized to the other report without unmounting
        setRouteParams({reportID: OTHER_REPORT_ID});
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();

        // Then the other report is fetched exactly once, by the normal fetch effect, not again by the cache-clear re-fetch
        expect(mockOpenReport.mock.calls.filter(([params]) => params.reportID === OTHER_REPORT_ID)).toHaveLength(1);
    });

    it('holds the re-fetch of a wiped loaded stamp while the Inbox tab is preloaded and resumes it once it opens', async () => {
        // Given a report mounted inside a warmed tab the user has not opened yet
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        await waitForBatchedUpdates();
        const {rerender} = renderHandler(true);
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the memory-only loading state is dropped underneath the preloaded tab
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, null);
        await waitForBatchedUpdates();

        // Then nothing is fetched, because OpenReport would mark a report the user never opened as read
        expect(mockOpenReport).not.toHaveBeenCalled();

        // When the user opens the tab, which drops the preloaded flag
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();

        // Then the held re-fetch runs, so the loading state still settles instead of staying armed forever
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('holds every openReport while the Inbox tab is preloaded and resumes them once it opens', async () => {
        // Given a report that is normally fetched on mount
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
        await waitForBatchedUpdates();

        // When the handler mounts inside a warmed tab the user has not opened yet
        const {rerender} = renderHandler(true);
        await waitForBatchedUpdates();

        // Then nothing is fetched, because OpenReport marks a report the user never saw as read
        expect(mockOpenReport).not.toHaveBeenCalled();

        // When the user opens the tab, which drops the preloaded flag
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();

        // Then the held fetch runs, so opening the tab still loads the report
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    // Unlike the fetch of this report, joining the public room has no other effect that re-runs on open, and the
    // sign-in transition that triggers it is true for a single render.
    it('joins the public room once the Inbox tab opens when the sign-in happened while it was preloaded', async () => {
        // Given an anonymous user viewing a different public room, with report data still loading
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
            [ONYXKEYS.VIEWING_PUBLIC_ROOM_REPORT_ID]: PUBLIC_ROOM_ID,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: true,
        });
        await waitForBatchedUpdates();

        const {rerender} = renderHandler(true);
        await waitForBatchedUpdates();

        // When the user signs in and report data finishes loading while the tab is still unopened
        await Onyx.multiSet({
            // A normal sign-in leaves no anonymous auth token type behind.
            [ONYXKEYS.SESSION]: {},
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
        });
        await waitForBatchedUpdates();
        expect(mockOpenReport).not.toHaveBeenCalledWith(expect.objectContaining({reportID: PUBLIC_ROOM_ID}));

        // Then opening the tab still joins the public room
        rerender(<HandlerTree isInPreloadedTab={false} />);
        await waitForBatchedUpdates();

        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: PUBLIC_ROOM_ID}));
    });

    it('requests the newest page once when the "Latest messages" pill leaves a link', async () => {
        // Given a screen opened at an old message
        setRouteParams({reportID: REPORT_ID, reportActionID: 'old-message'});
        mockSetParams.mockImplementation((params: Record<string, unknown>) => setRouteParams({...mockRoute.params, ...params}));
        const {rerender} = render(<ScreenTree />);
        await waitForBatchedUpdates();
        mockOpenReport.mockClear();

        // When the reader presses the pill and the screen leaves the link
        act(() => pressLatestMessagesPillRef.current?.());
        rerender(<ScreenTree />);
        await waitForBatchedUpdates();

        // Then the route change alone requests the newest page, because the pill only clears the link
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, reportActionID: ''}));
        mockSetParams.mockReset();
    });
});
