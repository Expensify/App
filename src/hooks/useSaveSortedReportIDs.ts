import {useSearchResultsActions} from '@components/Search/SearchContext';

import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import {useEffect, useId} from 'react';

/**
 * Persists sorted report IDs to Search context so that MoneyRequestReportNavigation
 * can read them without recomputing getSortedSections.
 * Only stores IDs for expense-report searches; clears the context for all other types
 * to force the fallback computation in the navigation header.
 */
function useSaveSortedReportIDs(type: SearchDataTypes, items: Array<{reportID?: string | undefined}>, answeredOffset: number) {
    const {setSortedReportIDs, clearSortedReportIDs} = useSearchResultsActions();
    const owner = useId();

    useEffect(() => {
        // Only expense-report searches produce report-level IDs suitable for navigation arrows.
        // For all other types (expense, invoice, etc.) the items are transaction-level and share
        // reportIDs, so we clear the context to force the fallback computation in navigation.
        if (type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
            setSortedReportIDs([], owner, answeredOffset);
            return;
        }

        const reportIDs = items.map((item) => item.reportID);

        setSortedReportIDs(reportIDs, owner, answeredOffset);
    }, [type, items, answeredOffset, owner, setSortedReportIDs]);

    useEffect(() => () => clearSortedReportIDs(owner), [owner, clearSortedReportIDs]);
}

export default useSaveSortedReportIDs;
