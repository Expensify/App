import {act, renderHook} from '@testing-library/react-native';

import {FALLBACK_NAVIGATION_CONTEXT_VALUE} from '@components/withNavigationFallback';

import * as NetworkState from '@libs/NetworkState';

import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportPaginationState} from '@src/types/onyx';

import {millisecondsInWeek} from 'date-fns/constants';
import Onyx from 'react-native-onyx';

import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockNavigationSetParams = jest.fn();
const mockGlobalSetParams = jest.fn();
const mockOpenReport = jest.fn<void, [{liveTailRequestID?: string}]>();
const mockPruneReportActionPages = jest.fn();
const mockLogAlert = jest.fn();
let newActionHandler: ((isFromCurrentUser: boolean, action?: ReportAction) => void) | undefined;

jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {
        alert: (...args: unknown[]) => {
            mockLogAlert(...args);
        },
        hmmm: jest.fn(),
        info: jest.fn(),
    },
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1}),
}));

let mockNavigation: Record<string, unknown> = {setParams: mockNavigationSetParams, getState: () => ({key: 'stack-report'})};
let mockIsInSidePanel = false;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
}));

jest.mock('@hooks/useIsInSidePanel', () => ({
    __esModule: true,
    default: () => mockIsInSidePanel,
}));

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => ({
    __esModule: true,
    default: () => true,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        getReportRHPActiveRoute: () => undefined,
        setParams: (...args: unknown[]) => {
            mockGlobalSetParams(...args);
        },
    },
}));

jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: ({callback}: {callback: () => void}) => callback(),
    },
}));

jest.mock('@libs/actions/Report', () => ({
    openReport: (params: {liveTailRequestID?: string}) => mockOpenReport(params),
    clearLiveTailRequestResult: jest.fn(),
    pruneExpiredLiveTailResults: jest.fn(),
    pruneReportActionPagesToNewestWindow: (...args: unknown[]) => {
        mockPruneReportActionPages(...args);
    },
}));

jest.mock('@libs/actions/Report/reportActionSubscribers', () => ({
    subscribeToNewActionEvent: (_reportID: string, callback: (isFromCurrentUser: boolean, action?: ReportAction) => void) => {
        newActionHandler = callback;
        return jest.fn();
    },
}));

type HookParams = Parameters<typeof useReportActionsNewActionLiveTail>[0];

const reportScrollManager = {
    scrollToBottom: jest.fn(),
    scrollToIndex: jest.fn(),
    scrollToEnd: jest.fn(),
    scrollToOffset: jest.fn(),
};

const newestRow = getFakeReportAction(1);
const loadedNewestPage = {settled: true, newestActionID: newestRow.reportActionID};

function lastLiveTailRequestID() {
    const requestID = mockOpenReport.mock.lastCall?.[0].liveTailRequestID;
    if (!requestID) {
        throw new Error('Expected a request for the newest page after sending');
    }
    return requestID;
}

function sendComment(index: number) {
    act(() => newActionHandler?.(true, getFakeReportAction(index, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})));
}

function setReportActionPages(reportID: string, pages: string[][]) {
    return act(() => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`, pages));
}

function setLiveTailRequestResults(reportID: string, liveTailRequestResults: ReportPaginationState['liveTailRequestResults'] | null) {
    return act(() => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {liveTailRequestResults}));
}

// The hook enables the deferred scroll in a microtask, so let it run before the list flushes it.
async function flushPendingScrollToBottomAfterMicrotasks(flushPendingScrollToBottom: () => void) {
    await act(() => waitForBatchedUpdates());
    act(() => flushPendingScrollToBottom());
}

function buildParams(overrides: Partial<HookParams> = {}): HookParams {
    return {
        reportID: '1',
        reportScrollManager,
        resetScrollOffset: jest.fn(),
        setIsFloatingMessageCounterVisible: jest.fn(),
        unreadMarkerReportActionID: null,
        hasNewerActions: true,
        linkedReportActionID: undefined,
        hasNewestReportAction: false,
        sortedVisibleReportActions: [],
        sortedAllReportActionsForPagination: [newestRow],
        setTreatAsNoPaginationAnchor: jest.fn(),
        treatAsNoPaginationAnchor: false,
        ...overrides,
    };
}

describe('useReportActionsNewActionLiveTail', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        newActionHandler = undefined;
        mockNavigation = {setParams: mockNavigationSetParams, getState: () => ({key: 'stack-report'})};
        mockIsInSidePanel = false;
    });

    it('shows the cached newest window when sending offline from a linked action', async () => {
        // Given an older linked action and a connection that goes offline after mount
        const params = buildParams({linkedReportActionID: '2'});
        const reportActionPages = [
            [CONST.PAGINATION_START_ID, '1'],
            ['2', CONST.PAGINATION_END_ID],
        ];
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${params.reportID}`, reportActionPages);
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValueOnce(true);
        // When the current user sends a comment
        act(() => newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})));
        offlineStatus.mockRestore();
        // Then reveal the cached live tail, but keep the old pages until layout
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
        reportScrollManager.scrollToBottom.mockClear();
        jest.mocked(params.setIsFloatingMessageCounterVisible).mockClear();

        // When layout flushes the deferred scroll
        act(() => result.current.flushPendingScrollToBottom());

        // Then scroll, clear the stale offset and pill, and release the anchor override after pruning
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.resetScrollOffset).toHaveBeenCalledTimes(1);
        expect(params.setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(mockPruneReportActionPages).toHaveBeenCalledWith(params.reportID, params.sortedAllReportActionsForPagination, reportActionPages);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
    });

    it('does nothing on layout when no scroll is pending', () => {
        // Given a list that has not requested a deferred scroll
        const params = buildParams();
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the list lays out
        act(() => result.current.flushPendingScrollToBottom());

        // Then neither its position nor its pagination changes
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(params.resetScrollOffset).not.toHaveBeenCalled();
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('reads the openReport inputs from Onyx for the catch-up openReport call', async () => {
        // Given a report with a policy and the catch-up request inputs in Onyx
        const params = buildParams();
        const conciergeChat = createMockReport({reportID: 'concierge-live-tail-1'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${params.reportID}`, createMockReport({reportID: params.reportID, policyID: 'policy-1'}));
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, conciergeChat.reportID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${conciergeChat.reportID}`, conciergeChat);
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true, hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.EMPLOYER});
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 42});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}policy-1`, {lastModified: 123});
        renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the current user sends a comment while the newest actions are not loaded
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        // Then the catch-up openReport receives each value as it was in Onyx, with the selectors applied
        expect(mockOpenReport).toHaveBeenCalledWith(
            expect.objectContaining({
                conciergeChat: expect.objectContaining({reportID: conciergeChat.reportID}),
                introSelected: expect.objectContaining({choice: CONST.ONBOARDING_CHOICES.EMPLOYER}),
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: false,
                currentUserAccountID: 42,
                fullPolicySnapshot: {policyID: 'policy-1', lastModified: 123},
            }),
        );
    });

    it('makes the "Latest messages" pill wait for the newest page before it leaves an old message link', async () => {
        // Given a chat opened at an old message, whose loaded page ends before the newest actions
        const params = buildParams({linkedReportActionID: 'old', hasNewerActions: false});
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, newestRow.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the reader presses the pill twice before the newest page has arrived
        act(() => {
            result.current.requestLiveTailJump();
            result.current.requestLiveTailJump();
        });
        await waitForBatchedUpdates();

        // Then one request for this report's newest page is sent, and the link stays so the old page does not jump to its end
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}));
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        act(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the request succeeds and its page reaches the list
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        rerender({...params, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});

        // Then the chat leaves the link, and the remounted list scrolls to the newest actions on layout
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        await flushPendingScrollToBottomAfterMicrotasks(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('leaves an old message link offline without a request (anchor already released: %s)', (treatAsNoPaginationAnchor) => {
        // Given an offline chat at an old message. Its cached newest actions need no request, and a released anchor triggers no render.
        const params = buildParams({linkedReportActionID: 'old', treatAsNoPaginationAnchor});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

        // When the reader presses the "Latest messages" pill
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();

        // Then the chat leaves the link at once, and the remounted list scrolls to the cached newest actions on layout
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        act(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
    });

    it('scrolls to the cached newest actions offline when there is no link to leave', () => {
        // Given an offline chat without a link, scrolled up from cached actions older than the report's newest action
        const params = buildParams({hasNewerActions: false});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

        // When the reader presses the "Latest messages" pill
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();

        // Then the list scrolls right away. Nothing remounts it, so a deferred scroll would never run.
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        act(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
    });

    it('scrolls once the newest page arrives when there is no link to leave', async () => {
        // Given a chat without a link whose loaded actions end before the newest action
        const params = buildParams({hasNewerActions: false});
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, newestRow.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await waitForBatchedUpdates();
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the newest page reaches the list
        rerender({...params, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});

        // Then the list scrolls right away, because no link change remounts it to run a deferred scroll, and the jump is done
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        act(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        act(() => result.current.requestLiveTailJump());
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
    });

    it('keeps the old message link while another request finishes first, then shows the cached newest messages when the send request fails', async () => {
        // Given two sends from a historical message while another request for this chat is in flight.
        const params = buildParams({linkedReportActionID: 'old'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        sendComment(9);
        sendComment(10);
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        const firstID = lastLiveTailRequestID();

        // When the other request succeeds first and the send's request subsequently fails.
        await setLiveTailRequestResults(params.reportID, {earlier: loadedNewestPage});
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();
        await setLiveTailRequestResults(params.reportID, {[firstID]: {settled: true}});

        // Then the chat leaves the link for the cached newest messages, so the send and its error are visible, and a subsequent send can request the page again.
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        await flushPendingScrollToBottomAfterMicrotasks(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        await setLiveTailRequestResults(params.reportID, null);
        rerender({...params, linkedReportActionID: undefined});
        sendComment(11);
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        expect(lastLiveTailRequestID()).not.toBe(firstID);
    });

    it('waits for the requested message when another tab receives the newest page', async () => {
        // Given a reader whose cached newest page and report metadata still agree on an older message.
        const oldRow = getFakeReportAction(2);
        const params = buildParams({
            linkedReportActionID: oldRow.reportActionID,
            hasNewestReportAction: true,
            sortedAllReportActionsForPagination: [oldRow],
        });
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, oldRow.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        sendComment(9);
        await waitForBatchedUpdates();

        // When the request result and page keys arrive before the action itself.
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, newestRow.reportActionID]]);
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();
        expect(mockNavigationSetParams).not.toHaveBeenCalled();

        // Then the reader switches to the newest window once its action arrives, before the list scrolls.
        const available = {...params, sortedAllReportActionsForPagination: [newestRow, oldRow], hasNewestReportAction: false};
        rerender(available);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        rerender({...available, treatAsNoPaginationAnchor: true});
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        rerender({...available, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});
        await flushPendingScrollToBottomAfterMicrotasks(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('allows another send to fetch the newest page after a suspended request expires', async () => {
        // Given a request whose tab goes to sleep before another reader prunes its result.
        const start = Date.now();
        const clock = jest.spyOn(Date, 'now').mockReturnValue(start);
        try {
            renderHook(() => useReportActionsNewActionLiveTail(buildParams({linkedReportActionID: 'old'})));
            sendComment(9);
            await waitForBatchedUpdates();
            const previousID = lastLiveTailRequestID();

            // When the reader returns after the request retention period and sends a message.
            clock.mockReturnValue(start + millisecondsInWeek);
            sendComment(10);
            await waitForBatchedUpdates();

            // Then the new request owns the jump and the old link stays until it succeeds.
            expect(mockOpenReport).toHaveBeenCalledTimes(2);
            expect(lastLiveTailRequestID()).not.toBe(previousID);
            expect(mockNavigationSetParams).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
        }
    });

    it('keeps a successful jump when another send happens before its page arrives', async () => {
        // Given a send whose request succeeded while its page has not reached this tab yet.
        const params = buildParams({linkedReportActionID: 'old'});
        renderHook(() => useReportActionsNewActionLiveTail(params));
        sendComment(9);
        await waitForBatchedUpdates();
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});

        // When the reader sends again.
        sendComment(10);
        await waitForBatchedUpdates();

        // Then no replacement request can fail and discard the pending jump.
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('requests a fresh newest page when a later response strips the marker from the page the jump waits for', async () => {
        // Given a send whose request succeeded, and a delayed GetNewerActions response that then removed the start marker from its page.
        const params = buildParams({linkedReportActionID: 'old'});
        renderHook(() => useReportActionsNewActionLiveTail(params));
        sendComment(9);
        await waitForBatchedUpdates();
        const firstID = lastLiveTailRequestID();
        await setLiveTailRequestResults(params.reportID, {[firstID]: loadedNewestPage});
        await setReportActionPages(params.reportID, [[newestRow.reportActionID]]);

        // When the reader sends again.
        sendComment(10);
        await waitForBatchedUpdates();

        // Then the send requests the newest page again, because the first jump can no longer finish.
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        expect(lastLiveTailRequestID()).not.toBe(firstID);
    });

    it('requests the newest page again when a buffered collection replacement skipped it', async () => {
        // Given a send from a historical message.
        const params = buildParams({linkedReportActionID: 'old'});
        renderHook(() => useReportActionsNewActionLiveTail(params));
        sendComment(9);
        await waitForBatchedUpdates();
        const firstID = lastLiveTailRequestID();

        // When its request settles without a page because a collection replacement was buffered.
        await setLiveTailRequestResults(params.reportID, {[firstID]: {settled: true, shouldRetry: true}});
        await waitForBatchedUpdates();

        // Then the hook retries without waiting for another send, and the link stays open.
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        expect(lastLiveTailRequestID()).not.toBe(firstID);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
    });

    it.each([false, true])('finishes the jump outside a report navigator when in side panel is %s', async (isInSidePanel) => {
        // Given a send from a linked chat under the fallback navigator.
        mockNavigation = {...FALLBACK_NAVIGATION_CONTEXT_VALUE};
        mockIsInSidePanel = isInSidePanel;
        const params = buildParams({linkedReportActionID: 'old'});
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, newestRow.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        sendComment(9);
        await waitForBatchedUpdates();

        // When the requested page becomes available to the list.
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
        rerender({...params, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});

        // Then the list can finish scrolling. Only a report screen dispatches the route change.
        await flushPendingScrollToBottomAfterMicrotasks(() => result.current.flushPendingScrollToBottom());
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(mockLogAlert).toHaveBeenCalledTimes(isInSidePanel ? 0 : 1);
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('scrolls straight to the bottom when an unread marker is set but the newest actions are already loaded', async () => {
        // Given a report scrolled up with an unread marker from another user's comment, and the newest actions already loaded
        const setIsFloatingMessageCounterVisible = jest.fn();
        const {result} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: true, setIsFloatingMessageCounterVisible}),
        });

        // When the current user sends a comment
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        // Then the list scrolls to the bottom directly, without an openReport round trip
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);

        // When layout and then a content size change both try to flush the pending scroll
        act(() => result.current.flushPendingScrollToBottom());
        act(() => result.current.flushPendingScrollToBottom());

        // Then only the first flush scrolls, and neither prunes the already-current window
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(2);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('still loads the live tail when an unread marker is set and the newest actions are not loaded', async () => {
        // Given an unread marker and a report whose newest actions are not loaded yet
        renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: false}),
        });

        // When the current user sends a comment
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        // Then openReport fetches the newest actions before the list scrolls
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
    });
});

describe('withNavigationFallback stub', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('reports every swallowed navigation call at alert level so it is findable in Sentry', () => {
        // Given a tree rendered outside a navigator screen, where every navigation action is inert
        FALLBACK_NAVIGATION_CONTEXT_VALUE.setParams({reportActionID: ''});
        FALLBACK_NAVIGATION_CONTEXT_VALUE.goBack();

        // Then each swallowed call is reported with the method that was called, so it cannot pass unnoticed
        expect(mockLogAlert).toHaveBeenCalledWith('[withNavigationFallback] ignored navigation.setParams() outside a navigator screen', {method: 'setParams'});
        expect(mockLogAlert).toHaveBeenCalledWith('[withNavigationFallback] ignored navigation.goBack() outside a navigator screen', {method: 'goBack'});
    });

    it('stays silent for the state-shaped reads, which have a meaningful inert answer', () => {
        // Given the state-shaped members of the stub
        FALLBACK_NAVIGATION_CONTEXT_VALUE.getState();
        FALLBACK_NAVIGATION_CONTEXT_VALUE.getParent();
        FALLBACK_NAVIGATION_CONTEXT_VALUE.canGoBack();
        FALLBACK_NAVIGATION_CONTEXT_VALUE.isFocused();

        // Then nothing is reported - unlike an action, a read that returns "no navigator" is not a mistake
        expect(mockLogAlert).not.toHaveBeenCalled();
    });

    it('exposes callable navigation methods that do not throw', () => {
        expect(() => FALLBACK_NAVIGATION_CONTEXT_VALUE.setParams({reportActionID: ''})).not.toThrow();
        expect(() => FALLBACK_NAVIGATION_CONTEXT_VALUE.navigate('Report')).not.toThrow();
        expect(() => FALLBACK_NAVIGATION_CONTEXT_VALUE.goBack()).not.toThrow();
        expect(() => FALLBACK_NAVIGATION_CONTEXT_VALUE.dispatch({type: 'NOOP'})).not.toThrow();
        expect(FALLBACK_NAVIGATION_CONTEXT_VALUE.getState()).toBeUndefined();
        expect(FALLBACK_NAVIGATION_CONTEXT_VALUE.getParent()).toBeUndefined();
        expect(FALLBACK_NAVIGATION_CONTEXT_VALUE.canGoBack()).toBe(false);
    });
});
