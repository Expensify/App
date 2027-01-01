import useReconciledBillTodoSnapshot from '@hooks/useReconciledBillTodoSnapshot';
import useStableObjectReference from '@hooks/useStableObjectReference';
import useTodoSearchResults from '@hooks/useTodoSearchResults';

import {getFooterSelectionFromQuery} from '@libs/SearchQueryUtils';
import {getTransactionsByReportID, getViolationsFromSearchData, isTodoSearch} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResultsInfo} from '@src/types/onyx/SearchResults';

import React, {useRef, useState} from 'react';
// This provider is the source of the snapshot data that `@hooks/useOnyx` later routes consumers onto,
// so going through that wrapper here would be self-referential. The wrapper also short-circuits its own
// logic for snapshot keys (see the snapshot collection guard in `isSnapshotCompatibleKey` in @libs/SnapshotUtils),
// so it would add nothing for this read. Use the raw react-native-onyx hook directly.
// eslint-disable-next-line no-restricted-imports
import {useOnyx} from 'react-native-onyx';

import type {SearchResultsActionsValue, SearchResultsContextValue} from './types';

import useSearchNextPage from './hooks/useSearchNextPage';
import {useSearchQueryContext} from './SearchContext';
import {EMPTY_TRANSACTIONS_BY_REPORT_ID, SearchResultsActionsContext, SearchResultsContext, SearchShouldUseLiveDataContext} from './SearchContextDefinitions';

type SearchResultsProviderProps = {
    children: React.ReactNode;
};

// Default search info when building from live data
// Used for to-do searches where we build SearchResults from live Onyx data instead of API snapshots
const defaultSearchInfo: SearchResultsInfo = {
    offset: 0,
    hash: 0,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    hasMoreResults: false,
    hasResults: true,
    isLoading: false,
    count: 0,
    total: 0,
    currency: undefined,
};

type SortedReports = {
    reportIDs: ReadonlyArray<string | undefined>;
    answeredOffset: number;
};

const EMPTY_SORTED_REPORTS: SortedReports = {reportIDs: CONST.EMPTY_ARRAY, answeredOffset: 0};

function SearchResultsProvider({children}: SearchResultsProviderProps) {
    const {currentSearchHash, currentSearchKey, currentSearchQueryJSON, suggestedSearches} = useSearchQueryContext();
    const currentRecentSearchHash = currentSearchQueryJSON?.recentSearchHash ?? -1;

    const [snapshotSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}`);

    const shouldUseLiveData = !!currentSearchKey && isTodoSearch(currentRecentSearchHash, suggestedSearches);
    // A to-do search has no snapshot to carry the backend's aggregate, so the breakdown the footer asks for is
    // applied while the live totals are summed.
    const {footerTotal} = getFooterSelectionFromQuery(currentSearchQueryJSON);
    const liveTodoData = useTodoSearchResults(shouldUseLiveData ? currentSearchKey : undefined, footerTotal, snapshotSearchResults?.search);
    // Writes outside the to-do list rebuild its data with the same entries, so keep the old object and rows don't rebuild.
    const liveTodoSearchData = useStableObjectReference(liveTodoData?.data);
    const isDefaultBillTodoQuery =
        currentSearchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY && currentRecentSearchHash === suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]?.recentSearchHash;
    const reconciledSnapshotResults = useReconciledBillTodoSnapshot(shouldUseLiveData ? undefined : currentSearchKey, snapshotSearchResults, footerTotal, isDefaultBillTodoQuery);

    // If viewing a to-do search, use live Onyx data for the active category, otherwise return the snapshot data.
    // We do this so the results stay fresh as the user acts on reports, instead of showing a stale server snapshot.
    let currentSearchResults;
    if (shouldUseLiveData) {
        const liveData = liveTodoSearchData ?? {};
        const searchInfo: SearchResultsInfo = {
            ...(snapshotSearchResults?.search ?? defaultSearchInfo),
            count: liveTodoData?.metadata.count ?? 0,
            total: liveTodoData?.metadata.total ?? 0,
            currency: liveTodoData?.metadata.currency,
            reportCount: liveTodoData?.metadata.reportCount,
        };
        const hasResults = Object.keys(liveData).length > 0;
        // For to-do searches, always return a valid SearchResults object (even with empty data)
        // This ensures we show the empty state instead of loading/blocking views
        // isLoading forced off: the shared flag survives a reload and would strand the skeletons
        currentSearchResults = {
            search: {...searchInfo, isLoading: false, hasResults},
            data: liveData,
        };
    } else {
        currentSearchResults = reconciledSnapshotResults;
    }

    const [sortedReports, setSortedReports] = useState<SortedReports>(EMPTY_SORTED_REPORTS);
    const sortedReportIDsOwnerRef = useRef<string | undefined>(undefined);
    const {nextPageState, loadNextPage} = useSearchNextPage({queryJSON: currentSearchQueryJSON, searchKey: currentSearchKey, searchResults: currentSearchResults, shouldUseLiveData});
    const [shouldShowFiltersBarLoading, setShouldShowFiltersBarLoading] = useState(false);
    const [lastSearchType, setLastSearchType] = useState<string>();

    const setSortedReportIDs: SearchResultsActionsValue['setSortedReportIDs'] = (newIDs, owner, answeredOffset) => {
        sortedReportIDsOwnerRef.current = owner;
        setSortedReports((prev) => {
            // ensure that we don't save the same report IDs unless they are really different
            const hasChanged = prev.reportIDs.length !== newIDs.length || prev.reportIDs.some((id, i) => id !== newIDs.at(i));
            if (!hasChanged && prev.answeredOffset === answeredOffset) {
                return prev;
            }
            return {reportIDs: hasChanged ? newIDs : prev.reportIDs, answeredOffset};
        });
    };

    const clearSortedReportIDs: SearchResultsActionsValue['clearSortedReportIDs'] = (owner) => {
        if (sortedReportIDsOwnerRef.current !== owner) {
            return;
        }
        sortedReportIDsOwnerRef.current = undefined;
        setSortedReports((prev) => (prev.reportIDs.length === 0 ? prev : {reportIDs: CONST.EMPTY_ARRAY, answeredOffset: prev.answeredOffset}));
    };

    // Computed here, not per row: it scans every snapshot key.
    const searchData = currentSearchResults?.data;
    const currentSearchTransactionsByReportID = searchData ? getTransactionsByReportID(searchData) : EMPTY_TRANSACTIONS_BY_REPORT_ID;
    const currentSearchViolations = searchData ? getViolationsFromSearchData(searchData) : CONST.EMPTY_OBJECT;

    const resultsValue: SearchResultsContextValue = {
        currentSearchResults,
        currentSearchTransactionsByReportID,
        currentSearchViolations,
        shouldUseLiveData,
        sortedReportIDs: sortedReports.reportIDs,
        sortedReportIDsAnsweredOffset: sortedReports.answeredOffset,
        nextPageState,
        shouldShowFiltersBarLoading,
        lastSearchType,
    };

    const resultsActionsValue: SearchResultsActionsValue = {
        setSortedReportIDs,
        clearSortedReportIDs,
        loadNextPage,
        setShouldShowFiltersBarLoading,
        setLastSearchType,
    };

    return (
        <SearchShouldUseLiveDataContext value={shouldUseLiveData}>
            <SearchResultsContext value={resultsValue}>
                <SearchResultsActionsContext value={resultsActionsValue}>{children}</SearchResultsActionsContext>
            </SearchResultsContext>
        </SearchShouldUseLiveDataContext>
    );
}

export default SearchResultsProvider;
