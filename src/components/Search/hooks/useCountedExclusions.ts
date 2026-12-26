import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getExclusionsCountedOnce, getRowsCheckedInExcludedGroups} from '@components/Search/selectionBuilders';
import type {SelectedTransactions} from '@components/Search/types';

import {canGroupsShareExpenses} from '@libs/SearchUIUtils';

import {getEmptyObject} from '@src/types/utils/EmptyObject';

/**
 * What the footer and the selection bar take off Select all's count and total, without the expenses an excluded group already takes off,
 * and the rows checked again inside excluded groups, which go back. React Compiler can't cache the selection bar if it derives these itself.
 */
function useCountedExclusions(): {countedExclusions: SelectedTransactions; rowsCheckedInExcludedGroups: SelectedTransactions} {
    const {selectedTransactions, excludedTransactions = getEmptyObject<SelectedTransactions>()} = useSearchSelectionContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const doGroupsShareExpenses = canGroupsShareExpenses(currentSearchQueryJSON?.groupBy);

    return {
        countedExclusions: getExclusionsCountedOnce(excludedTransactions, doGroupsShareExpenses, currentSearchResults?.data),
        rowsCheckedInExcludedGroups: getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions, doGroupsShareExpenses, currentSearchResults?.data),
    };
}

export default useCountedExclusions;
