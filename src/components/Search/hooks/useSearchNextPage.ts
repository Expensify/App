import type {LoadNextPageOptions, LoadNextPageResult, SearchNextPageState, SearchQueryJSON} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import {search} from '@libs/actions/Search';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {isSearchPending} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type SearchResults from '@src/types/onyx/SearchResults';

import {useState} from 'react';

import useLiveRowLimit from './useLiveRowLimit';

/**
 * Paging of the current search. It lives in SearchResultsProvider so the Search list and the report navigation arrows
 * read one cursor and send the same request, whether or not the list is mounted.
 */

type UseSearchNextPageParams = {
    queryJSON: Readonly<SearchQueryJSON> | undefined;
    searchKey: SearchKey | undefined;
    searchResults: SearchResults | undefined;
    shouldUseLiveData: boolean;
};

type SearchNextPage = {
    nextPageState: SearchNextPageState;
    loadNextPage: (options: LoadNextPageOptions) => LoadNextPageResult;
};

function useSearchNextPage({queryJSON, searchKey, searchResults, shouldUseLiveData}: UseSearchNextPageParams): SearchNextPage {
    const {isOffline} = useNetwork();
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryJSON?.type);

    const hash = queryJSON?.hash;
    const isForOtherSearch = searchResults?.search?.hash !== undefined && searchResults.search.hash !== hash;
    const searchInfo = isForOtherSearch ? undefined : searchResults?.search;
    const snapshotOffset = searchInfo?.offset;
    const hasMoreResults = !!searchInfo?.hasMoreResults;
    const isSnapshotPending = !isForOtherSearch && isSearchPending(searchResults);

    // a page left running before a reload is still in flight, so wait for it rather than revealing or skipping its rows
    const isLivePageRunning = shouldUseLiveData && isSnapshotPending && (snapshotOffset ?? 0) > 0;
    const runningLivePageOffset = isLivePageRunning ? snapshotOffset : undefined;
    // live paging owns its in-flight flag, keyed to the offset it asked for so other searches on this hash don't read as ours
    const [livePageHash, setLivePageHash] = useState(hash);
    const [storedLivePageOffset, setLivePageOffset] = useState(runningLivePageOffset);
    const [storedIsLivePageAdopted, setIsLivePageAdopted] = useState(isLivePageRunning);
    let livePageOffset = storedLivePageOffset;
    let isLivePageAdopted = storedIsLivePageAdopted;
    if (livePageHash !== hash) {
        livePageOffset = runningLivePageOffset;
        isLivePageAdopted = isLivePageRunning;
        setLivePageHash(hash);
        setLivePageOffset(livePageOffset);
        setIsLivePageAdopted(isLivePageAdopted);
    }
    // gate on state: loading so it self-clears — Onyx resolves loading on every response
    const isLivePageInFlight = shouldUseLiveData && livePageOffset !== undefined && livePageOffset === snapshotOffset && isSnapshotPending;
    // once the adopted page settles, a later page in flight is ours and must not be re-asked
    if (isLivePageAdopted && !isLivePageInFlight) {
        isLivePageAdopted = false;
        setIsLivePageAdopted(false);
    }

    // live results drop `errors`, so the response code is the only failure signal left
    const didLastPageFail = typeof searchInfo?.responseJsonCode === 'number';

    const {liveRowLimit, answeredOffset: answeredLiveOffset, revealNextPage: revealNextLivePage} = useLiveRowLimit(snapshotOffset, isSnapshotPending || didLastPageFail, hash);

    const isLoadingNextPage = shouldUseLiveData ? isLivePageInFlight : !!searchInfo?.isLoading;

    // A first-page response replaces the snapshot rather than appending to it, so the next page follows the snapshot's
    // own cursor. Live rows don't come from the snapshot, so live paging follows the pages that answered instead.
    let loadedOffset = answeredLiveOffset;
    let answeredOffset = answeredLiveOffset;
    if (!shouldUseLiveData) {
        const snapshotCursor = snapshotOffset ?? 0;
        const previousPageOffset = Math.max(0, snapshotCursor - CONST.SEARCH.RESULTS_PAGE_SIZE);
        loadedOffset = didLastPageFail ? previousPageOffset : snapshotCursor;
        answeredOffset = didLastPageFail || isSnapshotPending ? previousPageOffset : snapshotCursor;
    }

    const loadNextPage = ({rowCount, shouldCalculateTotals = false, shouldRetryFailedPage = true, skipWaitForWrites = false}: LoadNextPageOptions): LoadNextPageResult => {
        if (!queryJSON) {
            return undefined;
        }
        const nextOffset = loadedOffset + CONST.SEARCH.RESULTS_PAGE_SIZE;
        const requestNextPage = () => search({queryJSON, searchKey, offset: nextOffset, shouldCalculateTotals, isLoading: false, skipWaitForWrites, shouldReturnTripRooms});

        // a failed page never writes `hasMoreResults`, and a failure doesn't mean the server is out of rows
        if (!hasMoreResults && !didLastPageFail) {
            // before the first answer `hasMoreResults` is only the default, so wait for the server to say it is out of pages;
            // no `state` means no request for this tab has even gone out yet
            const hasLiveSearchStarted = searchInfo?.state !== undefined;
            if (shouldUseLiveData && (!hasLiveSearchStarted || (isSnapshotPending && !isOffline))) {
                return {wantedOffset: nextOffset, isRequested: false};
            }
            // the server has nothing left, but the live scan can still hold rows past the cap: page those in locally
            if (shouldUseLiveData && rowCount > liveRowLimit) {
                revealNextLivePage();
            }
            return {wantedOffset: undefined, isRequested: false};
        }

        if (didLastPageFail && !shouldRetryFailedPage) {
            return undefined;
        }

        // a caller can ask again mid-flight; recording the next offset would chase past the loading page
        if (shouldUseLiveData && isLoadingNextPage) {
            // a reload strands an adopted page in loading, so re-ask it once; search() drops it if it is still running
            if (isLivePageAdopted && !isOffline) {
                setIsLivePageAdopted(false);
                requestNextPage();
            }
            return undefined;
        }

        if (!shouldUseLiveData && loadedOffset > rowCount - CONST.SEARCH.RESULTS_PAGE_SIZE) {
            return undefined;
        }

        // Offline, the request would only fail and leave an error on the snapshot. Hold the page until reconnect.
        if (isLoadingNextPage || isOffline) {
            return {wantedOffset: nextOffset, isRequested: false};
        }

        requestNextPage();
        // offline path returned above, so we never arm with no request running
        if (shouldUseLiveData) {
            setLivePageOffset(nextOffset);
        }
        return {wantedOffset: nextOffset, isRequested: true};
    };

    return {
        nextPageState: {canLoadNextPage: hasMoreResults || didLastPageFail, isLoadingNextPage, didLastPageFail, loadedOffset, answeredOffset, liveRowLimit},
        loadNextPage,
    };
}

export default useSearchNextPage;
