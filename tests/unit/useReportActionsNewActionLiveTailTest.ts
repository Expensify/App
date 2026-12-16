import {act, renderHook, waitFor} from '@testing-library/react-native';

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
let newActionHandler: ((isFromCurrentUser: boolean, action?: ReportAction, source?: 'local' | 'realtime') => void) | undefined;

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
    subscribeToNewActionEvent: (_reportID: string, callback: (isFromCurrentUser: boolean, action?: ReportAction, source?: 'local' | 'realtime') => void) => {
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
    act(() => newActionHandler?.(true, getFakeReportAction(index, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}), 'local'));
}

function setReportActionPages(reportID: string, pages: string[][]) {
    return act(() => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`, pages));
}

function setLiveTailRequestResults(reportID: string, liveTailRequestResults: ReportPaginationState['liveTailRequestResults'] | null) {
    return act(() => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {liveTailRequestResults}));
}

// The hook reads the connection both when a jump starts and while it renders, so the whole case stays offline.
let offlineStatus: jest.SpyInstance | undefined;
function goOffline() {
    offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
}

// Stands in for the scroll hook, which scrolls once the request renders, then clears it and prunes the pages.
function completeScrollRequest(result: {current: ReturnType<typeof useReportActionsNewActionLiveTail>}) {
    act(() => {
        result.current.setIsScrollToBottomEnabled(false);
        result.current.completeLiveTailPruneAfterScrollToBottom();
    });
}

function buildParams(overrides: Partial<HookParams> = {}): HookParams {
    return {
        reportID: '1',
        reportScrollManager,
        setIsFloatingMessageCounterVisible: jest.fn(),
        unreadMarkerReportActionID: null,
        hasNewerActions: true,
        linkedReportActionID: undefined,
        hasNewestReportAction: false,
        renderedVisibleReportActions: [],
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

    afterEach(() => {
        offlineStatus?.mockRestore();
        offlineStatus = undefined;
    });

    it.each([false, true])('reaches the cached newest window offline when in side panel is %s', async (isInSidePanel) => {
        // Given an offline report whose newest cached page does not contain the newest server message.
        mockIsInSidePanel = isInSidePanel;
        goOffline();
        const linkedAction = getFakeReportAction(2);
        const newestCachedAction = getFakeReportAction(3);
        const params = buildParams({
            linkedReportActionID: linkedAction.reportActionID,
            renderedVisibleReportActions: [linkedAction],
            sortedAllReportActionsForPagination: [newestCachedAction, linkedAction],
        });
        await setReportActionPages(params.reportID, [[newestCachedAction.reportActionID], [linkedAction.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When Latest messages is pressed, release the anchor locally instead of waiting for OpenReport.
        act(() => result.current.requestLiveTailJump());
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // Then request the scroll after the cached newest window enters the list.
        const newestCachedParams = {...params, linkedReportActionID: '', treatAsNoPaginationAnchor: true, renderedVisibleReportActions: [newestCachedAction]};
        rerender(newestCachedParams);
        expect(mockNavigationSetParams).toHaveBeenCalledTimes(isInSidePanel ? 0 : 1);
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
        completeScrollRequest(result);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);

        // When the reader scrolls away and presses Latest messages again, the completed jump must not block it.
        rerender({...newestCachedParams, treatAsNoPaginationAnchor: false});
        act(() => result.current.requestLiveTailJump());
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        rerender(newestCachedParams);

        // Then another local scroll is requested without ever needing the uncached server message.
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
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
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // When the request succeeds, but the newest actions have not reached the list yet
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        rerender({...params, treatAsNoPaginationAnchor: true});

        // Then the link still stays
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // When the newest actions reach the list
        rerender({...params, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});

        // Then the chat leaves the link on this report's screen and asks the list to scroll to the newest actions
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: '', reportActionAlignment: undefined}]]);
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));

        // When the list has scrolled and rerenders without the link
        completeScrollRequest(result);
        rerender({...params, linkedReportActionID: '', hasNewestReportAction: true});

        // Then the finished jump asks for no further scroll or request
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('asks the list to scroll once the newest page arrives when there is no link to leave', async () => {
        // Given a chat without a link whose loaded actions end before the newest action
        const params = buildParams({hasNewerActions: false});
        await setReportActionPages(params.reportID, [[CONST.PAGINATION_START_ID, newestRow.reportActionID]]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await waitForBatchedUpdates();
        await setLiveTailRequestResults(params.reportID, {[lastLiveTailRequestID()]: loadedNewestPage});
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // When the newest page reaches the list
        rerender({...params, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});

        // Then the list is asked to scroll, as it is after leaving a link, and the jump is done once it has scrolled
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
        completeScrollRequest(result);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        act(() => result.current.requestLiveTailJump());
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
    });

    it('requests one post-render scroll once the sent comment is rendered', () => {
        // Given a chat at its newest actions
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({hasNewerActions: false, hasNewestReportAction: true}),
        });

        // When the current user sends a comment whose row has not rendered yet
        act(() => {
            newActionHandler?.(true, action, 'local');
        });

        // Then nothing scrolls until the row is in the list
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        rerender(buildParams({hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [action]}));

        expect(result.current.isScrollToBottomEnabled).toBe(true);
    });

    it('clears a pending sent-comment scroll when switching reports', () => {
        // Given a sent action that has not entered the rendered page yet.
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const params = buildParams({hasNewerActions: false, hasNewestReportAction: true});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => newActionHandler?.(true, action, 'local'));

        // When the reader switches reports and returns before the timeout, with the row now loaded.
        rerender({...params, reportID: '2'});
        rerender({...params, renderedVisibleReportActions: [action]});

        // Then the old send request does not reclaim the viewport.
        expect(result.current.isScrollToBottomEnabled).toBe(false);
    });

    it('does not scroll for a payload-less realtime echo', () => {
        // Given a chat at its newest actions
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(buildParams({hasNewerActions: false, hasNewestReportAction: true})));

        // When a realtime event arrives without an action, as for an edit or a deletion
        act(() => {
            newActionHandler?.(true, undefined, 'realtime');
        });

        // Then the reader stays where they are
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it('keeps the live-tail jump for a local action without a report action payload', async () => {
        // Given a report showing an older page
        renderHook(() => useReportActionsNewActionLiveTail(buildParams()));

        // When a local money request sends a payload-less notification
        act(() => {
            newActionHandler?.(true, undefined, 'local');
        });
        await waitForBatchedUpdates();

        // Then the report opens its latest page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('expires a sent-comment scroll request when the action never enters the list', () => {
        // Given a sent action that is filtered out or fails to appear
        jest.useFakeTimers();
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({hasNewerActions: false, hasNewestReportAction: true}),
        });
        act(() => {
            newActionHandler?.(true, action, 'local');
        });

        // When the action finally appears well after the send attempt
        act(() => {
            jest.advanceTimersByTime(10000);
        });
        rerender(buildParams({hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [action]}));

        // Then the stale request does not pull the reader to the bottom
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        jest.useRealTimers();
    });

    it('does not queue a bottom scroll that would compete with a report-preview target', () => {
        // Given a chat whose newest row is a report preview
        const preview = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(buildParams({hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [preview]})));

        // When the current user's action updates that preview
        act(() => {
            newActionHandler?.(true, preview, 'local');
        });

        // Then the list scrolls once, with no second scroll left pending
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(result.current.isScrollToBottomEnabled).toBe(false);
    });

    it('shows the cached newest window when sending offline from a linked action', async () => {
        // Given an older linked action while offline
        goOffline();
        const params = buildParams({linkedReportActionID: '2'});
        const reportActionPages = [
            [CONST.PAGINATION_START_ID, '1'],
            ['2', CONST.PAGINATION_END_ID],
        ];
        await setReportActionPages(params.reportID, reportActionPages);
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the current user sends a comment
        act(() => newActionHandler?.(true, action, 'local'));

        // Then reveal the cached live tail without a request, but keep the old pages until the list has scrolled
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: '', reportActionAlignment: undefined}]]);
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // When the chronological list contains the sent comment and has scrolled to it
        rerender({...params, linkedReportActionID: '', treatAsNoPaginationAnchor: true, hasNewestReportAction: true, renderedVisibleReportActions: [action]});
        expect(result.current.isScrollToBottomEnabled).toBe(true);
        completeScrollRequest(result);

        // Then release the anchor override after pruning
        expect(mockPruneReportActionPages).toHaveBeenCalledWith(params.reportID, params.sortedAllReportActionsForPagination, reportActionPages);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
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
        sendComment(1);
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
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: '', reportActionAlignment: undefined}]]);
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
        completeScrollRequest(result);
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
            renderedVisibleReportActions: [oldRow],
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
        rerender({...available, treatAsNoPaginationAnchor: true, hasNewestReportAction: true, renderedVisibleReportActions: [oldRow, newestRow]});
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: '', reportActionAlignment: undefined});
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

        // Then the list is asked to scroll. Only a report screen dispatches the route change.
        await waitFor(() => expect(result.current.isScrollToBottomEnabled).toBe(true));
        expect(mockLogAlert).toHaveBeenCalledTimes(isInSidePanel ? 0 : 1);
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('scrolls straight to the bottom when an unread marker is set but the newest actions are already loaded', async () => {
        // Given a report scrolled up with an unread marker from another user's comment, and the newest actions already loaded
        const setIsFloatingMessageCounterVisible = jest.fn();
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: true, setIsFloatingMessageCounterVisible}),
        });

        // When the current user sends a comment
        act(() => {
            newActionHandler?.(true, action, 'local');
        });
        await waitForBatchedUpdates();

        // Then the caller receives a scroll request once the optimistic row renders, without an openReport round trip.
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        rerender(buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [action]}));
        expect(result.current.isScrollToBottomEnabled).toBe(true);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('still loads the live tail when an unread marker is set and the newest actions are not loaded', async () => {
        // Given an unread marker and a report whose newest actions are not loaded yet
        renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: false}),
        });

        // When the current user sends a comment
        sendComment(1);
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
