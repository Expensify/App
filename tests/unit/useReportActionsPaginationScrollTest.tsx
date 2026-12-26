import {act, renderHook} from '@testing-library/react-native';

import useReportActionsPaginationScroll, {REPORT_ACTIONS_PAGINATION_THRESHOLD} from '@hooks/useReportActionsPaginationScroll';

const VIEWPORT_HEIGHT = 500;
const NEWER_PAGINATION_EXTENT = 168;
const OLDER_PAGINATION_EXTENT = 128;
const CONTENT_HEIGHT = 3000;
const BOUNDARY_DISTANCE = VIEWPORT_HEIGHT * 0.25;

const mockLoadOlderActions = jest.fn();
const mockLoadNewerActions = jest.fn();
const mockAnimationFrames: FrameRequestCallback[] = [];
const mockTransitionCallbacks: Array<() => void> = [];
let mockIsSearchTopmostFullScreenRoute = false;

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => mockIsSearchTopmostFullScreenRoute);
jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: ({callback}: {callback: () => void}) => {
            mockTransitionCallbacks.push(callback);
            return {cancel: jest.fn()};
        },
    },
}));

let listMetrics = {
    contentLength: CONTENT_HEIGHT,
    scroll: 0,
    scrollLength: VIEWPORT_HEIGHT,
};

// The hook reads only these three values from LegendList's much larger diagnostic state.
const listRef = {
    current: {
        getState: () => listMetrics,
    },
};

type HookParams = Parameters<typeof useReportActionsPaginationScroll>[0];

function buildParams(overrides: Partial<HookParams> = {}): HookParams {
    return {
        reportID: 'report-1',
        linkedReportActionID: undefined,
        listRef,
        olderPaginationExtent: OLDER_PAGINATION_EXTENT,
        newerPaginationExtent: NEWER_PAGINATION_EXTENT,
        olderCursor: 'older-1',
        newerCursor: 'newer-1',
        hasOlderActions: true,
        hasNewerActions: true,
        isLoadingOlderReportActions: false,
        isLoadingNewerReportActions: false,
        hasLoadingOlderReportActionsError: false,
        hasLoadingNewerReportActionsError: false,
        isOffline: false,
        canLoadOlder: true,
        canLoadNewer: true,
        loadOlderActions: mockLoadOlderActions,
        loadNewerActions: mockLoadNewerActions,
        ...overrides,
    };
}

function setListMetrics(offset: number, contentHeight = CONTENT_HEIGHT, viewportHeight = VIEWPORT_HEIGHT) {
    listMetrics = {
        contentLength: contentHeight,
        scroll: offset,
        scrollLength: viewportHeight,
    };
}

function flushAnimationFrames() {
    while (mockAnimationFrames.length > 0) {
        act(() => {
            for (const callback of mockAnimationFrames.splice(0)) {
                callback(0);
            }
        });
    }
}

function flushTransitions() {
    act(() => {
        for (const callback of mockTransitionCallbacks.splice(0)) {
            callback();
        }
    });
}

describe('useReportActionsPaginationScroll', () => {
    beforeAll(() => {
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
            mockAnimationFrames.push(callback);
            return mockAnimationFrames.length;
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockAnimationFrames.length = 0;
        mockTransitionCallbacks.length = 0;
        mockIsSearchTopmostFullScreenRoute = false;
        listMetrics = {
            contentLength: CONTENT_HEIGHT,
            scroll: 0,
            scrollLength: VIEWPORT_HEIGHT,
        };
    });

    it('triggers both directions at 25% of the real-message boundary after subtracting pagination extents', () => {
        // Given a chat with history in both directions whose edges carry loading indicators and footer content, which are not messages
        const {result} = renderHook(() => useReportActionsPaginationScroll(buildParams()));
        const olderBoundaryOffset = OLDER_PAGINATION_EXTENT + BOUNDARY_DISTANCE;
        const newerBoundaryOffset = CONTENT_HEIGHT - VIEWPORT_HEIGHT - NEWER_PAGINATION_EXTENT - BOUNDARY_DISTANCE;

        // Then the boundary is a quarter of the viewport, which the offsets below are derived from
        expect(REPORT_ACTIONS_PAGINATION_THRESHOLD).toBe(0.25);

        // When the reader scrolls from one pixel outside the older boundary onto it
        act(() => {
            setListMetrics(olderBoundaryOffset + 1);
            result.current.onScroll();
            setListMetrics(olderBoundaryOffset);
            result.current.onScroll();
        });

        // Then the older page loads exactly at the boundary measured from the oldest message, not from the indicator
        expect(mockLoadOlderActions).toHaveBeenCalledTimes(1);

        // When the reader scrolls from one pixel outside the newer boundary onto it
        act(() => {
            setListMetrics(newerBoundaryOffset - 1);
            result.current.onScroll();
            setListMetrics(newerBoundaryOffset);
            result.current.onScroll();
        });

        // Then the newer page loads exactly at the boundary measured from the newest message, not from the footer
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(1);
    });

    it('deduplicates repeated boundary events for the same actual request cursors', () => {
        // Given a chat that can load pages in both directions
        const {result} = renderHook(() => useReportActionsPaginationScroll(buildParams()));

        // When several scroll events arrive at each edge before the cursors change, as they do during one scroll gesture
        act(() => {
            setListMetrics(0);
            result.current.onScroll();
            result.current.onScroll();
            setListMetrics(CONTENT_HEIGHT);
            result.current.onScroll();
            result.current.onScroll();
        });

        // Then each page is requested once, because the cursor has not changed and a second request would fetch the same messages
        expect(mockLoadOlderActions).toHaveBeenCalledTimes(1);
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(1);
    });

    it('rechecks stationary geometry after a cursor advances and after content size settles', () => {
        // Given a reader resting at the newest edge who already triggered a newer page
        const initialParams = buildParams({hasOlderActions: false});
        const {result, rerender} = renderHook((params: HookParams) => useReportActionsPaginationScroll(params), {initialProps: initialParams});

        setListMetrics(CONTENT_HEIGHT);
        act(() => {
            result.current.onScroll();
        });
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(1);

        // When the page arrives and advances the cursor without any scroll event
        rerender({...initialParams, newerCursor: 'newer-2'});
        flushAnimationFrames();

        // Then the next page loads anyway, because a page that doesn't fill the viewport leaves the reader at the edge with nothing to scroll
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(2);

        // When the cursor advances again and the content size changes before the scheduled check runs
        rerender({...initialParams, newerCursor: 'newer-3'});
        act(() => {
            result.current.onContentSizeChange();
        });
        listMetrics = {...listMetrics, contentLength: CONTENT_HEIGHT + 100};
        flushAnimationFrames();

        // Then the check measures the settled size and still sees the reader at the edge, so the following page loads too
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(3);
    });

    it('uses current availability when a scheduled content-size check runs', () => {
        // Given a reader at the oldest edge who already triggered an older page
        const initialParams = buildParams({hasNewerActions: false});
        const {result, rerender} = renderHook((params: HookParams) => useReportActionsPaginationScroll(params), {initialProps: initialParams});

        setListMetrics(0);
        act(() => {
            result.current.onScroll();
        });
        expect(mockLoadOlderActions).toHaveBeenCalledTimes(1);

        // When a content-size check is scheduled and the arriving page then reports that no older history is left
        act(() => {
            result.current.onContentSizeChange();
        });
        rerender({...initialParams, hasOlderActions: false, olderCursor: 'older-2'});
        flushAnimationFrames();

        // Then no further page is requested, because the check reads availability when it runs, not when it was scheduled
        expect(mockLoadOlderActions).toHaveBeenCalledTimes(1);
    });

    it('cancels delayed Search requests when the pagination window changes or unmounts', () => {
        // Given the chat is open behind Search, where newer pages wait for Search's transition so the hidden chat doesn't re-render during it
        mockIsSearchTopmostFullScreenRoute = true;
        const initialParams = buildParams({hasOlderActions: false});
        const firstView = renderHook((params: HookParams) => useReportActionsPaginationScroll(params), {initialProps: initialParams});

        setListMetrics(CONTENT_HEIGHT);
        act(() => {
            firstView.result.current.onScroll();
        });
        expect(mockTransitionCallbacks).toHaveLength(1);

        // When the reader opens another linked message before the transition finishes
        firstView.rerender({...initialParams, linkedReportActionID: 'linked-2'});
        flushTransitions();
        flushAnimationFrames();

        // Then the delayed request is dropped, because its cursor belongs to the previous window
        expect(mockLoadNewerActions).not.toHaveBeenCalled();

        // When a fresh chat delays a request the same way and then unmounts before the transition finishes
        mockTransitionCallbacks.length = 0;
        const secondView = renderHook(() => useReportActionsPaginationScroll(initialParams));
        act(() => {
            secondView.result.current.onScroll();
        });
        expect(mockTransitionCallbacks).toHaveLength(1);

        secondView.unmount();
        flushTransitions();
        flushAnimationFrames();

        // Then nothing is requested for a chat that is no longer shown
        expect(mockLoadNewerActions).not.toHaveBeenCalled();
    });

    it('blocks loading and stationary error loops but permits a deliberate leave and reentry retry', () => {
        // Given a reader at the oldest edge while an older page is already loading
        const loadingParams = buildParams({isLoadingOlderReportActions: true, hasNewerActions: false});
        const {result, rerender} = renderHook((params: HookParams) => useReportActionsPaginationScroll(params), {initialProps: loadingParams});

        // When another scroll event arrives during that request
        act(() => {
            result.current.onScroll();
        });

        // Then no second request starts, because the first one already fetches that page
        expect(mockLoadOlderActions).not.toHaveBeenCalled();

        // When the request fails while the reader stays at the edge
        const failedParams = {...loadingParams, isLoadingOlderReportActions: false, hasLoadingOlderReportActionsError: true};
        rerender(failedParams);
        flushAnimationFrames();

        // Then the scheduled check doesn't retry, because a still list would otherwise retry a failing request in a loop
        expect(mockLoadOlderActions).not.toHaveBeenCalled();

        // When the reader scrolls away from the edge and back
        act(() => {
            setListMetrics(OLDER_PAGINATION_EXTENT + BOUNDARY_DISTANCE + 1);
            result.current.onScroll();
            setListMetrics(0);
            result.current.onScroll();
        });

        // Then the page is retried, because the reader asked for it again
        expect(mockLoadOlderActions).toHaveBeenCalledTimes(1);
    });

    it('resets request guards after reconnecting or changing the linked-action window', () => {
        // Given a reader at the newest edge who already triggered a newer page
        const initialParams = buildParams({hasOlderActions: false});
        const {result, rerender} = renderHook((params: HookParams) => useReportActionsPaginationScroll(params), {initialProps: initialParams});

        setListMetrics(CONTENT_HEIGHT);
        act(() => {
            result.current.onScroll();
        });
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(1);

        // When the device goes offline and reconnects with the same cursor
        rerender({...initialParams, isOffline: true});
        rerender(initialParams);
        flushAnimationFrames();

        // Then the page is requested again, because the request made before going offline may never have reached the server
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(2);

        // When the reader opens another linked message in the same chat
        rerender({...initialParams, linkedReportActionID: 'linked-2'});
        flushAnimationFrames();

        // Then the page is requested again, because the new window starts without the old window's request history
        expect(mockLoadNewerActions).toHaveBeenCalledTimes(3);
    });
});
