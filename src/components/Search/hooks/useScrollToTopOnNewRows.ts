/** Scrolls a Search list that stays mounted for another search back to the top, unless that search shows the same rows. */
import {SearchShouldUseLiveDataContext} from '@components/Search/SearchContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import usePrevious from '@hooks/usePrevious';

import CONST from '@src/CONST';

import type {FlashListRef} from '@shopify/flash-list';
import type {RefObject} from 'react';

import {use, useLayoutEffect} from 'react';

type UseScrollToTopOnNewRowsParams = {
    listRef: RefObject<FlashListRef<SearchListItem> | null>;

    queryJSON: SearchQueryJSON;

    /** Hash of the search that the rows come from. A sorted list still shows the rows of the previous search until its results arrive. */
    resultsHash: number;

    rowCount: number;
};

function useScrollToTopOnNewRows({listRef, queryJSON, resultsHash, rowCount}: UseScrollToTopOnNewRowsParams) {
    const {isOffline} = useNetwork();
    const shouldUseLiveData = use(SearchShouldUseLiveDataContext);
    const previousQueryJSON = usePrevious(queryJSON);
    const previousResultsHash = usePrevious(resultsHash);
    const previousRowCount = usePrevious(rowCount);
    const hasSameSort = previousQueryJSON.sortBy === queryJSON.sortBy && previousQueryJSON.sortOrder === queryJSON.sortOrder;
    // A list only stays mounted for another sort or other columns. Other columns keep the rows and their order, so the list can stay where the user scrolled it.
    // With more than one page loaded it can't, because the new search only answers with page one. Offline there is no answer, and it doesn't replace live rows, so neither list gets shorter.
    const canKeepScrollPosition = previousQueryJSON.hash !== queryJSON.hash && hasSameSort && (isOffline || shouldUseLiveData || previousRowCount <= CONST.SEARCH.RESULTS_PAGE_SIZE);

    useLayoutEffect(() => {
        if (canKeepScrollPosition || (previousQueryJSON.hash === queryJSON.hash && previousResultsHash === resultsHash)) {
            return;
        }
        // A reused list keeps its old offset, which could trigger page two as soon as the sorted first page arrives.
        listRef.current?.scrollToOffset({offset: 0, animated: false});
    }, [listRef, canKeepScrollPosition, previousQueryJSON.hash, previousResultsHash, queryJSON.hash, resultsHash]);
}

export default useScrollToTopOnNewRows;
