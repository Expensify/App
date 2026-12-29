/** Persists complete sort queries before clearing selection or starting sort presentation effects. */
import {useSearchQueryActions, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SearchQueryJSON, SearchSortBy, SortOrder} from '@components/Search/types';

import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryString} from '@libs/SearchQueryUtils';

import {completeFilterUpdate} from './useFilterPopupSubmission';

type SearchSort = {sortBy: SearchSortBy; sortOrder: SortOrder};

function useSearchSort(queryJSON: SearchQueryJSON, onSort?: () => void) {
    const {applySearchQuery} = useSearchQueryActions();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    function sort(values: SearchSort, isCurrent?: () => boolean) {
        const query = {q: buildSearchQueryString({...queryJSON, ...values}), rawQuery: undefined};
        const result = applySearchQuery ? applySearchQuery(query, isCurrent) : Navigation.setParams(query);
        completeFilterUpdate(result, () => {
            clearSelectedTransactions();
            onSort?.();
        });
        return result;
    }

    return {sort};
}

export default useSearchSort;
