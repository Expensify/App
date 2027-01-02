import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import {saveLastSearchParams} from '@libs/actions/ReportNavigation';
import {clearPageRequestedSearch, isFirstPageSearchInFlight, markPageRequestedSearch, openSearch, search} from '@libs/actions/Search';
import {shouldHideBillSearch} from '@libs/BillUtils';
import getSearchRowsHash from '@libs/getSearchRowsHash';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import navigationRef from '@libs/Navigation/navigationRef';
import {hasPendingSearchWrite} from '@libs/pendingSearchWrite';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, getQueryJSONWithoutTripGroupBy, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded, isSearchPending} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useFocusEffect} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

import useIsInPreloadedTab from './useIsInPreloadedTab';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePrevious from './usePrevious';
import useSearchShouldCalculateTotals from './useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';
import useShowSearchSnapshots from './useShowSearchSnapshots';

// Gates the save below to real hash changes so snapshot-loading re-fires don't wipe fields
// (hasMoreResults) maintained by report-browsing callers.
let lastSavedSearchHash: number | undefined;

// A response that lands while the user is away can be old by the time they return, so the mount must refresh then.
function dropPageRequestOnBlur() {
    return clearPageRequestedSearch;
}

/**
 * Handles page-level setup for Search that must happen before the Search component mounts:
 * - Clears selected transactions when the query changes
 * - Fires the search() API call so data starts loading alongside the skeleton
 * - Fires openSearch() on focus until its data has loaded in this session, and to clear a stale failure left on the snapshot
 * - Re-fires openSearch() when coming back online
 */
function useSearchPageSetup(queryJSON: Readonly<SearchQueryJSON> | undefined, isSearchMountedForQuery?: (query: SearchQueryJSON) => boolean) {
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const {isOffline} = useNetwork();
    const prevIsOffline = usePrevious(isOffline);
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {shouldUseLiveData, currentSearchResults} = useSearchResultsContext();
    const {currentSearchKey, currentDefaultSearchQueryJSON} = useSearchQueryContext();
    const {areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isBillPayBetaEnabledOrUnknown = isBetaEnabledOrUnknown(CONST.BETAS.NEW_DOT_BILL_PAY);
    const isBillSearchBlocked = shouldHideBillSearch(queryJSON?.type, isBillPayBetaEnabledOrUnknown === true);
    const isInPreloadedTab = useIsInPreloadedTab();
    // Set while the tab is preloaded and kept until its first-open request goes out, which can take more than one render.
    const isFirstOpenOfPreloadedTabRef = useRef(false);

    const hash = queryJSON?.hash;
    // Without this, a plain page-level fetch during active select-all clears totals on arrival
    // (shouldClearTotals in getOnyxLoadingData), wiping a total the Search-internal effect already fetched.
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true, areAllMatchingItemsSelected);
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryJSON?.type);

    // Derived primitives so effects do not depend on the whole snapshot object (new reference every
    // Onyx merge) while exhaustive-deps still sees every transition that matters for firing search().
    const isSnapshotDataLoaded = queryJSON ? isSearchDataLoaded(currentSearchResults, queryJSON) : false;
    // Keep `isLoading` as a dependency so an unresolved search retries when temporary search prevention changes it to false.
    const isSnapshotSearchLoading = !!currentSearchResults?.search?.isLoading;
    const isInitialSearchPending = isSearchPending(currentSearchResults) && (currentSearchResults?.search?.offset ?? 0) === 0;

    // During a query change the snapshot can still be the previous query's, like isSearchDataLoaded guards against.
    const isSnapshotForCurrentQuery = currentSearchResults?.search?.hash === hash;

    // The server already judged the query itself malformed, so re-sending it cannot succeed.
    const isInvalidQuery = currentSearchResults?.search?.responseJsonCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY;

    // Offline is out because the request that would reload the data cannot run there.
    const hasErrorToClear = isSnapshotForCurrentQuery && !isEmptyObject(currentSearchResults?.errors) && !isInvalidQuery && !isOffline;

    // Hashes this page requested, so an error can be traced to the attempt that produced it.
    const requestedHashesRef = useRef<Set<number>>(new Set());

    // The hash this page has shown since the user last came to Search. Its recent search was saved on arrival, so a later refetch need not save it again.
    const shownHashRef = useRef<number | undefined>(undefined);

    // The search that the selection was last checked against
    const selectionSearchRef = useRef<{hash: number | undefined; rowsHash: number | undefined; searchKey: SearchKey | undefined} | undefined>(undefined);
    const rowsHash = queryJSON && getSearchRowsHash(queryJSON);

    // Clear selected transactions when navigating to a different search query
    function clearOnHashChange() {
        if (hash === undefined) {
            return;
        }
        // Other columns keep the rows of the same search, so the selection stays too
        const selectionSearch = selectionSearchRef.current;
        if (selectionSearch && selectionSearch.hash !== hash && selectionSearch.rowsHash === rowsHash && selectionSearch.searchKey === currentSearchKey) {
            return;
        }
        clearSelectedTransactions(hash);
    }

    useFocusEffect(clearOnHashChange);

    // useEffect supplements useFocusEffect: it handles both the initial mount
    // and cases where route params change without a navigation event (e.g. sorting).
    useEffect(clearOnHashChange, [hash, rowsHash, currentSearchKey, clearSelectedTransactions]);

    // Runs after both effects above, which still need the previous search.
    useEffect(() => {
        selectionSearchRef.current = {hash, rowsHash, searchKey: currentSearchKey};
    }, [hash, rowsHash, currentSearchKey]);

    useEffect(() => {
        if (!isInPreloadedTab) {
            return;
        }
        isFirstOpenOfPreloadedTabRef.current = true;
    }, [isInPreloadedTab]);

    // An unmodified saved or suggested search keeps its snapshot outside the cache cap
    const isSavedOrSuggestedQuery = hash !== undefined && currentDefaultSearchQueryJSON?.hash === hash;

    // A cached query is shown without a new request, so showing it has to mark its snapshot as used here
    useShowSearchSnapshots(hash === undefined || isInPreloadedTab ? undefined : [hash], isSavedOrSuggestedQuery);

    // Fire search() when the query changes (hash). This runs at the page level so the
    // API request starts in parallel with the skeleton, before Search mounts its 14+ useOnyx hooks.
    useEffect(() => {
        // A preloaded tab builds from cached results only. The request, saved params and recent search wait until it is opened.
        // Account switches clear snapshots before replacing the retained page's query.
        // Bill searches stay out of Auth until the user's newDotBillPay beta is confirmed enabled.
        if (isLoadingApp || !queryJSON || hash === undefined || isOffline || isInPreloadedTab || isBillSearchBlocked) {
            return;
        }

        // The preloaded page can unfreeze before SearchQueryProvider receives the submitted route params.
        const navigationParams = getSearchRootParamsFromRootState(navigationRef.getRootState(), false);
        const navigationQuery = navigationParams ? buildSearchQueryJSON(navigationParams.q, navigationParams.rawQuery) : undefined;
        // Same resolver as SearchQueryProvider: no Search route, or one without `q`, resolves to undefined and never blocks.
        if (navigationQuery && hash !== getQueryJSONWithoutTripGroupBy(navigationQuery, shouldReturnTripRooms)?.hash) {
            return;
        }

        const isFirstOpenOfPreloadedTab = isFirstOpenOfPreloadedTabRef.current;

        if (shouldUseLiveData) {
            // Search requests live (to-do) results on mount, which a hidden preloaded tab skips, so its first open requests them here.
            if (isFirstOpenOfPreloadedTab) {
                isFirstOpenOfPreloadedTabRef.current = false;
                search({queryJSON, searchKey: currentSearchKey, offset: 0, shouldCalculateTotals, isLoading: false});
            }
            return;
        }

        // Must run even on cached snapshots, else SearchTabButton's Onyx fallback restores
        // a stale query after a tab switch (e.g. filter reappears after Reset).
        if (lastSavedSearchHash !== hash) {
            saveLastSearchParams({queryJSON, offset: 0, searchKey: currentSearchKey, hasMoreResults: false});
            lastSavedSearchHash = hash;
        }

        // A pending initial request may be stale after reload and can be restarted through request deduplication.
        // Pagination must not restart page one.
        // First open of a preloaded tab refreshes its cached results and saves the recent search, with no loading state over them.
        if (isSnapshotDataLoaded && !isInitialSearchPending && !isFirstOpenOfPreloadedTab) {
            // Native keeps background tabs rendering, so an offscreen update must not count as the user seeing the results.
            if (isSearchTopmostFullScreenRoute()) {
                shownHashRef.current = hash;
            }
            return;
        }

        // A refetch started elsewhere (auto-refetch, post-action refresh) marks the shown snapshot pending, which reopens the guard above.
        // Requesting again would only re-fire that refetch with the save flag, which this visit already sent.
        if (!isFirstOpenOfPreloadedTab && isSnapshotDataLoaded && shownHashRef.current === hash && isFirstPageSearchInFlight(queryJSON, shouldCalculateTotals, shouldReturnTripRooms)) {
            return;
        }

        isFirstOpenOfPreloadedTabRef.current = false;

        const shouldSkipWaitForWrites = hasPendingSearchWrite();

        // While a submit's write is pending, the first open keeps the cached results instead of refreshing them.
        if (isFirstOpenOfPreloadedTab && isSnapshotDataLoaded && shouldSkipWaitForWrites) {
            return;
        }
        requestedHashesRef.current.add(hash);
        // Claim a request for the upcoming mount. A wide expense table can already be mounted for an unloaded sort,
        // and a claim left by that reused list would skip a later refresh.
        if (!isSnapshotDataLoaded && !isSearchMountedForQuery?.(queryJSON)) {
            markPageRequestedSearch(hash, shouldCalculateTotals);
        }
        search({
            queryJSON,
            searchKey: currentSearchKey,
            offset: 0,
            shouldCalculateTotals,
            isLoading: false,
            skipWaitForWrites: shouldSkipWaitForWrites,
            shouldSaveRecentSearch: true,
            shouldReturnTripRooms,
            shouldShowLoading: !(isFirstOpenOfPreloadedTab && isSnapshotDataLoaded),
        });
    }, [
        hash,
        isOffline,
        shouldUseLiveData,
        queryJSON,
        isSnapshotDataLoaded,
        isSnapshotSearchLoading,
        isInitialSearchPending,
        currentSearchKey,
        shouldCalculateTotals,
        shouldReturnTripRooms,
        isInPreloadedTab,
        isLoadingApp,
        isBillSearchBlocked,
        isSearchMountedForQuery,
    ]);

    useFocusEffect(dropPageRequestOnBlur);

    // Returning to a cached query changes nothing the fetch effect depends on, so the shown hash is set here.
    // An RHP over Search blurs the page while the user is still on it, so only leaving Search for another fullscreen page counts.
    function trackShownHash() {
        if (isSnapshotDataLoaded && !isInitialSearchPending) {
            shownHashRef.current = hash;
        }

        return () => {
            if (isSearchTopmostFullScreenRoute()) {
                return;
            }
            shownHashRef.current = undefined;
        };
    }

    useFocusEffect(trackShownHash);

    // The response holds every workspace the user belongs to and doesn't change between focuses, so a focus only
    // requests it until it has loaded. Clearing the cache drops the flag, and coming back online requests it below.
    const [hasFreshSearchPageData] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA);
    function requestSearchPageData() {
        if (hasFreshSearchPageData) {
            return;
        }
        openSearch();
    }
    useFocusEffect(requestSearchPageData);

    // Drop an error this page inherited rather than produced, so the effect above can request the query again.
    useEffect(() => {
        if (isLoadingApp || !hasErrorToClear || hash === undefined || requestedHashesRef.current.has(hash)) {
            return;
        }
        requestedHashesRef.current.add(hash);
        openSearch(undefined, hash);
    }, [hasErrorToClear, hash, isLoadingApp]);

    useEffect(() => {
        if (!prevIsOffline || isOffline) {
            return;
        }
        openSearch();
    }, [isOffline, prevIsOffline]);
}

export default useSearchPageSetup;
