import {act, renderHook} from '@testing-library/react-native';

import {FALLBACK_NAVIGATION_CONTEXT_VALUE} from '@components/withNavigationFallback';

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
    openReport: (...args: unknown[]) => {
        mockOpenReport(...args);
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
        jumpToNewestActions: jest.fn(),
        ...overrides,
    };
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

// The pill and a send leave an old message the same way, so both are checked.
const JUMP_TRIGGERS: JumpTrigger[] = [
    {description: 'the "Latest messages" pill', jump: (result) => result.current.jumpToNewestMessages()},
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

    it.each(
        JUMP_TRIGGERS.flatMap((trigger) => [
            {...trigger, network: 'online', isOffline: false},
            {...trigger, network: 'offline', isOffline: true},
        ]),
    )('leaves an old message link right away after $description while $network', async ({jump, isOffline}) => {
        // Given a chat opened at an old message, whose page is cached apart from the newest page
        const params = buildParams({linkedReportActionID: '2'});
        await setOldPages(params.reportID);
        const {result, rerender} = renderHook((props: HookParams) => useReportActionsNewActionLiveTail(props), {initialProps: params});
        const offlineStatus = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(isOffline);

        // When the reader asks for the newest messages
        act(() => jump(result));
        await act(waitForBatchedUpdates);
        offlineStatus.mockRestore();

        // Then the link is cleared at once, because the reader shouldn't wait at the old message. Only this screen's param changes,
        // so an open RHP keeps its route, and the route change makes the screen request the newest page, so nothing is requested here
        expect(params.jumpToNewestActions).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams.mock.calls).toEqual([[{reportActionID: ''}]]);
        expect(mockGlobalSetParams).not.toHaveBeenCalled();
        expect(mockOpenReport).not.toHaveBeenCalled();

        // And the old list doesn't scroll, but the offset and pill it leaves behind are cleared, because a skeleton can replace the list before it lays out again
        expect(reportScrollManager.scrollToBottom).not.toHaveBeenCalled();
        expect(params.resetScrollOffset).toHaveBeenCalledTimes(1);
        expect(params.setIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);

        // When the list without the link lays out
        rerender({...params, linkedReportActionID: ''});
        act(() => result.current.flushPendingScrollToBottom());

        // Then it scrolls to the newest message and keeps the old page, so the link still shows the messages around it when opened offline
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(await getPages(params.reportID)).toEqual(OLD_PAGES);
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

    it.each(JUMP_TRIGGERS)('leaves the old message in the side panel after $description', async ({jump}) => {
        // Given the side panel open at an old message
        mockIsInSidePanel = true;
        const params = buildParams({linkedReportActionID: '2'});
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the reader asks for the newest messages
        act(() => jump(result));
        await act(waitForBatchedUpdates);

        // Then the panel reopens the chat without the link, because its route is built from the panel's own state and not from a navigator
        expect(params.jumpToNewestActions).toHaveBeenCalledTimes(1);
        expect(mockOpenSidePanel.mock.calls).toEqual([[{reportID: params.reportID}]]);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(mockOpenReport).not.toHaveBeenCalled();
    });

    it.each(
        JUMP_TRIGGERS.flatMap((trigger) => [
            {...trigger, place: 'the chat', isInSidePanel: false},
            {...trigger, place: 'the side panel', isInSidePanel: true},
        ]),
    )('scrolls and requests the newest page itself after $description in $place without a link', async ({jump, isInSidePanel}) => {
        // Given a chat without a link whose newest actions are not loaded
        mockIsInSidePanel = isInSidePanel;
        const params = buildParams();
        const {result} = renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the reader asks for the newest messages
        act(() => jump(result));
        await act(waitForBatchedUpdates);

        // Then the list scrolls and the newest page is requested here, because no link is cleared that would remount the list or change the route
        expect(params.jumpToNewestActions).toHaveBeenCalledTimes(1);
        expect(reportScrollManager.scrollToBottom).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockNavigationSetParams).not.toHaveBeenCalled();
        expect(mockOpenSidePanel).not.toHaveBeenCalled();

        // And the old offset is cleared here too, because the skeleton can replace the list before its scroll is reported, which would bring the pill back
        expect(params.resetScrollOffset).toHaveBeenCalledTimes(1);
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

    it('requests the newest page when an unread marker is set and the newest actions are not loaded', async () => {
        // Given an unread marker and a report whose newest actions are not loaded yet
        const params = buildParams({unreadMarkerReportActionID: '2', hasNewerActions: false, hasNewestReportAction: false});
        renderHook(() => useReportActionsNewActionLiveTail(params));

        // When the current user sends a comment
        act(sendComment);
        await act(waitForBatchedUpdates);

        // Then the chat leaves the unread page and requests the newest one, because scrolling alone can't reach the sent message
        expect(params.jumpToNewestActions).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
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
