import {useSearchResultsActions} from '@components/Search/SearchContext';

import {isReportSearchType} from '@libs/SearchQueryUtils';

import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import {useEffect} from 'react';

/**
 * Saves sorted report IDs to Search context so MoneyRequestReportNavigation can read them without recomputing getSortedSections.
 * Clears the context for other search types so navigation falls back to recomputing sections.
 */
function useSaveSortedReportIDs(type: SearchDataTypes, items: Array<{reportID?: string | undefined}>) {
    const {setSortedReportIDs} = useSearchResultsActions();

    useEffect(() => {
        // Only report searches produce one row per report for navigation arrows.
        // Transaction searches can share reportIDs across rows, so clear the context.
        if (!isReportSearchType(type)) {
            setSortedReportIDs([]);
            return;
        }

        const reportIDs = items.map((item) => item.reportID);

        setSortedReportIDs(reportIDs);
    }, [type, items, setSortedReportIDs]);
}

export default useSaveSortedReportIDs;
