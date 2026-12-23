import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import type * as InFlightRequests from '@hooks/useInFlightRequests';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLoadReportActions from '@hooks/useLoadReportActions';
import useNetwork from '@hooks/useNetwork';
import * as NetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useParentReportAction from '@hooks/useParentReportAction';
import usePrevious from '@hooks/usePrevious';
import type useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';
import * as ReportScrollManager from '@hooks/useReportScrollManager';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';
import type useUnreadMarker from '@hooks/useUnreadMarker';

import getPlatform from '@libs/getPlatform';
import Navigation from '@libs/Navigation/Navigation';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import Visibility from '@libs/Visibility';

import {useActionListRef} from '@pages/inbox/ActionListContext';
import type * as ActionListContextModule from '@pages/inbox/ActionListContext';
import {useConciergeChatHistoryActions, useConciergeChatHistoryState} from '@pages/inbox/ConciergeChatHistoryContext';
import {useConciergeDraft, useConciergeDraftActions} from '@pages/inbox/ConciergeDraftContext';
import CollapsedSystemMessages from '@pages/inbox/report/CollapsedSystemMessages';
import ReportActionsList from '@pages/inbox/report/ReportActionsList';
import ReportActionsListContent from '@pages/inbox/report/ReportActionsList/ReportActionsListContent';
import ReportActionsListFloatingMessageCounter from '@pages/inbox/report/ReportActionsList/ReportActionsListFloatingMessageCounter';
import ReportActionsListItemRenderer from '@pages/inbox/report/ReportActionsListItemRenderer';
import ReportActionsSkeletonGuard from '@pages/inbox/report/ReportActionsSkeletonGuard';
import {getUnreadMarkerReportAction} from '@pages/inbox/report/shouldDisplayNewMarkerOnReportAction';
import * as ReportActionsNewActionLiveTail from '@pages/inbox/report/useReportActionsNewActionLiveTail';
import * as ReportUnreadMessageScrollTracking from '@pages/inbox/report/useReportUnreadMessageScrollTracking';
import useScrollToEditingReportAction from '@pages/inbox/report/useScrollToEditingReportAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {canLoadNewerReportActionsSelector, reportActionsListLoadingStateSelector} from '@src/selectors/ReportMetaData';
import type * as OnyxTypes from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
import type ReactNative from 'react-native';
import type {LayoutChangeEvent} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {buildSystemAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockUseIsFocused = jest.fn().mockReturnValue(false);
let mockRouteParams: Record<string, string> = {};
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        useIsFocused: () => mockUseIsFocused(),
        useRoute: () => ({key: 'Report-test', name: 'Report', params: mockRouteParams}),
        useNavigationState: jest.fn(),
        createNavigationContainerRef: () => ({
            getState: () => jest.fn(),
        }),
    };
});

jest.mock('@pages/inbox/ActionListContext', () => ({
    ...jest.requireActual<typeof ActionListContextModule>('@pages/inbox/ActionListContext'),
    useActionListRef: jest.fn(() => ({current: null})),
}));

jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@pages/inbox/report/AskConciergeWelcome', () => {
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <View testID="AskConciergeWelcome" />;
});
jest.mock('@hooks/useInFlightRequests', () => ({
    ...jest.requireActual<typeof InFlightRequests>('@hooks/useInFlightRequests'),
    useIsReportLoadPending: jest.fn(),
}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@pages/inbox/report/useScrollToEditingReportAction', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => jest.fn());
jest.mock('@hooks/usePaginatedReportActions', () => jest.fn());
jest.mock('@hooks/useParentReportAction', () => jest.fn());
jest.mock('@hooks/useIsInSidePanel', () => jest.fn());
const mockOpenSidePanel = jest.fn();
jest.mock('@hooks/useSidePanelActions', () => () => ({openSidePanel: mockOpenSidePanel}));
jest.mock('@hooks/useSidePanelState', () => jest.fn());
jest.mock('@hooks/useReportTransactionsCollection', () => jest.fn());
jest.mock('@pages/inbox/ConciergeChatHistoryContext', () => ({
    useConciergeChatHistoryState: jest.fn(),
    useConciergeChatHistoryActions: jest.fn(),
}));
jest.mock('@pages/inbox/ConciergeDraftContext', () => ({
    ConciergeDraftProvider: ({children}: {children: React.ReactNode}) => children,
    useConciergeDraft: jest.fn(),
    useConciergeDraftActions: jest.fn(),
}));

const mockUseNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockUseIsReportLoadPending = useIsReportLoadPending as jest.MockedFunction<typeof useIsReportLoadPending>;
const mockUseOnyx = useOnyx as jest.MockedFunction<typeof useOnyx>;

// Runs the selector a component passed to useOnyx over a given personal details list
function selectFromPersonalDetails(selector: unknown, personalDetails: OnyxTypes.PersonalDetailsList) {
    // jest erases the generic type info, so the selector needs a narrowing assertion back to its real signature.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return (selector as (personalDetailsList: OnyxTypes.PersonalDetailsList) => NonNullable<unknown> | undefined)(personalDetails);
}
const mockUseResponsiveLayout = useResponsiveLayout as jest.MockedFunction<typeof useResponsiveLayout>;
const mockUseTransactionsAndViolationsForReport = useTransactionsAndViolationsForReport as jest.MockedFunction<typeof useTransactionsAndViolationsForReport>;
const mockUsePaginatedReportActions = usePaginatedReportActions as jest.MockedFunction<typeof usePaginatedReportActions>;
const mockUseParentReportAction = useParentReportAction as jest.MockedFunction<typeof useParentReportAction>;
const mockUseIsInSidePanel = useIsInSidePanel as jest.MockedFunction<typeof useIsInSidePanel>;
const mockUseSidePanelState = useSidePanelState as jest.MockedFunction<typeof useSidePanelState>;
const mockUseReportTransactionsCollection = useReportTransactionsCollection as jest.MockedFunction<typeof useReportTransactionsCollection>;
const mockUseConciergeDraft = useConciergeDraft as jest.MockedFunction<typeof useConciergeDraft>;
const mockUseConciergeDraftActions = useConciergeDraftActions as jest.MockedFunction<typeof useConciergeDraftActions>;
const mockUseConciergeChatHistoryState = useConciergeChatHistoryState as jest.MockedFunction<typeof useConciergeChatHistoryState>;
const mockUseConciergeChatHistoryActions = useConciergeChatHistoryActions as jest.MockedFunction<typeof useConciergeChatHistoryActions>;

function getMockReportLoadingState(selector: unknown, hasOnceLoadedReportActions = true) {
    if (selector === canLoadNewerReportActionsSelector) {
        return true;
    }
    return selector === reportActionsListLoadingStateSelector ? {hasOnceLoadedReportActions, isLoadingInitialReportActions: false} : undefined;
}

const defaultPaginatedReportActionsResult: ReturnType<typeof usePaginatedReportActions> = {
    reportActions: [],
    linkedAction: undefined,
    oldestUnreadReportAction: undefined,
    sortedAllReportActions: undefined,
    hasNewerActions: false,
    hasOlderActions: false,
    report: undefined,
};

const defaultSidePanelState: ReturnType<typeof useSidePanelState> = {
    isSidePanelTransitionEnded: false,
    isSidePanelHiddenOrLargeScreen: true,
    shouldHideSidePanel: true,
    shouldHideSidePanelBackdrop: true,
    shouldHideHelpButton: false,
    shouldHideToolTip: false,
    sidePanelOffset: {current: null} as React.RefObject<never>,
    sidePanelTranslateX: {current: null} as React.RefObject<never>,
    sidePanelWidth: 375,
    sidePanelWidthBounds: {min: 375, max: 375},
};

jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn());
jest.mock('@hooks/useLoadReportActions', () =>
    jest.fn(() => ({
        loadOlderChats: jest.fn(),
        loadNewerChats: jest.fn(),
    })),
);
jest.mock('@hooks/usePrevious', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

const mockUseCurrentUserPersonalDetails = useCurrentUserPersonalDetails as jest.MockedFunction<typeof useCurrentUserPersonalDetails>;

// We mount the public ReportActionsList (the skeleton guard + its content) and observe what the content
// feeds the list via InvertedFlashList's `data`. The heavy scroll/marker hooks have their own unit tests,
// so they are stubbed here to isolate the skeleton logic. Because the guard only mounts the content when
// the skeleton is not showing, these stubs double as a probe for dormancy: while a skeleton renders the
// content is never mounted, so useMarkAsRead/useReportActionsScrollBehavior are never called.
jest.mock('@components/FlashList/InvertedFlashList', () => jest.fn(() => null));
jest.mock('@libs/getPlatform', () => jest.fn(() => 'web'));
jest.mock('@hooks/useUnreadMarker', () => jest.fn(() => ({unreadMarkerReportActionID: null, unreadMarkerReportActionIndex: -1})));
jest.mock('@hooks/useMarkAsRead', () => jest.fn(() => ({markNewestActionAsRead: jest.fn(), completeSkippedMarkAsRead: jest.fn()})));
jest.mock('@hooks/useReportActionsScrollBehavior', () =>
    jest.fn(() => ({
        listRef: {current: null},
        trackVerticalScrolling: jest.fn(),
        onViewableItemsChanged: jest.fn(),
        isFloatingMessageCounterVisible: false,
        isActionBadgeAboveViewport: false,
        scrollToBottomAndMarkReportAsRead: jest.fn(),
        scrollToActionBadgeTarget: jest.fn(),
        flushPendingScrollToBottom: jest.fn(),
        shouldFocusToTopOnMount: false,
        initialScrollKey: undefined,
        shouldAutoscrollToBottom: false,
        onLoad: jest.fn(),
    })),
);
jest.mock('@pages/inbox/report/ReportActionsList/ReportActionsListFloatingMessageCounter', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionsListPaddingView', () => {
    const reactModule = jest.requireActual<typeof React>('react');
    return jest.fn(({children}: {children: React.ReactNode}) => reactModule.createElement(reactModule.Fragment, null, children));
});
jest.mock('@pages/inbox/report/UserTypingEventListener', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionItemCreated', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionsListItemRenderer', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/CollapsedSystemMessages', () => jest.fn(() => null));

type MockInvertedFlashListProps = {
    data?: OnyxTypes.ReportAction[];
    extraData?: unknown;
    renderItem?: (info: {item: OnyxTypes.ReportAction; index: number}) => React.ReactElement | null;
    onContentSizeChange?: () => void;
    onStartReached?: () => void;
    onEndReached?: () => void;
    onLoad?: () => void;
    onLayout?: (event: LayoutChangeEvent) => void;
    ListFooterComponent?: React.ReactNode;
    ListHeaderComponent?: React.ReactElement;
};

const mockInvertedFlashList: jest.MockedFunction<(props: MockInvertedFlashListProps) => null> = jest.requireMock('@components/FlashList/InvertedFlashList');

/** Returns the report actions the body fed into the (mocked) inverted list on its latest render. */
const getCapturedVisibleActions = (): OnyxTypes.ReportAction[] | undefined => mockInvertedFlashList.mock.calls.at(-1)?.at(0)?.data;
const getCapturedListProps = (): MockInvertedFlashListProps | undefined => mockInvertedFlashList.mock.calls.at(-1)?.at(0);

const findRenderedElement = <Props,>(node: React.ReactNode, type: React.ElementType): {props: Props} | undefined => {
    if (!jest.isMockFunction(type)) {
        throw new Error('Expected a mocked row component');
    }
    type.mockClear();
    if (React.isValidElement(node)) {
        render(node);
    }
    const lastCall: unknown = type.mock.lastCall;
    const props = Array.isArray(lastCall) ? (lastCall.at(0) as Props | undefined) : undefined;
    return props ? {props} : undefined;
};

const getRenderedReportActionsListItemProps = (
    reportAction: OnyxTypes.ReportAction,
    index = 0,
): {shouldDisableContextMenuForConciergeDraft?: boolean; isLatestConciergeFeedbackAction?: boolean; displayAsGroup?: boolean} => {
    const props = findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(
        getCapturedListProps()?.renderItem?.({item: reportAction, index}),
        ReportActionsListItemRenderer,
    )?.props;

    if (!props) {
        throw new Error('Expected renderItem to render ReportActionsListItemRenderer');
    }

    return props;
};

const mockUseMarkAsRead: jest.Mock = jest.requireMock('@hooks/useMarkAsRead');
const mockUseUnreadMarker: jest.Mock = jest.requireMock('@hooks/useUnreadMarker');
const mockUseReportActionsScrollBehavior: jest.MockedFunction<typeof useReportActionsScrollBehavior> = jest.requireMock('@hooks/useReportActionsScrollBehavior');
const mockMarkOpenReportEnd: jest.Mock = jest.requireMock('@libs/telemetry/markOpenReportEnd');

jest.mock('@libs/actions/Report', () => ({
    updateLoadingInitialReportAction: jest.fn(),
}));
jest.mock('@libs/telemetry/markOpenReportEnd', () => jest.fn());

const mockReport: OnyxTypes.Report = {
    reportID: '123',
    reportName: 'Test Report',
    chatReportID: '456',
    ownerAccountID: 123,
    lastVisibleActionCreated: '2023-01-01',
    total: 0,
};

const mockReportActions: OnyxTypes.ReportAction[] = [
    {
        reportActionID: '1',
        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
        created: '2023-01-01',
        actorAccountID: 123,
        message: [{type: 'COMMENT', html: 'Test message', text: 'Test message'}],
        originalMessage: {},
        shouldShow: true,
        person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
        pendingAction: null,
        errors: {},
    },
    {
        reportActionID: '2',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2023-01-02',
        actorAccountID: 124,
        message: [{type: 'COMMENT', html: 'Another message', text: 'Another message'}],
        originalMessage: {},
        shouldShow: true,
        person: [{type: 'TEXT', style: 'strong', text: 'Another User'}],
        pendingAction: null,
        errors: {},
    },
];

const renderReportActionsList = (props: {reportID?: string} = {}) => {
    const reportID = props.reportID ?? mockReport.reportID;
    return render(<ReportActionsList reportID={reportID} />);
};

// useReportActionsListModel derives app-load state from the request queue via useIsAppLoadPending,
// which reads these queue keys through selectors that resolve to a boolean. Returning that boolean
// directly mirrors what useOnyx yields once the selector runs. The legacy IS_LOADING_APP flag is kept
// in the fixture for any component still reading it directly.
const getMockOnyxValue: Parameters<typeof mockUseOnyx.mockImplementation>[0] = (key: string, options) => {
    if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
        return [false, {status: 'loaded'}];
    }
    if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
        return [false, {status: 'loaded'}];
    }
    if (key.includes('reportLoadingState')) {
        return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
    }
    if (key.includes('reportActions')) {
        return [[], {status: 'loaded'}];
    }
    if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
        return [mockReport, {status: 'loaded'}];
    }
    if (key.includes('report')) {
        return [undefined, {status: 'loaded'}];
    }
    return [undefined, {status: 'loaded'}];
};

describe('ReportActionsList (body)', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockRouteParams = {};
        mockUseIsReportLoadPending.mockReturnValue(false);
        mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: null, unreadMarkerReportActionIndex: -1});

        mockUseCurrentUserPersonalDetails.mockReturnValue({
            accountID: 100,
            displayName: 'Test User',
            login: 'test@test.com',
        } as ReturnType<typeof useCurrentUserPersonalDetails>);

        mockUseResponsiveLayout.mockReturnValue({
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isInLandscapeMode: false,
        });

        mockUseTransactionsAndViolationsForReport.mockReturnValue({
            transactions: {},
            violations: {},
            isLoaded: true,
        });

        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
        });

        mockUseParentReportAction.mockReturnValue(undefined as ReturnType<typeof useParentReportAction>);
        mockUseIsInSidePanel.mockReturnValue(false);
        mockUseSidePanelState.mockReturnValue(defaultSidePanelState);
        mockUseReportTransactionsCollection.mockReturnValue({});
        mockUseConciergeDraft.mockReturnValue({
            draftReportAction: null,
            hasActiveDraft: false,
            isDraftPendingCompletion: false,
        });
        mockUseConciergeDraftActions.mockReturnValue({
            clearDraft: jest.fn(),
            dispatchLocalDraftEvent: jest.fn(),
            revealDraftFromReportAction: jest.fn(),
        });
        mockUseConciergeChatHistoryState.mockReturnValue({showFullHistory: false, isHistoryCollapsedByUser: false});
        mockUseConciergeChatHistoryActions.mockReturnValue({setShowFullHistory: jest.fn(), collapseHistory: jest.fn()});

        mockUseOnyx.mockImplementation(getMockOnyxValue);
    });

    afterEach(async () => {
        await waitForBatchedUpdatesWithAct();
        await Onyx.clear();
    });

    it('leaves counter copy subscriptions in the counter wrapper while forwarding report and navigation props', () => {
        // Given loaded list content with its counter mocked, copy-only reads must not remain in the parent or model hooks.
        const reportWithPolicy = {...mockReport, policyID: 'counter-policy'};
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseOnyx.mockImplementation((key, options) =>
            key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}` ? [reportWithPolicy, {status: 'loaded'}] : getMockOnyxValue(key, options),
        );
        mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: mockReportActions[1].reportActionID, unreadMarkerReportActionIndex: 1});

        // When the public list mounts its loaded content, the wrapper should receive the same report and scroll handlers.
        renderReportActionsList();

        // Then the list is mounted, but none of the counter's copy subscriptions have leaked above the mocked wrapper.
        expect(mockInvertedFlashList).toHaveBeenCalled();
        const subscribedKeys = mockUseOnyx.mock.calls.map(([key]) => key);
        expect(subscribedKeys).not.toContain(`${ONYXKEYS.COLLECTION.POLICY}${reportWithPolicy.policyID}`);
        expect(subscribedKeys).not.toContain(ONYXKEYS.COLLECTION.RULE);
        expect(subscribedKeys).not.toContain(ONYXKEYS.NVP_INTRO_SELECTED);
        const counterProps = jest.mocked(ReportActionsListFloatingMessageCounter).mock.lastCall?.[0];
        const scrollResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as ReturnType<typeof useReportActionsScrollBehavior> | undefined;
        expect(counterProps?.report).toBe(reportWithPolicy);
        expect(counterProps?.hasNewMessages).toBe(true);
        expect(counterProps?.isActive).toBe(false);
        expect(counterProps?.onClick).toBe(scrollResult?.scrollToBottomAndMarkReportAsRead);
        expect(counterProps?.onActionBadgePress).toBe(scrollResult?.scrollToActionBadgeTarget);
        expect(counterProps).not.toHaveProperty('shouldShowMarkAsDoneCopy');
    });

    describe('Opening a cached DM on Android', () => {
        const [created, previous] = mockReportActions;
        const newest = {...previous, reportActionID: '3', created: '2023-01-03'};
        const history = [newest, previous, created];
        const otherAccountID = 124;
        const dm = {...mockReport, type: CONST.REPORT.TYPE.CHAT, participants: {[otherAccountID]: {}}, lastVisibleActionCreated: newest.created, lastReadTime: newest.created};

        beforeEach(() => {
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseOnyx.mockImplementation((key, options) => (key === `${ONYXKEYS.COLLECTION.REPORT}${dm.reportID}` ? [dm, {status: 'loaded'}] : getMockOnyxValue(key, options)));
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: history, sortedAllReportActions: history});
        });

        afterEach(() => {
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        });

        it('restores cached history without running report pagination again', () => {
            // Given the report model has already supplied the complete history for this conversation.
            renderReportActionsList();
            expect(getCapturedVisibleActions()).toEqual([newest]);
            const paginationCalls = mockUsePaginatedReportActions.mock.calls.length;

            // When the list is ready to show the older rows it already has.
            act(() => getCapturedListProps()?.onLoad?.());

            // Then the list expands locally without asking the shared model to derive the same page again.
            expect(getCapturedVisibleActions()).toEqual(history);
            expect(mockUsePaginatedReportActions.mock.calls).toHaveLength(paginationCalls);
        });

        it('draws the newest message first and restores the complete history on load', () => {
            // Given a complete read conversation, the first draw should not wait for older rows.
            renderReportActionsList();
            expect(getCapturedVisibleActions()).toEqual([newest]);
            expect(getCapturedListProps()?.onEndReached).toBeUndefined();
            expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].renderedVisibleReportActions).toBe(getCapturedVisibleActions());
            expect(jest.mocked(useScrollToEditingReportAction).mock.lastCall?.[0].visibleReportActions).toBe(getCapturedVisibleActions());
            const scrollResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as ReturnType<typeof useReportActionsScrollBehavior> | undefined;

            // When FlashList has drawn the first message, the existing scroll handler still needs the event.
            act(() => getCapturedListProps()?.onLoad?.());

            // Then all rows are available in their original order without duplicating the newest message.
            expect(scrollResult?.onLoad).toHaveBeenCalledTimes(1);
            expect(getCapturedVisibleActions()).toEqual(history);
            expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].renderedVisibleReportActions).toBe(getCapturedVisibleActions());
            expect(jest.mocked(useScrollToEditingReportAction).mock.lastCall?.[0].visibleReportActions).toBe(getCapturedVisibleActions());
            expect(getCapturedListProps()?.onEndReached).toEqual(expect.any(Function));
        });

        it.each([
            {scenario: 'matches the latest fetched message', fetchedID: newest.reportActionID, expected: [newest]},
            {scenario: 'is newer than the last fetch', fetchedID: previous.reportActionID, expected: history},
            {scenario: 'has no saved fetch cursor', fetchedID: undefined, expected: history},
        ])('opens after reload when the cached message $scenario', ({fetchedID, expected}) => {
            // Given a reload cleared the in-memory loading flag but the Inbox still has a preview.
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${dm.reportID}`) {
                    return [{...dm, lastMessageText: 'Another message'}, {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${dm.reportID}`) {
                    return [undefined, {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${dm.reportID}`) {
                    return [fetchedID ? {newestFetchedReportActionID: fetchedID} : undefined, {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });

            // When the read DM opens for the first time in this session.
            renderReportActionsList();

            // Then only a matching fetched message can shorten the first draw.
            expect(getCapturedVisibleActions()).toEqual(expected);
            act(() => getCapturedListProps()?.onLoad?.());
            expect(getCapturedVisibleActions()).toEqual(history);
        });

        it('includes the sender header when consecutive messages form a group', () => {
            // Given two messages that share a sender header on the older row.
            const recent = {...previous, created: '2023-01-02 23:59:00.000'};
            const grouped = [newest, recent, created];
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: grouped, sortedAllReportActions: grouped});

            // When the chat opens with the newest group.
            renderReportActionsList();

            // Then the sender is visible even before the rest of the history loads.
            expect(getCapturedVisibleActions()).toEqual([newest, recent]);
            expect(getRenderedReportActionsListItemProps(newest, 0).displayAsGroup).toBe(true);
            expect(getRenderedReportActionsListItemProps(recent, 1).displayAsGroup).toBe(false);
            act(() => getCapturedListProps()?.onLoad?.());
            expect(getCapturedVisibleActions()).toEqual(grouped);
        });

        it.each([
            {scenario: 'an incoming message', updated: [{...newest, reportActionID: '4', created: '2023-01-04'}, ...history]},
            {scenario: 'a change to the same message', updated: [{...newest, isAttachmentOnly: true}, previous, created]},
        ])('uses live history for $scenario before the first draw finishes', ({updated}) => {
            // Given an opening that started with just the latest cached row.
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={dm.reportID}>
                    <ReportActionsListContent reportID={dm.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const {rerender} = render(renderList());
            expect(getCapturedVisibleActions()).toEqual([newest]);

            // When the content changes before FlashList calls onLoad.
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: updated, sortedAllReportActions: updated});
            rerender(renderList());

            // Then the original row must not hide the new content.
            expect(getCapturedVisibleActions()).toEqual(updated);
        });

        it.each([
            {scenario: 'missing creation row', rows: [newest, previous]},
            {scenario: 'pending send', rows: [{...newest, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, previous, created]},
            {scenario: 'attachment', rows: [{...newest, isAttachmentOnly: true}, previous, created]},
        ])('keeps the full list for $scenario', ({rows}) => {
            // Given a history that cannot prove the latest group consists of saved text messages.
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: rows, sortedAllReportActions: rows});

            // When the chat opens.
            renderReportActionsList();

            // Then the first draw keeps the usual rows and pagination behavior.
            expect(getCapturedVisibleActions()).toEqual(rows);
            expect(getCapturedListProps()?.onEndReached).toEqual(expect.any(Function));
        });

        it.each([
            {scenario: 'unread', report: {...dm, lastReadTime: previous.created}},
            {scenario: 'manually marked unread', report: {...dm, manuallyMarkedUnreadReportActionID: previous.reportActionID}},
            {scenario: 'linked', linked: true},
            {scenario: 'older page missing', hasOlderActions: true},
            {scenario: 'newer page missing', hasNewerActions: true},
            {scenario: 'stale cache', report: {...dm, lastVisibleActionCreated: '2023-01-04'}},
            {scenario: 'group', report: {...dm, chatType: CONST.REPORT.CHAT_TYPE.GROUP}},
            {scenario: 'web', web: true},
        ])('keeps the full list for $scenario', ({report = dm, linked, hasOlderActions = false, hasNewerActions = false, web}) => {
            // Given an opening that depends on the full list or falls outside the Android DM case.
            jest.mocked(getPlatform).mockReturnValue(web ? CONST.PLATFORM.WEB : CONST.PLATFORM.ANDROID);
            mockRouteParams = linked ? {reportActionID: previous.reportActionID} : {};
            mockUseOnyx.mockImplementation((key, options) => (key === `${ONYXKEYS.COLLECTION.REPORT}${dm.reportID}` ? [report, {status: 'loaded'}] : getMockOnyxValue(key, options)));
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: history,
                sortedAllReportActions: history,
                hasOlderActions,
                hasNewerActions,
            });

            // When the conversation is opened.
            renderReportActionsList();

            // Then FlashList can position any row immediately.
            expect(getCapturedVisibleActions()).toEqual(history);
        });
    });

    describe('Support survey unread markers', () => {
        it.each([
            {hasUnreadMarker: true, hasNewestPage: true},
            {hasUnreadMarker: false, hasNewestPage: true},
            {hasUnreadMarker: true, hasNewestPage: false},
            {hasUnreadMarker: false, hasNewestPage: false},
        ])('handles a hidden newest survey (latest page loaded: $hasNewestPage, unread marker: $hasUnreadMarker)', ({hasUnreadMarker, hasNewestPage}) => {
            // Given a cached survey newer than the reply, but not necessarily in the loaded page
            const reply = {...mockReportActions[1], created: '2023-01-01 00:04:00.000'};
            const survey = {...reply, reportActionID: 'hidden-survey', actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY, created: '2023-01-01 00:05:00.000'};
            const supportReport = {...mockReport, type: CONST.REPORT.TYPE.SUPPORT_TICKET, lastVisibleActionCreated: survey.created};
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseOnyx.mockImplementation((key, options) =>
                key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}` ? [supportReport, {status: 'loaded'}] : getMockOnyxValue(key, options),
            );
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: hasNewestPage ? [survey, reply] : [reply],
                sortedAllReportActions: [survey, reply],
                hasNewerActions: !hasNewestPage,
            });
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: hasUnreadMarker ? reply.reportActionID : null, unreadMarkerReportActionIndex: hasUnreadMarker ? 0 : -1});
            const markNewestActionAsRead = jest.fn();
            mockUseMarkAsRead.mockReturnValue({markNewestActionAsRead, completeSkippedMarkAsRead: jest.fn()});
            const scrollToBottom = jest.fn();
            const scrollToIndex = jest.fn();
            const openReportAtLiveTail = jest.fn();
            const activeRouteSpy = jest.spyOn(Navigation, 'getReportRHPActiveRoute').mockReturnValue('');
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const scrollManagerSpy = jest.spyOn(ReportScrollManager, 'default').mockReturnValue(createMock<ReturnType<typeof ReportScrollManager.default>>({scrollToBottom, scrollToIndex}));
            const trackingSpy = jest
                .spyOn(ReportUnreadMessageScrollTracking, 'default')
                .mockReturnValue(createMock<ReturnType<typeof ReportUnreadMessageScrollTracking.default>>({setIsFloatingMessageCounterVisible: jest.fn()}));
            const liveTailSpy = jest
                .spyOn(ReportActionsNewActionLiveTail, 'default')
                .mockReturnValue(createMock<ReturnType<typeof ReportActionsNewActionLiveTail.default>>({openReportAtLiveTail}));
            const defaultScrollImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
            mockUseReportActionsScrollBehavior.mockImplementation(jest.requireActual<{default: typeof useReportActionsScrollBehavior}>('@hooks/useReportActionsScrollBehavior').default);

            try {
                // When the user clicks the counter or Latest with the actual scroll hook mounted
                renderReportActionsList();
                const scrollResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as ReturnType<typeof useReportActionsScrollBehavior> | undefined;
                act(() => scrollResult?.scrollToBottomAndMarkReportAsRead());

                // Then only a loaded latest page is marked read; a cached survey alone cannot prove freshness
                expect(getCapturedVisibleActions()).not.toContain(survey);
                expect(markNewestActionAsRead).toHaveBeenCalledTimes(hasNewestPage ? 1 : 0);
                expect(openReportAtLiveTail).toHaveBeenCalledTimes(!hasNewestPage && !hasUnreadMarker ? 1 : 0);
                if (hasUnreadMarker) {
                    expect(scrollToIndex).toHaveBeenCalledWith(0);
                } else {
                    expect(scrollToBottom).toHaveBeenCalled();
                }
            } finally {
                scrollManagerSpy.mockRestore();
                trackingSpy.mockRestore();
                liveTailSpy.mockRestore();
                activeRouteSpy.mockRestore();
                navigateSpy.mockRestore();
                mockUseReportActionsScrollBehavior.mockReset();
                if (defaultScrollImplementation) {
                    mockUseReportActionsScrollBehavior.mockImplementation(defaultScrollImplementation);
                }
            }
        });

        it('keeps the offline unread divider above the reply when a newer survey is hidden', () => {
            // Given a reply received offline and a newer hidden survey
            const supportReport = {...mockReport, type: CONST.REPORT.TYPE.SUPPORT_TICKET, lastReadTime: '2023-01-01 00:02:00.000'};
            const readComment = {...mockReportActions[1], reportActionID: 'read-comment', created: '2023-01-01 00:01:00.000'};
            const offlineReply = {...readComment, reportActionID: 'offline-reply', created: '2023-01-01 00:04:00.000'};
            const survey = {...readComment, reportActionID: 'hidden-survey', actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY, created: '2023-01-01 00:05:00.000'};
            const actions = [survey, offlineReply, readComment];
            mockUseCurrentUserPersonalDetails.mockReturnValue({...mockUseCurrentUserPersonalDetails(), timezone: {selected: 'Africa/Abidjan', automatic: false}});
            mockUseNetwork.mockReturnValue({isOffline: true});
            const networkSpy = jest.spyOn(NetworkWithOfflineStatus, 'default').mockReturnValue({
                isOffline: true,
                lastOfflineAt: {current: new Date('2023-01-01T00:03:00.000Z')},
                lastOnlineAt: {current: new Date('2023-01-01T00:02:00.000Z')},
            });
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [options?.selector ? (options.selector as (report: OnyxTypes.Report) => OnyxTypes.Report | string | undefined)(supportReport) : supportReport, {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: actions, sortedAllReportActions: actions});
            mockUseUnreadMarker.mockImplementation(jest.requireActual<{default: typeof useUnreadMarker}>('@hooks/useUnreadMarker').default);
            jest.mocked(usePrevious).mockImplementation(jest.requireActual<{default: typeof usePrevious}>('@hooks/usePrevious').default);
            const focusSpy = jest.spyOn(Visibility, 'hasFocus').mockReturnValue(false);

            try {
                // When the real unread hook selects the offline boundary in the rendered list
                render(
                    <LocaleContextProvider>
                        <ReportActionsList reportID={mockReport.reportID} />
                    </LocaleContextProvider>,
                );

                // Then New belongs to the unread reply, not the older read comment
                expect(getCapturedVisibleActions()).not.toContain(survey);
                expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionID).toBe(offlineReply.reportActionID);
                expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionIndex).toBe(0);
            } finally {
                focusSpy.mockRestore();
                networkSpy.mockRestore();
                jest.mocked(usePrevious).mockReset();
            }
        });

        it.each(['unresolved', 'replaced', 'resolved'] as const)('places the unread marker on a visible reply when the ticket is %s', (ticketState) => {
            // Given an unread survey from a previous resolution before an unread support reply
            const supportReport = {
                ...mockReport,
                type: CONST.REPORT.TYPE.SUPPORT_TICKET,
                stateNum: ticketState === 'unresolved' ? CONST.REPORT.STATE_NUM.OPEN : CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: ticketState === 'unresolved' ? CONST.REPORT.STATUS_NUM.OPEN : CONST.REPORT.STATUS_NUM.CLOSED,
                lastReadTime: '2023-01-01 00:02:00.000',
            };
            const readComment = {
                ...mockReportActions[1],
                reportActionID: 'read-comment',
                created: '2023-01-01 00:01:00.000',
            };
            const obsoleteSurvey = {
                ...readComment,
                reportActionID: 'obsolete-survey',
                actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY,
                created: '2023-01-01 00:03:00.000',
            };
            const unreadReply = {
                ...readComment,
                reportActionID: 'unread-reply',
                created: '2023-01-01 00:04:00.000',
            };
            const resolution = {
                ...readComment,
                reportActionID: 'resolution',
                actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                created: '2023-01-01 00:05:00.000',
            };
            const latestSurvey = {
                ...obsoleteSurvey,
                reportActionID: 'latest-survey',
                created: '2023-01-01 00:06:00.000',
            };
            const actions = ticketState === 'unresolved' ? [unreadReply, obsoleteSurvey, readComment] : [latestSurvey, resolution, unreadReply, obsoleteSurvey, readComment];
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [supportReport, {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${mockReport.reportID}`) {
                    const reopenedAsReportID = ticketState === 'replaced' ? 'replacement-ticket' : undefined;
                    // The visibility hook selects only `reopenedAsReportID`, while the list reads the whole entry.
                    return [options?.selector ? reopenedAsReportID : {reopenedAsReportID}, {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: actions,
                sortedAllReportActions: actions,
            });
            mockUseUnreadMarker.mockImplementation(({sortedVisibleReportActions}: Parameters<typeof useUnreadMarker>[0]) => {
                const [unreadMarkerReportActionID, unreadMarkerReportActionIndex] = getUnreadMarkerReportAction({
                    visibleReportActions: sortedVisibleReportActions,
                    earliestReceivedOfflineMessageIndex: undefined,
                    currentUserAccountID: 100,
                    prevSortedVisibleReportActionsObjects: {},
                    unreadMarkerTime: supportReport.lastReadTime,
                    isScrolledOverThreshold: false,
                    isOffline: false,
                    isReversed: false,
                    hasWindowFocus: false,
                });
                return {
                    unreadMarkerReportActionID,
                    unreadMarkerReportActionIndex,
                };
            });

            // When the ticket opens with unread messages
            renderReportActionsList();

            // Then the hidden survey cannot take the divider away from the visible reply
            const visibleActions = getCapturedVisibleActions();
            expect(visibleActions).not.toContain(obsoleteSurvey);
            expect(visibleActions?.includes(latestSurvey)).toBe(ticketState === 'resolved');
            expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionID).toBe(unreadReply.reportActionID);
            expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionIndex).toBe(visibleActions?.indexOf(unreadReply));
            const row = findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(
                getCapturedListProps()?.renderItem?.({
                    item: unreadReply,
                    index: visibleActions?.indexOf(unreadReply) ?? -1,
                }),
                ReportActionsListItemRenderer,
            );
            expect(row?.props.shouldDisplayNewMarker).toBe(true);
        });
    });

    describe('System message presentation', () => {
        const systemActions = (
            [
                ['system-newer', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '03', 'changed the category'],
                ['system-older', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '02', 'changed the merchant'],
                ['chat-boundary', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '01', 'A chat message'],
            ] as const
        ).map(([reportActionID, actionName, minute, message]) =>
            buildSystemAction(reportActionID, {
                reportID: mockReport.reportID,
                actionName,
                created: `2023-01-01 00:${minute}:00.000`,
                actorAccountID: 123,
                message: [{type: actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT ? 'COMMENT' : 'TEXT', html: message, text: message}],
                originalMessage: {},
                shouldShow: true,
                person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
                pendingAction: null,
                errors: {},
            }),
        );

        const renderSystemActions = (reportType?: OnyxTypes.Report['type']) => {
            mockReport.type = reportType;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: systemActions});
            return renderReportActionsList();
        };
        const getCapturedSystemActionIDs = () =>
            getCapturedVisibleActions()
                ?.filter((action) => systemActions.some((systemAction) => systemAction.reportActionID === action.reportActionID))
                .map((action) => action.reportActionID);
        const getSystemAction = (index: number) => {
            const action = systemActions.at(index);
            if (!action) {
                throw new Error(`Expected a system action at index ${index}`);
            }
            return action;
        };

        afterEach(() => {
            mockReport.type = undefined;
            mockReport.isWaitingOnBankAccount = undefined;
        });

        it.each([false, true])('counts only visible payment updates when waiting for a bank account is %s', (isWaitingOnBankAccount) => {
            // Given an expense payment between two visible system updates by the same user
            const payment: OnyxTypes.ReportAction = {
                ...getSystemAction(0),
                reportActionID: 'expense-payment',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2023-01-01 00:02:30.000',
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
            };
            const created: OnyxTypes.ReportAction = {
                ...getSystemAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                reportActionID: 'created',
                created: '2023-01-01 00:00:00.000',
            };
            mockReport.type = CONST.REPORT.TYPE.EXPENSE;
            mockReport.isWaitingOnBankAccount = isWaitingOnBankAccount;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [getSystemAction(0), payment, getSystemAction(1), getSystemAction(2), created],
            });

            // When the standard report list constructs its summary
            renderReportActionsList();
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);
            expect(getCapturedSystemActionIDs()).toEqual(['system-newer', 'chat-boundary']);
            expect(getRenderedReportActionsListItemProps(getSystemAction(2), 1)).toMatchObject({displayAsGroup: false});
            // Editing uses the displayed row order after the hidden update, not canonical indices.
            expect(jest.mocked(useScrollToEditingReportAction).mock.calls.at(-1)?.at(0)?.visibleReportActions).toBe(getCapturedVisibleActions());

            // Then the count matches the rows the renderer can show, and expansion preserves normal headers
            expect(summary?.props).toMatchObject({count: isWaitingOnBankAccount ? 2 : 3, earliestReportAction: getSystemAction(1)});
            act(() => summary?.props.onPress());
            expect(getCapturedVisibleActions()?.map((action) => action.reportActionID)).toEqual(
                isWaitingOnBankAccount ? ['system-newer', 'system-older', 'chat-boundary', 'created'] : ['system-newer', 'expense-payment', 'system-older', 'chat-boundary', 'created'],
            );
            expect(getRenderedReportActionsListItemProps(getSystemAction(0), 0)).toMatchObject({displayAsGroup: true});
            expect(findRenderedElement(getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0}), CollapsedSystemMessages)).toBeUndefined();
        });

        it('does not create a summary from one visible update and a hidden payment', () => {
            // Given a hidden payment that would otherwise be the oldest member and header of a two-update group
            const payment: OnyxTypes.ReportAction = {
                ...getSystemAction(1),
                reportActionID: 'hidden-payment',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
            };
            const created: OnyxTypes.ReportAction = {...getSystemAction(2), actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, reportActionID: 'created'};
            mockReport.type = CONST.REPORT.TYPE.EXPENSE;
            mockReport.isWaitingOnBankAccount = true;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [getSystemAction(0), payment, created]});

            // When the visible list is built, only the real update remains, with its normal header
            renderReportActionsList();
            expect(getCapturedVisibleActions()?.map((action) => action.reportActionID)).toEqual(['system-newer', 'created']);
            const item = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
            expect(findRenderedElement(item, CollapsedSystemMessages)).toBeUndefined();
            expect(getRenderedReportActionsListItemProps(getSystemAction(0), 0)).toMatchObject({displayAsGroup: false});
            expect(findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(item, ReportActionsListItemRenderer)?.props.isFirstVisibleReportAction).toBe(true);
        });

        it('maps an unread run member to the collapsed summary row', () => {
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: 'system-older', unreadMarkerReportActionIndex: 1});
            renderSystemActions(CONST.REPORT.TYPE.EXPENSE);

            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 0});
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)?.reportActionIDToDisplayIndex?.get('system-older')).toBe(0);
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);
            expect(summary?.props.unreadMarkerReportActionID).toBe('system-older');
        });

        it.each([true, false])('keeps the first unread marker with its persisted or synthesized CREATED header (persisted: %s)', (hasPersistedCreatedAction) => {
            // Given two unread updates whose CREATED header is either persisted or synthesized by expense pagination
            const created = buildSystemAction('created', {
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                created: '2023-01-01 00:00:00.000',
                actorAccountID: 100,
            });
            mockReport.type = CONST.REPORT.TYPE.EXPENSE;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: 'system-older', unreadMarkerReportActionIndex: 1});
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [getSystemAction(0), getSystemAction(1), ...(hasPersistedCreatedAction ? [created] : [])],
            });

            // When the unread pair is collapsed, scrolling still targets the summary
            renderReportActionsList();
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);

            // Then the visible CREATED header owns NEW in both cases, without changing the collapsed scroll target
            expect(summary).toBeDefined();
            expect(summary?.props.unreadMarkerReportActionID).toBeUndefined();
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 0});
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)?.reportActionIDToDisplayIndex?.get('system-older')).toBe(0);
            const headerAction = getCapturedVisibleActions()?.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
            expect(headerAction).toBeDefined();
            if (!headerAction) {
                throw new Error('Expected expense pagination to preserve or synthesize a CREATED header');
            }
            const header = getCapturedListProps()?.renderItem?.({item: headerAction, index: 1});
            expect(findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(header, ReportActionsListItemRenderer)?.props).toMatchObject({
                shouldHideThreadDividerLine: true,
                shouldUseThreadDividerLine: true,
            });
        });

        it('does not collapse passive actions in ordinary chat reports', () => {
            renderSystemActions(CONST.REPORT.TYPE.CHAT);

            expect(getCapturedSystemActionIDs()).toEqual(['system-newer', 'system-older', 'chat-boundary']);
        });

        it('mounts the off-screen oldest update and gives only that row a manual focus request in the inverted list', () => {
            // Given a newest-first group whose collapsed anchor is its newest member
            const scrollToIndex = jest.fn();
            jest.mocked(useActionListRef).mockReturnValue(createMock<ReturnType<typeof useActionListRef>>({current: {scrollToIndex}}));
            const frames: FrameRequestCallback[] = [];
            const frameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
            try {
                renderSystemActions(CONST.REPORT.TYPE.EXPENSE);
                const anchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
                const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(anchor, CollapsedSystemMessages);
                expect(summary).toBeDefined();

                // When the user presses the summary
                act(() => summary?.props.onPress());

                // Then the oldest revealed message owns focus, independent of the inverted data index
                const oldest = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 1});
                const newest = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 0});
                expect(findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(oldest, ReportActionsListItemRenderer)?.props.onExpandedSystemMessageReady).toEqual(
                    expect.any(Function),
                );
                expect(
                    findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(newest, ReportActionsListItemRenderer)?.props.onExpandedSystemMessageReady,
                ).toBeUndefined();
                act(() => {
                    for (const callback of frames) {
                        callback(0);
                    }
                });
                expect(scrollToIndex).toHaveBeenCalledWith({index: 1, animated: false, viewPosition: 0.5});
            } finally {
                frameSpy.mockRestore();
                jest.mocked(useActionListRef).mockReturnValue({current: null});
            }
        });

        it('keeps the unread target aligned with a synthetic draft in ordinary chats', () => {
            // Given an unread action whose rendered index shifts when a newer draft is inserted.
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: 'system-older', unreadMarkerReportActionIndex: 1});
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: {...getSystemAction(2), reportActionID: 'draft-before-unread', created: '2023-01-01 00:04:00.000'},
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });

            // When an ordinary chat uses the same list without system-message collapsing.
            renderSystemActions(CONST.REPORT.TYPE.CHAT);

            // Then scrolling uses the rendered index rather than the canonical index from before the draft.
            expect(getCapturedVisibleActions()?.at(2)?.reportActionID).toBe('system-older');
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 2});
        });
    });

    describe('Concierge Feedback Prompt', () => {
        beforeEach(() => {
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: null,
                hasActiveDraft: false,
                isDraftPendingCompletion: false,
            });
        });

        afterEach(() => {
            mockReport.type = undefined;
        });

        const conciergeReply: OnyxTypes.ReportAction = {
            reportID: mockReport.reportID,
            reportActionID: 'concierge-reply',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2023-01-04',
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            message: [{type: 'COMMENT', html: 'Here you go', text: 'Here you go'}],
            originalMessage: {html: 'Here you go', whisperedTo: []},
            shouldShow: true,
            person: [{type: 'TEXT', style: 'strong', text: CONST.CONCIERGE_DISPLAY_NAME}],
            pendingAction: null,
            errors: {},
        };

        it('marks the newest Concierge reply as the feedback target', () => {
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, conciergeReply],
            });

            renderReportActionsList();

            expect(getRenderedReportActionsListItemProps(conciergeReply).isLatestConciergeFeedbackAction).toBe(true);
        });

        it('marks a Concierge reply in the transaction thread of a one-expense report', () => {
            // Given a one-expense report, which shows the comments of its transaction thread that Onyx stores under the thread's reportID
            const transactionThreadReportID = 'transaction-thread';
            const transactionID = 'transaction';
            const expenseAction = {
                reportID: mockReport.reportID,
                reportActionID: 'expense',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2023-01-03',
                actorAccountID: 123,
                childReportID: transactionThreadReportID,
                message: [{type: 'COMMENT', html: '$10.00 expense', text: '$10.00 expense'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: transactionID, IOUReportID: mockReport.reportID, amount: 1000, currency: CONST.CURRENCY.USD},
                shouldShow: true,
                pendingAction: null,
                errors: {},
            } as OnyxTypes.ReportAction;
            const threadConciergeReply: OnyxTypes.ReportAction = {...conciergeReply, reportID: transactionThreadReportID};
            mockReport.type = CONST.REPORT.TYPE.EXPENSE;
            mockUseReportTransactionsCollection.mockReturnValue({
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: {transactionID, reportID: mockReport.reportID} as OnyxTypes.Transaction,
            });
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`) {
                    return [[threadConciergeReply], {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, expenseAction],
            });

            // When the list renders
            renderReportActionsList();

            // Then the reply shows the prompt, because it is a saved comment even though the expense report does not store it
            expect(getCapturedVisibleActions()).toContain(threadConciergeReply);
            expect(getRenderedReportActionsListItemProps(threadConciergeReply).isLatestConciergeFeedbackAction).toBe(true);
        });

        it('marks the newest reply of Concierge and of each custom agent', () => {
            // Given a custom agent that replied after Concierge
            const agentAccountID = 4242;
            const agentReply: OnyxTypes.ReportAction = {
                ...conciergeReply,
                reportActionID: 'agent-reply',
                created: '2023-01-05',
                actorAccountID: agentAccountID,
                person: [{type: 'TEXT', style: 'strong', text: 'Receipt Checker'}],
            };
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === ONYXKEYS.PERSONAL_DETAILS_LIST && options?.selector) {
                    return [selectFromPersonalDetails(options.selector, {[agentAccountID]: {accountID: agentAccountID, isCustomAgent: true}}), {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, conciergeReply, agentReply],
            });

            // When the list renders
            renderReportActionsList();

            // Then both replies show the prompt, because the agent reply must not take the prompt away from Concierge
            expect(getRenderedReportActionsListItemProps(conciergeReply).isLatestConciergeFeedbackAction).toBe(true);
            expect(getRenderedReportActionsListItemProps(agentReply).isLatestConciergeFeedbackAction).toBe(true);
        });

        it('marks nothing while a Concierge answer is still streaming', () => {
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: {...conciergeReply, message: [{type: 'COMMENT', html: 'Here', text: 'Here'}]},
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, conciergeReply],
            });

            renderReportActionsList();

            expect(getRenderedReportActionsListItemProps(conciergeReply).isLatestConciergeFeedbackAction).toBe(false);
        });

        it('marks the reply once streaming finishes even when the draft HTML differs from the saved comment', () => {
            // Given a completed draft whose HTML serialization differs from its saved reply
            const completedDraft: OnyxTypes.ReportAction = {...conciergeReply, message: [{type: 'COMMENT', html: 'Here&apos;s it', text: "Here's it"}]};
            const savedReply: OnyxTypes.ReportAction = {...conciergeReply, message: [{type: 'COMMENT', html: "Here's it", text: "Here's it"}]};
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: completedDraft,
                hasActiveDraft: true,
                isDraftPendingCompletion: false,
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [savedReply, ...mockReportActions],
            });

            // When the saved reply is available after streaming finishes
            renderReportActionsList();

            // Then the saved reply replaces the draft and retains its feedback prompt
            expect(getCapturedVisibleActions()).toContain(savedReply);
            expect(getCapturedVisibleActions()).not.toContain(completedDraft);
            expect(getRenderedReportActionsListItemProps(savedReply).isLatestConciergeFeedbackAction).toBe(true);
        });

        it('marks nothing inside the feedback thread the backend opens after a thumbs down', () => {
            mockUseOnyx.mockImplementation((key, options) => {
                if (key.startsWith(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS)) {
                    return [{conciergeFeedbackForReportActionID: conciergeReply.reportActionID}, {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, conciergeReply],
            });

            renderReportActionsList();

            expect(getRenderedReportActionsListItemProps(conciergeReply).isLatestConciergeFeedbackAction).toBe(false);
        });

        it('marks nothing while newer pages are still unloaded', () => {
            // A deep link can open an older page where the newest loaded reply is not the newest in the report
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [...mockReportActions, conciergeReply],
                hasNewerActions: true,
            });

            renderReportActionsList();

            expect(getRenderedReportActionsListItemProps(conciergeReply).isLatestConciergeFeedbackAction).toBe(false);
        });
    });

    describe('Concierge Draft Context Menu', () => {
        // extraData is an array, so isDraftPendingCompletion is read by its position
        const DRAFT_PENDING_EXTRA_DATA_INDEX = 4;

        const conciergeDraftReportAction: OnyxTypes.ReportAction = {
            reportID: mockReport.reportID,
            reportActionID: 'concierge-draft',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2023-01-03',
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            message: [{type: 'COMMENT', html: 'Bot reply', text: 'Bot reply'}],
            originalMessage: {html: 'Bot reply', whisperedTo: []},
            shouldShow: true,
            person: [{type: 'TEXT', style: 'strong', text: CONST.CONCIERGE_DISPLAY_NAME}],
            pendingAction: null,
            errors: {},
        };

        beforeEach(() => {
            mockUseNetwork.mockReturnValue({isOffline: false});
        });

        it('disables the context menu while the Concierge draft is still streaming', () => {
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: conciergeDraftReportAction,
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });

            renderReportActionsList();

            expect(getCapturedVisibleActions()?.some((action) => action.reportActionID === conciergeDraftReportAction.reportActionID)).toBe(true);
            expect(getRenderedReportActionsListItemProps(conciergeDraftReportAction).shouldDisableContextMenuForConciergeDraft).toBe(true);
            expect((getCapturedListProps()?.extraData as unknown[]).at(DRAFT_PENDING_EXTRA_DATA_INDEX)).toBe(true);
        });

        it('enables the context menu after the Concierge draft finishes streaming', () => {
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: conciergeDraftReportAction,
                hasActiveDraft: true,
                isDraftPendingCompletion: false,
            });

            renderReportActionsList();

            expect(getCapturedVisibleActions()?.some((action) => action.reportActionID === conciergeDraftReportAction.reportActionID)).toBe(true);
            expect(getRenderedReportActionsListItemProps(conciergeDraftReportAction).shouldDisableContextMenuForConciergeDraft).toBe(false);
            expect((getCapturedListProps()?.extraData as unknown[]).at(DRAFT_PENDING_EXTRA_DATA_INDEX)).toBe(false);
        });

        it('reconciles a pending draft when the matching persisted action has identical HTML', async () => {
            // Given a saved reply matching the last draft update while its completion event is missing
            const persistedReportAction = mockReportActions.at(-1);
            const revealDraftFromReportAction = jest.fn();
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: persistedReportAction ?? null,
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });
            mockUseConciergeDraftActions.mockReturnValue({
                clearDraft: jest.fn(),
                dispatchLocalDraftEvent: jest.fn(),
                revealDraftFromReportAction,
            });

            // When the saved reply reaches the list
            renderReportActionsList();

            // Then the saved identity completes reconciliation even without a change to its HTML
            await waitFor(() => {
                expect(revealDraftFromReportAction).toHaveBeenCalledWith(persistedReportAction);
            });
        });

        it('clears a completed streamed reply when an unrelated survey is filtered out', () => {
            // Given an unresolved ticket with a saved reply and an obsolete survey.
            const supportReport = {...mockReport, type: CONST.REPORT.TYPE.SUPPORT_TICKET};
            const savedReply = {...conciergeDraftReportAction, reportActionID: 'saved-reply'};
            const survey = {...conciergeDraftReportAction, reportActionID: 'obsolete-survey', actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY};
            const actions = [savedReply, survey, ...mockReportActions];
            const clearDraft = jest.fn();
            mockUseOnyx.mockImplementation((key, options) =>
                key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}` ? [supportReport, {status: 'loaded'}] : getMockOnyxValue(key, options),
            );
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: actions, sortedAllReportActions: actions});
            mockUseConciergeDraft.mockReturnValue({draftReportAction: savedReply, hasActiveDraft: true, isDraftPendingCompletion: false});
            mockUseConciergeDraftActions.mockReturnValue({clearDraft, dispatchLocalDraftEvent: jest.fn(), revealDraftFromReportAction: jest.fn()});

            // When survey filtering changes the rendered array without inserting a temporary reply.
            renderReportActionsList();

            // Then only the saved reply remains, and no synthetic autoscroll or retained reply is needed.
            expect(getCapturedVisibleActions()?.filter((action) => action.reportActionID === savedReply.reportActionID)).toHaveLength(1);
            expect(getCapturedVisibleActions()).not.toContain(survey);
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)?.draftAutoScrollKey).toBe('');
            expect(clearDraft).toHaveBeenCalledTimes(1);
        });

        it('clears a completed draft when its saved action is outside the visible page', async () => {
            // Given a saved reply outside the pagination window while its draft is still revealing
            const persistedReportAction: OnyxTypes.ReportAction = {
                ...conciergeDraftReportAction,
                reportActionID: 'persisted-outside-visible-page',
            };
            const revealingDraft: OnyxTypes.ReportAction = {...persistedReportAction, message: [{type: 'COMMENT', html: 'Bot', text: 'Bot'}]};
            const clearDraft = jest.fn();
            const revealDraftFromReportAction = jest.fn();
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: mockReportActions,
                sortedAllReportActions: [...mockReportActions, persistedReportAction],
            });
            const revealingDraftState = {
                draftReportAction: revealingDraft,
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            };
            const TestDraftContext = React.createContext(revealingDraftState);
            const useTestConciergeDraft = () => React.useContext(TestDraftContext);
            mockUseConciergeDraft.mockImplementation(useTestConciergeDraft);
            mockUseConciergeDraftActions.mockReturnValue({
                clearDraft,
                dispatchLocalDraftEvent: jest.fn(),
                revealDraftFromReportAction,
            });

            // When the list reconciles against all saved actions
            const {rerender} = render(
                <TestDraftContext.Provider value={revealingDraftState}>
                    <ReportActionsList reportID={mockReport.reportID} />
                </TestDraftContext.Provider>,
            );

            // Then the partial draft remains visible until its saved content finishes revealing
            await waitFor(() => {
                expect(revealDraftFromReportAction).toHaveBeenCalledWith(persistedReportAction);
            });
            expect(getCapturedVisibleActions()).toContain(revealingDraft);
            expect(clearDraft).not.toHaveBeenCalled();

            // When the reveal completes without changing the visible pagination window
            rerender(
                <TestDraftContext.Provider value={{draftReportAction: persistedReportAction, hasActiveDraft: true, isDraftPendingCompletion: false}}>
                    <ReportActionsList reportID={mockReport.reportID} />
                </TestDraftContext.Provider>,
            );

            // Then the synthetic bubble disappears and its cached draft is cleared
            await waitFor(() => {
                expect(clearDraft).toHaveBeenCalledTimes(1);
            });
            expect(getCapturedVisibleActions()?.some((action) => action.reportActionID === persistedReportAction.reportActionID)).toBe(false);
        });

        it('shows server followups after a local reply completes even when the pending add flag remains', () => {
            // Given a completed local reply and a later server merge that adds followups but leaves the pending add flag
            const completedDraft: OnyxTypes.ReportAction = {
                ...conciergeDraftReportAction,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                isOptimisticAction: true,
            };
            const savedHTML = 'Bot reply<followup-list><followup><followup-text>What can I do next?</followup-text></followup></followup-list>';
            const mergedReportAction: OnyxTypes.ReportAction = {
                ...completedDraft,
                message: [{type: 'COMMENT', html: savedHTML, text: 'Bot reply'}],
                originalMessage: {html: savedHTML, whisperedTo: []},
            };
            const clearDraft = jest.fn();
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [mergedReportAction, ...mockReportActions],
                sortedAllReportActions: [mergedReportAction, ...mockReportActions],
            });
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: completedDraft,
                hasActiveDraft: true,
                isDraftPendingCompletion: false,
            });
            mockUseConciergeDraftActions.mockReturnValue({
                clearDraft,
                dispatchLocalDraftEvent: jest.fn(),
                revealDraftFromReportAction: jest.fn(),
            });

            // When the saved reply reaches the open chat without a refresh
            renderReportActionsList();

            // Then the server's followups are displayed and the completed local draft is retired
            expect(getCapturedVisibleActions()).toContain(mergedReportAction);
            expect(getCapturedVisibleActions()).not.toContain(completedDraft);
            expect(clearDraft).toHaveBeenCalledTimes(1);
        });

        it.each([true, false])('retires an optimistic local reply only after draft completion (pending: %s)', (isDraftPendingCompletion) => {
            // Given a matching local reply whose pending add flag does not indicate whether its reveal has finished
            const optimisticReportAction: OnyxTypes.ReportAction = {
                ...conciergeDraftReportAction,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                isOptimisticAction: true,
            };
            const clearDraft = jest.fn();
            const revealDraftFromReportAction = jest.fn();
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [optimisticReportAction, ...mockReportActions],
                sortedAllReportActions: [optimisticReportAction, ...mockReportActions],
            });
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: optimisticReportAction,
                hasActiveDraft: true,
                isDraftPendingCompletion,
            });
            mockUseConciergeDraftActions.mockReturnValue({
                clearDraft,
                dispatchLocalDraftEvent: jest.fn(),
                revealDraftFromReportAction,
            });

            // When the list renders the draft beside that placeholder
            renderReportActionsList();

            // Then an unfinished reveal stays active, while a completed reveal lets future Onyx updates appear
            expect(revealDraftFromReportAction).not.toHaveBeenCalled();
            expect(clearDraft).toHaveBeenCalledTimes(isDraftPendingCompletion ? 0 : 1);
            expect(getCapturedVisibleActions()).toContain(optimisticReportAction);
        });
    });

    describe('Skeleton Loading States', () => {
        it('keeps cached offline actions visible while queued app and report loads resume', () => {
            // Given cached actions are visible before the report has loaded during this app session.
            let isOffline = true;
            let isAppLoadPending = true;
            let hasOnceLoadedReportActions = false;
            mockUseNetwork.mockImplementation(() => ({isOffline}));
            mockUseIsReportLoadPending.mockReturnValue(true);
            mockUseOnyx.mockImplementation((key, options) => {
                if (key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [isAppLoadPending, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector, hasOnceLoadedReportActions), {status: 'loaded'}];
                }
                return getMockOnyxValue(key, options);
            });
            const content = <ReportActionsListContent reportID={mockReport.reportID} />;
            const view = render(<ReportActionsSkeletonGuard reportID={mockReport.reportID}>{content}</ReportActionsSkeletonGuard>);
            const visibleActions = getCapturedVisibleActions();
            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();

            // When reconnecting resumes both queued loads before either response arrives.
            isOffline = false;
            view.rerender(<ReportActionsSkeletonGuard reportID={mockReport.reportID}>{content}</ReportActionsSkeletonGuard>);

            // Then the displayed action window survives the pending loads.
            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
            expect(getCapturedVisibleActions()).toEqual(visibleActions);

            // When both loads complete.
            isAppLoadPending = false;
            hasOnceLoadedReportActions = true;
            mockUseIsReportLoadPending.mockReturnValue(false);
            view.rerender(<ReportActionsSkeletonGuard reportID={mockReport.reportID}>{content}</ReportActionsSkeletonGuard>);

            // Then the same action window stays on screen without a skeleton in between.
            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
            expect(getCapturedVisibleActions()).toEqual(visibleActions);
        });

        it('keeps the offline history skeleton after reconnecting until the older actions have loaded', () => {
            // Given a cached chat without its oldest actions or pagination pages, opened offline with OpenReport queued
            // and the history skeleton above its messages. Without pages, pagination reports no older actions yet.
            const actionsWithoutCreated = mockReportActions.filter((action) => action.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED);
            let isOffline = true;
            let isReportLoadPending = true;
            let hasOlderActions = false;
            mockUseNetwork.mockImplementation(() => ({isOffline}));
            mockUseIsReportLoadPending.mockImplementation(() => isReportLoadPending);
            mockUsePaginatedReportActions.mockImplementation(() => ({...defaultPaginatedReportActionsResult, reportActions: actionsWithoutCreated, hasOlderActions}));
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const view = render(renderList());
            expect(getCapturedListProps()?.ListFooterComponent).toBeDefined();

            // When the connection returns while OpenReport is still loading
            isOffline = false;
            view.rerender(renderList());

            // Then the skeleton keeps the space of the missing history, so removing it cannot move the messages being read
            expect(getCapturedListProps()?.ListFooterComponent).toBeDefined();

            // When OpenReport finishes and stores pages that have older actions on the server
            isReportLoadPending = false;
            hasOlderActions = true;
            view.rerender(renderList());

            // Then the skeleton still holds the space until those older actions load
            expect(getCapturedListProps()?.ListFooterComponent).toBeDefined();

            // When the oldest page has loaded
            hasOlderActions = false;
            view.rerender(renderList());

            // Then there is no missing history left to hold space for
            expect(getCapturedListProps()?.ListFooterComponent).toBeUndefined();
        });

        it('tells the list that OpenReport has finished when it finished while the skeleton showed', () => {
            // Given a chat with no saved messages, so the skeleton shows while OpenReport loads
            let isReportLoadPending = true;
            let reportActions: OnyxTypes.ReportAction[] = [];
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseIsReportLoadPending.mockImplementation(() => isReportLoadPending);
            mockUsePaginatedReportActions.mockImplementation(() => ({...defaultPaginatedReportActionsResult, reportActions}));
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const view = render(renderList());
            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();

            // When OpenReport finishes and the list mounts in place of the skeleton
            isReportLoadPending = false;
            reportActions = mockReportActions;
            view.rerender(renderList());

            // Then the list knows OpenReport has finished, though it wasn't mounted to see it run. When OpenReport fails, a read that
            // waits for it to bring the newest page would otherwise wait forever.
            expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasReportLoadFinished: true}));
        });

        it('does not tell the list that OpenReport has finished before it has run', () => {
            // Given a chat shown right away from its saved messages, before this visit's OpenReport is sent
            let isReportLoadPending = false;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseIsReportLoadPending.mockImplementation(() => isReportLoadPending);
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const view = render(renderList());

            // Then an OpenReport from an earlier visit doesn't count, so a read that waits for the newest page keeps waiting
            expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasReportLoadFinished: false}));

            // When OpenReport is sent
            isReportLoadPending = true;
            view.rerender(renderList());

            // Then it hasn't finished yet
            expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasReportLoadFinished: false}));

            // When it finishes
            isReportLoadPending = false;
            view.rerender(renderList());

            // Then the list knows
            expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasReportLoadFinished: true}));
        });

        it('does not show the history skeleton online for a chat that was not displayed offline', () => {
            // Given a chat with older actions still on the server, opened while online
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: mockReportActions.filter((action) => action.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED),
                hasOlderActions: true,
            });

            // When the list renders
            render(
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>,
            );

            // Then online pagination keeps its existing behavior without a placeholder above the messages
            expect(getCapturedListProps()?.ListFooterComponent).toBeUndefined();
        });

        it('derives a true report pending value for the initial skeleton decision', () => {
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue(defaultPaginatedReportActionsResult);
            mockUseIsReportLoadPending.mockReturnValue(true);

            renderReportActionsList();

            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: false});
            expect(mockUseIsReportLoadPending).toHaveBeenCalledWith(mockReport.reportID);
        });

        it('derives a false report pending value for the initial skeleton decision', () => {
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue(defaultPaginatedReportActionsResult);

            renderReportActionsList();

            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            expect(mockMarkOpenReportEnd).not.toHaveBeenCalledWith(mockReport, {warm: false});
            expect(mockUseIsReportLoadPending).toHaveBeenCalledWith(mockReport.reportID);
        });

        it('should show skeleton when shouldShowSkeletonForAppLoad is true (isLoadingApp is true and isOffline is false)', () => {
            mockUseNetwork.mockReturnValue({
                isOffline: false,
            });

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [true, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [mockReport, {status: 'loaded'}];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });

            // Empty report actions to trigger isMissingReportActions condition
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
            });

            renderReportActionsList();

            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            // The guard does not mount the content while the skeleton shows, so the UI-close hooks never
            // run and cannot consume unread state or open a new-action subscription.
            expect(mockUseMarkAsRead).not.toHaveBeenCalled();
            expect(mockUseReportActionsScrollBehavior).not.toHaveBeenCalled();
        });

        it('should not show skeleton when shouldShowSkeletonForAppLoad is false (isLoadingApp is false and isOffline is false)', () => {
            mockUseNetwork.mockReturnValue({
                isOffline: false,
            });

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [false, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [mockReport, {status: 'loaded'}];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });

            renderReportActionsList();

            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
            // The list is visible, so the guard mounts the content and the UI-close hooks run.
            expect(mockUseMarkAsRead).toHaveBeenCalled();
            expect(mockUseReportActionsScrollBehavior).toHaveBeenCalled();
        });

        it('should not show skeleton when shouldShowSkeletonForAppLoad is false (isLoadingApp is true and isOffline is true)', () => {
            mockUseNetwork.mockReturnValue({
                isOffline: true,
            });

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [true, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [mockReport, {status: 'loaded'}];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });

            renderReportActionsList();

            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
        });

        it('should not show skeleton when both isLoadingApp is false and isOffline is true', () => {
            mockUseNetwork.mockReturnValue({
                isOffline: true,
            });

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [false, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [mockReport, {status: 'loaded'}];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });

            renderReportActionsList();

            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
        });
    });

    describe('Open-report telemetry', () => {
        it('fires markOpenReportEnd with warm:false while the initial skeleton shows', () => {
            mockUseNetwork.mockReturnValue({isOffline: false});

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [true, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`) {
                    return [mockReport, {status: 'loaded'}];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });

            // Empty report actions so the app-load skeleton renders.
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
            });

            renderReportActionsList();

            // Must fire while the skeleton shows or the open-report span regresses.
            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: false});
        });

        it('does not fire the warm:false mark once content is visible', () => {
            // Default mocks render the list (no skeleton). warm:false is gated on the initial skeleton, so
            // it must not fire here; warm:true comes from the list layout, not this path.
            mockUseNetwork.mockReturnValue({isOffline: false});

            renderReportActionsList();

            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
            expect(mockMarkOpenReportEnd).not.toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: false});
        });
    });

    describe('Pending scroll-to-bottom', () => {
        it('flushes a pending scroll-to-bottom when the list content size changes', () => {
            // Given the list is rendered
            mockUseNetwork.mockReturnValue({isOffline: false});
            renderReportActionsList();

            // When the list content size changes, as it does once FlashList lays out a newly sent comment. In an
            // aligned-to-top report this is the only list event that follows, because onLayout does not fire.
            getCapturedListProps()?.onContentSizeChange?.();

            // Then the pending scroll-to-bottom is flushed, so the list lands on the new comment
            const scrollHookResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as {flushPendingScrollToBottom: jest.Mock};
            expect(scrollHookResult.flushPendingScrollToBottom).toHaveBeenCalledTimes(1);
        });
    });

    describe('Loading newer messages', () => {
        it('gives the list onStartReached only once there are newer actions to load', () => {
            // Given a chat whose loaded messages still look complete, as when a page saved on an earlier visit claims the newest end
            let hasNewerActions = false;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockImplementation(() => ({...defaultPaginatedReportActionsResult, reportActions: mockReportActions, hasNewerActions}));
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const view = render(renderList());
            const onStartReachedBeforeOpenReport = getCapturedListProps()?.onStartReached;

            // When OpenReport reports that newer messages exist
            hasNewerActions = true;
            view.rerender(renderList());

            // Then the list only gets onStartReached now. FlashList calls it once each time the list enters the start zone, so a call made
            // while nothing newer could load would be used up, and a user already at the bottom would never get the newer messages.
            expect(onStartReachedBeforeOpenReport).toBeUndefined();
            expect(getCapturedListProps()?.onStartReached).toEqual(expect.any(Function));
        });

        const renderChatWithNewerActions = ({scrollOffset, getCursor, getCanLoadNewer = () => true}: {scrollOffset: number; getCursor: () => string; getCanLoadNewer?: () => boolean}) => {
            const loadNewerChats = jest.fn();
            mockUseNetwork.mockReturnValue({isOffline: false});
            jest.mocked(useLoadReportActions).mockReturnValue({loadOlderChats: jest.fn(), loadNewerChats, currentReportOldestActionID: undefined});
            jest.mocked(useActionListRef).mockReturnValue(createMock<ReturnType<typeof useActionListRef>>({current: {getAbsoluteLastScrollOffset: () => scrollOffset}}));
            mockUseOnyx.mockImplementation((key, options) => {
                if (options?.selector === canLoadNewerReportActionsSelector) {
                    return [getCanLoadNewer(), {status: 'loaded'}] as ReturnType<typeof getMockOnyxValue>;
                }
                if (!key.startsWith(ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE)) {
                    return getMockOnyxValue(key, options);
                }
                const paginationState = {newestFetchedReportActionID: getCursor()};
                return [options?.selector ? (options.selector as (value: unknown) => unknown)(paginationState) : paginationState, {status: 'loaded'}] as ReturnType<typeof getMockOnyxValue>;
            });
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions, hasNewerActions: true});
            const renderList = () => (
                <ReportActionsSkeletonGuard reportID={mockReport.reportID}>
                    <ReportActionsListContent reportID={mockReport.reportID} />
                </ReportActionsSkeletonGuard>
            );
            const view = render(renderList());
            act(() => getCapturedListProps()?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}}})));
            return {loadNewerChats, rerender: () => view.rerender(renderList())};
        };

        afterEach(() => {
            jest.mocked(useActionListRef).mockReturnValue({current: null});
            jest.mocked(useLoadReportActions).mockImplementation(() => ({loadOlderChats: jest.fn(), loadNewerChats: jest.fn(), currentReportOldestActionID: undefined}));
        });

        it('asks for the next page once when the cursor moves while the list is still at the bottom', () => {
            // Given a chat with newer messages on the server, scrolled to the bottom of what is loaded
            let cursor = '2';
            const {loadNewerChats, rerender} = renderChatWithNewerActions({scrollOffset: 0, getCursor: () => cursor});
            expect(loadNewerChats).not.toHaveBeenCalled();

            // When a newer page lands but the view stays at the bottom, as when it lands mid-fling or only has messages already shown
            cursor = '3';
            rerender();
            rerender();

            // Then the next page is requested once. FlashList only calls onStartReached again after the list leaves the start zone,
            // so without this the user would stay stuck at the bottom.
            expect(loadNewerChats).toHaveBeenCalledTimes(1);
            expect(loadNewerChats).toHaveBeenCalledWith(false);
        });

        it('does not ask for a second page from onStartReached while the first one is still loading', () => {
            // Given a chat with newer messages on the server, scrolled to the bottom of what is loaded
            let canLoadNewer = true;
            const {loadNewerChats, rerender} = renderChatWithNewerActions({scrollOffset: 0, getCursor: () => '2', getCanLoadNewer: () => canLoadNewer});

            // When FlashList reports reaching the start, and reports it again while that newer page is still loading,
            // as it does when the first page renders at the bottom and then the list updates
            act(() => getCapturedListProps()?.onStartReached?.());
            canLoadNewer = false;
            rerender();
            act(() => getCapturedListProps()?.onStartReached?.());

            // Then only one page is requested, so the same page isn't fetched twice
            expect(loadNewerChats).toHaveBeenCalledTimes(1);
        });

        it('asks for the next page once the newer page that moved the cursor has finished loading', () => {
            // Given a chat at the bottom of what is loaded, with a newer page still loading
            let cursor = '2';
            let canLoadNewer = false;
            const {loadNewerChats, rerender} = renderChatWithNewerActions({scrollOffset: 0, getCursor: () => cursor, getCanLoadNewer: () => canLoadNewer});

            // When that page moves the cursor before its loading flag clears, and then the flag clears
            cursor = '3';
            rerender();
            expect(loadNewerChats).not.toHaveBeenCalled();
            canLoadNewer = true;
            rerender();

            // Then the next page is requested. Without re-checking when loading ends, the cursor wouldn't move again
            // and the user would stay stuck at the bottom.
            expect(loadNewerChats).toHaveBeenCalledTimes(1);
        });

        it('asks for the newer page that FlashList asked for while OpenReport was loading, once OpenReport returns the same cursor', () => {
            // Given a chat reopened at the bottom of its saved messages, with OpenReport still loading
            let canLoadNewer = false;
            const {loadNewerChats, rerender} = renderChatWithNewerActions({scrollOffset: 0, getCursor: () => '2', getCanLoadNewer: () => canLoadNewer});

            // When FlashList reports reaching the start before OpenReport returns, and OpenReport then returns the same messages
            act(() => getCapturedListProps()?.onStartReached?.());
            expect(loadNewerChats).not.toHaveBeenCalled();
            canLoadNewer = true;
            rerender();

            // Then the newer page is requested. FlashList won't report the start again while the user stays there, and the cursor
            // didn't move, so nothing else would ask for it.
            expect(loadNewerChats).toHaveBeenCalledTimes(1);
            expect(loadNewerChats).toHaveBeenCalledWith(false);
        });

        it('does not ask for the next page when the cursor moves while the user reads above the bottom', () => {
            // Given a chat with newer messages on the server, scrolled well above the bottom of what is loaded
            let cursor = '2';
            const {loadNewerChats, rerender} = renderChatWithNewerActions({scrollOffset: 5000, getCursor: () => cursor});

            // When a newer page lands
            cursor = '3';
            rerender();

            // Then nothing more is requested, because the user isn't at the bottom and FlashList will ask when they get there
            expect(loadNewerChats).not.toHaveBeenCalled();
        });
    });

    describe('Concierge Main DM', () => {
        const CONCIERGE_REPORT_ID = '123';
        const CURRENT_USER_ACCOUNT_ID = 100;

        const oldReportActions: OnyxTypes.ReportAction[] = [
            {
                reportActionID: 'created-1',
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                created: '2023-01-01 00:00:00.000',
                actorAccountID: 123,
                message: [{type: 'COMMENT', html: '', text: ''}],
                originalMessage: {},
                shouldShow: true,
                person: [{type: 'TEXT', style: 'strong', text: 'System'}],
                pendingAction: null,
                errors: {},
            },
            {
                reportActionID: 'old-user-msg',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2023-06-15 10:00:00.000',
                actorAccountID: CURRENT_USER_ACCOUNT_ID,
                message: [{type: 'COMMENT', html: 'Old user message', text: 'Old user message'}],
                originalMessage: {},
                shouldShow: true,
                person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
                pendingAction: null,
                errors: {},
            },
            {
                reportActionID: 'old-concierge-msg',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2023-06-15 10:01:00.000',
                actorAccountID: 456,
                message: [{type: 'COMMENT', html: 'Old concierge reply', text: 'Old concierge reply'}],
                originalMessage: {},
                shouldShow: true,
                person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
                pendingAction: null,
                errors: {},
            },
        ];

        const setupMainDMConciergeMocks = (showFullHistory = false, isInSidePanel = false) => {
            jest.spyOn(ReportActionsUtils, 'shouldReportActionBeVisible').mockReturnValue(true);
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseIsInSidePanel.mockReturnValue(isInSidePanel);
            mockUseSidePanelState.mockReturnValue(defaultSidePanelState);
            mockUseConciergeChatHistoryState.mockReturnValue({showFullHistory, isHistoryCollapsedByUser: false});
            mockUseConciergeChatHistoryActions.mockReturnValue({setShowFullHistory: jest.fn(), collapseHistory: jest.fn()});

            mockUseOnyx.mockImplementation((key: string, options) => {
                if (key === ONYXKEYS.CONCIERGE_REPORT_ID) {
                    return [CONCIERGE_REPORT_ID, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.IS_LOADING_APP || key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                    return [false, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING) {
                    return [false, {status: 'loaded'}];
                }
                if (key.includes('reportLoadingState')) {
                    return [getMockReportLoadingState(options?.selector), {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CONCIERGE_REPORT_ID}` && options?.selector) {
                    const reportActions = Object.fromEntries(oldReportActions.map((action) => [action.reportActionID, action]));
                    return [!!(options.selector as (actions: OnyxTypes.ReportActions) => unknown)(reportActions), {status: 'loaded'}];
                }
                if (key.includes('reportActions')) {
                    return [[], {status: 'loaded'}];
                }
                if (key === `${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`) {
                    const conciergeReport = {...mockReport, reportID: CONCIERGE_REPORT_ID};
                    return [
                        options?.selector ? (options.selector as (report: OnyxTypes.Report) => OnyxTypes.Report | boolean | undefined)(conciergeReport) : conciergeReport,
                        {status: 'loaded'},
                    ];
                }
                if (key.includes('report')) {
                    return [undefined, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });
        };

        it.each([
            {surface: 'the main pane', isInSidePanel: false},
            {surface: 'the side panel', isInSidePanel: true},
        ])('should show the welcome screen in place of the conversation by default in $surface', ({isInSidePanel}) => {
            // Given the Concierge chat where the user asked before, with its history collapsed, opened from either surface
            setupMainDMConciergeMocks(false, isInSidePanel);
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });

            // When the list renders
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});

            // Then the welcome screen shows and the earlier conversation stays behind `View chat history`
            expect(screen.getByTestId('AskConciergeWelcome')).toBeTruthy();
            expect(mockInvertedFlashList).not.toHaveBeenCalled();
        });

        it.each([
            {surface: 'the main pane', isInSidePanel: false},
            {surface: 'the side panel', isInSidePanel: true},
        ])('should drop the linked message when the history is hidden in $surface', ({isInSidePanel}) => {
            // Given the Concierge chat opened at a linked message, which shows the history even though the user never expanded it
            mockRouteParams = {reportID: CONCIERGE_REPORT_ID, reportActionID: 'old-concierge-msg'};
            setupMainDMConciergeMocks(false, isInSidePanel);
            const collapseHistory = jest.fn();
            mockUseConciergeChatHistoryActions.mockReturnValue({setShowFullHistory: jest.fn(), collapseHistory});
            const setParamsSpy = jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});
            const listHeader = mockInvertedFlashList.mock.calls.at(-1)?.at(0)?.ListHeaderComponent;
            render(<LocaleContextProvider>{listHeader}</LocaleContextProvider>);

            // When the user presses Hide chat history
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));

            // Then the linked message is dropped where the surface keeps it, so the history can collapse
            expect(collapseHistory).toHaveBeenCalled();
            if (isInSidePanel) {
                expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: CONCIERGE_REPORT_ID});
                expect(setParamsSpy).not.toHaveBeenCalled();
            } else {
                expect(setParamsSpy).toHaveBeenCalledWith({reportActionID: ''}, 'Report-test');
                expect(mockOpenSidePanel).not.toHaveBeenCalled();
            }
            setParamsSpy.mockRestore();
        });

        it('should show the whole conversation once the history is expanded', () => {
            // Given the user expanded the main Concierge chat history
            setupMainDMConciergeMocks(true);
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });

            // When the list renders
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});

            // Then every earlier message shows
            expect(mockInvertedFlashList).toHaveBeenCalled();
            const passedActions = getCapturedVisibleActions();
            expect(passedActions?.some((a) => a.reportActionID === 'old-user-msg')).toBe(true);
            expect(passedActions?.some((a) => a.reportActionID === 'old-concierge-msg')).toBe(true);
        });
    });
});
