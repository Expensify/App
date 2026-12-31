import {act, renderHook} from '@testing-library/react-native';

import {FALLBACK_NAVIGATION_CONTEXT_VALUE} from '@components/withNavigationFallback';

import {finishOpenReportWaits} from '@libs/actions/Report/waitForOpenReportCompletion';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkState from '@libs/NetworkState';

import useReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {ReactNode} from 'react';
import type * as ReactFreeze from 'react-freeze';

import {createElement} from 'react';
import Onyx from 'react-native-onyx';

import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockNavigationSetParams = jest.fn();
const mockGlobalSetParams = jest.fn();
const mockOpenReport = jest.fn<void, [{openReportResultID?: string}]>();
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
        releaseUnreadAnchor: jest.fn(),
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
    finishOpenReportWaits({[`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${id}`]: {id, created: 1, ...(hasFailed && {hasFailed})}});
    return waitForBatchedUpdates();
}

const OLD_PAGES = [
    [CONST.PAGINATION_START_ID, '1'],
    ['2', CONST.PAGINATION_END_ID],
];

function setOldPages(reportID: string) {
    return Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`, OLD_PAGES);
}

function getPages(reportID: string) {
    return Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`);
}

function sendComment() {
    newActionHandler?.(true, getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}));
}

type JumpTrigger = {description: string; jump: (result: {current: ReturnType<typeof useReportActionsNewActionLiveTail>}) => void};

// The pill and a send ask for the newest messages the same way, so every outcome of that request is checked for both.
const JUMP_TRIGGERS: JumpTrigger[] = [
    {description: 'the "Latest messages" pill', jump: (result) => result.current.requestLiveTailJump()},
    {description: 'a send', jump: () => sendComment()},
];

describe('useReportActionsNewActionLiveTail', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        newActionHandler = undefined;
        mockNavigation = {setParams: mockNavigationSetParams, getState: () => ({key: 'stack-report'})};
        mockIsInSidePanel = false;
    });

    it('shows the cached newest messages when sending offline from a linked action', async () => {
        // Given an older linked action and a connection that goes offline after mount
        const params = buildParams({linkedReportActionID: '2'});
        await setOldPages(params.reportID);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValueOnce(true);
        const sentAction = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});

        // When the current user sends a comment
        act(() => newActionHandler?.(true, sentAction));
        offlineStatus.mockRestore();

        // Then the chat leaves the link without a request, because none can load offline, and waits for the list without the link to scroll
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the list lays out without the link, before the sent action is stored
        rerender({...params, linkedReportActionID: ''});
        act(() => result.current.flushPendingScrollToBottom());

        // Then it waits, because scrolling to the newest row now would leave the sent message just below the view once it is added
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the sent action is in the list
        rerender({...params, linkedReportActionID: '', sortedVisibleReportActions: [sentAction]});
        act(() => result.current.flushPendingScrollToBottom());

        // Then it scrolls to the sent message, clears the stale offset and pill, and keeps the old page, so the link still opens offline
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(params.resetScrollOffset).toHaveBeenCalledTimes(1);
        expect(params.setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(await getPages(params.reportID)).toEqual(OLD_PAGES);
    });

    it('finishes the jump when the newest page arrives while the screen is hidden', async () => {
        // Given a screen at a linked action that can be hidden the way the navigators do it, with the real library because its mock never hides anything
        const {Freeze} = jest.requireActual<typeof ReactFreeze>('react-freeze');
        const params = buildParams({linkedReportActionID: '2'});
        let isFrozen = false;
        const {result, rerender} = renderHook(() => useReportActionsNewActionLiveTail(params), {
            // eslint-disable-next-line react/no-children-prop -- this file has no JSX, and the type of Freeze requires children in its props
            wrapper: ({children}: {children: ReactNode}) => createElement(Freeze, {freeze: isFrozen, children}),
        });
        await act(waitForBatchedUpdates);

        // When the reader presses the pill and leaves the screen before its request ends
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        isFrozen = true;
        rerender({});
        await act(() => finishOpenReport());

        // Then the link is cleared, because the reader asked for the newest messages and expects them when coming back
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
    });

    it('gives up the jump when the screen closes', async () => {
        // Given a jump that waits for the newest page
        const params = buildParams({linkedReportActionID: '2'});
        const {result, unmount} = renderHook(() => useReportActionsNewActionLiveTail(params));
        await act(waitForBatchedUpdates);
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);

        // When the screen closes before the request ends
        unmount();
        await act(() => finishOpenReport());

        // Then nothing happens, because in the side panel a late jump would open the panel again
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.releaseUnreadAnchor).not.toHaveBeenCalled();
    });

    it('does nothing on layout when no scroll is pending', () => {
        // Given a list that has not requested a deferred scroll
        const params = buildParams();
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the list lays out
        act(() => result.current.flushPendingScrollToBottom());

        // Then its position doesn't change
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(params.resetScrollOffset).not.toHaveBeenCalled();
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
        act(sendComment);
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
        rerender({...params, linkedReportActionID: '', hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat has left the link and shows the newest messages
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
    });

    it.each(JUMP_TRIGGERS)('keeps the cached pages around the old message after $description loads the newest page', async ({jump}) => {
        // Given a chat opened at an old message, whose page is cached apart from the newest page
        const params = buildParams({linkedReportActionID: '2'});
        await setOldPages(params.reportID);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the chat asks for the newest page, it is stored, and the list lays out at it
        act(() => jump(result));
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());
        rerender({...params, linkedReportActionID: '', hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the list shows the newest messages but keeps the old page, so the link, or another view of it, still shows
        // the messages around it when it is opened again offline
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(await getPages(params.reportID)).toEqual(OLD_PAGES);
    });

    it.each(JUMP_TRIGGERS)('shows the cached newest messages when the newest page fails to load after $description', async ({jump}) => {
        // Given a chat opened at an old message, whose page is cached apart from the newest page
        const params = buildParams({linkedReportActionID: '2'});
        await setOldPages(params.reportID);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the chat asks for the newest page, the request fails, and the list lays out without the link
        act(() => jump(result));
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport(true));
        rerender({...params, linkedReportActionID: ''});
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat leaves the link for the cached newest messages, where a sent message is, because waiting would show nothing,
        // and it keeps the old page, which may not load again while requests fail
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(await getPages(params.reportID)).toEqual(OLD_PAGES);
    });

    it.each(JUMP_TRIGGERS)('shows the cached newest messages when the connection drops while $description waits for the newest page', async ({jump}) => {
        // Given a chat at an old message that asked online for the newest page, whose request is still pending
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => jump(result));
        await act(waitForBatchedUpdates);

        // When the connection drops and the list lays out without the link
        await act(async () => NetworkState.setForceOffline(true));
        rerender({...params, linkedReportActionID: ''});
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat moves to the cached newest messages, as a press or a send offline would, because the request can't finish offline
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);

        // When the request finishes after the connection returns
        act(() => NetworkState.setForceOffline(false));
        await act(() => finishOpenReport());

        // Then its late result changes nothing, because the chat already left the link
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams).toHaveBeenCalledTimes(1);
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
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat stays on B, because A's result belongs to a link the reader has left
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.releaseUnreadAnchor).not.toHaveBeenCalled();
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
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

        // Then B waits for a request of its own, because A's jump is stale, and leaves B once that one is stored
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        await act(() => finishOpenReport());
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
    });

    it('does not move a newly opened old message to the newest messages after the jump from an earlier one has loaded', async () => {
        // Given a jump from old message A whose newest page was stored, which left the link before the list laid out
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());
        rerender({...params, linkedReportActionID: '', hasNewestReportAction: true});

        // When the reader opens old message B before the list lays out
        rerender({...params, linkedReportActionID: '3', hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the list does not scroll away from B, because the scroll was for the list without a link
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
    });

    it('stays on an old message that is opened again after its jump was given up for another link', async () => {
        // Given the pill pressed on old message A, and old message B opened before the newest page loaded
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        rerender({...params, linkedReportActionID: '3'});
        await act(() => finishOpenReport());

        // When the reader opens A again
        rerender({...params, linkedReportActionID: '2'});
        await act(waitForBatchedUpdates);

        // Then A stays open, because the reader asked for this message after giving up the jump
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
    });

    it('shows the cached newest messages when a send already waits for them and the request fails after a pill press', async () => {
        // Given a send from an old message, whose request for the newest page is pending
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));
        act(sendComment);
        await act(waitForBatchedUpdates);

        // When the reader presses the "Latest messages" pill and that request then fails
        act(() => result.current.requestLiveTailJump());
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport(true));

        // Then the chat leaves the link after one request, because the pill and the send wait for the same page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
    });

    it.each(JUMP_TRIGGERS)('leaves the old message in the side panel once the newest page has loaded after $description', async ({jump}) => {
        // Given the side panel open at an old message
        mockIsInSidePanel = true;
        const params = buildParams({linkedReportActionID: '2'});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the chat asks for the newest page
        act(() => jump(result));
        await act(waitForBatchedUpdates);

        // Then the panel stays at the old message while the newest page loads, because scrolling would only reach the end of the old page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(mockOpenSidePanel).not.toHaveBeenCalled();

        // When the page has loaded and the list lays out before the panel's state drops the link
        await act(() => finishOpenReport());
        act(() => result.current.flushPendingScrollToBottom());

        // Then the panel reopens the chat without the link, because its route is built from the panel's own state,
        // and doesn't scroll yet, because the list still shows the old page until that state is stored
        expect(mockOpenSidePanel.mock.calls).toEqual([[{reportID: params.reportID}]]);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the panel's state drops the link and the list lays out at the newest page
        rerender({...params, linkedReportActionID: undefined, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the panel scrolls to the newest message
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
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
        await setOldPages(params.reportID);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

        // When the reader presses the "Latest messages" pill and the list lays out without the link
        act(() => result.current.requestLiveTailJump());
        offlineStatus.mockRestore();
        rerender({...params, linkedReportActionID: ''});
        act(() => result.current.flushPendingScrollToBottom());

        // Then the chat leaves the link at once and scrolls to the cached newest messages,
        // and keeps the old page so the link still shows the messages around it when reopened offline
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(await getPages(params.reportID)).toEqual(OLD_PAGES);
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
        // Given a chat whose newest actions are not loaded
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the current user sends a comment and the newest page is stored
        act(sendComment);
        await act(waitForBatchedUpdates);
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        await act(() => finishOpenReport());

        // Then only this report screen's param is cleared, so an open RHP keeps its route
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
    });

    it('stays on the linked message until the newest page is stored', async () => {
        // Given a send from a linked message whose OpenReport for the newest page is queued
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        await setInitialReportActionsLoading(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(sendComment);
        await act(waitForBatchedUpdates);

        // When the loading flag clears early, as it does when an earlier OpenReport for the report fails, and the request leaves the queue
        await act(() => setInitialReportActionsLoading(params.reportID, false));
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // Then the chat stays on the linked message, because the response can still wait for the queue to drain or for missed updates
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(params.releaseUnreadAnchor).not.toHaveBeenCalled();

        // When the response is stored
        await act(() => finishOpenReport());

        // Then the chat leaves the linked message for the newest actions
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
    });

    it('stays on the linked message when the OpenReport ends without a result, and requests the newest page again on the next send', async () => {
        // Given a send from a linked message whose OpenReport is queued
        const params = buildParams({linkedReportActionID: '2'});
        await setIsOpenReportQueued(params.reportID, true);
        renderHook(() => useReportActionsNewActionLiveTail(params));
        act(sendComment);
        await act(waitForBatchedUpdates);

        // When the user sends again while the request is pending
        act(sendComment);
        await act(waitForBatchedUpdates);

        // Then no second request is made, because the first one loads the newest page
        expect(mockOpenReport).toHaveBeenCalledTimes(1);

        // When the request leaves the queue without a result, for example because it was cancelled
        await act(() => setIsOpenReportQueued(params.reportID, false));

        // Then the chat stays on the linked message, and the next send tries again, because the chat would otherwise never leave the link
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        act(sendComment);
        await act(waitForBatchedUpdates);
        expect(mockOpenReport).toHaveBeenCalledTimes(2);
        await act(() => finishOpenReport());
        expect(mockNavigationSetParams).toHaveBeenCalledWith({reportActionID: ''});
    });

    it('does not throw and still finishes the live-tail jump when navigation is the withNavigationFallback stub', async () => {
        // Given a tree without a NavigationContext, as in the side panel, so `useNavigation` resolves to the fallback stub
        mockNavigation = {...FALLBACK_NAVIGATION_CONTEXT_VALUE};
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        // When a send loads the newest page
        act(sendComment);
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());

        // Then the jump still releases the unread anchor, because the inert navigation call must not stop it
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
    });

    it('skips the setParams dispatch in the side panel but still finishes the live-tail jump', async () => {
        // Given the side panel without a link, whose newest actions are not loaded
        mockIsInSidePanel = true;
        const params = buildParams();
        renderHook(() => useReportActionsNewActionLiveTail(params));

        // When a send loads the newest page
        act(sendComment);
        await act(waitForBatchedUpdates);
        await act(() => finishOpenReport());

        // Then no route param is set, because the panel has no link to clear, and the unread anchor is still released
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(mockOpenSidePanel).not.toHaveBeenCalled();
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
    });

    it('scrolls straight to the bottom when an unread marker is set but the newest actions are already loaded', async () => {
        // Given a report scrolled up with an unread marker from another user's comment, and the newest actions already loaded
        const setIsFloatingMessageCounterVisible = jest.fn();
        const {result} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {
            initialProps: buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: true, setIsFloatingMessageCounterVisible}),
        });

        // When the current user sends a comment
        act(sendComment);
        await waitForBatchedUpdates();

        // Then the list scrolls to the bottom directly, without an openReport round trip
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);

        // When layout and then a content size change both try to flush the pending scroll
        act(() => result.current.flushPendingScrollToBottom());
        act(() => result.current.flushPendingScrollToBottom());

        // Then only the first flush scrolls
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(2);
    });

    it('loads the live tail before scrolling when an unread marker is set and the newest actions are not loaded', async () => {
        // Given an unread marker and a report whose newest actions are not loaded yet
        const params = buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: false});
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});

        // When the current user sends a comment
        act(sendComment);
        await waitForBatchedUpdates();

        // Then openReport fetches the newest actions before the list scrolls
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();

        // When the newest page is stored and the list lays out at it
        await act(() => finishOpenReport());
        rerender({...params, hasNewestReportAction: true});
        await act(waitForBatchedUpdates);
        act(() => result.current.flushPendingScrollToBottom());

        // Then the list stops following the unread page it opened at and scrolls to the sent message
        expect(params.releaseUnreadAnchor).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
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
