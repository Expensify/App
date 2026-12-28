import {act, renderHook} from '@testing-library/react-native';

import {FALLBACK_NAVIGATION_CONTEXT_VALUE} from '@components/withNavigationFallback';

import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkState from '@libs/NetworkState';

import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockNavigationSetParams = jest.fn();
const mockGlobalSetParams = jest.fn();
const mockOpenReport = jest.fn<void, [{openReportResultID?: string}]>();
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
    openReport: (params: {openReportResultID?: string}) => {
        mockOpenReport(params);
    },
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
        sortedAllReportActionsForPagination: [],
        setTreatAsNoPaginationAnchor: jest.fn(),
        treatAsNoPaginationAnchor: false,
        ...overrides,
    };
}

function setInitialReportActionsLoading(reportID: string, isLoadingInitialReportActions: boolean) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isLoadingInitialReportActions});
}

/** Puts an OpenReport for the report in the request queue, or takes it out again. */
function setIsOpenReportQueued(reportID: string, isQueued: boolean) {
    return Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, isQueued ? [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID}}] : []);
}

/** Records the result of the latest OpenReport, which happens once its response is stored or the request failed. */
function finishOpenReport(hasFailed?: boolean) {
    const id = mockOpenReport.mock.lastCall?.[0].openReportResultID;
    if (!id) {
        throw new Error('openReport was not called with a result ID');
    }
    return Onyx.set(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${id}`, {id, created: 1, ...(hasFailed && {hasFailed})});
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
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValueOnce(true);
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        // When the current user sends a comment
        act(() => newActionHandler?.(true, action));
        offlineStatus.mockRestore();
        // Then reveal the cached live tail, but keep the old pages and wait for the sent comment to render
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
        expect(result.current.isScrollToBottomEnabled).toBe(false);

        // When the chronological list renders the sent comment
        rerender({...params, linkedReportActionID: '', treatAsNoPaginationAnchor: true, renderedVisibleReportActions: [action]});

        // Then the caller is asked to scroll, and completing that scroll releases the anchor override after pruning
        expect(result.current.isScrollToBottomEnabled).toBe(true);
        act(() => result.current.completeLiveTailPruneAfterScrollToBottom());
        expect(mockPruneReportActionPages).toHaveBeenCalledWith(params.reportID, params.sortedAllReportActionsForPagination, reportActionPages);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
    });

    it('does nothing when no scroll is pending', () => {
        // Given a list that has not requested a deferred scroll
        const params = buildParams();
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the caller completes a scroll that was never requested
        act(() => result.current.completeLiveTailPruneAfterScrollToBottom());

        // Then neither its position nor its pagination changes
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('requests one post-render scroll once the sent comment is rendered', () => {
        // Given a chat at its newest page
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({hasNewerActions: false, hasNewestReportAction: true}),
        });

        // When the current user sends a comment that the list has not rendered yet
        act(() => {
            newActionHandler?.(true, action, 'local');
        });

        // Then nothing scrolls, because the end of a chronological list doesn't hold the new row yet
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the row renders
        rerender(buildParams({hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [action]}));

        // Then the caller is asked to scroll to it
        expect(result.current.isScrollToBottomEnabled).toBe(true);
    });

    it('clears a pending sent-comment scroll when switching reports', () => {
        // Given a sent action that has not entered the rendered page yet
        const action = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const params = buildParams({hasNewerActions: false, hasNewestReportAction: true});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => newActionHandler?.(true, action, 'local'));

        // When the reader switches reports and returns before the timeout, with the row now loaded
        rerender({...params, reportID: '2'});
        rerender({...params, renderedVisibleReportActions: [action]});

        // Then the old send request does not reclaim the viewport
        expect(result.current.isScrollToBottomEnabled).toBe(false);
    });

    it('does not scroll for a payload-less realtime echo', () => {
        // Given a chat at its newest page
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(buildParams({hasNewerActions: false, hasNewestReportAction: true})));

        // When a realtime event without an action arrives, which can be an edit or a deletion
        act(() => {
            newActionHandler?.(true, undefined, 'realtime');
        });

        // Then the list neither scrolls nor loads the live tail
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
        // Given a chat whose newest rendered row is a report preview
        const preview = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(buildParams({hasNewerActions: false, hasNewestReportAction: true, renderedVisibleReportActions: [preview]})));

        // When the current user creates that report preview
        act(() => {
            newActionHandler?.(true, preview, 'local');
        });

        // Then the list scrolls to the end once, without a second deferred scroll
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(result.current.isScrollToBottomEnabled).toBe(false);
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

    it('returns the openReport helper that the "Latest messages" pill reuses', async () => {
        // Given the hook for report 1. The pill in useReportActionsScrollBehavior calls this helper instead of reading the inputs itself.
        const {result} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: buildParams()});

        // When the pill calls the returned helper
        await act(async () => {
            await result.current.openReportAtLiveTail();
        });

        // Then openReport runs once, for this report
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}));
    });

    it('clears the report screen param after loading the live tail without changing the focused route', async () => {
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await act(waitForBatchedUpdates);

        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        await act(() => finishOpenReport());

        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('stays on the linked message until the newest page is stored', async () => {
        // Given a send from a linked message whose OpenReport for the newest page is queued
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        await setInitialReportActionsLoading(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await act(waitForBatchedUpdates);

        // When the loading flag clears early, as it does when an earlier OpenReport for the report fails, and the request leaves the queue
        await act(() => setInitialReportActionsLoading(params.reportID, false));
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // Then the chat stays on the linked message, because the response can still wait for the queue to drain or for missed updates
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();

        // When the response is stored
        await act(() => finishOpenReport());

        // Then the chat leaves the linked message for the newest actions
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
    });

    it.each([
        {description: 'fails', hasResult: true},
        {description: 'ends without a result', hasResult: false},
    ])('stays on the linked message when the OpenReport $description, and requests the newest page again on the next send', async ({hasResult}) => {
        // Given a send from a linked message whose OpenReport is queued
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        const send = () => newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        act(send);
        await act(waitForBatchedUpdates);

        // When the user sends again while the request is pending
        act(send);
        await act(waitForBatchedUpdates);

        // Then no second request is made, because the first one loads the newest page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        // When the request ends without loading the page, for example because it was cancelled
        if (hasResult) {
            await act(() => finishOpenReport(true));
        }
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // Then the chat stays on the linked message, and the next send tries again, because the chat would otherwise never leave the link
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        act(send);
        await act(waitForBatchedUpdates);
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        await act(() => finishOpenReport());
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
    });

    it('does not throw and still advances the live-tail jump when navigation is the withNavigationFallback stub', async () => {
        // No NavigationContext in the side panel tree, so `useNavigation` resolves to the fallback stub.
        mockNavigation = {...FALLBACK_NAVIGATION_CONTEXT_VALUE};
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await act(waitForBatchedUpdates);

        await act(() => finishOpenReport());

        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
    });

    it('skips the setParams dispatch in the side panel but still advances the live-tail jump', async () => {
        mockIsInSidePanel = true;
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await act(waitForBatchedUpdates);

        await act(() => finishOpenReport());

        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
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
            newActionHandler?.(true, action);
        });
        await waitForBatchedUpdates();

        // Then the caller receives a scroll request once the optimistic row renders, without an openReport round trip
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(result.current.isScrollToBottomEnabled).toBe(false);
        rerender(
            buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: true, setIsFloatingMessageCounterVisible, renderedVisibleReportActions: [action]}),
        );
        expect(result.current.isScrollToBottomEnabled).toBe(true);

        // When the caller completes the scroll
        act(() => result.current.completeLiveTailPruneAfterScrollToBottom());

        // Then the already-current window is not pruned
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
