import type {SearchQueryJSON} from '@components/Search/types';

import {updateAdvancedFilters} from '@libs/actions/Search';
import {getLastSyncedQuerySignature, setLastSyncedQuerySignature} from '@libs/SearchFilterSyncState';
import {buildSearchQueryString} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';

import {useEffect} from 'react';

import useOnyx from './useOnyx';

function shouldDeferSearchFilterSync(queryJSON: SearchQueryJSON, areCategoriesLoaded: boolean | undefined, isLoadingCategories: boolean | undefined, isOffline: boolean) {
    const hasCategoryFilter = queryJSON.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
    const isCategoryRequestPending = (!areCategoriesLoaded || isLoadingCategories === true) && isLoadingCategories !== false;
    return hasCategoryFilter && !isOffline && isCategoryRequestPending;
}

function shouldShowInitialCategoryFilterLoading(queryJSON: SearchQueryJSON, areCategoriesLoaded: boolean | undefined, isLoadingCategories: boolean | undefined, isOffline: boolean) {
    return !areCategoriesLoaded && shouldDeferSearchFilterSync(queryJSON, areCategoriesLoaded, isLoadingCategories, isOffline);
}

/**
 * Syncs computed filter form values to the SEARCH_ADVANCED_FILTERS_FORM Onyx
 * key when the applied query changes. This tab-local projection serves existing
 * editors; header chips derive directly from the same query as the results.
 */
function useSearchFilterSync(queryJSON: SearchQueryJSON | undefined, formValues: Partial<SearchAdvancedFiltersForm>, shouldDeferSync = false) {
    const [searchAdvancedFiltersForm] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const isSearchAdvancedFiltersFormMissing = searchAdvancedFiltersForm === undefined;

    useEffect(() => {
        // This is the applied projection, not an editor draft. Keep it current underneath an RHP too.
        const querySig = queryJSON ? buildSearchQueryString(queryJSON) : null;
        if (shouldDeferSync) {
            setLastSyncedQuerySignature(null);
            return;
        }
        if (getLastSyncedQuerySignature() === querySig && !isSearchAdvancedFiltersFormMissing) {
            return;
        }
        setLastSyncedQuerySignature(querySig);
        updateAdvancedFilters(formValues, true);
    }, [queryJSON, formValues, isSearchAdvancedFiltersFormMissing, shouldDeferSync]);
}

export default useSearchFilterSync;
export {shouldDeferSearchFilterSync, shouldShowInitialCategoryFilterLoading};
