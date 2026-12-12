import {act, renderHook} from '@testing-library/react-native';

import type {ActionListRef} from '@pages/inbox/ActionListTypes';
import useReportActionsListScroll from '@pages/inbox/report/ReportActionsList/useReportActionsListScroll';

import type {ReportAction} from '@src/types/onyx';

import type {CompatScroller} from '@shopify/flash-list/dist/recyclerview/components/CompatScroller';
import type {RefObject} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import {useBoundDetection} from '@shopify/flash-list/dist/recyclerview/hooks/useBoundDetection';
import {RecyclerViewManager} from '@shopify/flash-list/dist/recyclerview/RecyclerViewManager';

import createMock from '../utils/createMock';

const mockLoadNewerChats = jest.fn();
let mockNewestCursor = '77';
let mockHasNewerActions = true;
let mockIsLoadingNewer = false;
let mockIsFocused = true;
let mockIsOffline = false;
let mockIsSearchTopmost = false;
const mockTransitions: Array<{callback: () => void; isCancelled: boolean}> = [];
const mockListRef = {current: createMock<ActionListRef>({})};

jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@react-navigation/native', () => ({...jest.requireActual<Record<string, unknown>>('@react-navigation/native'), useIsFocused: () => mockIsFocused}));
jest.mock('@hooks/useOnyx', () => (key: string, options?: {selector?: (value: unknown) => unknown}) => {
    const value = key.startsWith('reportPaginationState_')
        ? {newestFetchedReportActionID: mockNewestCursor}
        : {isLoadingInitialReportActions: false, isLoadingNewerReportActions: mockIsLoadingNewer};
    return [options?.selector ? options.selector(value) : value, {status: 'loaded'}];
});
jest.mock('@hooks/useWindowDimensions', () => () => ({windowHeight: 800}));
jest.mock('@hooks/useReportScrollManager', () => () => ({}));
jest.mock('@hooks/useReportActionsScroll', () => () => ({trackVerticalScrolling: jest.fn(), flushPendingScrollToBottom: jest.fn()}));
jest.mock('@pages/inbox/report/useFollowActionBadgeTarget', () => () => {});
jest.mock('@pages/inbox/report/useScrollToEditingReportAction', () => () => {});
jest.mock('@pages/inbox/ActionListContext', () => ({useActionListRef: () => mockListRef}));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => mockIsSearchTopmost);
jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: ({callback}: {callback: () => void}) => {
            const transition = {callback, isCancelled: false};
            mockTransitions.push(transition);
            return {
                cancel: () => {
                    transition.isCancelled = true;
                },
            };
        },
    },
}));
jest.mock('@pages/inbox/report/ReportActionsListContext', () => ({
    useReportActionsListState: () => ({
        hasOnceLoadedReportActions: true,
        hasNewerActions: mockHasNewerActions,
    }),
    useReportActionsListActions: () => ({loadNewerChats: mockLoadNewerChats}),
}));

function actions(newest: number, count = 30) {
    return Array.from({length: count}, (_, index) => createMock<ReportAction>({reportActionID: String(newest - index)}));
}

function setupPagination() {
    let data = actions(77);
    const manager = new RecyclerViewManager<ReportAction>({data, renderItem: () => null});
    manager.updateLayoutParams({width: 100, height: 400}, 0);
    manager.modifyChildrenLayout(
        data.map((_, index) => ({index, dimensions: {width: 100, height: 50}})),
        data.length,
    );
    mockListRef.current = createMock<ActionListRef>({
        getAbsoluteLastScrollOffset: () => manager.getAbsoluteLastScrollOffset(),
    });
    // Bound detection only scrolls for maintainVisibleContentPosition autoscroll, which these lists don't enable.
    const scroller = createMock<RefObject<CompatScroller>>({});
    const {result, rerender, unmount} = renderHook(() => {
        const {listProps} = useReportActionsListScroll(
            createMock<Parameters<typeof useReportActionsListScroll>[0]>({
                reportID: '1',
                renderedVisibleReportActions: data,
                sortedVisibleReportActions: data,
                reportActionIDToDisplayIndex: new Map(),
                onScrolledOverThresholdChange: jest.fn(),
            }),
        );
        manager.updateProps({
            ...manager.props,
            onStartReached: listProps.onStartReached,
            onStartReachedThreshold: listProps.onStartReachedThreshold,
        });
        const {checkBounds} = useBoundDetection(manager, scroller);
        return {listProps, checkBounds};
    });
    const settle = () => act(() => jest.runOnlyPendingTimers());
    const update = (nextData = data) => {
        data = nextData;
        manager.updateProps({...manager.props, data});
        manager.processDataUpdate();
        rerender({});
        settle();
    };
    const scroll = (offset: number) => {
        manager.updateScrollOffset(offset);
        act(() => {
            result.current.listProps.onScroll(
                createMock<Parameters<typeof result.current.listProps.onScroll>[0]>({
                    nativeEvent: {contentOffset: {y: offset}, layoutMeasurement: {height: 400}},
                }),
            );
            result.current.checkBounds();
        });
    };
    act(() => result.current.listProps.onLayout(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 100, height: 400}}})));
    settle();
    return {data, update, scroll, settle, unmount};
}

function completeTransitions() {
    act(() => {
        for (const transition of mockTransitions.splice(0)) {
            if (transition.isCancelled) {
                continue;
            }
            transition.callback();
        }
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => Number(setTimeout(() => callback(0), 16)));
    jest.spyOn(global, 'cancelAnimationFrame').mockImplementation((frame) => clearTimeout(frame));
    mockNewestCursor = '77';
    mockHasNewerActions = true;
    mockIsLoadingNewer = false;
    mockIsFocused = true;
    mockIsOffline = false;
    mockIsSearchTopmost = false;
    mockTransitions.length = 0;
});

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
});

describe('report list newer pagination', () => {
    it('requests the next cursor while remaining inside the real FlashList start threshold', () => {
        // Given a historical chat that requested newer history at its loaded start.
        const {data, scroll, update} = setupPagination();
        scroll(0);
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When a newer page advances the fetched cursor without leaving the start threshold.
        mockNewestCursor = '106';
        update([...actions(106, 29), ...data]);

        // Then normal pagination requests the following page despite FlashList's latched start callback.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('does not retry when visible data changes without advancing the fetched cursor', () => {
        // Given a request already made for the current fetched cursor.
        const {data, scroll, update} = setupPagination();
        scroll(0);

        // When a Pusher message arrives, messages are edited, and a response makes no cursor progress.
        update([...actions(132, 1), ...data]);
        update(data.map((action) => ({...action})));
        mockIsLoadingNewer = true;
        update();
        mockIsLoadingNewer = false;
        update();
        scroll(0);

        // Then none of those updates requests the same page again.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
    });

    it('waits for the response to finish and respects a reader who moved away', () => {
        // Given an in-flight request while the reader leaves the start threshold.
        const {data, scroll, update} = setupPagination();
        scroll(0);
        mockIsLoadingNewer = true;
        update();
        scroll(600);

        // When the response advances the cursor and finishes while the reader remains away.
        mockNewestCursor = '106';
        update([...actions(106, 29), ...data]);
        mockIsLoadingNewer = false;
        update();

        // Then no automatic request occurs until the reader returns to the start.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
        scroll(0);
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('allows retrying the same cursor after leaving and reentering the threshold', () => {
        // Given a failed request with no cursor advancement.
        const {scroll, update} = setupPagination();
        scroll(0);
        update();

        // When the reader leaves the threshold and returns.
        scroll(600);
        scroll(0);

        // Then normal edge entry retries once.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('stops after the final page', () => {
        // Given a request for the remaining newer history.
        const {data, scroll, update} = setupPagination();
        scroll(0);

        // When the terminal page arrives.
        mockNewestCursor = '132';
        mockHasNewerActions = false;
        update([...actions(132, 55), ...data]);

        // Then the terminal boundary does not request another page.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
    });

    it('waits for an in-flight response before requesting the advanced cursor', () => {
        // Given a request at the start while the next page is still being applied.
        const {data, scroll, update} = setupPagination();
        scroll(0);
        mockIsLoadingNewer = true;
        mockNewestCursor = '106';
        update([...actions(106, 29), ...data]);

        // Then the cursor change alone does not start an overlapping request.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);

        // When that response finishes, the same advanced cursor becomes eligible.
        mockIsLoadingNewer = false;
        update();

        // Then the next page is requested once.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it.each(['offline', 'unfocused'])('defers the next page while %s', (condition) => {
        // Given a request already made before the report becomes inactive or offline.
        const {data, scroll, update} = setupPagination();
        scroll(0);
        mockIsOffline = condition === 'offline';
        mockIsFocused = condition !== 'unfocused';
        mockNewestCursor = '106';

        // When the next cursor arrives without a focused online report.
        update([...actions(106, 29), ...data]);

        // Then it cannot cause a request until the report is usable again.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
        mockIsOffline = false;
        mockIsFocused = true;
        update();
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(2);
    });

    it('cancels a request still waiting for search transitions on unmount', () => {
        // Given a search report whose start callback waits for a transition.
        mockIsSearchTopmost = true;
        const {scroll, unmount, settle} = setupPagination();
        scroll(0);

        // When the list unmounts before that transition finishes.
        unmount();
        completeTransitions();
        settle();

        // Then deferred work cannot request history for the departed list.
        expect(mockLoadNewerChats).not.toHaveBeenCalled();
    });

    it('waits for search transitions and measures the viewport again afterward', () => {
        // Given a search report whose transition defers its start callback.
        mockIsSearchTopmost = true;
        const {scroll, settle} = setupPagination();
        scroll(0);
        expect(mockLoadNewerChats).not.toHaveBeenCalled();

        // When the reader moves away before the transition finishes.
        scroll(600);
        completeTransitions();
        settle();

        // Then the deferred callback respects the current viewport.
        expect(mockLoadNewerChats).not.toHaveBeenCalled();

        // When the reader returns and that transition finishes.
        scroll(0);
        completeTransitions();
        settle();

        // Then pagination resumes once through the existing transition path.
        expect(mockLoadNewerChats).toHaveBeenCalledTimes(1);
    });
});
