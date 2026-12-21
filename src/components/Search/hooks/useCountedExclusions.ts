import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getExclusionsCountedOnce} from '@components/Search/selectionBuilders';
import type {SelectedTransactions} from '@components/Search/types';

import {canGroupsShareExpenses} from '@libs/SearchUIUtils';

import {getEmptyObject} from '@src/types/utils/EmptyObject';

/** The exclusions the footer and the selection bar take off Select all's count and total, without the expenses an excluded group already takes off. */
function useCountedExclusions(): SelectedTransactions {
    const {excludedTransactions = getEmptyObject<SelectedTransactions>()} = useSearchSelectionContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    return getExclusionsCountedOnce(excludedTransactions, canGroupsShareExpenses(currentSearchQueryJSON?.groupBy), currentSearchResults?.data);
}

export default useCountedExclusions;
