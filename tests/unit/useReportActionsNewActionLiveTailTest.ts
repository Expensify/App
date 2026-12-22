import {act, renderHook} from '@testing-library/react-native';

import {FALLBACK_NAVIGATION_CONTEXT_VALUE} from '@components/withNavigationFallback';

import {flushQueue, queueOnyxUpdates} from '@libs/actions/QueuedOnyxUpdates';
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
const mockOpenReport = jest.fn();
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
    openReport: (...args: unknown[]) => {
        mockOpenReport(...args);
    },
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

/** Holds the newest page in memory, as an OpenReport response does until the request queue drains. */
function stageNewestPage(reportID: string) {
    const newestAction = getFakeReportAction(1);
    return queueOnyxUpdates([{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[newestAction.reportActionID]: newestAction}}]);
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
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        await act(() => setIsOpenReportQueued(params.reportID, false));

        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('stays on the linked message while an OpenReport for the report is still queued', async () => {
        // Given a send from a linked message whose OpenReport for the newest page is queued
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        await setInitialReportActionsLoading(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        // When the loading flag clears early, as it does when an earlier OpenReport for the report fails
        await act(() => setInitialReportActionsLoading(params.reportID, false));

        // Then the chat stays on the linked message, because the newest page has not arrived
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();

        // When the queued OpenReport leaves the queue
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // Then the chat leaves the linked message for the newest actions
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
    });

    it('stays on the linked message until the newest page is stored when the loading flag cleared early', async () => {
        // Given a send from a linked message whose loading flag an earlier failed OpenReport already cleared
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        await setInitialReportActionsLoading(params.reportID, false);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();

        // When the OpenReport leaves the queue, but its page waits in memory because a second send keeps the queue busy
        await stageNewestPage(params.reportID);
        await act(() => setIsOpenReportQueued(params.reportID, false));
        await act(waitForBatchedUpdates);

        // Then the chat stays on the linked message, because leaving it would show old cached messages
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();

        // When the queue drains and stores the page
        await act(() => flushQueue());
        await act(waitForBatchedUpdates);

        // Then the chat leaves the linked message for the newest actions
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
    });

    it('stays on the linked message when storing the newest page fails', async () => {
        // Given a send from a linked message whose OpenReport left the queue while its page waits for the flush
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        const send = () => newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        act(send);
        await waitForBatchedUpdates();
        await stageNewestPage(params.reportID);
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // When the flush fails, and the user sends again
        const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('Storage is full'));
        await act(() => flushQueue().catch(() => {}));
        updateSpy.mockRestore();

        // Then the chat stays on the linked message, because the newest page never arrived, and the next send requests it again
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        act(send);
        await waitForBatchedUpdates();
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
    });

    it('waits for a flush that is still being written when the OpenReport leaves the queue', async () => {
        // Given a send from a linked message, and a flush with the newest page that has started but not finished
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });
        await waitForBatchedUpdates();
        await stageNewestPage(params.reportID);
        const write = Promise.withResolvers<void>();
        const updateSpy = jest.spyOn(Onyx, 'update').mockReturnValueOnce(write.promise);
        const flush = flushQueue();
        updateSpy.mockRestore();
        // An empty flush in between must not end the wait
        await flushQueue();

        // When the OpenReport leaves the queue before the write finishes
        await act(() => setIsOpenReportQueued(params.reportID, false));
        await act(waitForBatchedUpdates);

        // Then the chat stays on the linked message until the page is written, because the queue is already empty by then
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        write.resolve();
        await act(() => flush);
        await act(waitForBatchedUpdates);
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
    });

    it('does not throw and still advances the live-tail jump when navigation is the withNavigationFallback stub', async () => {
        // No NavigationContext in the side panel tree, so `useNavigation` resolves to the fallback stub.
        mockNavigation = {...FALLBACK_NAVIGATION_CONTEXT_VALUE};
        const params = buildParams();
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });

        await act(() => setIsOpenReportQueued(params.reportID, false));

        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
    });

    it('skips the setParams dispatch in the side panel but still advances the live-tail jump', async () => {
        mockIsInSidePanel = true;
        const params = buildParams();
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));

        act(() => {
            newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
        });

        await act(() => setIsOpenReportQueued(params.reportID, false));

        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenCalledWith(true);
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
