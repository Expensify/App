import useCardFeedsForDisplay from '@hooks/useCardFeedsForDisplay';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLoadSearchCategoryData from '@hooks/useLoadSearchCategoryData';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import useRememberFlatNavSectionSearch from '@libs/Navigation/FlatNav/useRememberFlatNavSectionSearch';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {ACCOUNTING_WORKFLOWS_SEARCH_KEYS, BILLS_SEARCH_KEYS, FLAT_NAV_ONLY_SEARCH_KEYS} from '@libs/SearchKeyUtils';
import {isAccountingCardSearch} from '@libs/SearchNavigationUtils';
import {buildSearchQueryJSON, buildSearchQueryString, getFilterFromQuery, getQueryJSONWithoutTripGroupBy, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';
import {getSuggestedSearches, getSuggestedSearchesVisibility, omitSuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {NavigationState} from '@react-navigation/routers';

import {useNavigation} from '@react-navigation/native';
import React, {useLayoutEffect, useRef, useState} from 'react';

import type {SearchQueryActionsValue, SearchQueryContextValue} from './types';

import useResolveInitialCardSearchFeed from './hooks/useResolveInitialCardSearchFeed';
import useSearchKeyParam from './hooks/useSearchKeyParam';
import {SearchQueryActionsContext, SearchQueryContext} from './SearchContextDefinitions';

type SearchQueryProviderProps = {
    children: React.ReactNode;
};

/**
 * Keeps the query, its raw filters, and whether it is waiting for a default feed together when Spend loses focus.
 * Returns `undefined` when no tab navigator has Search state, so `usePreviousDefined` keeps the last real query
 * instead of resetting to the default. This happens once the Spend navigator is dropped, for example after
 * "Go to room" and "Go to workspace" push two more tab navigators.
 */
function selectSearchQueryParams(state: NavigationState | undefined) {
    const searchRootParams = getSearchRootParamsFromRootState(state, false);
    if (!searchRootParams) {
        return undefined;
    }
    const separator = CONST.SEARCH.QUERY_PARAMS_SEPARATOR;
    const resolveCardFeed = isAccountingCardSearch(searchRootParams.searchKey) ? (searchRootParams.resolveCardFeed ?? '') : '';
    return `${resolveCardFeed}${separator}${searchRootParams.q}${separator}${searchRootParams.rawQuery ?? ''}`;
}

function splitSearchQueryParams(queryParams: string | undefined) {
    if (queryParams === undefined) {
        return {query: undefined, rawQuery: undefined, shouldResolveCardFeed: false};
    }
    const separator = CONST.SEARCH.QUERY_PARAMS_SEPARATOR;
    const firstSeparatorIndex = queryParams.indexOf(separator);
    const queries = queryParams.slice(firstSeparatorIndex + separator.length);
    const querySeparatorIndex = queries.indexOf(separator);
    return {
        query: queries.slice(0, querySeparatorIndex),
        rawQuery: queries.slice(querySeparatorIndex + separator.length) || undefined,
        shouldResolveCardFeed: queryParams.slice(0, firstSeparatorIndex) === 'true',
    };
}

function SearchQueryProvider({children}: SearchQueryProviderProps) {
    const navigation = useNavigation();
    const {accountID, email} = useCurrentUserPersonalDetails();
    // Extract only the primitive values we need from the resolved Search root route to avoid
    // re-renders from new object references returned by getSearchRootParamsFromRootState.
    const queryParams = useRootNavigationState((state) => selectSearchQueryParams(state ?? navigation.getState()));
    const {query: queryParam, rawQuery: rawQueryParam, shouldResolveCardFeed} = splitSearchQueryParams(usePreviousDefined(queryParams, accountID));
    const definedQueryParam = queryParam ?? buildSearchQueryString();
    const parsedSearchQueryJSON = buildSearchQueryJSON(definedQueryParam, rawQueryParam);
    const shouldReturnTripRooms = useShouldReturnTripRooms(parsedSearchQueryJSON?.type);
    const currentSearchQueryJSON = getQueryJSONWithoutTripGroupBy(parsedSearchQueryJSON, shouldReturnTripRooms, rawQueryParam);
    const shouldLoadCategoryData = currentSearchQueryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY) ?? false;
    useLoadSearchCategoryData({shouldLoad: shouldLoadCategoryData});

    const {defaultCardFeed, isWaitingForCardFeedData} = useCardFeedsForDisplay();
    useResolveInitialCardSearchFeed(defaultCardFeed?.id);
    const isResolvingCardFeed =
        shouldResolveCardFeed && (isWaitingForCardFeedData || !!defaultCardFeed) && !getFilterFromQuery(currentSearchQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED).value?.length;
    const [suggestedSearchesFlags] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const {visibility, shouldShowExpensifyCard: shouldShowCard} = getSuggestedSearchesVisibility(email, {}, policies, undefined);
            return {shouldShowExpensifyCard: shouldShowCard, isSubmitterAndApprover: visibility[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]};
        },
    });
    const shouldShowExpensifyCard = suggestedSearchesFlags?.shouldShowExpensifyCard ?? false;
    const [hasFreshSearchPageData = false] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA);
    const isSubmitterAndApproverUser = suggestedSearchesFlags?.isSubmitterAndApprover;
    const {isBetaEnabledOrUnknown} = usePermissions();
    const allSuggestedSearches = getSuggestedSearches(accountID, isResolvingCardFeed ? undefined : defaultCardFeed?.id, shouldShowExpensifyCard);
    // Unknown betas keep the flatNav-only searches, so a My expenses or My reports link opened meanwhile doesn't get the Expenses or Reports key for good
    const isFlatNavEnabled = isBetaEnabledOrUnknown(CONST.BETAS.FLAT_NAV);
    let suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>> = allSuggestedSearches;
    if (isFlatNavEnabled === false) {
        suggestedSearches = omitSuggestedSearches(allSuggestedSearches, FLAT_NAV_ONLY_SEARCH_KEYS);
    } else if (isSubmitterAndApproverUser === false && hasFreshSearchPageData) {
        // Cached policies, or the workspaces OpenApp sends without their members, can wrongly show no dual role. Pruning then would move a My expenses or My reports link to another key for good,
        // so prune only once OpenSearchPage (all workspaces with members) has returned. Pruning later is safe: a key that no longer exists is re-derived from the query.
        suggestedSearches = omitSuggestedSearches(allSuggestedSearches, new Set([CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]));
    }
    // Without both betas the Exceptions and Audit searches stay keyless, so their last query and column widths are not stored
    // under a search the user doesn't have
    if (isFlatNavEnabled === false || isBetaEnabledOrUnknown(CONST.BETAS.ACCOUNTING_WORKFLOWS) === false) {
        suggestedSearches = omitSuggestedSearches(suggestedSearches, ACCOUNTING_WORKFLOWS_SEARCH_KEYS);
    }
    // Without the newDotBillPay beta, bill searches stay keyless so their last query and column widths are not stored
    // under a search the user doesn't have
    if (isBetaEnabledOrUnknown(CONST.BETAS.NEW_DOT_BILL_PAY) === false) {
        suggestedSearches = omitSuggestedSearches(suggestedSearches, BILLS_SEARCH_KEYS);
    }

    const currentSearchHash = isResolvingCardFeed ? -1 : (currentSearchQueryJSON?.hash ?? -1);
    const currentSimilarSearchHash = isResolvingCardFeed ? -1 : (currentSearchQueryJSON?.similarSearchHash ?? -1);

    const {currentSearchKey, currentDefaultSearchQueryJSON, getSearchKeyForQuery, isSearchKeyConfirmed} = useSearchKeyParam(currentSearchQueryJSON, suggestedSearches, {
        // A false role may still be stale. A My expenses or My reports link keeps its key, but a plain query isn't resolved to it, as that would show a tab for a search the user may not have.
        shouldResolveOwnSearchesFromQuery: isSubmitterAndApproverUser !== false,
    });
    const currentDefaultSearchQueryFilterKeys = new Set(currentDefaultSearchQueryJSON?.flatFilters.map((filter) => filter.key));

    const [shouldResetSearchQuery, setShouldResetSearchQuery] = useState(false);

    useRememberFlatNavSectionSearch(currentSearchKey, isSearchKeyConfirmed);

    const queryValue: SearchQueryContextValue = {
        currentSearchHash,
        currentSimilarSearchHash,
        currentSearchKey,
        currentSearchQueryJSON: isResolvingCardFeed ? undefined : currentSearchQueryJSON,
        currentDefaultSearchQueryJSON,
        currentDefaultSearchQueryFilterKeys,
        suggestedSearches,
        shouldResetSearchQuery,
        isWaitingForCardFeedData,
        pendingCardSearchQueryJSON: isResolvingCardFeed ? currentSearchQueryJSON : undefined,
    };

    // Kept in a ref so the actions context stays stable while the key changes on every Search tab switch
    const currentSearchKeyRef = useRef(currentSearchKey);
    useLayoutEffect(() => {
        currentSearchKeyRef.current = currentSearchKey;
    }, [currentSearchKey]);
    const getCurrentSearchKey = () => currentSearchKeyRef.current;

    const queryActionsValue: SearchQueryActionsValue = {
        setShouldResetSearchQuery,
        getSearchKeyForQuery,
        getCurrentSearchKey,
    };

    return (
        <SearchQueryContext value={queryValue}>
            <SearchQueryActionsContext value={queryActionsValue}>{children}</SearchQueryActionsContext>
        </SearchQueryContext>
    );
}

export default SearchQueryProvider;
