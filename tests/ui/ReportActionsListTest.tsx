import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {RenderActionSheetAwareScrollViewComponent} from '@components/ActionSheetAwareScrollView/types';
import allowLegendListItemOverflow from '@components/LegendList/allowLegendListItemOverflow';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import type * as InFlightRequests from '@hooks/useInFlightRequests';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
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

import Navigation from '@libs/Navigation/Navigation';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import {clear as clearFrameDropTimeline, getTimeline, setRecording} from '@libs/telemetry/frameDrops/frameDropTimeline';
import Visibility from '@libs/Visibility';

import {ActionListContext, INITIAL_SCROLL_METRICS} from '@pages/inbox/ActionListContext';
import type ActionListRefType from '@pages/inbox/ActionListTypes';
import ChatReportActions from '@pages/inbox/ChatReportActions';
import {useConciergeChatHistoryActions, useConciergeChatHistoryState} from '@pages/inbox/ConciergeChatHistoryContext';
import {useConciergeDraft, useConciergeDraftActions} from '@pages/inbox/ConciergeDraftContext';
import CollapsedSystemMessages from '@pages/inbox/report/CollapsedSystemMessages';
import type * as ReportActionIndexContextModule from '@pages/inbox/report/ReportActionIndexContext';
import ReportActionsList from '@pages/inbox/report/ReportActionsList';
import type GetReportActionsListAccessibilityProps from '@pages/inbox/report/ReportActionsList/getReportActionsListAccessibilityProps';
import ReportActionsListContent from '@pages/inbox/report/ReportActionsList/ReportActionsListContent';
import ReportActionsListFloatingMessageCounter from '@pages/inbox/report/ReportActionsList/ReportActionsListFloatingMessageCounter';
import type ReportActionsListRow from '@pages/inbox/report/ReportActionsList/ReportActionsListRow';
import type UseViewportBottomAnchor from '@pages/inbox/report/ReportActionsList/useViewportBottomAnchor';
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

import type {LegendListMetrics, LegendListProps, OnViewableItemsChangedInfo} from '@legendapp/list/react-native';
import type * as ReactNavigation from '@react-navigation/native';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type ReactNative from 'react-native';

import {NavigationContainer, useRoute} from '@react-navigation/native';
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';
import {makeMutable} from 'react-native-reanimated';

import createMock from '../utils/createMock';
import {buildSystemAction} from '../utils/ReportTestUtils';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockUseIsFocused = jest.fn().mockReturnValue(false);
jest.unmock('@components/ActionSheetAwareScrollView');
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        useIsFocused: () => mockUseIsFocused(),
        useRoute: jest.fn(),
        useNavigationState: jest.fn(),
        createNavigationContainerRef: () => ({
            getState: () => jest.fn(),
        }),
    };
});

// iOS and Android anchor the viewport in their scroll component, and Jest resolves that hook. Tests of the scroll
// corrections web makes in JS switch to the web hook.
let mockShouldUseWebViewportAnchor = false;
jest.mock('@pages/inbox/report/ReportActionsList/useViewportBottomAnchor', () => {
    const nativeHook = jest.requireActual<{default: typeof UseViewportBottomAnchor}>('@pages/inbox/report/ReportActionsList/useViewportBottomAnchor/index.native.ts');
    const webHook = jest.requireActual<{default: typeof UseViewportBottomAnchor}>('@pages/inbox/report/ReportActionsList/useViewportBottomAnchor/index.ts');
    return (params: Parameters<typeof UseViewportBottomAnchor>[0]) => (mockShouldUseWebViewportAnchor ? webHook.default(params) : nativeHook.default(params));
});
// Jest resolves the native hook, which does nothing. The web hook checks the platform itself, so the tests that switch to web get its key and pointer handling.
jest.mock('@pages/inbox/report/ReportActionsList/useReportActionsListWebInput', () =>
    jest.requireActual<Record<string, unknown>>('@pages/inbox/report/ReportActionsList/useReportActionsListWebInput/index.web.ts'),
);
// Jest resolves the native list props. The web keyboard tests switch Platform.OS to web, so they get the web scroller's props.
jest.mock('@pages/inbox/report/ReportActionsList/getReportActionsListAccessibilityProps', () => {
    const {Platform: mockPlatform} = jest.requireActual<typeof ReactNative>('react-native');
    const nativeProps = jest.requireActual<{default: typeof GetReportActionsListAccessibilityProps}>('@pages/inbox/report/ReportActionsList/getReportActionsListAccessibilityProps/index.ts');
    const webProps = jest.requireActual<{default: typeof GetReportActionsListAccessibilityProps}>(
        '@pages/inbox/report/ReportActionsList/getReportActionsListAccessibilityProps/index.web.ts',
    );
    return (label: string) => (mockPlatform.OS === 'web' ? webProps.default(label) : nativeProps.default(label));
});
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
jest.mock('@components/LegendList/allowLegendListItemOverflow', () => jest.fn());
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
const mockUseRoute = useRoute as jest.MockedFunction<typeof useRoute>;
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
const mockAllowLegendListItemOverflow = allowLegendListItemOverflow as jest.MockedFunction<typeof allowLegendListItemOverflow>;

let mockHasLoadingOlderReportActionsError = false;
let mockHasLoadingNewerReportActionsError = false;
let mockIsLoadingNewerReportActions = false;
let mockNewestFetchedReportActionID: string | undefined;

function getMockReportLoadingState(selector: unknown, hasOnceLoadedReportActions = true, isLoadingInitialReportActions = false, isLoadingOlderReportActions = false) {
    if (selector === canLoadNewerReportActionsSelector) {
        return !isLoadingInitialReportActions && !mockIsLoadingNewerReportActions;
    }
    return selector === reportActionsListLoadingStateSelector
        ? {
              hasOnceLoadedReportActions,
              isLoadingInitialReportActions,
              isLoadingOlderReportActions,
              hasLoadingOlderReportActionsError: mockHasLoadingOlderReportActionsError,
              hasLoadingNewerReportActionsError: mockHasLoadingNewerReportActionsError,
          }
        : undefined;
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
const mockLoadOlderChats = jest.fn();
const mockLoadNewerChats = jest.fn();
jest.mock('@hooks/useLoadReportActions', () =>
    jest.fn(({reportActions}: {reportActions: OnyxTypes.ReportAction[]}) => ({
        loadOlderChats: mockLoadOlderChats,
        loadNewerChats: mockLoadNewerChats,
        currentReportOldestActionID: reportActions.at(-1)?.reportActionID,
    })),
);
jest.mock('@hooks/usePrevious', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

const mockUseCurrentUserPersonalDetails = useCurrentUserPersonalDetails as jest.MockedFunction<typeof useCurrentUserPersonalDetails>;

// We mount the public ReportActionsList (the skeleton guard + its content) and observe what the content
// feeds chronological data directly to LegendList. The heavy scroll/marker hooks have their own unit tests,
// so they are stubbed here to isolate the skeleton logic. Because the guard only mounts the content when
// the skeleton is not showing, these stubs double as a probe for dormancy: while a skeleton renders the
// content is never mounted, so useMarkAsRead/useReportActionsScrollBehavior are never called.
const mockLegendListMount = jest.fn();
const mockLegendListUnmount = jest.fn();
const mockLegendScrollToEnd = jest.fn();
const mockLegendScrollToOffset = jest.fn();
const mockLegendScrollToIndex = jest.fn();
const mockLegendPositionByKey = jest.fn(() => 1500);
const mockLegendIndexByKey = jest.fn(() => 1);
const mockLegendGetState = jest.fn((start: number | null = 2, end: number | null = 4) => ({
    positionByKey: mockLegendPositionByKey,
    indexByKey: mockLegendIndexByKey,
    start,
    end,
    isAtEnd: false,
    contentLength: 1000,
    scrollLength: 500,
    scroll: 500,
    distanceFromEnd: 0,
}));
const mockLegendGetScrollableNode = jest.fn(() => ({scrollTop: 0}));
let mockShouldCallLegendListOnLoad = true;
let mockAllowActionOverflow: ((reportAction: OnyxTypes.ReportAction) => void) | undefined;
jest.mock('@legendapp/list/react-native', () => {
    const reactModule = jest.requireActual<typeof React>('react');
    const MockLegendListContent = reactModule.forwardRef<{scrollToEnd: typeof mockLegendScrollToEnd}, {onLoad?: () => void; onReady?: () => void}>(({onLoad, onReady}, ref) => {
        // Required at render time: the context module imports this mocked package, so requiring it in the factory is circular.
        const {ReportActionAllowOverflowContext} = jest.requireActual<typeof ReportActionIndexContextModule>('@pages/inbox/report/ReportActionIndexContext');
        mockAllowActionOverflow = reactModule.useContext(ReportActionAllowOverflowContext);
        reactModule.useImperativeHandle(
            ref,
            () => ({
                scrollToEnd: mockLegendScrollToEnd,
                scrollToOffset: mockLegendScrollToOffset,
                scrollToIndex: mockLegendScrollToIndex,
                anchorVisibleContent: jest.fn(),
                getState: mockLegendGetState,
                getScrollableNode: mockLegendGetScrollableNode,
            }),
            [],
        );
        reactModule.useEffect(() => {
            mockLegendListMount();
            if (mockShouldCallLegendListOnLoad) {
                onLoad?.();
                onReady?.();
            }
            return () => {
                mockLegendListUnmount();
            };
        }, []);
        return null;
    });
    return {
        LegendList: jest.fn((props: {onLoad?: () => void; onReady?: () => void; ref?: React.Ref<{scrollToEnd: typeof mockLegendScrollToEnd}>}) =>
            reactModule.createElement(MockLegendListContent, props),
        ),
    };
});
jest.mock('@hooks/useUnreadMarker', () => jest.fn(() => ({unreadMarkerReportActionID: null, unreadMarkerReportActionIndex: -1})));
jest.mock('@hooks/useMarkAsRead', () => jest.fn(() => ({markNewestActionAsRead: jest.fn(), completeSkippedMarkAsRead: jest.fn()})));
const mockJumpToLatest = jest.fn();
jest.mock('@hooks/useReportActionsScrollBehavior', () =>
    jest.fn(() => ({
        listRef: {current: null},
        trackLinkedMessageScroll: jest.fn(),
        trackVerticalScrolling: jest.fn(),
        onViewableItemsChanged: jest.fn(),
        isFloatingMessageCounterVisible: false,
        isActionBadgeAboveViewport: false,
        scrollToBottomAndMarkReportAsRead: jest.fn(),
        scrollToLatest: mockJumpToLatest,
        scrollToActionBadgeTarget: jest.fn(),
        initialScrollIndex: undefined,
        initialScrollIndexParams: undefined,
        onLoad: jest.fn(),
        onItemSizeChanged: jest.fn(),
        stopLinkedMessagePositioning: jest.fn(),
        isLinkedActionSettling: false,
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

type MockLegendListProps = {
    alignItemsAtEnd?: boolean;
    contentContainerStyle?: StyleProp<ViewStyle>;
    data?: OnyxTypes.ReportAction[];
    drawDistance?: number;
    // eslint-disable-next-line hosted/naming-convention -- The mock must preserve LegendList's public prop name.
    experimental_hideItemsUntilMeasured?: boolean;
    extraData?: unknown;
    getItemType?: (item: OnyxTypes.ReportAction) => string;
    initialScrollAtEnd?: boolean;
    maintainScrollAtEnd?: LegendListProps<OnyxTypes.ReportAction>['maintainScrollAtEnd'];
    maintainScrollAtEndThreshold?: number;
    maintainVisibleContentPosition?: boolean;
    onLayout?: (event: LayoutChangeEvent) => void;
    ListFooterComponent?: React.ReactNode;
    onLoad?: () => void;
    onReady?: () => void;
    onUserScroll?: () => void;
    onStartReachedThreshold?: number;
    onEndReached?: () => void;
    onContentSizeChange?: (width: number, height: number) => void;
    onItemSizeChanged?: ReturnType<typeof useReportActionsScrollBehavior>['onItemSizeChanged'];
    onMetricsChange?: (metrics: LegendListMetrics) => void;
    onViewableItemsChanged?: (info: OnViewableItemsChangedInfo<OnyxTypes.ReportAction>) => void;
    recycleItems?: boolean;
    renderItem?: (info: {item: OnyxTypes.ReportAction; index: number}) => React.ReactElement | null;
    renderScrollComponent?: RenderActionSheetAwareScrollViewComponent;
    scrollEventThrottle?: number;
    onStartReached?: () => void;
    onScroll?: (event: {
        nativeEvent: {
            contentOffset: {x: number; y: number};
            contentSize: {height: number; width: number};
            layoutMeasurement: {height: number; width: number};
        };
    }) => void;
    ListHeaderComponent?: React.ReactNode;
};

const {LegendList: mockLegendList} = jest.requireMock<{LegendList: jest.MockedFunction<(props: MockLegendListProps) => null>}>('@legendapp/list/react-native');

/** Returns the chronological report actions the body fed into the mocked LegendList on its latest render. */
const getCapturedVisibleActions = (): OnyxTypes.ReportAction[] | undefined => mockLegendList.mock.calls.at(-1)?.at(0)?.data;
const getCapturedListProps = (): MockLegendListProps | undefined => mockLegendList.mock.calls.at(-1)?.at(0);

const createListScrollEvent = ({offset, contentHeight, viewportHeight}: {offset: number; contentHeight: number; viewportHeight: number}) => ({
    nativeEvent: {
        contentOffset: {x: 0, y: offset},
        contentSize: {height: contentHeight, width: 300},
        layoutMeasurement: {height: viewportHeight, width: 300},
    },
});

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
): {shouldDisableContextMenuForConciergeDraft?: boolean; isLatestConciergeFeedbackAction?: boolean; shouldDisplayNewMarker?: boolean; displayAsGroup?: boolean} => {
    const props = findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(
        getCapturedListProps()?.renderItem?.({item: reportAction, index}),
        ReportActionsListItemRenderer,
    )?.props;

    if (!props) {
        throw new Error('Expected renderItem to render ReportActionsListItemRenderer');
    }

    return props;
};

type MountedRow = {item: OnyxTypes.ReportAction; index: number; element: React.ReactElement | null | undefined; extraData: unknown};

/** Renders a row the way LegendList mounts it, so a later update can be checked against what LegendList keeps showing. */
const mountRow = (item: OnyxTypes.ReportAction, index: number): MountedRow => ({
    item,
    index,
    element: getCapturedListProps()?.renderItem?.({item, index}),
    extraData: getCapturedListProps()?.extraData,
});

/** LegendList 3.10 keeps a mounted row's element until the row's item, its index, or `extraData` changes. A new `renderItem` alone is not enough. */
const getMountedRowProps = ({item, index, element, extraData}: MountedRow): Partial<React.ComponentProps<typeof ReportActionsListRow>> => {
    const listProps = getCapturedListProps();
    const isRowRenderedAgain = listProps?.extraData !== extraData || listProps?.data?.at(index) !== item;
    const shownElement = isRowRenderedAgain ? listProps?.renderItem?.({item, index}) : element;
    return React.isValidElement<React.ComponentProps<typeof ReportActionsListRow>>(shownElement) ? shownElement.props : {};
};

const mockUseMarkAsRead: jest.Mock = jest.requireMock('@hooks/useMarkAsRead');
const mockUseUnreadMarker: jest.Mock = jest.requireMock('@hooks/useUnreadMarker');
const mockUseReportActionsScrollBehavior: jest.MockedFunction<typeof useReportActionsScrollBehavior> = jest.requireMock('@hooks/useReportActionsScrollBehavior');
const mockMarkOpenReportEnd: jest.Mock = jest.requireMock('@libs/telemetry/markOpenReportEnd');
let mockHasOnceLoadedReportActions = true;
let mockIsLoadingInitialReportActions = false;
let mockIsLoadingOlderReportActions = false;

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

const olderMockReportAction: OnyxTypes.ReportAction = {
    reportActionID: '0',
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    created: '2022-12-31',
    actorAccountID: 125,
    message: [{type: 'COMMENT', html: 'Older message', text: 'Older message'}],
    originalMessage: {},
    shouldShow: true,
    person: [{type: 'TEXT', style: 'strong', text: 'Older User'}],
    pendingAction: null,
    errors: {},
};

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
    if (key.includes('reportPaginationState')) {
        // The list's paging reads only the newer-page cursor through its selector.
        return [options?.selector ? mockNewestFetchedReportActionID : {newestFetchedReportActionID: mockNewestFetchedReportActionID}, {status: 'loaded'}];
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
        mockUseIsFocused.mockReturnValue(false);
        mockHasOnceLoadedReportActions = true;
        mockIsLoadingInitialReportActions = false;
        mockIsLoadingOlderReportActions = false;
        mockHasLoadingOlderReportActionsError = false;
        mockHasLoadingNewerReportActionsError = false;
        mockIsLoadingNewerReportActions = false;
        mockNewestFetchedReportActionID = undefined;
        mockShouldCallLegendListOnLoad = true;
        mockShouldUseWebViewportAnchor = false;
        mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: null, unreadMarkerReportActionIndex: -1});
        mockUseIsReportLoadPending.mockReturnValue(false);
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {}});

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

        mockUseOnyx.mockImplementation((key, options) => {
            if (key.includes('reportLoadingState')) {
                return [getMockReportLoadingState(options?.selector, mockHasOnceLoadedReportActions, mockIsLoadingInitialReportActions, mockIsLoadingOlderReportActions), {status: 'loaded'}];
            }
            return getMockOnyxValue(key, options);
        });
    });

    afterEach(async () => {
        await waitForBatchedUpdatesWithAct();
        await Onyx.clear();
    });

    it('publishes measured positions and the visible range through the action-list adapter', () => {
        // Given a mounted LegendList with measured rows and its own scroll element.
        mockUseNetwork.mockReturnValue({isOffline: false});
        const registerListRef = jest.fn<void, [ActionListRefType]>();
        const contextValue = {
            scrollOffsetRef: {current: 0},
            scrollMetricsSV: makeMutable(INITIAL_SCROLL_METRICS),
            syncScrollSharedValues: () => {},
            collapsedHeaderHeightSV: makeMutable(0),
            getScrollOffset: () => 0,
            getListRef: () => null,
            registerListRef,
        };
        render(
            // The shared context intentionally combines stable refs with their accessors.
            // eslint-disable-next-line rulesdir/context-provider-split-values
            <ActionListContext.Provider value={contextValue}>
                <ReportActionsList reportID={mockReport.reportID} />
            </ActionListContext.Provider>,
        );

        // When linked positioning reads the registered adapter rather than the raw LegendList ref.
        const adapter = registerListRef.mock.calls.at(-1)?.at(0)?.current;
        const position = adapter?.getState?.()?.positionByKey('linked-action');
        const visibleRange = adapter?.computeVisibleIndices?.();

        // Then linked positioning and unread tracking can read the measured rows.
        expect(position).toBe(1500);
        expect(mockLegendPositionByKey).toHaveBeenCalledWith('linked-action');
        expect(visibleRange).toEqual({startIndex: 2, endIndex: 4});

        // When no rows have been measured, let unread tracking use its last viewability snapshot.
        const state = mockLegendGetState();
        for (const [start, end] of [
            [null, null],
            [0, null],
            [-1, -1],
            [3, 2],
        ] as const) {
            mockLegendGetState.mockReturnValueOnce({...state, start, end});
            expect(adapter?.computeVisibleIndices?.()).toBeUndefined();
        }
    });

    describe('web keyboard scrolling', () => {
        const scroller = document.createElement('div');
        const row = document.createElement('div');
        const editor = document.createElement('textarea');
        const outside = document.createElement('button');
        beforeEach(() => {
            jest.replaceProperty(Platform, 'OS', 'web');
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockLegendGetScrollableNode.mockReturnValue(scroller);
            row.setAttribute('role', 'button');
            scroller.append(row, editor);
            document.body.append(scroller, outside);
        });

        afterEach(() => {
            jest.restoreAllMocks();
            mockLegendGetScrollableNode.mockImplementation(() => ({scrollTop: 0}));
            scroller.remove();
            outside.remove();
        });

        it('forwards the accessible name and group role to the web scroller', () => {
            // Given the web report screen is focused.
            mockUseIsFocused.mockReturnValue(true);

            // When the list of chat messages mounts with the app's translations.
            render(
                <LocaleContextProvider>
                    <ReportActionsList reportID={mockReport.reportID} />
                </LocaleContextProvider>,
            );

            // Then a screen reader can identify the group by its name.
            expect(getCapturedListProps()).toHaveProperty('role', CONST.ROLE.GROUP);
            expect(getCapturedListProps()).toHaveProperty('aria-label', translateLocal('sidebarScreen.listOfChatMessages'));
        });

        it('releases linked positioning when paging a focused message or starting a pointer drag', () => {
            // Given a linked message can keep its position after the initial scroll.
            mockUseIsFocused.mockReturnValue(true);
            renderReportActionsList();
            const scrollResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as ReturnType<typeof useReportActionsScrollBehavior>;
            const stopPositioning = scrollResult.stopLinkedMessagePositioning;

            // When the focused row receives Page Down, the browser owns the scroll.
            const event = new KeyboardEvent('keydown', {key: 'PageDown', bubbles: true, cancelable: true});
            act(() => {
                row.dispatchEvent(event);
            });

            // Then the linked message stays released and the browser handles the key.
            expect(event.defaultPrevented).toBe(false);
            expect(stopPositioning).toHaveBeenCalledTimes(1);

            // When a reader presses the scroller to drag an overlay scrollbar or select text.
            act(() => {
                scroller.dispatchEvent(new Event('pointerdown', {bubbles: true}));
            });

            // Then later measurements cannot pull the viewport back during the drag.
            expect(stopPositioning).toHaveBeenCalledTimes(2);
        });

        it.each([
            {name: 'an empty click', target: document.body, key: 'End', shiftKey: false, focused: true, shouldJump: true},
            {name: 'a focused message', target: row, key: 'End', shiftKey: false, focused: true, shouldJump: true},
            {name: 'a message editor', target: editor, key: 'End', shiftKey: false, focused: true, shouldJump: false},
            {name: 'a selection shortcut', target: row, key: 'End', shiftKey: true, focused: true, shouldJump: false},
            {name: 'a control outside the chat', target: outside, key: 'End', shiftKey: false, focused: true, shouldJump: false},
            {name: 'a background report', target: document.body, key: 'End', shiftKey: false, focused: false, shouldJump: false},
            {name: 'the start of the loaded history', target: row, key: 'Home', shiftKey: false, focused: true, shouldJump: false},
        ])('respects the keyboard scroll target for $name', ({target, key, shiftKey, focused, shouldJump}) => {
            // Given the chat and its editor share the scroller, and another screen can take focus.
            mockUseIsFocused.mockReturnValue(focused);
            renderReportActionsList();
            const event = new KeyboardEvent('keydown', {key, shiftKey, bubbles: true, cancelable: true});

            // When the browser dispatches the shortcut to the focused element or the body after an empty click.
            const observeDefaultPrevented = jest.fn<void, [boolean]>();
            target.addEventListener('keydown', (keyEvent) => observeDefaultPrevented(keyEvent.defaultPrevented), {once: true});
            target.dispatchEvent(event);

            // Then only an End intended for the chat replaces the browser scroll with the Latest messages action.
            expect(observeDefaultPrevented).toHaveBeenCalledWith(shouldJump);
            expect(mockJumpToLatest).toHaveBeenCalledTimes(shouldJump ? 1 : 0);
        });
    });

    it.each([false, true])('follows appended rows only while a Concierge reply is streaming (streaming: %s)', (isStreaming) => {
        // Given a chat at its newest page, with either a temporary reply or only saved actions.
        mockUseNetwork.mockReturnValue({isOffline: false});
        if (isStreaming) {
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: {...mockReportActions[1], reportActionID: 'streaming-reply', created: '2023-01-04'},
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });
        }

        // When the list selects the events that should keep the newest message in view.
        renderReportActionsList();

        // Then the temporary reply follows on insertion. Saved messages use the app's own new-message policy.
        expect(getCapturedListProps()?.maintainScrollAtEnd).toEqual({on: {dataAppend: isStreaming, dataChange: false, itemLayout: true, footerLayout: true}});
    });

    it('keeps the native scroll-view throttle supplied by LegendList', () => {
        // Given a report list using the action-sheet-aware native scroller.
        mockUseNetwork.mockReturnValue({isOffline: false});
        const platform = jest.replaceProperty(Platform, 'OS', 'android');
        try {
            renderReportActionsList();
            const listProps = getCapturedListProps();

            // When LegendList requests native scroll events on every frame.
            const scrollView = listProps?.renderScrollComponent?.({scrollEventThrottle: 0});

            // Then the wrapper preserves them while LegendList separately throttles the app callback.
            expect(scrollView?.props.scrollEventThrottle).toBe(0);
            expect(listProps?.scrollEventThrottle).toBe(16);
        } finally {
            platform.restore();
        }
    });

    it.each([800, 1000])('preserves the distance above the newest message across successive viewport layouts at %i pixels', async (height) => {
        // Given a reader 600 pixels from the end before the viewport grows.
        mockShouldUseWebViewportAnchor = true;
        mockUseNetwork.mockReturnValue({isOffline: false});
        const originalState = mockLegendGetState();
        const scrollOffsetRef = {current: 600};
        const contextValue = {
            scrollOffsetRef,
            scrollMetricsSV: makeMutable(INITIAL_SCROLL_METRICS),
            syncScrollSharedValues: () => {},
            collapsedHeaderHeightSV: makeMutable(0),
            getScrollOffset: () => scrollOffsetRef.current,
            getListRef: () => null,
            registerListRef: jest.fn(),
        };
        render(
            // The shared context intentionally combines stable refs with their accessors.
            // eslint-disable-next-line rulesdir/context-provider-split-values
            <ActionListContext.Provider value={contextValue}>
                <ReportActionsList reportID={mockReport.reportID} />
            </ActionListContext.Provider>,
        );
        await waitForBatchedUpdatesWithAct();
        mockLegendScrollToEnd.mockClear();
        const frames: FrameRequestCallback[] = [];
        const requestFrame = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
        try {
            act(() => {
                const listProps = getCapturedListProps();
                listProps?.onUserScroll?.();
                listProps?.onScroll?.({
                    nativeEvent: {
                        contentOffset: {x: 0, y: 900},
                        contentSize: {height: 2000, width: 300},
                        layoutMeasurement: {height: 500, width: 300},
                    },
                });
            });

            // When successive layouts resize the viewport without new content or scroll events.
            for (const viewportHeight of [height, height + 50]) {
                mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scrollLength: viewportHeight, scroll: 900});
                act(() => getCapturedListProps()?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: viewportHeight}}})));

                // Native can report the new viewport with the old offset before it acknowledges the correction.
                act(() =>
                    getCapturedListProps()?.onScroll?.({
                        nativeEvent: {
                            contentOffset: {x: 0, y: 900},
                            contentSize: {height: 2000, width: 300},
                            layoutMeasurement: {height: viewportHeight, width: 300},
                        },
                    }),
                );
                // Then both layouts preserve the reader's bottom row before any native scroll event acknowledges the correction.
                expect(mockLegendScrollToOffset).toHaveBeenLastCalledWith({offset: 1400 - viewportHeight, animated: false});
                expect(scrollOffsetRef.current).toBe(600);
                expect(frames).toHaveLength(0);
            }
            expect(mockLegendScrollToEnd).not.toHaveBeenCalled();
        } finally {
            requestFrame.mockRestore();
            mockLegendGetState.mockReturnValue(originalState);
        }
    });

    it.each([0, 150])('keeps the reader %i pixels above the newest action when the keyboard shrinks the viewport', async (distanceFromEnd) => {
        // Given the reader is at or near the end before the keyboard opens.
        mockShouldUseWebViewportAnchor = true;
        mockUseNetwork.mockReturnValue({isOffline: false});
        const originalState = mockLegendGetState();
        renderReportActionsList();
        await waitForBatchedUpdatesWithAct();
        mockLegendScrollToEnd.mockClear();
        try {
            const offset = 500 - distanceFromEnd;
            const listProps = getCapturedListProps();
            act(() => {
                listProps?.onUserScroll?.();
                listProps?.onScroll?.({
                    nativeEvent: {
                        contentOffset: {x: 0, y: offset},
                        contentSize: {height: 1000, width: 300},
                        layoutMeasurement: {height: 500, width: 300},
                    },
                });
            });

            // When the keyboard reduces the viewport by 300 pixels.
            mockLegendGetState.mockReturnValue({...originalState, contentLength: 1000, scrollLength: 200, scroll: offset});
            act(() => listProps?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}})));

            // Then the same message stays above the composer even inside the new-message follow distance.
            expect(mockLegendScrollToOffset).toHaveBeenCalledWith({offset: offset + 300, animated: false});
            expect(mockLegendScrollToEnd).not.toHaveBeenCalled();
        } finally {
            mockLegendGetState.mockReturnValue(originalState);
        }
    });

    it('moves the preserved bottom with rows measured above it before the viewport resizes', async () => {
        // Given a reader 600 pixels above the end, with the last visible row 1300 pixels into the list.
        mockShouldUseWebViewportAnchor = true;
        mockUseNetwork.mockReturnValue({isOffline: false});
        const originalState = mockLegendGetState();
        renderReportActionsList();
        await waitForBatchedUpdatesWithAct();
        try {
            mockLegendPositionByKey.mockReturnValue(1300);
            mockLegendGetState.mockReturnValue({...originalState, end: 1, contentLength: 2000, scrollLength: 500, scroll: 900});
            const listProps = getCapturedListProps();
            act(() => {
                listProps?.onUserScroll?.();
                listProps?.onScroll?.(createListScrollEvent({offset: 900, contentHeight: 2000, viewportHeight: 500}));
            });

            // When the rows above it are measured 820 pixels taller and the keyboard shrinks the viewport before any
            // scroll event reports the offset LegendList moved to keep that row in place.
            mockLegendPositionByKey.mockReturnValue(2120);
            mockLegendGetState.mockReturnValue({...originalState, end: 1, contentLength: 2820, scrollLength: 200, scroll: 1720});
            act(() => listProps?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}})));

            // Then the same row stays at the bottom edge instead of the list jumping 820 pixels up.
            expect(mockLegendScrollToOffset).toHaveBeenLastCalledWith({offset: 1400 + 820 - 200, animated: false});
        } finally {
            mockLegendPositionByKey.mockReturnValue(1500);
            mockLegendGetState.mockReturnValue(originalState);
        }
    });

    it('replays the newest scroll event when native never reports a viewport correction', async () => {
        // Given the keyboard shrinks the viewport and the list asks native to keep the reader's bottom row in place.
        mockShouldUseWebViewportAnchor = true;
        mockUseNetwork.mockReturnValue({isOffline: false});
        const originalState = mockLegendGetState();
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        const defaultScrollState = mockUseReportActionsScrollBehavior(createMock<Parameters<typeof useReportActionsScrollBehavior>[0]>({}));
        const trackVerticalScrolling = jest.fn<void, Parameters<ReturnType<typeof useReportActionsScrollBehavior>['trackVerticalScrolling']>>();
        mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, trackVerticalScrolling});
        renderReportActionsList();
        await waitForBatchedUpdatesWithAct();
        jest.useFakeTimers();
        try {
            const listProps = getCapturedListProps();
            act(() => {
                listProps?.onUserScroll?.();
                listProps?.onScroll?.(createListScrollEvent({offset: 900, contentHeight: 2000, viewportHeight: 500}));
            });
            mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scrollLength: 200, scroll: 900});
            act(() => listProps?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}})));
            expect(mockLegendScrollToOffset).toHaveBeenLastCalledWith({offset: 1200, animated: false});
            trackVerticalScrolling.mockClear();

            // When another programmatic scroll supersedes the correction, so native reports the end instead.
            const endScrollEvent = createListScrollEvent({offset: 1800, contentHeight: 2000, viewportHeight: 200});
            act(() => listProps?.onScroll?.(endScrollEvent));
            // The list keeps a copy of a deferred event, because React Native reuses the original once its handler returns.
            const isEndScrollTracked = () => trackVerticalScrolling.mock.calls.some(([event]) => event?.nativeEvent.contentOffset.y === endScrollEvent.nativeEvent.contentOffset.y);
            expect(isEndScrollTracked()).toBe(false);
            act(() => {
                jest.advanceTimersByTime(200);
            });

            // Then that event is processed once the list stops waiting for the correction, and the next resize keeps the
            // end in view instead of restoring the superseded position.
            expect(isEndScrollTracked()).toBe(true);
            mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scrollLength: 500, scroll: 1800});
            act(() => listProps?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 500}}})));
            expect(mockLegendScrollToOffset).toHaveBeenLastCalledWith({offset: 1500, animated: false});
        } finally {
            jest.useRealTimers();
            mockLegendGetState.mockReturnValue(originalState);
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it('stops waiting for a viewport correction when the list remounts', async () => {
        // Given the keyboard resized the viewport and the list waits for native to report the correction.
        mockShouldUseWebViewportAnchor = true;
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        const originalState = mockLegendGetState();
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        const defaultScrollState = mockUseReportActionsScrollBehavior(createMock<Parameters<typeof useReportActionsScrollBehavior>[0]>({}));
        const trackLinkedMessageScroll = jest.fn<void, Parameters<ReturnType<typeof useReportActionsScrollBehavior>['trackLinkedMessageScroll']>>();
        mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, trackLinkedMessageScroll});
        try {
            const view = renderReportActionsList();
            await waitForBatchedUpdatesWithAct();
            const listProps = getCapturedListProps();
            act(() => {
                listProps?.onUserScroll?.();
                listProps?.onScroll?.(createListScrollEvent({offset: 900, contentHeight: 2000, viewportHeight: 500}));
            });
            mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scrollLength: 200, scroll: 900});
            act(() => listProps?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}})));
            expect(mockLegendScrollToOffset).toHaveBeenLastCalledWith({offset: 1200, animated: false});

            // When the hydrated report remounts the list before native reports that correction.
            mockHasOnceLoadedReportActions = true;
            mockShouldCallLegendListOnLoad = false;
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );
            await waitForBatchedUpdatesWithAct();
            expect(mockLegendListUnmount).toHaveBeenCalledTimes(1);
            const newListScrollEvent = createListScrollEvent({offset: 300, contentHeight: 2000, viewportHeight: 500});
            act(() => getCapturedListProps()?.onScroll?.(newListScrollEvent));

            // Then the new list's scroll events reach linked-message positioning during its initial layout instead of
            // waiting for the correction of the list it replaced.
            expect(trackLinkedMessageScroll).toHaveBeenCalledWith(newListScrollEvent);
        } finally {
            mockLegendGetState.mockReturnValue(originalState);
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it('records native chat scrolling on the frame-drop timeline', async () => {
        // Given a chat in a session sampled for frame drops.
        mockUseNetwork.mockReturnValue({isOffline: false});
        const view = renderReportActionsList();
        await waitForBatchedUpdatesWithAct();
        setRecording(true);
        try {
            // When the reader scrolls the chronological list.
            act(() => getCapturedListProps()?.onScroll?.(createListScrollEvent({offset: 100, contentHeight: 2000, viewportHeight: 500})));

            // Then frame drops during that gesture can be attributed to scrolling.
            expect(getTimeline().interactions).toContainEqual(expect.objectContaining({label: CONST.TELEMETRY.FRAME_DROPS.INTERACTION_SCROLL}));
        } finally {
            view.unmount();
            setRecording(false);
            clearFrameDropTimeline();
        }
    });

    it('keeps the header scroll direction and edge distances in sync with the report list', async () => {
        // Given the landscape header and unread tracking share scroll events from a chronological chat.
        mockUseNetwork.mockReturnValue({isOffline: false});
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        mockUseReportActionsScrollBehavior.mockImplementation(jest.requireActual<{default: typeof useReportActionsScrollBehavior}>('@hooks/useReportActionsScrollBehavior').default);
        const scrollOffsetRef = {current: 0};
        const syncScrollSharedValues = jest.fn();
        const contextValue = {
            scrollOffsetRef,
            syncScrollSharedValues,
            scrollMetricsSV: makeMutable(INITIAL_SCROLL_METRICS),
            collapsedHeaderHeightSV: makeMutable(0),
            getScrollOffset: () => scrollOffsetRef.current,
            getListRef: () => null,
            registerListRef: jest.fn(),
        };
        let view: ReturnType<typeof render> | undefined;
        try {
            view = render(
                // The report and its header read the same action-list context.
                // eslint-disable-next-line rulesdir/context-provider-split-values
                <ActionListContext.Provider value={contextValue}>
                    <NavigationContainer>
                        <ReportActionsList reportID={mockReport.reportID} />
                    </NavigationContainer>
                </ActionListContext.Provider>,
            );
            await waitForBatchedUpdatesWithAct();
            // When the reader reaches the newest message, then scrolls 300 pixels toward older messages.
            for (const offset of [3500, 3200]) {
                act(() => getCapturedListProps()?.onScroll?.(createListScrollEvent({offset, contentHeight: 4000, viewportHeight: 500})));

                // Then the header tracks direction from the native offset and unread tracking measures from the newest end.
                expect(syncScrollSharedValues).toHaveBeenLastCalledWith({offset: -offset, distanceToOldestEnd: offset, distanceToNewestEnd: 3500 - offset, viewportHeight: 500});
                expect(scrollOffsetRef.current).toBe(3500 - offset);
            }
        } finally {
            view?.unmount();
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it('tracks web scroll events whose integer viewport height rounds a fractional layout height', async () => {
        // Given web measures the list at a fractional height, while its scroll events report the integer clientHeight.
        mockUseNetwork.mockReturnValue({isOffline: false});
        const platform = jest.replaceProperty(Platform, 'OS', 'web');
        const originalState = mockLegendGetState();
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        const defaultScrollState = mockUseReportActionsScrollBehavior(createMock<Parameters<typeof useReportActionsScrollBehavior>[0]>({}));
        const trackVerticalScrolling = jest.fn<void, Parameters<ReturnType<typeof useReportActionsScrollBehavior>['trackVerticalScrolling']>>();
        mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, trackVerticalScrolling});
        mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scrollLength: 500.4, scroll: 1499.6});
        try {
            renderReportActionsList();
            await waitForBatchedUpdatesWithAct();
            trackVerticalScrolling.mockClear();

            // When the reader scrolls up with the mouse wheel.
            act(() => getCapturedListProps()?.onScroll?.(createListScrollEvent({offset: 1000, contentHeight: 2000, viewportHeight: 500})));

            // Then the scroll position still reaches the "Latest messages" and pagination tracking.
            expect(trackVerticalScrolling).toHaveBeenCalledWith(expect.objectContaining({nativeEvent: expect.objectContaining({contentOffset: {x: 0, y: 1000}})}));
        } finally {
            platform.restore();
            mockLegendGetState.mockReturnValue(originalState);
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it('keeps linked positioning active through automatic scroll metrics until the reader drags', () => {
        // Given a measured linked target can cause automatic scroll compensation before its preview settles.
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderReportActionsList();
        const scrollHookResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as ReturnType<typeof useReportActionsScrollBehavior>;
        const stopLinkedPositioning = scrollHookResult.stopLinkedMessagePositioning;
        const listProps = getCapturedListProps();

        // When layout compensation moves the list without a user gesture.
        act(() => {
            for (const offset of [200, 100]) {
                listProps?.onScroll?.({
                    nativeEvent: {
                        contentOffset: {x: 0, y: offset},
                        contentSize: {height: 2000, width: 300},
                        layoutMeasurement: {height: 100, width: 300},
                    },
                });
            }
        });

        // Then later preview measurements can still correct the target, until the reader takes over.
        expect(stopLinkedPositioning).not.toHaveBeenCalled();
        act(() => listProps?.onUserScroll?.());
        expect(stopLinkedPositioning).toHaveBeenCalledTimes(1);
    });

    it('does not duplicate the composer spacing inside the chronological list', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderReportActionsList();

        expect(StyleSheet.flatten(getCapturedListProps()?.contentContainerStyle)?.paddingBottom).toBe(0);
    });

    it('invalidates a recycled row when the unread marker changes on a wide layout', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: '2', unreadMarkerReportActionIndex: 0});
        renderReportActionsList();

        expect(getCapturedListProps()?.extraData).toEqual(expect.arrayContaining(['2']));
        const markerAction = getCapturedVisibleActions()?.find((action) => action.reportActionID === '2');
        if (!markerAction) {
            throw new Error('Expected unread marker action fixture');
        }
        expect(getRenderedReportActionsListItemProps(markerAction, 1).shouldDisplayNewMarker).toBe(true);
    });

    it('updates the previous newest row and the reply divider when a reply arrives below them', async () => {
        // Given a thread whose only action is its created action, so that row is the newest one and has no reply divider
        mockUseNetwork.mockReturnValue({isOffline: false});
        const [createdAction, reply] = mockReportActions;
        if (!createdAction || !reply) {
            throw new Error('Expected created and reply fixtures');
        }
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [createdAction]});
        const view = renderReportActionsList();
        const createdRow = mountRow(createdAction, 0);
        expect(getMountedRowProps(createdRow)).toMatchObject({isNewest: true, shouldDisplayReplyDivider: false});

        // When the first reply arrives below it. Appending keeps the created row's item and index, so LegendList renders
        // that row again only if extraData changes.
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [reply, createdAction]});
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the mounted created row knows it is no longer the newest and shows the divider above the replies
        expect(getCapturedVisibleActions()?.map((action) => action.reportActionID)).toEqual([createdAction.reportActionID, reply.reportActionID]);
        expect(getMountedRowProps(createdRow)).toMatchObject({isNewest: false, shouldDisplayReplyDivider: true});
    });

    it('follows the end after a jump to the newest messages until the newest page has landed', () => {
        // Given an offline chat at an old page. Offline no skeleton covers the list, so the jump shows the end of what is cached.
        jest.mocked(usePrevious).mockImplementation(jest.requireActual<{default: typeof usePrevious}>('@hooks/usePrevious').default);
        mockUseNetwork.mockReturnValue({isOffline: true});
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [mockReportActions[1]], hasNewerActions: true});
        const view = renderReportActionsList();
        const rerender = () =>
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );
        expect(getCapturedListProps()?.maintainScrollAtEnd).toBe(false);

        // When the reader jumps to the newest messages
        act(() => mockUseReportActionsScrollBehavior.mock.lastCall?.[0].jumpToNewestActions());

        // Then the list follows any new messages, because the reader asked for the newest ones and not for the end of the old page
        expect(getCapturedListProps()?.maintainScrollAtEnd).toMatchObject({on: {dataChange: true}});

        // When the newest page lands, which is the same update that reports there are no newer messages left
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions, hasNewerActions: false});
        const renderCount = mockLegendList.mock.calls.length;
        rerender();

        // Then the first render with that page still follows it, because LegendList decides there whether the newest messages come into view
        expect(mockLegendList.mock.calls.at(renderCount)?.at(0)).toMatchObject({maintainScrollAtEnd: {on: {dataChange: true}}});

        // When the chat updates again with nothing newer left to load
        rerender();

        // Then the usual new-message rules apply again
        expect(getCapturedListProps()?.maintainScrollAtEnd).toMatchObject({on: {dataChange: false}});
        jest.mocked(usePrevious).mockReset();
    });

    it('does not follow the end of a page that still has newer actions to load', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasNewerActions: true,
        });
        renderReportActionsList();

        expect(getCapturedListProps()?.maintainScrollAtEnd).toBe(false);
        expect(getCapturedListProps()?.maintainVisibleContentPosition).toEqual({data: true, size: true, anchor: 'end'});
    });

    it('remounts the list when the initial report actions finish hydrating', async () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        const view = renderReportActionsList();

        expect(mockLegendListMount).toHaveBeenCalledTimes(1);
        expect(mockLegendListUnmount).not.toHaveBeenCalled();

        mockHasOnceLoadedReportActions = true;
        // The mocked Onyx hook does not own state, so changing its return value cannot schedule the
        // rerender that the real Onyx subscription causes. Change a prop to trigger that render.
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(mockLegendListMount).toHaveBeenCalledTimes(2);
        expect(mockLegendListUnmount).toHaveBeenCalledTimes(1);
        expect(getCapturedListProps()?.initialScrollAtEnd).toBe(true);
    });

    it('keeps the initial viewport covered until the hydrated LegendList finishes rendering it', async () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseIsFocused.mockReturnValue(true);
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        mockShouldCallLegendListOnLoad = false;
        const view = renderReportActionsList();

        expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();

        act(() => {
            getCapturedListProps()?.onReady?.();
        });
        expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
        expect(mockMarkOpenReportEnd).not.toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});

        mockHasOnceLoadedReportActions = true;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();

        act(() => {
            getCapturedListProps()?.onReady?.();
        });
        expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
        expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});
    });

    it('resumes initial scroll tracking after layout and scrolling are ready', () => {
        // Given a report with its action list ready to mount.
        mockShouldCallLegendListOnLoad = false;
        renderReportActionsList();
        const scrollHookResult = mockUseReportActionsScrollBehavior.mock.results.at(-1)?.value as {onLoad?: jest.Mock} | undefined;
        const onLoad = scrollHookResult?.onLoad;
        expect(onLoad).not.toHaveBeenCalled();

        // When LegendList reports that layout and initial scrolling are complete.
        act(() => getCapturedListProps()?.onReady?.());

        // Then the scroll hook receives that event to finish initial positioning.
        expect(onLoad).toHaveBeenCalledTimes(1);
    });

    it('covers a previously hydrated report until LegendList finishes its initial layout', () => {
        // Given a report that was already loaded before this list mounted
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockShouldCallLegendListOnLoad = false;

        // When the user opens the report again
        renderReportActionsList();

        // Then the cover hides LegendList's empty initial viewport until its actions are ready
        expect(getCapturedVisibleActions()).toHaveLength(mockReportActions.length);
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();

        act(() => getCapturedListProps()?.onLoad?.());
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();

        act(() => getCapturedListProps()?.onReady?.());
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('keeps a chat opened at a linked message covered until its rows have settled', () => {
        // Given a loaded chat opened at a linked message whose row resized as LegendList became ready.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseIsFocused.mockReturnValue(true);
        mockShouldCallLegendListOnLoad = false;
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        const defaultScrollState = mockUseReportActionsScrollBehavior(createMock<Parameters<typeof useReportActionsScrollBehavior>[0]>({}));
        mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, isLinkedActionSettling: true});
        try {
            const view = renderReportActionsList();

            // When LegendList reports the list as ready while that resize is still being laid out.
            act(() => getCapturedListProps()?.onReady?.());

            // Then the cover stays, so the reader does not see the linked message move, and the open is not timed as done.
            expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
            expect(mockMarkOpenReportEnd).not.toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});

            // When the rows have settled.
            mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, isLinkedActionSettling: false});
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );

            // Then the chat is shown.
            expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});
        } finally {
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it('covers cached offline messages until the list is positioned without waiting for OpenReport', () => {
        // Given cached messages and an initial request that cannot finish while offline.
        mockUseNetwork.mockReturnValue({isOffline: true});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        mockShouldCallLegendListOnLoad = false;

        // When the report opens before LegendList finishes positioning its cached messages.
        renderReportActionsList();

        // Then the skeleton hides the unfinished viewport until the list is ready, regardless of the queued request.
        expect(getCapturedVisibleActions()).toHaveLength(mockReportActions.length);
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        act(() => getCapturedListProps()?.onLoad?.());
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        act(() => getCapturedListProps()?.onReady?.());
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('preserves the visible offline list while reconnecting and loading its first server page', async () => {
        // Given cached messages have already been positioned while their OpenReport cannot finish offline.
        mockUseNetwork.mockReturnValue({isOffline: true});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        let isAppLoadPending = true;
        mockUseOnyx.mockImplementation((key, options) => {
            if (key === ONYXKEYS.PERSISTED_REQUESTS || key === ONYXKEYS.PERSISTED_ONGOING_REQUESTS) {
                return [isAppLoadPending, {status: 'loaded'}];
            }
            return getMockOnyxValue(key, options);
        });
        const view = render(<ChatReportActions report={mockReport} />);
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();

        // When connectivity returns, both the queued request and its eventual response must preserve that viewport.
        mockShouldCallLegendListOnLoad = false;
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseIsReportLoadPending.mockReturnValue(true);
        view.rerender(<ChatReportActions report={mockReport} />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
        expect(mockLegendListUnmount).not.toHaveBeenCalled();

        mockHasOnceLoadedReportActions = true;
        mockIsLoadingInitialReportActions = false;
        mockUseIsReportLoadPending.mockReturnValue(false);
        isAppLoadPending = false;
        view.rerender(<ChatReportActions report={mockReport} />);
        await waitForBatchedUpdatesWithAct();

        // Then no replacement list resets the reader's scroll position or flashes another loading cover.
        expect(mockLegendListMount).toHaveBeenCalledTimes(1);
        expect(mockLegendListUnmount).not.toHaveBeenCalled();
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('keeps the positioned list mounted when sending a message clears the linked action', async () => {
        // Given a linked message has finished its initial positioning.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID: '2'}});
        const view = renderReportActionsList();
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();

        // When the live-tail jump clears the link, a new mount would have to position again.
        mockShouldCallLegendListOnLoad = false;
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID: ''}});
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the existing list stays visible without another initial skeleton.
        expect(mockLegendListMount).toHaveBeenCalledTimes(1);
        expect(mockLegendListUnmount).not.toHaveBeenCalled();
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('renders the skeleton below a linked action inside its row while newer rows are measured', () => {
        // Given a chat opened at a linked action while LegendList still hides the newer rows below it.
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID: '2'}});
        const originalImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
        const defaultScrollState = mockUseReportActionsScrollBehavior(createMock<Parameters<typeof useReportActionsScrollBehavior>[0]>({}));
        mockUseReportActionsScrollBehavior.mockReturnValue({...defaultScrollState, shouldShowSkeletonBelowLinkedAction: true, hideSkeletonBelowLinkedAction: jest.fn()});
        const renderCell = (item: OnyxTypes.ReportAction, index: number) => {
            const cell = getCapturedListProps()?.renderItem?.({item, index});
            if (!React.isValidElement(cell)) {
                throw new Error('Expected renderItem to return an element');
            }
            render(cell);
        };
        try {
            renderReportActionsList();
            const [createdAction, linkedAction] = mockReportActions;
            if (!createdAction || !linkedAction) {
                throw new Error('Expected two report actions');
            }

            // When LegendList renders the linked row.
            renderCell(linkedAction, 1);

            // Then the row carries the skeleton, so newer rows added after it cannot push the skeleton away.
            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();

            // When LegendList renders the row above it.
            renderCell(createdAction, 0);

            // Then that row has no skeleton, because only the linked row borders the area where the newer rows appear.
            expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
        } finally {
            mockUseReportActionsScrollBehavior.mockImplementation(originalImplementation);
        }
    });

    it.each(['2', 'another-action'])('positions a newly opened link after the previous link was cleared: %s', async (reportActionID) => {
        // Given a positioned linked list is kept mounted when returning to its latest messages.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID: '2'}});
        const view = renderReportActionsList();
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID: ''}});
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockLegendListMount).toHaveBeenCalledTimes(1);

        // When the reader opens a link, even if it targets the same action again.
        mockShouldCallLegendListOnLoad = false;
        mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportActionID}});
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then fresh positioning is covered until the new list is ready.
        expect(mockLegendListMount).toHaveBeenCalledTimes(2);
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        act(() => getCapturedListProps()?.onReady?.());
        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('releases the initial viewport cover after a terminal OpenReport failure', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = false;
        mockShouldCallLegendListOnLoad = false;
        renderReportActionsList();

        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();

        act(() => {
            getCapturedListProps()?.onReady?.();
        });

        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('keeps the initial viewport covered while OpenReport is queued despite stale stored loading state', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = false;
        mockUseIsReportLoadPending.mockReturnValue(true);
        mockShouldCallLegendListOnLoad = false;
        const view = renderReportActionsList();

        act(() => {
            getCapturedListProps()?.onReady?.();
        });
        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();

        mockUseIsReportLoadPending.mockReturnValue(false);
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );

        expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
    });

    it('keeps the initial actions visible until the hydrated page is complete', async () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        const groupingSpy = jest.spyOn(ReportActionsUtils, 'isConsecutiveActionMadeByPreviousActor');
        const view = renderReportActionsList();

        expect(getCapturedVisibleActions()).toHaveLength(mockReportActions.length);

        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: [...mockReportActions, olderMockReportAction],
        });
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(getCapturedVisibleActions()).toHaveLength(mockReportActions.length);
        expect(getCapturedVisibleActions()?.some((action) => action.reportActionID === olderMockReportAction.reportActionID)).toBe(false);

        const snapshotActions = getCapturedVisibleActions();
        const oldestSnapshotAction = snapshotActions?.at(0);
        if (!oldestSnapshotAction || !snapshotActions) {
            throw new Error('Expected the initial action snapshot to remain visible');
        }
        getRenderedReportActionsListItemProps(oldestSnapshotAction);
        expect(groupingSpy).toHaveBeenLastCalledWith(snapshotActions.toReversed(), snapshotActions.length - 1, false);
        groupingSpy.mockRestore();

        mockHasOnceLoadedReportActions = true;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(getCapturedVisibleActions()).toHaveLength(mockReportActions.length + 1);
        expect(getCapturedVisibleActions()?.some((action) => action.reportActionID === olderMockReportAction.reportActionID)).toBe(true);
    });

    it.each([
        {isOffline: true, isLoadingInitialReportActions: true},
        {isOffline: false, isLoadingInitialReportActions: false},
    ])('keeps actions live after a first load cannot complete: %p', async ({isOffline, isLoadingInitialReportActions}) => {
        // Given cached actions with no successful OpenReport response
        mockUseNetwork.mockReturnValue({isOffline});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = isLoadingInitialReportActions;
        const view = renderReportActionsList();

        // When an optimistic action is added while offline or after a terminal load failure
        const existingAction = mockReportActions.at(1);
        if (!existingAction) {
            throw new Error('Expected a cached report action');
        }
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: [
                {
                    ...existingAction,
                    reportActionID: 'new-comment',
                    created: '2023-01-03',
                },
                ...mockReportActions,
            ],
        });
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the new action appears without waiting for hydration
        expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('new-comment');
    });

    it('keeps offline additions visible when reconnecting during the initial load', async () => {
        // Given a cached report whose initial request is still pending.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        const view = renderReportActionsList();
        const existingAction = mockReportActions.at(1);
        if (!existingAction) {
            throw new Error('Expected a cached report action');
        }
        const renderList = () =>
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );

        // When an action is added offline and the connection returns before hydration.
        mockUseNetwork.mockReturnValue({isOffline: true});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: [{...existingAction, reportActionID: 'offline-comment', created: '2023-01-03'}, ...mockReportActions],
        });
        renderList();
        await waitForBatchedUpdatesWithAct();
        expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('offline-comment');
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderList();
        await waitForBatchedUpdatesWithAct();

        // Then the list does not revert to the earlier cached snapshot.
        expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('offline-comment');
    });

    it('keeps a hydrated list mounted when its RAM-only loading entry briefly regresses', async () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        const view = renderReportActionsList();

        expect(mockLegendListMount).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();

        mockHasOnceLoadedReportActions = false;
        mockIsLoadingInitialReportActions = true;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(mockLegendListMount).toHaveBeenCalledTimes(1);
        expect(mockLegendListUnmount).not.toHaveBeenCalled();
        expect(screen.queryByTestId('ReportActionsSkeletonView')).toBeNull();
    });

    it('limits the render buffer and enables item recycling', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderReportActionsList();

        const listProps = getCapturedListProps();

        expect(listProps?.drawDistance).toBe(1500);
        expect(listProps?.recycleItems).toBe(true);
        expect(listProps?.experimental_hideItemsUntilMeasured).toBe(true);
    });

    it('allows a hovered report action menu to overflow its LegendList item container', () => {
        // Given a rendered list whose rows clip their content
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderReportActionsList();
        const hoveredAction = mockReportActions.at(1);
        if (!hoveredAction) {
            throw new Error('Expected report action fixture');
        }

        // When a row is hovered, it asks the list to let its menu overflow
        act(() => {
            mockAllowActionOverflow?.(hoveredAction);
        });

        // Then only the container at that action's current index stops clipping, so a recycled container can't be missed
        expect(mockAllowLegendListItemOverflow).toHaveBeenCalledTimes(1);
        expect(mockAllowLegendListItemOverflow).toHaveBeenCalledWith(expect.objectContaining({scrollToEnd: mockLegendScrollToEnd}), 1);
    });

    it('groups comments by layout characteristics for measurement estimates', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        renderReportActionsList();

        const getItemType = getCapturedListProps()?.getItemType;
        const comment = mockReportActions.at(1);
        if (!comment) {
            throw new Error('Expected comment report action fixture');
        }

        expect(getItemType?.(comment)).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-short`);
        expect(
            getItemType?.({
                ...comment,
                reportActionID: 'medium-comment',
                message: [{type: 'COMMENT', html: 'Medium comment', text: 'a'.repeat(320)}],
            }),
        ).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-medium`);
        expect(
            getItemType?.({
                ...comment,
                reportActionID: 'long-comment',
                message: [{type: 'COMMENT', html: 'Long comment', text: 'a'.repeat(1200)}],
            }),
        ).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-long`);
        expect(
            getItemType?.({
                ...comment,
                reportActionID: 'extra-long-comment',
                message: [{type: 'COMMENT', html: 'Extra long comment', text: 'a'.repeat(1201)}],
            }),
        ).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-extra-long`);
        expect(
            getItemType?.({
                ...comment,
                reportActionID: 'attachment',
                isAttachmentOnly: true,
            }),
        ).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-attachment`);
        expect(
            getItemType?.({
                ...comment,
                reportActionID: 'link-preview',
                linkMetadata: [{url: 'https://example.com'}],
            }),
        ).toBe(`${CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}-link-preview-short`);
    });

    it('loads older pages when LegendList reaches the start and deduplicates the scroll fallback', () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasOlderActions: true,
        });
        const view = renderReportActionsList();

        const listProps = getCapturedListProps();
        const createScrollEvent = (offset: number) => ({
            nativeEvent: {
                contentOffset: {x: 0, y: offset},
                contentSize: {height: 1000, width: 300},
                layoutMeasurement: {height: 500, width: 300},
            },
        });

        act(() => {
            listProps?.onStartReached?.();
        });
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(1);
        expect(listProps?.onStartReachedThreshold).toBe(0.75);

        act(() => {
            listProps?.onScroll?.(createScrollEvent(0));
        });
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(1);

        mockIsLoadingOlderReportActions = true;
        view.rerender(<ReportActionsList reportID={mockReport.reportID} />);
        mockIsLoadingOlderReportActions = false;
        view.rerender(<ReportActionsList reportID={mockReport.reportID} />);

        act(() => {
            getCapturedListProps()?.onScroll?.(createScrollEvent(0));
        });
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(1);

        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: [...mockReportActions, olderMockReportAction],
            hasOlderActions: true,
        });
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );

        act(() => {
            getCapturedListProps()?.onScroll?.(createScrollEvent(0));
        });
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(2);
    });

    it('loads the next newer page once the newer-messages skeleton below the newest message comes into view', () => {
        // Given a page with newer actions still to load and a screen-tall skeleton in the footer below its newest message.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasNewerActions: true,
        });
        const originalState = mockLegendGetState();
        mockLegendGetState.mockReturnValue({...originalState, contentLength: 2000, scroll: 0, distanceFromEnd: 1500});
        const view = renderReportActionsList();
        act(() => getCapturedListProps()?.onMetricsChange?.({headerSize: 0, footerSize: 600}));
        const createScrollEvent = (offset: number) => createListScrollEvent({offset, contentHeight: 2000, viewportHeight: 500});

        // When the reader is far from the newest message.
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(0)));

        // Then no newer page is requested yet.
        expect(mockLoadNewerChats).not.toHaveBeenCalled();

        // When the skeleton comes into view while the end of the footer is still beyond LegendList's onEndReachedThreshold.
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(700)));

        // Then the newer page loads right away, instead of only once the reader scrolls to the end of the skeleton.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When more scroll events arrive and LegendList also reports the end for the same page.
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(900)));
        act(() => getCapturedListProps()?.onEndReached?.());

        // Then the page is not requested twice.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When that page arrives and the reader keeps scrolling towards the skeleton below it.
        const newerMockReportAction: OnyxTypes.ReportAction = {...olderMockReportAction, reportActionID: '3', created: '2023-01-03'};
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: [newerMockReportAction, ...mockReportActions],
            hasNewerActions: true,
        });
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(700)));

        // Then the following page is requested too.
        expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('3');
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
        mockLegendGetState.mockReturnValue(originalState);
    });

    it('requests the next newer page when the cursor moves but the newest rendered message stays the same', () => {
        // Given the reader at the newest loaded message of a page that has newer actions, which LegendList reports as reached
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockNewestFetchedReportActionID = '2';
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions, hasNewerActions: true});
        const view = renderReportActionsList();
        act(() => getCapturedListProps()?.onEndReached?.());
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When the page arrives holding only actions the list hides, so the cursor moves, the newest rendered message stays
        // the same, and the reader does not scroll
        mockNewestFetchedReportActionID = '4';
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );

        // Then the following page is requested without the reader first scrolling away and back
        expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('1');
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);

        // When LegendList reports the end again for the same cursor
        act(() => getCapturedListProps()?.onEndReached?.());

        // Then the page is not requested twice
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('requests a newer page that was reached while another one was loading once that load ends', () => {
        // Given the reader reaching the end of the list while a newer page is still loading
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockNewestFetchedReportActionID = '2';
        mockIsLoadingNewerReportActions = true;
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions, hasNewerActions: true});
        const view = renderReportActionsList();
        act(() => getCapturedListProps()?.onEndReached?.());

        // Then no second request starts while the first one loads
        expect(mockLoadNewerChats).not.toHaveBeenCalled();

        // When that load ends and the reader is still at the end
        mockIsLoadingNewerReportActions = false;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );

        // Then the page is requested
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
    });

    it('requests the same older page again after it fails', () => {
        // Given an older page request that is still in flight, so scroll events near the start don't repeat it.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasOlderActions: true,
        });
        const view = renderReportActionsList();
        const createScrollEvent = (offset: number) => createListScrollEvent({offset, contentHeight: 1000, viewportHeight: 500});
        act(() => getCapturedListProps()?.onStartReached?.());
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(0)));
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(1);

        // When the request fails and the reader keeps scrolling near the start.
        mockHasLoadingOlderReportActionsError = true;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(0)));

        // Then the page is requested again, without the reader first scrolling away from the start.
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(2);
    });

    it('requests the same newer page again after it fails', () => {
        // Given a newer page request that is still in flight, so scroll events near the end don't repeat it.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasNewerActions: true,
        });
        const view = renderReportActionsList();
        act(() => getCapturedListProps()?.onMetricsChange?.({headerSize: 0, footerSize: 600}));
        const createScrollEvent = (offset: number) => createListScrollEvent({offset, contentHeight: 2000, viewportHeight: 500});
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(700)));
        act(() => getCapturedListProps()?.onEndReached?.());
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When the request fails and the reader keeps scrolling near the end.
        mockHasLoadingNewerReportActionsError = true;
        view.rerender(
            <ReportActionsList
                reportID={mockReport.reportID}
                onLayout={jest.fn()}
            />,
        );
        act(() => getCapturedListProps()?.onScroll?.(createScrollEvent(900)));

        // Then the page is requested again, without the reader first scrolling away from the end.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('does not load older pages from scroll events before the list is positioned', () => {
        // Given a list whose initial scroll has not landed yet, so it still reports an offset near the top.
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUsePaginatedReportActions.mockReturnValue({
            ...defaultPaginatedReportActionsResult,
            reportActions: mockReportActions,
            hasOlderActions: true,
        });
        mockShouldCallLegendListOnLoad = false;
        renderReportActionsList();
        const createScrollEvent = (offset: number) => ({
            nativeEvent: {
                contentOffset: {x: 0, y: offset},
                contentSize: {height: 1000, width: 300},
                layoutMeasurement: {height: 500, width: 300},
            },
        });

        // When a scroll event arrives before LegendList is ready.
        act(() => {
            getCapturedListProps()?.onScroll?.(createScrollEvent(0));
        });

        // Then no older page is requested, because it would be inserted above the target while the list positions it.
        expect(mockLoadOlderChats).not.toHaveBeenCalled();

        // When the list is ready and the reader is still near the top.
        act(() => getCapturedListProps()?.onReady?.());
        act(() => {
            getCapturedListProps()?.onScroll?.(createScrollEvent(0));
        });

        // Then the older page loads as usual.
        expect(mockLoadOlderChats).toHaveBeenCalledTimes(1);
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
        expect(mockLegendList).toHaveBeenCalled();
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

    describe('Support survey unread markers', () => {
        it.each([
            {command: 'pill', hasUnreadMarker: true, hasNewestPage: true},
            {command: 'pill', hasUnreadMarker: false, hasNewestPage: true},
            {command: 'pill', hasUnreadMarker: true, hasNewestPage: false},
            {command: 'pill', hasUnreadMarker: false, hasNewestPage: false},
            {command: 'End', hasUnreadMarker: true, hasNewestPage: true},
            {command: 'End', hasUnreadMarker: true, hasNewestPage: false},
        ])('handles $command with a hidden newest survey (latest page loaded: $hasNewestPage, unread marker: $hasUnreadMarker)', ({command, hasUnreadMarker, hasNewestPage}) => {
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
            const jumpToNewestMessages = jest.fn();
            const scrollManagerSpy = jest.spyOn(ReportScrollManager, 'default').mockReturnValue(createMock<ReturnType<typeof ReportScrollManager.default>>({scrollToBottom, scrollToIndex}));
            const trackingSpy = jest.spyOn(ReportUnreadMessageScrollTracking, 'default').mockReturnValue(
                createMock<ReturnType<typeof ReportUnreadMessageScrollTracking.default>>({
                    isFloatingMessageCounterVisible: false,
                    setIsFloatingMessageCounterVisible: jest.fn(),
                    isActionBadgeAboveViewport: false,
                    setIsActionBadgeAboveViewport: jest.fn(),
                    trackVerticalScrolling: jest.fn(),
                    onViewableItemsChanged: jest.fn(),
                    updatePillVisibility: jest.fn(),
                }),
            );
            const liveTailSpy = jest.spyOn(ReportActionsNewActionLiveTail, 'default').mockReturnValue(
                createMock<ReturnType<typeof ReportActionsNewActionLiveTail.default>>({
                    isScrollToBottomEnabled: false,
                    completeScrollToBottom: jest.fn(),
                    jumpToNewestMessages,
                }),
            );
            const defaultScrollImplementation = mockUseReportActionsScrollBehavior.getMockImplementation();
            mockUseReportActionsScrollBehavior.mockImplementation(jest.requireActual<{default: typeof useReportActionsScrollBehavior}>('@hooks/useReportActionsScrollBehavior').default);

            const platform = jest.replaceProperty(Platform, 'OS', 'web');
            mockUseIsFocused.mockReturnValue(true);
            mockLegendGetScrollableNode.mockReturnValue(document.createElement('div'));
            let view: ReturnType<typeof renderReportActionsList> | undefined;
            try {
                // When the reader presses End or clicks the message counter.
                view = renderReportActionsList();
                act(() => {
                    if (command === 'End') {
                        document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'End', bubbles: true, cancelable: true}));
                    } else {
                        jest.mocked(ReportActionsListFloatingMessageCounter).mock.lastCall?.[0].onClick?.();
                    }
                });

                // Then only a loaded latest page is marked read; a cached survey alone cannot prove freshness
                expect(getCapturedVisibleActions()).not.toContain(survey);
                expect(markNewestActionAsRead).toHaveBeenCalledTimes(hasNewestPage ? 1 : 0);
                const shouldJumpToUnread = command === 'pill' && hasUnreadMarker;
                expect(scrollToIndex).toHaveBeenCalledTimes(shouldJumpToUnread ? 1 : 0);
                expect(jumpToNewestMessages).toHaveBeenCalledTimes(!hasNewestPage && !shouldJumpToUnread ? 1 : 0);
                if (shouldJumpToUnread) {
                    expect(scrollToIndex).toHaveBeenCalledWith(0, {viewPosition: 0, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
                } else if (hasNewestPage) {
                    expect(scrollToBottom).toHaveBeenCalled();
                }
            } finally {
                // Unmount first, so deferred list updates cannot render with the restored hooks.
                view?.unmount();
                platform.restore();
                mockLegendGetScrollableNode.mockImplementation(() => ({scrollTop: 0}));
                scrollManagerSpy.mockRestore();
                trackingSpy.mockRestore();
                liveTailSpy.mockRestore();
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
                const visibleActions = getCapturedVisibleActions();
                expect(visibleActions).not.toContain(survey);
                expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionID).toBe(offlineReply.reportActionID);
                expect(mockUseReportActionsScrollBehavior.mock.lastCall?.[0].unreadMarkerReportActionIndex).toBe(visibleActions?.indexOf(offlineReply));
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
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);
            expect(getCapturedSystemActionIDs()).toEqual(['chat-boundary', 'system-older']);
            expect(getRenderedReportActionsListItemProps(getSystemAction(2), 1)).toMatchObject({displayAsGroup: false});
            // Editing uses the displayed row order after the hidden update, not canonical indices.
            expect(jest.mocked(useScrollToEditingReportAction).mock.calls.at(-1)?.at(0)?.visibleReportActions).toBe(getCapturedVisibleActions());

            // Then the count matches the rows the renderer can show, and expansion preserves normal headers
            expect(summary?.props).toMatchObject({count: isWaitingOnBankAccount ? 2 : 3, earliestReportAction: getSystemAction(1)});
            act(() => summary?.props.onPress());
            expect(getCapturedVisibleActions()?.map((action) => action.reportActionID)).toEqual(
                isWaitingOnBankAccount ? ['created', 'chat-boundary', 'system-older', 'system-newer'] : ['created', 'chat-boundary', 'system-older', 'expense-payment', 'system-newer'],
            );
            expect(getRenderedReportActionsListItemProps(getSystemAction(0), isWaitingOnBankAccount ? 3 : 4)).toMatchObject({displayAsGroup: true});
            expect(findRenderedElement(getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2}), CollapsedSystemMessages)).toBeUndefined();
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
            expect(getCapturedVisibleActions()?.map((action) => action.reportActionID)).toEqual(['created', 'system-newer']);
            const item = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 1});
            expect(findRenderedElement(item, CollapsedSystemMessages)).toBeUndefined();
            expect(getRenderedReportActionsListItemProps(getSystemAction(0), 1)).toMatchObject({displayAsGroup: false});
            expect(findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(item, ReportActionsListItemRenderer)?.props.isFirstVisibleReportAction).toBe(true);
        });

        it('keeps the sender header after a collapsed system-message run', () => {
            // Given the same sender posts a chat message after a run of system updates.
            const newerMessage = {...getSystemAction(2), reportActionID: 'chat-after-summary', created: '2023-01-01 00:04:00.000'};
            mockReport.type = CONST.REPORT.TYPE.EXPENSE;
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [newerMessage, ...systemActions]});

            // When the run is displayed as one chronological summary row.
            renderReportActionsList();
            const summary = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2});

            // Then the following chat message keeps its own sender header.
            expect(findRenderedElement(summary, CollapsedSystemMessages)).toBeDefined();
            expect(getRenderedReportActionsListItemProps(newerMessage, 3)).toMatchObject({displayAsGroup: false});
        });

        it('counts an update that joins the newest collapsed run at the end', async () => {
            // Given an expense report whose newest rows collapse two updates by the same user into one summary
            const view = renderSystemActions(CONST.REPORT.TYPE.EXPENSE);
            const anchorAction = getSystemAction(1);
            const anchorRow = mountRow(anchorAction, getCapturedVisibleActions()?.indexOf(anchorAction) ?? -1);
            expect(getMountedRowProps(anchorRow).collapsedSystemMessageRun?.reportActionIDs).toEqual(['system-older', 'system-newer']);

            // When a third update by the same user arrives. It joins the run, so the list keeps the same rows and the
            // summary keeps its item and index.
            const newestUpdate = {...getSystemAction(0), reportActionID: 'system-newest', created: '2023-01-01 00:04:00.000'};
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: [newestUpdate, ...systemActions]});
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the mounted summary counts the new update too
            expect(getCapturedVisibleActions()?.at(anchorRow.index)).toBe(anchorAction);
            expect(getMountedRowProps(anchorRow).collapsedSystemMessageRun?.reportActionIDs).toEqual(['system-older', 'system-newer', 'system-newest']);
        });

        it('maps an unread run member to the collapsed summary row', () => {
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: 'system-newer', unreadMarkerReportActionIndex: 0});
            renderSystemActions(CONST.REPORT.TYPE.EXPENSE);

            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 2});
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)?.reportActionIDToDisplayIndex?.get('system-newer')).toBe(2);
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);
            expect(summary?.props.unreadMarkerReportActionID).toBe('system-newer');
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
            const collapsedAnchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 1});
            const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(collapsedAnchor, CollapsedSystemMessages);

            // Then the visible CREATED header owns NEW in both cases, without changing the collapsed scroll target
            expect(summary).toBeDefined();
            expect(summary?.props.unreadMarkerReportActionID).toBeUndefined();
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 1});
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)?.reportActionIDToDisplayIndex?.get('system-older')).toBe(1);
            const headerAction = getCapturedVisibleActions()?.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
            expect(headerAction).toBeDefined();
            if (!headerAction) {
                throw new Error('Expected expense pagination to preserve or synthesize a CREATED header');
            }
            const header = getCapturedListProps()?.renderItem?.({item: headerAction, index: 0});
            expect(findRenderedElement<React.ComponentProps<typeof ReportActionsListItemRenderer>>(header, ReportActionsListItemRenderer)?.props).toMatchObject({
                shouldHideThreadDividerLine: true,
                shouldUseThreadDividerLine: true,
            });
        });

        it('does not collapse passive actions in ordinary chat reports', () => {
            renderSystemActions(CONST.REPORT.TYPE.CHAT);

            expect(getCapturedSystemActionIDs()).toEqual(['chat-boundary', 'system-older', 'system-newer']);
        });

        it('mounts the off-screen oldest update and gives only that row a manual focus request in the chronological list', () => {
            // Given a chronological group whose collapsed anchor is its oldest member
            const scrollToIndex = mockLegendScrollToIndex;
            const frames: FrameRequestCallback[] = [];
            const frameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
            try {
                renderSystemActions(CONST.REPORT.TYPE.EXPENSE);
                const anchor = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2});
                const summary = findRenderedElement<React.ComponentProps<typeof CollapsedSystemMessages>>(anchor, CollapsedSystemMessages);
                expect(summary).toBeDefined();

                // When the user presses the summary
                act(() => summary?.props.onPress());

                // Then the oldest revealed message owns focus at its chronological data index
                const oldest = getCapturedListProps()?.renderItem?.({item: getSystemAction(1), index: 2});
                const newest = getCapturedListProps()?.renderItem?.({item: getSystemAction(0), index: 3});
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
                expect(scrollToIndex).toHaveBeenCalledWith({index: 2, animated: false, viewPosition: 0.5});
            } finally {
                frameSpy.mockRestore();
            }
        });

        it('keeps the unread target aligned with a synthetic draft in ordinary chats', () => {
            // Given an unread action followed by a newer synthetic draft.
            mockUseUnreadMarker.mockReturnValue({unreadMarkerReportActionID: 'system-older', unreadMarkerReportActionIndex: 1});
            mockUseConciergeDraft.mockReturnValue({
                draftReportAction: {...getSystemAction(2), reportActionID: 'draft-before-unread', created: '2023-01-01 00:04:00.000'},
                hasActiveDraft: true,
                isDraftPendingCompletion: true,
            });

            // When an ordinary chat uses the same list without system-message collapsing.
            renderSystemActions(CONST.REPORT.TYPE.CHAT);

            // Then the newer draft leaves the chronological unread index unchanged.
            expect(getCapturedVisibleActions()?.at(1)?.reportActionID).toBe('system-older');
            expect(getCapturedVisibleActions()?.at(-1)?.reportActionID).toBe('draft-before-unread');
            expect(mockUseReportActionsScrollBehavior.mock.calls.at(-1)?.at(0)).toMatchObject({unreadMarkerReportActionIndex: 1});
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

            // Then only the saved reply remains, and no retained reply is needed.
            expect(getCapturedVisibleActions()?.filter((action) => action.reportActionID === savedReply.reportActionID)).toHaveLength(1);
            expect(getCapturedVisibleActions()).not.toContain(survey);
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
            expect(getCapturedListProps()?.ListHeaderComponent).toBeDefined();

            // When the connection returns while OpenReport is still loading
            isOffline = false;
            view.rerender(renderList());

            // Then the skeleton keeps the space of the missing history, so removing it cannot move the messages being read
            expect(getCapturedListProps()?.ListHeaderComponent).toBeDefined();

            // When OpenReport finishes and stores pages that have older actions on the server
            isReportLoadPending = false;
            hasOlderActions = true;
            view.rerender(renderList());

            // Then the skeleton still holds the space until those older actions load
            expect(getCapturedListProps()?.ListHeaderComponent).toBeDefined();

            // When the oldest page has loaded
            hasOlderActions = false;
            view.rerender(renderList());

            // Then there is no missing history left to hold space for
            expect(getCapturedListProps()?.ListHeaderComponent).toBeUndefined();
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
            expect(getCapturedListProps()?.ListHeaderComponent).toBeUndefined();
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
        beforeEach(() => mockUseIsFocused.mockReturnValue(true));

        it('ends the warm span when the positioned content replaces its cover', () => {
            // Given cached messages whose initial list layout is still covered.
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockShouldCallLegendListOnLoad = false;
            renderReportActionsList();
            act(() => getCapturedListProps()?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 500}}})));
            expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
            expect(mockMarkOpenReportEnd).not.toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});

            // When LegendList finishes positioning and the cover is removed.
            act(() => getCapturedListProps()?.onReady?.());

            // Then telemetry records visible content once, rather than the earlier hidden layout.
            expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});
            act(() => getCapturedListProps()?.onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 400}}})));
            expect(mockMarkOpenReportEnd).toHaveBeenCalledTimes(1);
        });

        it('does not wait for a background OpenReport request when reopening a hydrated report', () => {
            // Given a report loaded earlier in this app session with a refresh still in flight.
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockHasOnceLoadedReportActions = true;
            mockIsLoadingInitialReportActions = true;
            mockUseIsReportLoadPending.mockReturnValue(true);
            mockShouldCallLegendListOnLoad = false;
            renderReportActionsList();

            // When the cached list finishes positioning, before that request completes.
            act(() => getCapturedListProps()?.onReady?.());

            // Then the cover clears and visible-content telemetry ends immediately.
            expect(screen.queryByTestId('ReportActionsSkeletonCover')).toBeNull();
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});
        });

        it('ends a new warm span when an already-positioned report regains focus', () => {
            // Given a positioned report that remains mounted while another screen has focus.
            mockUseNetwork.mockReturnValue({isOffline: false});
            mockUseIsFocused.mockReturnValue(false);
            const view = renderReportActionsList();
            expect(mockMarkOpenReportEnd).not.toHaveBeenCalled();

            // When navigation returns without another list layout or OpenReport response.
            mockUseIsFocused.mockReturnValue(true);
            view.rerender(
                <ReportActionsList
                    reportID={mockReport.reportID}
                    onLayout={jest.fn()}
                />,
            );

            // Then the visible cached content completes the new navigation span.
            expect(mockLegendListMount).toHaveBeenCalledTimes(1);
            expect(mockMarkOpenReportEnd).toHaveBeenCalledWith(mockReport.reportID, mockReport, {warm: true});
        });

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

        const setupMainDMConciergeMocks = (showFullHistory = false, hasOnceLoadedReportActions = true, isInSidePanel = false) => {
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
                    return [getMockReportLoadingState(options?.selector, hasOnceLoadedReportActions, !hasOnceLoadedReportActions), {status: 'loaded'}];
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
            setupMainDMConciergeMocks(false, true, isInSidePanel);
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });

            // When the list renders
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});

            // Then the welcome screen shows and the earlier conversation stays behind `View chat history`
            expect(screen.getByTestId('AskConciergeWelcome')).toBeTruthy();
            expect(mockLegendList).not.toHaveBeenCalled();
        });

        it.each([
            {surface: 'the main pane', isInSidePanel: false},
            {surface: 'the side panel', isInSidePanel: true},
        ])('should drop the linked message when the history is hidden in $surface', ({isInSidePanel}) => {
            // Given the Concierge chat opened at a linked message, which shows the history even though the user never expanded it
            setupMainDMConciergeMocks(false, true, isInSidePanel);
            mockUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportID: CONCIERGE_REPORT_ID, reportActionID: 'old-concierge-msg'}});
            const collapseHistory = jest.fn();
            mockUseConciergeChatHistoryActions.mockReturnValue({setShowFullHistory: jest.fn(), collapseHistory});
            const setParamsSpy = jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});
            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});
            // The list runs oldest to newest, so the toggle sits in the footer below the newest message.
            const listFooter = getCapturedListProps()?.ListFooterComponent;
            render(<LocaleContextProvider>{listFooter}</LocaleContextProvider>);

            // When the user presses Hide chat history
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));

            // Then the linked message is dropped where the surface keeps it, so the history can collapse
            expect(collapseHistory).toHaveBeenCalled();
            if (isInSidePanel) {
                expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: CONCIERGE_REPORT_ID});
                expect(setParamsSpy).not.toHaveBeenCalled();
            } else {
                expect(setParamsSpy).toHaveBeenCalledWith({reportActionID: ''}, 'report');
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
            expect(mockLegendList).toHaveBeenCalled();
            const passedActions = getCapturedVisibleActions();
            expect(passedActions?.some((a) => a.reportActionID === 'old-user-msg')).toBe(true);
            expect(passedActions?.some((a) => a.reportActionID === 'old-concierge-msg')).toBe(true);
        });
        it('should cover cached actions until the refreshed report finishes hydrating', () => {
            // Given a page refresh: hasOnceLoadedReportActions is RAM-only and resets to false,
            // but report actions persist in Onyx cache. Keep the cached list covered until OpenReport
            // finishes so the final hydrated viewport is the first report content the user sees.
            setupMainDMConciergeMocks(true, false);

            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: oldReportActions,
                hasOlderActions: false,
            });

            // When the chat opens before OpenReport returns.
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});

            // Then the initial viewport stays covered.
            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            expect(mockLegendList).toHaveBeenCalled();
        });

        it('should show a skeleton on a cold load when hasOnceLoadedReportActions is false and there are no cached actions', () => {
            // Given an expanded Concierge chat with no cached actions or completed initial load.
            setupMainDMConciergeMocks(true, false);

            mockUsePaginatedReportActions.mockReturnValue({
                ...defaultPaginatedReportActionsResult,
                reportActions: [],
                hasOlderActions: false,
            });

            // When the chat opens before OpenReport returns.
            renderReportActionsList({reportID: CONCIERGE_REPORT_ID});

            // Then the initial viewport stays covered.
            expect(screen.getByTestId('ReportActionsSkeletonView')).toBeTruthy();
            expect(mockLegendList).toHaveBeenCalled();
        });
    });
});
