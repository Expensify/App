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

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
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

const mockOpenSidePanel = jest.fn();
jest.mock('@hooks/useSidePanelActions', () => ({
    __esModule: true,
    default: () => ({openSidePanel: mockOpenSidePanel}),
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
        mockIsOffline = false;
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
        // Given a chat opened at an old message, whose newest page is not loaded
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the reader presses the pill, and presses it again while its request is queued
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => setIsOpenReportQueued(params.reportID, true));
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // Then one request is sent, and the chat neither leaves the link nor scrolls to the end of the old page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}));
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the newest page is stored and the list lays out at it
        await act(() => setIsOpenReportQueued(params.reportID, false));
        await act(() => finishOpenReport());
        rerender({...params, linkedReportActionID: undefined, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat has left the link and shows the newest messages
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
    });

    it('shows the cached newest messages when the request of the "Latest messages" pill fails', async () => {
        // Given a chat opened at an old message, whose page is cached apart from the newest page
        const params = buildParams({linkedReportActionID: '2'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${params.reportID}`, [
            [CONST.PAGINATION_START_ID, '1'],
            ['2', CONST.PAGINATION_END_ID],
        ]);
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the reader presses the pill, its request fails and the list lays out
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport(true));
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat leaves the link for the cached newest messages, because the reader asked for them and waiting would show nothing,
        // and it keeps the old page, which may not load again while requests fail
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('keeps the cached pages around the old message after the "Latest messages" pill loads the newest page', async () => {
        // Given a chat opened at an old message, whose page is cached apart from the newest page
        const params = buildParams({linkedReportActionID: '2'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${params.reportID}`, [
            [CONST.PAGINATION_START_ID, '1'],
            ['2', CONST.PAGINATION_END_ID],
        ]);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the reader presses the pill online, the newest page is stored and the list lays out at it
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());
        rerender({...params, linkedReportActionID: undefined, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the list shows the newest messages but keeps the old page, so the link, or another view of it, still shows
        // the messages around it when it is opened again offline. Only a send prunes, because it leaves the link for good.
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it.each([
        {description: 'loads', hasFailed: false},
        {description: 'fails', hasFailed: true},
    ])('stays on an old message opened while the "Latest messages" pill of another one waits, when its request $description', async ({hasFailed}) => {
        // Given the pill pressed on old message A, whose request is still pending
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // When the reader opens old message B on the same screen, and A's request ends
        rerender({...params, linkedReportActionID: '3'});
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport(hasFailed));

        // Then the chat stays on B, because A's result belongs to a link the reader has left
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalled();
    });

    it('lets the "Latest messages" pill of a newly opened old message request the newest page while the request of another one is queued', async () => {
        // Given the pill pressed on old message A, whose request is still in the queue
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => setIsOpenReportQueued(params.reportID, true));

        // When the reader opens old message B on the same screen and presses the pill there
        rerender({...params, linkedReportActionID: '3'});
        await act(waitForBatchedUpdates);
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // Then B waits for a request of its own, because A's jump was given up, and leaves B once that one is stored
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        await act(() => finishOpenReport());
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
    });

    it('does not move a newly opened old message to the newest messages after the jump from an earlier one has loaded', async () => {
        // Given a jump from old message A whose newest page was stored, which left the link and made the list ignore links until it lays out
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());
        rerender({...params, linkedReportActionID: undefined, treatAsNoPaginationAnchor: true, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);

        // When the reader opens old message B before the list lays out
        rerender({...params, linkedReportActionID: '3', treatAsNoPaginationAnchor: true, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the list follows B again and does not scroll away from it or prune its page
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('shows the cached newest messages when the connection drops while the "Latest messages" pill waits for the newest page', async () => {
        // Given the pill pressed online on an old message, whose request is still pending
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // When the connection drops and the list lays out
        mockIsOffline = true;
        rerender({...params});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat moves to the cached newest messages, as a press offline would, because the request cannot finish offline
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);

        // When the request finishes after the connection returns
        await act(() => finishOpenReport());

        // Then its late result changes nothing, because the reader already left the link
        expect(params.setTreatAsNoPaginationAnchor).not.toHaveBeenCalledWith(true);
        expect(mockNavigationSetParams).toHaveBeenCalledTimes(1);
    });

    it('keeps a send from an old message waiting for the newest page when the connection drops', async () => {
        // Given a send from an old message, whose request for the newest page is pending
        const params = buildParams({linkedReportActionID: '2'});
        const {rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})));
        await act(waitForBatchedUpdates);

        // When the connection drops
        mockIsOffline = true;
        rerender({...params});
        await act(waitForBatchedUpdates);

        // Then the chat stays on the old message, as before, and still leaves it once the request finishes
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        await act(() => finishOpenReport());
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
    });

    it('shows the cached newest messages when a send already waits for them and its request fails', async () => {
        // Given a send from an old message, whose request for the newest page is pending
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        act(() => newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})));
        await act(waitForBatchedUpdates);

        // When the reader presses the "Latest messages" pill and that request then fails
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport(true));

        // Then the chat leaves the link without a second request, because the press asked for the newest messages and would otherwise do nothing
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
    });

    it('leaves the old message in the side panel once the newest page has loaded', async () => {
        // Given the side panel open at an old message
        mockIsInSidePanel = true;
        const params = buildParams({linkedReportActionID: '2'});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the reader presses the "Latest messages" pill
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // Then the panel stays at the old message while the newest page loads, because scrolling would only reach the end of the old page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(mockOpenSidePanel).not.toHaveBeenCalled();

        // When the page has loaded
        await act(() => finishOpenReport());

        // Then the panel reopens the chat without the link, because its route is built from the panel's own state
        expect(mockOpenSidePanel.mock.calls).toEqual([[{reportID: params.reportID}]]);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
    });

    it('leaves the old message in the side panel offline for the cached newest messages', async () => {
        // Given an offline side panel at an old message
        mockIsInSidePanel = true;
        const params = buildParams({linkedReportActionID: '2'});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

        // When the reader presses the "Latest messages" pill
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();

        // Then the panel drops the link at once, because no page can load and the old page never reaches the newest messages
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockOpenSidePanel.mock.calls).toEqual([[{reportID: params.reportID}]]);
    });

    it('leaves an old message link offline for the cached newest messages without a request', async () => {
        // Given an offline chat at an old message, whose page is cached apart from the newest page and cannot be loaded again
        const params = buildParams({linkedReportActionID: '2'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${params.reportID}`, [
            [CONST.PAGINATION_START_ID, '1'],
            ['2', CONST.PAGINATION_END_ID],
        ]);
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

        // When the reader presses the "Latest messages" pill and the list lays out
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat leaves the link at once and scrolls to the cached newest messages,
        // and keeps the old page so the link still shows the messages around it when reopened offline
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(mockPruneReportActionPages).not.toHaveBeenCalled();
    });

    it('releases the anchor flag of an unfinished jump when the pill leaves a reopened link offline', async () => {
        // Given a jump whose newest page was stored but has not reached the list, which left the list ignoring links, and another old message linked afterwards
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(true);
        rerender({...params, linkedReportActionID: '3', treatAsNoPaginationAnchor: true});

        // When the pill is pressed offline
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();

        // Then the list follows links again, because nothing else would release the flag once the jump is given up
        expect(params.setTreatAsNoPaginationAnchor).toHaveBeenLastCalledWith(false);
    });

    it('scrolls right away and requests the newest page when there is no link to leave', async () => {
        // Given a chat without a link whose cached messages are out of date
        const params = buildParams();
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the reader presses the "Latest messages" pill
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // Then the list scrolls at once, because without a link nothing remounts it to run a deferred scroll
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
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
