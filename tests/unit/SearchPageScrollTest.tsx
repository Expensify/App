import {act, render} from '@testing-library/react-native';

import ScrollOffsetContextProvider, {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import type * as SearchListScrollLockModule from '@components/Search/SearchListScrollLockContext';
import type * as SearchResultsSwapModule from '@components/Search/SearchResultsSwap';
import type {SearchQueryJSON} from '@components/Search/types';

import navigationRef from '@libs/Navigation/navigationRef';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import SearchPageNarrow from '@pages/Search/SearchPageNarrow';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {ContextType, ReactNode, Ref} from 'react';
import type * as Reanimated from 'react-native-reanimated';

import React, {createRef, useContext, useImperativeHandle} from 'react';

import createMock from '../utils/createMock';

type ScrollEvent = {contentOffset: {y: number}; contentSize: {height: number}; layoutMeasurement: {height: number}};
type ScrollHandler = (event: ScrollEvent) => void;
type ListProps = {shownQueryJSON: SearchQueryJSON; onSearchListScroll: ScrollHandler};
type SearchRoute = PlatformStackRouteProp<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>;

const EXPENSES = 'type:expense sortBy:date sortOrder:desc';
const EXPENSES_OLDEST_FIRST = 'type:expense sortBy:date sortOrder:asc';
const REPORTS = 'type:expense-report sortBy:date sortOrder:desc';
const TRIPS = 'type:trip sortBy:date sortOrder:desc';
const TRIPS_BY_CATEGORY = `${TRIPS} groupBy:category`;
const HEADER_SHOWN_OFFSET = 0;

/** Native tabs mount the page before it is focused, and it then renders the results through a branch of its own. */
const FOCUS_ON_MOUNT = [
    ['mounted focused', true],
    ['mounted in the background', false],
] as const;

const mockLists = new Map<string, {onScroll: ScrollHandler; layOut: () => void; scrollTo: jest.Mock<void, [number]>}>();
const mockHeader = {getTop: (): number | undefined => undefined};
const mockNavigation: {routeQuery: string; isLoading: boolean; isFocusedOnMount: boolean} = {routeQuery: '', isLoading: false, isFocusedOnMount: true};
const mockTravelApproval = {isEnabled: false};

// Stands in for the results list: it scrolls through the handler of the page and reports its own layout.
jest.mock('@components/Search/SearchWithNavigationDeferredMount', () => {
    const {useState: useMockState} = jest.requireActual<typeof React>('react');
    const {useMarkSearchResultsReady} = jest.requireActual<typeof SearchResultsSwapModule>('@components/Search/SearchResultsSwap');
    const {useRegisterSearchListScroller} = jest.requireActual<typeof SearchListScrollLockModule>('@components/Search/SearchListScrollLockContext');
    return function MockList({shownQueryJSON, onSearchListScroll}: ListProps) {
        const [scroller] = useMockState(() => ({getOffset: () => 0, scrollTo: jest.fn<void, [number]>()}));
        useRegisterSearchListScroller(scroller);
        mockLists.set(shownQueryJSON.inputQuery, {onScroll: onSearchListScroll, layOut: useMarkSearchResultsReady(), scrollTo: scroller.scrollTo});
        return null;
    };
});
jest.mock('react-native-reanimated', () => {
    const {useState: useMockState} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<typeof Reanimated>('react-native-reanimated/mock'),
        // The real hook also swaps the worklet behind the handlers it returned before, so a list that kept an old handler runs the new worklet.
        useAnimatedScrollHandler: ({onScroll}: {onScroll: ScrollHandler}) => {
            const [current] = useMockState(() => ({onScroll}));
            current.onScroll = onScroll;
            return (event: ScrollEvent) => current.onScroll(event);
        },
        clamp: (value: number, min: number, max: number) => Math.min(Math.max(value, min), max),
        useAnimatedStyle: (getStyle: () => {top?: number}) => {
            if ('top' in getStyle()) {
                mockHeader.getTop = () => getStyle().top;
            }
            return {};
        },
    };
});
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({key: 'search-root', name: 'Search_Root', params: {q: mockNavigation.routeQuery}}),
    useNavigation: () => ({isFocused: () => mockNavigation.isFocusedOnMount}),
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void) => jest.requireActual<typeof React>('react').useEffect(effect, [effect]),
}));
jest.mock('@components/Search', () => jest.requireMock<jest.Mock>('@components/Search/SearchWithNavigationDeferredMount'));
jest.mock('@components/Search/SearchLoadingSkeleton', () => () => null);
jest.mock('@components/Search/SearchPageHeader/SearchPageHeaderNarrow', () => () => null);
jest.mock('@components/Search/SearchSelectionFooter', () => () => null);
jest.mock('@components/PulsingView', () => () => null);
jest.mock('@components/Charts/components/ChartTooltipPortalHost', () => mockPassThrough);
jest.mock('@components/ReceiptScanDropZone', () => mockPassThrough);
jest.mock('@components/ScreenWrapper', () => mockPassThrough);
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => mockPassThrough);
jest.mock('@pages/Search/SearchPageNarrow/Switches', () => ({
    SearchActionsBarSwitch: () => null,
    SearchFiltersBarSwitch: () => null,
    SearchPageInputSwitch: () => null,
    SearchTypeMenuSwitch: () => null,
}));
jest.mock('@hooks/useEndSubmitNavigationSpans', () => () => () => {});
jest.mock('@hooks/useSearchLoadingState', () => () => mockNavigation.isLoading);
jest.mock('@hooks/useShouldReturnTripRooms', () => () => mockTravelApproval.isEnabled);
jest.mock('@hooks/useWindowDimensions', () => () => ({windowHeight: 800, windowWidth: 400}));

function mockPassThrough({children}: {children: ReactNode}) {
    return children;
}

function getRoute(query: string) {
    return createMock<SearchRoute>({key: 'search-root', name: SCREENS.SEARCH.ROOT, params: {q: query}});
}

const scrollOffsetsRef = createRef<ContextType<typeof ScrollOffsetContext>>();

function ScrollOffsetsReader({ref}: {ref: Ref<ContextType<typeof ScrollOffsetContext>>}) {
    const scrollOffsets = useContext(ScrollOffsetContext);
    useImperativeHandle(ref, () => scrollOffsets, [scrollOffsets]);
    return null;
}

function getSavedOffset(query: string) {
    return scrollOffsetsRef.current?.getScrollOffset(getRoute(query));
}

/** Changes the search in the navigation state, which also cleans up the saved positions, before the page renders it. */
function navigateTo(query: string) {
    const rootState = createMock<ReturnType<typeof navigationRef.getRootState>>({
        index: 0,
        routes: [
            {
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {index: 0, routes: [{name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [getRoute(query)]}}]},
            },
        ],
    });
    jest.spyOn(navigationRef, 'getRootState').mockReturnValue(rootState);
    scrollOffsetsRef.current?.cleanStaleScrollOffsets(rootState);
}

/** Throws when the list never rendered, so a test cannot pass because nothing was scrolled. */
function getList(query: string) {
    const list = mockLists.get(query);
    if (!list) {
        throw new Error(`No list rendered for "${query}"`);
    }
    return list;
}

/** Waits for the scroll events to reach JS, which they do after the UI thread handled them. */
async function scrollList(query: string, offsets: number[]) {
    await act(async () => {
        for (const y of offsets) {
            getList(query).onScroll({contentOffset: {y}, contentSize: {height: 10000}, layoutMeasurement: {height: 600}});
        }
        await Promise.resolve();
    });
}

function layOutList(query: string) {
    act(() => getList(query).layOut());
}

/** Shows the page on a query, which can lag behind the search of the route. */
function getPage(query: string) {
    const queryJSON = buildSearchQueryJSON(query);
    return (
        <ScrollOffsetContextProvider>
            <ScrollOffsetsReader ref={scrollOffsetsRef} />
            <SearchPageNarrow
                queryJSON={queryJSON}
                contentQueryJSON={queryJSON}
                isMobileSelectionModeEnabled={false}
                onSortPressedCallback={() => {}}
                searchOverlayContent={null}
                onSearchContentReady={() => {}}
                hasFilterBars={false}
                isOverlayActive={false}
            />
        </ScrollOffsetContextProvider>
    );
}

/** Opens Expenses and scrolls it down, which hides the header. */
async function openScrolledExpenses() {
    navigateTo(EXPENSES);
    mockNavigation.routeQuery = EXPENSES;
    const page = render(getPage(EXPENSES));
    layOutList(EXPENSES);
    await scrollList(EXPENSES, [500, 1000]);
    expect(getSavedOffset(EXPENSES)).toBe(1000);
    expect(mockHeader.getTop()).toBeLessThan(HEADER_SHOWN_OFFSET);
    return page;
}

/** Renders the page on a search the navigation state already has. */
function showSearch(page: ReturnType<typeof render>, query: string) {
    mockNavigation.routeQuery = query;
    page.rerender(getPage(query));
}

beforeEach(() => {
    jest.restoreAllMocks();
    mockLists.clear();
    mockNavigation.isLoading = false;
    mockTravelApproval.isEnabled = false;
});

describe.each(FOCUS_ON_MOUNT)('SearchPageNarrow scroll position, %s', (_name, isFocusedOnMount) => {
    beforeEach(() => {
        mockNavigation.isFocusedOnMount = isFocusedOnMount;
    });

    it('saves the position of the results the user scrolls', async () => {
        // Given Expenses open at its top
        // When the user scrolls it down
        await openScrolledExpenses();

        // Then its position is saved, so coming back from an opened expense can restore it
        expect(getSavedOffset(EXPENSES)).toBe(1000);
    });

    it('saves the position under the new sort after the user sorts the results', async () => {
        // Given Expenses scrolled down
        const page = await openScrolledExpenses();

        // When the user sorts it by the oldest first and scrolls
        navigateTo(EXPENSES_OLDEST_FIRST);
        showSearch(page, EXPENSES_OLDEST_FIRST);
        layOutList(EXPENSES_OLDEST_FIRST);
        await scrollList(EXPENSES_OLDEST_FIRST, [300]);

        // Then the position belongs to the sorted search, which is the one the user comes back to
        expect(getSavedOffset(EXPENSES_OLDEST_FIRST)).toBe(300);
    });

    it('saves the position of trips opened with a group-by', async () => {
        // Given trips opened from a grouped query, which the page shows without the group-by as trip rooms cannot be grouped
        mockTravelApproval.isEnabled = true;
        navigateTo(TRIPS_BY_CATEGORY);
        mockNavigation.routeQuery = TRIPS_BY_CATEGORY;
        render(getPage(TRIPS));
        layOutList(TRIPS);

        // When the user scrolls the trips
        await scrollList(TRIPS, [500]);

        // Then the position is saved under the query of the route, which is the one read when the user comes back
        expect(getSavedOffset(TRIPS_BY_CATEGORY)).toBe(500);
    });

    it('does not save the fling of the previous search under the one that was just opened', async () => {
        // Given Expenses scrolled down and still flinging
        const page = await openScrolledExpenses();

        // When the route is on Reports already, but the page still shows Expenses, as the query reaches it a render later
        navigateTo(REPORTS);
        mockNavigation.routeQuery = REPORTS;
        page.rerender(getPage(EXPENSES));
        await scrollList(EXPENSES, [1500]);

        // Then Reports has no position, since it would open scrolled down by the fling of another list
        expect(getSavedOffset(REPORTS)).toBeUndefined();
    });

    it('does not bring back the position of a search the user already left', async () => {
        // Given Expenses scrolled down and still flinging
        const page = await openScrolledExpenses();

        // When Reports is opened, and the fling goes on before the page renders it
        navigateTo(REPORTS);
        await scrollList(EXPENSES, [1500]);

        // Then the cleaned up position of Expenses stays gone, so its next visit opens at the top
        expect(getSavedOffset(EXPENSES)).toBeUndefined();

        // When the fling goes on while Reports loads under Expenses
        showSearch(page, REPORTS);
        await scrollList(EXPENSES, [2000]);

        // Then neither search has a position
        expect(getSavedOffset(EXPENSES)).toBeUndefined();
        expect(getSavedOffset(REPORTS)).toBeUndefined();
    });

    it('opens a search at its top when the user returns before the other one is shown', async () => {
        // Given Expenses scrolled down, still on screen while Reports loads under it
        const page = await openScrolledExpenses();
        navigateTo(REPORTS);
        showSearch(page, REPORTS);
        getList(EXPENSES).scrollTo.mockClear();

        // When the user goes back to Expenses before Reports lays out
        navigateTo(EXPENSES);
        showSearch(page, EXPENSES);

        // Then the same Expenses list is scrolled to its top, as when any other search is opened
        expect(getList(EXPENSES).scrollTo).toHaveBeenCalledWith(0);
    });
});

describe.each(FOCUS_ON_MOUNT)('SearchPageNarrow header, %s', (_name, isFocusedOnMount) => {
    beforeEach(() => {
        mockNavigation.isFocusedOnMount = isFocusedOnMount;
    });

    it('comes back only once the new results replace the previous ones', async () => {
        // Given Expenses scrolled down with the header hidden
        const page = await openScrolledExpenses();
        const hiddenTop = mockHeader.getTop();
        expect(hiddenTop).toBeLessThan(HEADER_SHOWN_OFFSET);

        // When Reports loads under Expenses, which keeps flinging and turns back up
        navigateTo(REPORTS);
        showSearch(page, REPORTS);
        await scrollList(EXPENSES, [1500, 1400]);

        // Then the header stays hidden, since it belongs above the list the user still sees
        expect(mockHeader.getTop()).toBe(hiddenTop);

        // When Reports lays out and takes the place of Expenses
        layOutList(REPORTS);

        // Then the header is back, as Reports opens at its top without a scroll event
        expect(mockHeader.getTop()).toBe(HEADER_SHOWN_OFFSET);
    });

    it('comes back at once when the new search shows its loading skeleton', async () => {
        // Given Expenses scrolled down with the header hidden
        const page = await openScrolledExpenses();

        // When Reports opens without results to show
        navigateTo(REPORTS);
        mockNavigation.isLoading = true;
        showSearch(page, REPORTS);

        // Then the header is back right away, since Expenses is gone
        expect(mockHeader.getTop()).toBe(HEADER_SHOWN_OFFSET);
    });

    it('comes back when the user returns before the other search is shown', async () => {
        // Given Expenses scrolled down with the header hidden, still on screen while Reports loads under it
        const page = await openScrolledExpenses();
        navigateTo(REPORTS);
        showSearch(page, REPORTS);

        // When the user goes back to Expenses before Reports lays out
        navigateTo(EXPENSES);
        showSearch(page, EXPENSES);

        // Then the header is back, since Expenses opens at its top
        expect(mockHeader.getTop()).toBe(HEADER_SHOWN_OFFSET);
    });

    it('moves only as far as the list when the user returns to results that still scroll', async () => {
        // Given Expenses, which went on scrolling while Reports loaded under it
        const page = await openScrolledExpenses();
        navigateTo(REPORTS);
        showSearch(page, REPORTS);
        await scrollList(EXPENSES, [2000, 3000]);

        // When the user goes back to Expenses, and it scrolls a little more before it reaches its top
        navigateTo(EXPENSES);
        showSearch(page, EXPENSES);
        await scrollList(EXPENSES, [3010]);

        // Then the header moves by that little, since the distance covered in the meantime would hide it at once
        expect(mockHeader.getTop()).toBe(HEADER_SHOWN_OFFSET - 10);
    });
});
