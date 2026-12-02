import useCardFeedsForDisplay from '@hooks/useCardFeedsForDisplay';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLoadSearchCategoryData from '@hooks/useLoadSearchCategoryData';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import type {SearchKey} from '@libs/SearchKeyUtils';
import {FLAT_NAV_ONLY_SEARCH_KEYS} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, buildSearchQueryString, getQueryJSONWithoutTripGroupBy, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';
import {getSuggestedSearches, getSuggestedSearchesVisibility, omitFlatNavOnlySuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {defaultExpensifyCardSelector} from '@src/selectors/Card';
import {createIsSubmitterAndApproverSelector} from '@src/selectors/Policy';

import type {NavigationState} from '@react-navigation/routers';

import {useNavigation} from '@react-navigation/native';
import React, {useState} from 'react';

import type {SearchQueryActionsValue, SearchQueryContextValue} from './types';

import useSearchKeyParam from './hooks/useSearchKeyParam';
import {SearchQueryActionsContext, SearchQueryContext} from './SearchContextDefinitions';

type SearchQueryProviderProps = {
    children: React.ReactNode;
};

/**
 * Joins `q` and `rawQuery` so they can't drift apart. Restoring only `q` would drop `rawFilterList` while keeping the same hash.
 * Returns `undefined` when no tab navigator has Search state, so `usePreviousDefined` keeps the last real query
 * instead of resetting to the default. This happens once the Spend navigator is dropped, for example after
 * "Go to room" and "Go to workspace" push two more tab navigators.
 */
function selectSearchQueryParams(state: NavigationState | undefined) {
    const searchRootParams = getSearchRootParamsFromRootState(state, false);
    if (!searchRootParams) {
        return undefined;
    }
    return `${searchRootParams.q}${CONST.SEARCH.QUERY_PARAMS_SEPARATOR}${searchRootParams.rawQuery ?? ''}`;
}

function splitSearchQueryParams(queryParams: string | undefined) {
    if (queryParams === undefined) {
        return {query: undefined, rawQuery: undefined};
    }
    const separatorIndex = queryParams.indexOf(CONST.SEARCH.QUERY_PARAMS_SEPARATOR);
    if (separatorIndex === -1) {
        return {query: queryParams, rawQuery: undefined};
    }
    const rawQuery = queryParams.slice(separatorIndex + CONST.SEARCH.QUERY_PARAMS_SEPARATOR.length);
    return {query: queryParams.slice(0, separatorIndex), rawQuery: rawQuery || undefined};
}

function SearchQueryProvider({children}: SearchQueryProviderProps) {
    const navigation = useNavigation();
    const {accountID, email} = useCurrentUserPersonalDetails();
    // Extract only the primitive values we need from the resolved Search root route to avoid
    // re-renders from new object references returned by getSearchRootParamsFromRootState.
    const queryParams = useRootNavigationState((state) => selectSearchQueryParams(state ?? navigation.getState()));
    const {query: queryParam, rawQuery: rawQueryParam} = splitSearchQueryParams(usePreviousDefined(queryParams, accountID));
    const definedQueryParam = queryParam ?? buildSearchQueryString();
    const parsedSearchQueryJSON = buildSearchQueryJSON(definedQueryParam, rawQueryParam);
    const shouldReturnTripRooms = useShouldReturnTripRooms(parsedSearchQueryJSON?.type);
    const currentSearchQueryJSON = getQueryJSONWithoutTripGroupBy(parsedSearchQueryJSON, shouldReturnTripRooms, rawQueryParam);
    const shouldLoadCategoryData = currentSearchQueryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY) ?? false;
    useLoadSearchCategoryData({shouldLoad: shouldLoadCategoryData});

    const {defaultCardFeed, activeExpensifyCardFeedID} = useCardFeedsForDisplay();
    const [defaultExpensifyCardID] = useOnyx(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST, {selector: (card) => defaultExpensifyCardSelector(card)?.id});
    const [shouldShowExpensifyCard = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => getSuggestedSearchesVisibility(email, {}, policies, undefined).shouldShowExpensifyCard,
    });
    const defaultCardFeedID = defaultCardFeed?.id;
    const {isBetaEnabled} = usePermissions();
    const [isSubmitterAndApproverUser] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createIsSubmitterAndApproverSelector(email)});
    const allSuggestedSearches = getSuggestedSearches(accountID, defaultCardFeedID ?? defaultExpensifyCardID, shouldShowExpensifyCard, activeExpensifyCardFeedID);
    const isFlatNavEnabled = isBetaEnabled(CONST.BETAS.FLAT_NAV);
    let suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>> = allSuggestedSearches;
    if (!isFlatNavEnabled) {
        suggestedSearches = omitFlatNavOnlySuggestedSearches(allSuggestedSearches, FLAT_NAV_ONLY_SEARCH_KEYS);
    } else if (isSubmitterAndApproverUser === false) {
        // Without the dual role the user keeps the saved search of this name, and a query that matches the search must resolve to that one.
        // While the role is still loading My expenses stays, so a query of the user opened by then isn't given the Expenses key for good.
        suggestedSearches = omitFlatNavOnlySuggestedSearches(allSuggestedSearches, new Set([CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]));
    }

    const currentSearchHash = currentSearchQueryJSON?.hash ?? -1;
    const currentSimilarSearchHash = currentSearchQueryJSON?.similarSearchHash ?? -1;

    const {currentSearchKey, currentDefaultSearchQueryJSON, getSearchKeyForQuery} = useSearchKeyParam(currentSearchQueryJSON, suggestedSearches);
    const currentDefaultSearchQueryFilterKeys = new Set(currentDefaultSearchQueryJSON?.flatFilters.map((filter) => filter.key));

    const [shouldResetSearchQuery, setShouldResetSearchQuery] = useState(false);

    const queryValue: SearchQueryContextValue = {
        currentSearchHash,
        currentSimilarSearchHash,
        currentSearchKey,
        currentSearchQueryJSON,
        currentDefaultSearchQueryJSON,
        currentDefaultSearchQueryFilterKeys,
        suggestedSearches,
        shouldResetSearchQuery,
    };

    const queryActionsValue: SearchQueryActionsValue = {
        setShouldResetSearchQuery,
        getSearchKeyForQuery,
    };

    return (
        <SearchQueryContext value={queryValue}>
            <SearchQueryActionsContext value={queryActionsValue}>{children}</SearchQueryActionsContext>
        </SearchQueryContext>
    );
}

export default SearchQueryProvider;
