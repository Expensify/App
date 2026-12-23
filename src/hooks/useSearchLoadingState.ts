import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import {shouldHideBillSearch} from '@libs/BillUtils';
import {isSearchDataLoaded} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchResults} from '@src/types/onyx';

import useNetwork from './useNetwork';
import usePermissions from './usePermissions';

/**
 * Computes whether the search page should show a loading skeleton.
 * Accepts searchResults from the caller (which may include a sorting fallback)
 * rather than reading raw context data, so that sorting doesn't trigger a skeleton flash.
 */
function useSearchLoadingState(queryJSON: SearchQueryJSON | undefined, searchResults: SearchResults | undefined): boolean {
    const {isOffline} = useNetwork();
    const {shouldUseLiveData} = useSearchResultsContext();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isBillPayBetaEnabledOrUnknown = isBetaEnabledOrUnknown(CONST.BETAS.NEW_DOT_BILL_PAY);
    const {pendingCardSearchQueryJSON} = useSearchQueryContext();

    if (pendingCardSearchQueryJSON) {
        return true;
    }

    if (shouldUseLiveData || isOffline || !queryJSON) {
        return false;
    }

    // Without the newDotBillPay beta, Search shows its invalid query error immediately instead of waiting for a snapshot that will never be requested.
    if (shouldHideBillSearch(queryJSON.type, isBillPayBetaEnabledOrUnknown !== false)) {
        return false;
    }

    // Hold the skeleton while betas load so a bill search neither flashes an error nor queries Auth prematurely.
    if (queryJSON.type === CONST.SEARCH.DATA_TYPES.BILL && isBillPayBetaEnabledOrUnknown === undefined) {
        return true;
    }

    // Data left over from another query doesn't count, or Search mounts with it and shows its empty state while the new query loads.
    const hasNoData = searchResults?.data === undefined || !isSearchDataLoaded(searchResults, queryJSON);

    // Until search() stores the response code, handing off to Search would swap in its skeleton at a different offset.
    const hasClassifiedErrors = Object.keys(searchResults?.errors ?? {}).length > 0 && searchResults?.search?.responseJsonCode != null;

    // Keep the page skeleton visible until the first response arrives.
    // SearchPage turns a completed response with no data into an empty result, so Search can render its empty state.
    // Errors bypass the missing-data skeleton so Search can render FullPageErrorView.
    return hasNoData && !hasClassifiedErrors;
}

export default useSearchLoadingState;
