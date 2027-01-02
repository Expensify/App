import {renderHook} from '@testing-library/react-native';

import type {SearchQueryJSON} from '@components/Search/types';

import useSearchPageSetup from '@hooks/useSearchPageSetup';

import {saveLastSearchParams} from '@libs/actions/ReportNavigation';
import {markPendingSearchWrite, resetForTesting as resetPendingSearchWrite} from '@libs/pendingSearchWrite';
import type {SearchKey} from '@libs/SearchKeyUtils';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';
import {buildSearchQueryJSON, buildSearchQueryString, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import mockOnyxKeys from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';

import type * as ReactNavigation from '@react-navigation/native';

const mockClearSelectedTransactions = jest.fn<void, [number | boolean | undefined, boolean | undefined]>();
const mockOpenSearch = jest.fn<void, [unknown, number | undefined]>();
const mockSearch = jest.fn<void, unknown[]>();
const mockMarkPageRequestedSearch = jest.fn<void, unknown[]>();
const mockClearPageRequestedSearch = jest.fn<void, []>();
let mockSearchResults: SearchResults | undefined;
let mockIsOffline = false;
let mockLastFocusCallback: (() => void) | undefined;
// Held so a test can blur the page, not only focus it.
let mockFocusCleanups: Array<() => void> = [];
// Mutable so a test can move a real effect dependency and force the effect to run again.
let mockSearchKey: SearchKey | undefined;
// Mutable so a test can open a tab that was preloaded at idle.
let mockIsInPreloadedTab = false;
let mockShouldUseLiveData = false;
let mockIsLoadingApp = false;
let mockHasFreshSearchPageData: boolean | undefined;
let mockShouldReturnTripRooms = false;

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => {
        if (key === mockOnyxKeys.IS_LOADING_APP) {
            return [mockIsLoadingApp];
        }
        return [key === mockOnyxKeys.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA ? mockHasFreshSearchPageData : undefined];
    },
}));

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    return {
        ...actualNavigation,
        // Mirrors the real hook: the callback runs on focus and again whenever its identity changes.
        useFocusEffect: (callback: () => void | (() => void)) => {
            if (callback === mockLastFocusCallback) {
                return;
            }
            mockLastFocusCallback = callback;
            const cleanup = callback();
            if (typeof cleanup === 'function') {
                mockFocusCleanups.push(cleanup);
            }
        },
    };
});

jest.mock('@libs/actions/Search', () => ({
    search: (...args: unknown[]) => mockSearch(...args),
    openSearch: (...args: [unknown, number | undefined]) => mockOpenSearch(...args),
    markPageRequestedSearch: (...args: unknown[]) => mockMarkPageRequestedSearch(...args),
    clearPageRequestedSearch: () => mockClearPageRequestedSearch(),
    isFirstPageSearchInFlight: () => false,
}));

jest.mock('@libs/actions/ReportNavigation', () => ({
    saveLastSearchParams: jest.fn(),
}));

jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));

jest.mock('@hooks/useIsInPreloadedTab', () => () => mockIsInPreloadedTab);

jest.mock('@hooks/useSearchShouldCalculateTotals', () => () => false);
jest.mock('@hooks/useShouldReturnTripRooms', () => () => mockShouldReturnTripRooms);

jest.mock('@libs/SearchQueryUtils', () => ({
    ...jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils'),
    getSearchRootParamsFromRootState: jest.fn(),
}));

jest.mock('@libs/Navigation/navigationRef', () => ({getRootState: () => undefined}));

/** Puts `query` on the Search route, or removes the route's query when it is undefined. */
function mockRouteQuery(query: SearchQueryJSON | undefined) {
    jest.mocked(getSearchRootParamsFromRootState).mockReturnValue(query ? {q: buildSearchQueryString(query)} : undefined);
}

jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: () => ({shouldUseLiveData: mockShouldUseLiveData, currentSearchResults: mockSearchResults}),
    useSearchQueryContext: () => ({currentSearchKey: mockSearchKey}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
    useSearchSelectionContext: () => ({areAllMatchingItemsSelected: false}),
}));

const QUERY = 'type:expense sortBy:date sortOrder:desc';
const QUERY_B = 'type:expense sortBy:amount sortOrder:asc';
const queryJSON = buildSearchQueryJSON(QUERY);
const queryJSONB = buildSearchQueryJSON(QUERY_B);

/** A snapshot left behind by a failed request: `errors` present, no data, and no server verdict. */
function buildErroredSnapshot(hash: number): SearchResults {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            hash,
            isLoading: false,
            offset: 0,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            responseJsonCode: 0,
        },
        errors: {error: 'Oops... something went wrong'},
    } as unknown as SearchResults;
}

/**
 * Cached data with a request still in flight, as a reload during one leaves behind. With data simply
 * loaded the effect returns earlier and never reaches the token guard.
 */
function buildLoadedButPendingSnapshot(hash: number): SearchResults {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            hash,
            isLoading: true,
            offset: 0,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADING,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        },
        data: {},
    } as unknown as SearchResults;
}

/** Results the page already has on screen, as the idle tab preload leaves behind once its request finished. */
function buildLoadedSnapshot(hash: number): SearchResults {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            hash,
            isLoading: false,
            offset: 0,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        },
        data: {},
    } as unknown as SearchResults;
}

/** The hashes openSearch() was asked to clear, ignoring the plain calls that only load bank account data. */
function getClearedHashes() {
    return mockOpenSearch.mock.calls.map((call) => call[1]).filter((hash) => hash !== undefined);
}

const mockedSaveLastSearchParams = jest.mocked(saveLastSearchParams);

describe('useSearchPageSetup', () => {
    beforeEach(() => {
        mockRouteQuery(queryJSON);
        mockedSaveLastSearchParams.mockClear();
        mockClearSelectedTransactions.mockClear();
        mockOpenSearch.mockClear();
        mockSearch.mockClear();
        mockSearchResults = undefined;
        mockSearchKey = undefined;
        mockIsInPreloadedTab = false;
        mockShouldUseLiveData = false;
        mockIsOffline = false;
        mockIsLoadingApp = false;
        mockHasFreshSearchPageData = undefined;
        mockShouldReturnTripRooms = false;
        mockLastFocusCallback = undefined;
        mockMarkPageRequestedSearch.mockClear();
        mockClearPageRequestedSearch.mockClear();
        mockFocusCleanups = [];
        resetPendingSearchWrite();
    });

    it.each([
        [111, 222],
        [222, 111],
    ])('does not re-request account %s drafts while switching to account %s', (previousAccountID, nextAccountID) => {
        // Given a retained Drafts page with cached results from the previous account
        const previousQuery = buildSearchQueryJSON(`type:expense-report action:submit from:${previousAccountID}`);
        const nextQuery = buildSearchQueryJSON(`type:expense-report action:submit from:${nextAccountID}`);
        mockRouteQuery(previousQuery);
        mockSearchKey = CONST.SEARCH.SEARCH_KEYS.SUBMIT;
        mockSearchResults = buildLoadedSnapshot(previousQuery?.hash ?? 0);
        const {rerender} = renderHook(({query}) => useSearchPageSetup(query), {initialProps: {query: previousQuery}});
        mockSearch.mockClear();
        mockedSaveLastSearchParams.mockClear();
        mockMarkPageRequestedSearch.mockClear();

        // When switching accounts clears the snapshot before replacing the retained route query
        mockIsLoadingApp = true;
        mockSearchResults = undefined;
        rerender({query: previousQuery});

        // Then the old query cannot overwrite the next account's preferences or claim its first request
        expect(mockSearch).not.toHaveBeenCalled();
        expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();
        expect(mockMarkPageRequestedSearch).not.toHaveBeenCalled();

        // When the new account's query arrives, it must still wait for app loading to finish
        mockRouteQuery(nextQuery);
        rerender({query: nextQuery});
        expect(mockSearch).not.toHaveBeenCalled();
        expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();
        mockIsLoadingApp = false;
        rerender({query: nextQuery});

        // Then changing only the loading flag starts the new query and records its request
        expect(mockSearch).toHaveBeenCalledTimes(1);
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: nextQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT}));
        expect(mockedSaveLastSearchParams).toHaveBeenCalledTimes(1);
        expect(mockMarkPageRequestedSearch).toHaveBeenCalledWith(nextQuery?.hash, false);
    });

    it.each([false, true])('preserves the first preloaded-tab request while app loading blocks it (live data: %s)', (shouldUseLiveData) => {
        // Given a preloaded tab with cached data that needs a refresh when first opened
        mockIsInPreloadedTab = true;
        mockShouldUseLiveData = shouldUseLiveData;
        mockSearchResults = buildLoadedSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));

        // When the tab opens during app loading
        mockIsLoadingApp = true;
        mockIsInPreloadedTab = false;
        rerender({});

        // Then neither a request nor its tracking is consumed
        expect(mockSearch).not.toHaveBeenCalled();
        expect(mockMarkPageRequestedSearch).not.toHaveBeenCalled();
        expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();

        // When app loading finishes without any other dependency changing
        mockIsLoadingApp = false;
        rerender({});
        rerender({});

        // Then the first-open refresh still runs exactly once, including the live-data branch
        expect(mockSearch).toHaveBeenCalledTimes(1);
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON, offset: 0}));
    });

    it('requests the search page data on focus only until it has loaded in this session', () => {
        const getPlainOpenSearchCalls = () => mockOpenSearch.mock.calls.filter((call) => call[1] === undefined).length;

        // Given a session where the search page data was never loaded
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));

        // Then focusing Spend requests it
        expect(getPlainOpenSearchCalls()).toBe(1);

        // When the response lands and the focus callbacks run again, as the mocked useFocusEffect does on every render
        mockHasFreshSearchPageData = true;
        rerender({});
        rerender({});

        // Then the same data, which can hold thousands of workspaces, is not downloaded again
        expect(getPlainOpenSearchCalls()).toBe(1);

        // When clearing the cache drops the flag, as Onyx.clear does for RAM-only keys
        mockHasFreshSearchPageData = undefined;
        rerender({});

        // Then the next focus requests the data again, so Spend doesn't stay empty after a cache clear
        expect(getPlainOpenSearchCalls()).toBe(2);
    });

    it('requests the search page data again on focus after a reconnect refresh fails', () => {
        const getPlainOpenSearchCalls = () => mockOpenSearch.mock.calls.filter((call) => call[1] === undefined).length;

        // Given a session where the search page data already loaded, while offline
        mockHasFreshSearchPageData = true;
        mockIsOffline = true;
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
        expect(getPlainOpenSearchCalls()).toBe(0);

        // When the app comes back online, which refreshes the data
        mockIsOffline = false;
        rerender({});
        expect(getPlainOpenSearchCalls()).toBe(1);

        // When that refresh fails and its failureData clears the flag, then the page is focused again
        mockHasFreshSearchPageData = undefined;
        rerender({});

        // Then the focus retries the request instead of keeping the data from before the disconnect
        expect(getPlainOpenSearchCalls()).toBe(2);
    });

    it('defers inherited-error recovery without recording the hash while the app loads', () => {
        // Given a retained snapshot whose error belongs to an earlier visit
        mockIsLoadingApp = true;
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));

        // Then loading cannot clear the error or start a search
        expect(getClearedHashes()).toEqual([]);
        expect(mockSearch).not.toHaveBeenCalled();

        // When the app finishes loading
        mockIsLoadingApp = false;
        rerender({});

        // Then recovery still runs because the blocked effect did not mark the hash requested
        expect(getClearedHashes()).toEqual([queryJSON?.hash]);
    });

    it('claims the first page only when the page is the one requesting it', () => {
        // Given a query with no snapshot yet, so this page owns the first request
        renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});

        // Then it leaves a token, so the mount behind the skeleton does not repeat the request
        expect(mockMarkPageRequestedSearch).toHaveBeenCalledTimes(1);
        expect(mockMarkPageRequestedSearch).toHaveBeenCalledWith(queryJSON?.hash, false);
    });

    it('does not claim the first page when data is already on screen', () => {
        // Given cached data with a request still in flight, so Search is mounted while the page restarts it
        mockSearchResults = buildLoadedButPendingSnapshot(queryJSON?.hash ?? 0);

        // When the page sets up
        renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});

        // Then it requests the page but leaves no token, which would only silence the next revisit
        expect(mockSearch).toHaveBeenCalledTimes(1);
        expect(mockMarkPageRequestedSearch).not.toHaveBeenCalled();
    });

    it('drops the token when the page loses focus', () => {
        // Given the page set up and claimed its first page
        renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});
        expect(mockClearPageRequestedSearch).not.toHaveBeenCalled();

        // When the user navigates away, which runs the focus effect's cleanup
        for (const cleanup of mockFocusCleanups) {
            cleanup();
        }

        // Then the claim is dropped, so a response landing while away cannot silence the refresh on return
        expect(mockClearPageRequestedSearch).toHaveBeenCalledTimes(1);
    });

    it('leaves an error produced by this page alone', () => {
        // Given a query with no snapshot yet, so the page requests it itself
        renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});
        expect(mockSearch).toHaveBeenCalledTimes(1);

        // When that request fails and leaves an error behind
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        mockSearchKey = CONST.SEARCH.SEARCH_KEYS.EXPENSES;

        // Then the error stays, because it is the outcome the user asked for and clearing it would race the
        // request's own bookkeeping, which declines a fresh request while the failed one is still being torn down
        expect(getClearedHashes()).toEqual([]);
    });

    it('clears a snapshot left errored by an earlier session', () => {
        // Given an errored snapshot the page inherited rather than produced
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);

        // When the page opens
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then the error is dropped, because errored and terminal reads as resolved and nothing would request again
        expect(getClearedHashes()).toEqual([queryJSON?.hash]);
    });

    it('leaves a failed refresh of cached results alone', () => {
        // Given cached results on screen, so the page skips its own request and the mounted Search refreshes them
        mockSearchResults = buildLoadedSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
        expect(mockSearch).not.toHaveBeenCalled();

        // When that refresh fails and writes an error over the cached data
        mockSearchResults = {...buildLoadedSnapshot(queryJSON?.hash ?? 0), errors: {error: 'Oops... something went wrong'}};
        rerender({});

        // Then the error stays, so the user sees "Refresh needed" instead of the stale list
        expect(getClearedHashes()).toEqual([]);
    });

    it('keeps a failed refresh when the user switches to another query and back', () => {
        // Given cached results whose refresh failed while the page was open
        mockSearchResults = buildLoadedSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});
        mockSearchResults = {...buildLoadedSnapshot(queryJSON?.hash ?? 0), errors: {error: 'Oops... something went wrong'}};
        rerender({queryJSON});

        // When the user switches to another tab and comes back to the failed one
        mockSearchResults = buildLoadedSnapshot(queryJSONB?.hash ?? 0);
        rerender({queryJSON: queryJSONB});
        mockSearchResults = {...buildLoadedSnapshot(queryJSON?.hash ?? 0), errors: {error: 'Oops... something went wrong'}};
        rerender({queryJSON});

        // Then the error is still kept, because the same page already owns that query
        expect(getClearedHashes()).toEqual([]);
    });

    it('clears an error left on cached results by an earlier session', () => {
        // Given cached results that already carry an error when the page opens
        mockSearchResults = {...buildLoadedSnapshot(queryJSON?.hash ?? 0), errors: {error: 'Oops... something went wrong'}};

        // When the page opens
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then the inherited error is still dropped once, so the query can be requested again
        expect(getClearedHashes()).toEqual([queryJSON?.hash]);
    });

    it('clears the selection when the search itself changes', () => {
        const {rerender} = renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});
        mockClearSelectedTransactions.mockClear();

        rerender({queryJSON: queryJSONB});

        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(queryJSONB?.hash);
    });

    it('does not clear the same hash twice when the failure comes straight back', () => {
        // Given an inherited error that has just been cleared
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
        mockSearchResults = undefined;
        rerender({});

        // When the request that followed the clear fails and writes the error back
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        mockSearchKey = CONST.SEARCH.SEARCH_KEYS.EXPENSES;
        rerender({});

        // Then it is left alone, so the page settles on the error view instead of looping request and failure
        expect(getClearedHashes()).toEqual([queryJSON?.hash]);
    });

    it('does not clear a query the server rejected as malformed', () => {
        // Given a snapshot errored with the server's verdict that the query itself is invalid
        const snapshot = buildErroredSnapshot(queryJSON?.hash ?? 0);
        mockSearchResults = {...snapshot, search: {...snapshot.search, responseJsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY}};

        // When the page opens
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then nothing is cleared, because re-sending a query the server already rejected cannot succeed
        expect(getClearedHashes()).toEqual([]);
    });

    it('does not clear while offline', () => {
        // Given an errored snapshot and no connection
        mockIsOffline = true;
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);

        // When the page opens
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then nothing is cleared, because the request that would reload the data cannot run offline
        expect(getClearedHashes()).toEqual([]);
    });

    it('leaves a healthy snapshot alone', () => {
        // Given a snapshot carrying no errors
        const snapshot = buildErroredSnapshot(queryJSON?.hash ?? 0);
        mockSearchResults = {...snapshot, errors: undefined};

        // When the page opens
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then nothing is cleared, so a working query never pays for this recovery
        expect(getClearedHashes()).toEqual([]);
    });

    it('does not blame the previous query for the one being opened', () => {
        // Given a snapshot still belonging to the errored query being navigated away from
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);

        // When a different query opens while the snapshot still lags behind
        renderHook(() => useSearchPageSetup(queryJSONB));

        // Then nothing is cleared, because writing a snapshot for a query that never failed makes the page read it
        // as a real result and render its empty state
        expect(getClearedHashes()).toEqual([]);
    });

    it('tracks the clear per hash', () => {
        // Given an errored query that has already been cleared
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        const {rerender} = renderHook(({queryJSON: currentQueryJSON}) => useSearchPageSetup(currentQueryJSON), {initialProps: {queryJSON}});

        // When a second, independently errored query opens and the first one is returned to
        mockSearchResults = buildErroredSnapshot(queryJSONB?.hash ?? 0);
        rerender({queryJSON: queryJSONB});
        mockSearchResults = buildErroredSnapshot(queryJSON?.hash ?? 0);
        rerender({queryJSON});

        // Then each query got exactly one clear, so switching back and forth cannot re-request forever
        expect(getClearedHashes()).toEqual([queryJSON?.hash, queryJSONB?.hash]);
    });
    it('requests trip rooms when the provider drops grouping from the route query', () => {
        // Given a grouped trip route that SearchQueryProvider normalizes for the trip rooms beta
        mockRouteQuery(buildSearchQueryJSON('type:trip group-by:from'));
        const tripQuery = buildSearchQueryJSON('type:trip');
        mockShouldReturnTripRooms = true;

        // When the normalized query reaches page setup
        renderHook(() => useSearchPageSetup(tripQuery));

        // Then grouping differences cannot block a legitimate trip search
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: tripQuery, shouldReturnTripRooms: true, shouldSaveRecentSearch: true}));
    });

    it('requests the default query when the Search route has no query', () => {
        // Given a Search route opened without `q`, which navigation resolves to no query while the provider falls back to the default
        mockRouteQuery(undefined);

        // When the default query reaches page setup
        renderHook(() => useSearchPageSetup(queryJSON));

        // Then the missing route query cannot hold the page in its loading state
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON, shouldSaveRecentSearch: true}));
        expect(mockedSaveLastSearchParams).toHaveBeenCalledWith(expect.objectContaining({queryJSON}));
    });

    describe('in a tab preloaded at idle', () => {
        it.each([false, true])('does not save the preloaded query while the submitted route reaches context (cached: %s)', (isCached) => {
            // Given Home has built Spend with its default query and Search Router submits a different query
            const submittedQuery = buildSearchQueryJSON(isCached ? 'type:expense merchant:hotel' : 'type:expense merchant:coffee');
            mockIsInPreloadedTab = true;
            mockSearchResults = isCached ? buildLoadedSnapshot(queryJSON?.hash ?? 0) : undefined;
            const {rerender} = renderHook(({query}) => useSearchPageSetup(query), {initialProps: {query: queryJSON}});
            mockRouteQuery(submittedQuery);

            // When Spend unfreezes before the root navigation subscription publishes the submitted query
            mockIsInPreloadedTab = false;
            rerender({query: queryJSON});

            // Then the stale default cannot save preferences, claim a request, or enter recent searches
            expect(mockSearch).not.toHaveBeenCalled();
            expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();
            expect(mockMarkPageRequestedSearch).not.toHaveBeenCalled();

            // When context catches up, even cached results still need the first visit's recent search
            mockSearchResults = isCached ? buildLoadedSnapshot(submittedQuery?.hash ?? 0) : undefined;
            rerender({query: submittedQuery});

            // Then only the query the user submitted is requested and saved
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: submittedQuery, shouldSaveRecentSearch: true, shouldShowLoading: !isCached}));
            expect(mockedSaveLastSearchParams).toHaveBeenCalledWith(expect.objectContaining({queryJSON: submittedQuery}));
        });

        it('holds the request and the saved search params until the preloaded tab is opened', () => {
            // Given a preloaded tab with nothing cached for its query, which no other test has saved yet
            const uncachedQueryJSON = buildSearchQueryJSON('type:expense status:drafts');
            mockRouteQuery(uncachedQueryJSON);
            mockIsInPreloadedTab = true;
            const {rerender} = renderHook(() => useSearchPageSetup(uncachedQueryJSON));

            // Then nothing is requested or written while the user has not opened the tab
            expect(mockSearch).not.toHaveBeenCalled();
            expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();

            // When the user opens the tab
            mockIsInPreloadedTab = false;
            rerender({});

            // Then the page requests the query once, as on a normal visit, and records it as a recent search
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0, shouldSaveRecentSearch: true}));
            expect(mockSearch).not.toHaveBeenCalledWith(expect.objectContaining({shouldShowLoading: false}));
            expect(mockedSaveLastSearchParams).toHaveBeenCalledTimes(1);
        });

        it('refreshes the query and records it as a recent search once, when the preloaded tab is first opened', () => {
            // Given a preloaded tab built from cached results, so the page has nothing to request yet
            mockIsInPreloadedTab = true;
            mockSearchResults = buildLoadedSnapshot(queryJSON?.hash ?? 0);
            const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
            expect(mockSearch).not.toHaveBeenCalled();

            // When the user opens the tab
            mockIsInPreloadedTab = false;
            rerender({});

            // Then the page refreshes the query like a normal visit would, records the recent search, and keeps the preloaded
            // results on screen instead of flashing a loading state over them
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0, shouldSaveRecentSearch: true, shouldShowLoading: false}));

            // And a later render does not repeat it
            rerender({});
            expect(mockSearch).toHaveBeenCalledTimes(1);
        });

        it('does not refresh cached results when a submit opens the preloaded tab before its create request is sent', () => {
            // Given a preloaded tab with cached results, and a submit whose expense is not written yet
            mockIsInPreloadedTab = true;
            mockSearchResults = buildLoadedSnapshot(queryJSON?.hash ?? 0);
            const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
            markPendingSearchWrite();

            // When the submit opens the tab
            mockIsInPreloadedTab = false;
            rerender({});

            // Then no request is sent, so a stale response cannot overwrite the new expense's optimistic row
            expect(mockSearch).not.toHaveBeenCalled();
        });

        it('requests a to-do search once when the preloaded tab is first opened', () => {
            // Given a preloaded tab showing a to-do search, which reads live rows and is otherwise requested by Search on mount
            mockIsInPreloadedTab = true;
            mockShouldUseLiveData = true;
            const {rerender} = renderHook(() => useSearchPageSetup(queryJSON));
            expect(mockSearch).not.toHaveBeenCalled();

            // When the user opens the tab
            mockIsInPreloadedTab = false;
            rerender({});
            rerender({});

            // Then its first page is requested once, without saving it as a recent search, like Search does for a to-do on mount
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0}));
            expect(mockSearch).not.toHaveBeenCalledWith(expect.objectContaining({shouldSaveRecentSearch: true}));
            expect(mockedSaveLastSearchParams).not.toHaveBeenCalled();
        });

        it('requests only the submitted to-do search when a submit opens the preloaded tab', () => {
            // Given a preloaded to-do tab built with its default query, and Search Router submitting a different to-do query
            const submittedQuery = buildSearchQueryJSON('type:expense-report action:approve');
            mockIsInPreloadedTab = true;
            mockShouldUseLiveData = true;
            const {rerender} = renderHook(({query}) => useSearchPageSetup(query), {initialProps: {query: queryJSON}});
            mockRouteQuery(submittedQuery);

            // When the tab unfreezes before the submitted query reaches context
            mockIsInPreloadedTab = false;
            rerender({query: queryJSON});

            // Then the stale default is not requested
            expect(mockSearch).not.toHaveBeenCalled();

            // When context catches up with the submitted query
            rerender({query: submittedQuery});
            rerender({query: submittedQuery});

            // Then the submitted query gets the tab's one first-open request
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: submittedQuery, offset: 0}));
        });
    });
});
