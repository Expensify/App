// The results of a Spend tab the user is not on yet, shown while a swipe pulls the tab in. It renders the real list from what is
// already on the device, with its own Search contexts, so it neither requests a search nor changes the search the page is on.
import {DEFAULT_SCROLL_OFFSET_CONTEXT, ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import Search from '@components/Search';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import SearchFiltersBarNarrow from '@components/Search/SearchPageHeader/SearchFiltersBarNarrow';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';
import {SearchSelectionProvider} from '@components/Search/SearchSelectionProvider';
import type {SearchQueryJSON} from '@components/Search/types';
import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';

import useFilterFormValues from '@hooks/useFilterFormValues';
import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';
import useOnyx from '@hooks/useOnyx';
import useSearchListContentContainerStyle from '@hooks/useSearchListContentContainerStyle';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, getQueryJSONWithoutTripGroupBy, hasFiltersChangedFromDefault} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded} from '@libs/SearchUIUtils';

import FloatingFiltersBar from '@pages/Search/SearchPageNarrow/FloatingFiltersBar';

import ONYXKEYS from '@src/ONYXKEYS';
import {hasVisibleFilterChipsSelector} from '@src/selectors/AdvancedSearchFiltersForm';

import type {SharedValue} from 'react-native-reanimated';

import React, {useState} from 'react';

import {useSearchTypeMenuTabsActions} from './SearchTypeMenuTabsContext';

type SearchTabPeekProps = {
    searchKey: SearchKey;

    /** How far the header is scrolled away */
    topBarOffset: SharedValue<number>;
};

type SearchTabPeekResultsProps = {
    queryJSON: SearchQueryJSON;
    hasFilterBars: boolean;
};

function SearchTabPeekResults({queryJSON, hasFilterBars}: SearchTabPeekResultsProps) {
    const {currentSearchResults, shouldUseLiveData} = useSearchResultsContext();
    const contentContainerStyle = useSearchListContentContainerStyle(hasFilterBars);

    if (!shouldUseLiveData && (!currentSearchResults?.data || !isSearchDataLoaded(currentSearchResults, queryJSON))) {
        return (
            <SearchRowSkeleton
                shouldAnimate
                containerStyle={contentContainerStyle}
            />
        );
    }

    return (
        <Search
            searchResults={currentSearchResults}
            shownQueryJSON={queryJSON}
            currentSearchQueryJSON={queryJSON}
            contentContainerStyle={contentContainerStyle}
            handleSearch={() => {}}
            isMobileSelectionModeEnabled={false}
            hasFilterBars={hasFilterBars}
        />
    );
}

function SearchTabPeek({searchKey, topBarOffset}: SearchTabPeekProps) {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const {getTabs} = useSearchTypeMenuTabsActions();
    const pageQueryContext = useSearchQueryContext();

    // Opening the tab can save a new last query for it, and the rows must not change while the peek covers the page.
    const [parsedQueryJSON] = useState(() => {
        const query = getTabs()?.getTabQuery(searchKey, searchFilters);
        return query ? buildSearchQueryJSON(query) : undefined;
    });
    const [defaultQueryJSON] = useState(() => {
        const defaultQuery = getTabs()?.getTabDefaultQuery(searchKey);
        return defaultQuery ? buildSearchQueryJSON(defaultQuery) : undefined;
    });
    const shouldReturnTripRooms = useShouldReturnTripRooms(parsedQueryJSON?.type);
    const queryJSON = getQueryJSONWithoutTripGroupBy(parsedQueryJSON, shouldReturnTripRooms);

    // The stored filters are the ones of the tab the page is on, so this tab's are read from its query.
    const filterFormValues = useFilterFormValues(queryJSON);
    const hasFilterBars =
        hasVisibleFilterChipsSelector(filterFormValues) ||
        isSearchQuerySavable(queryJSON, defaultQueryJSON) ||
        (!!queryJSON && !!defaultQueryJSON && hasFiltersChangedFromDefault(queryJSON, defaultQueryJSON));

    if (!queryJSON) {
        return null;
    }

    const queryContext = {
        ...pageQueryContext,
        currentSearchHash: queryJSON.hash,
        currentSimilarSearchHash: queryJSON.similarSearchHash,
        currentSearchKey: searchKey,
        currentSearchQueryJSON: queryJSON,
        currentDefaultSearchQueryJSON: defaultQueryJSON,
        currentDefaultSearchQueryFilterKeys: new Set(defaultQueryJSON?.flatFilters.map((filter) => filter.key)),
    };

    return (
        <SearchQueryContext value={queryContext}>
            <SearchResultsProvider>
                <SearchSelectionProvider>
                    <IsInPreloadedTabContext value>
                        <ScrollOffsetContext value={DEFAULT_SCROLL_OFFSET_CONTEXT}>
                            <SearchTabPeekResults
                                queryJSON={queryJSON}
                                hasFilterBars={hasFilterBars}
                            />
                            <FloatingFiltersBar topBarOffset={topBarOffset}>
                                <SearchFiltersBarNarrow
                                    queryJSON={queryJSON}
                                    filtersForm={filterFormValues}
                                />
                            </FloatingFiltersBar>
                        </ScrollOffsetContext>
                    </IsInPreloadedTabContext>
                </SearchSelectionProvider>
            </SearchResultsProvider>
        </SearchQueryContext>
    );
}

export default SearchTabPeek;
