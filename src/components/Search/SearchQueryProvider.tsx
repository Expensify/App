import useCardFeedsForDisplay from '@hooks/useCardFeedsForDisplay';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLoadSearchCategoryData from '@hooks/useLoadSearchCategoryData';
import useNonPersonalAndWorkspaceCardList from '@hooks/useNonPersonalAndWorkspaceCardList';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import useRememberFlatNavSectionSearch from '@libs/Navigation/FlatNav/useRememberFlatNavSectionSearch';
import {getDeepestFocusedScreen} from '@libs/Navigation/Navigation';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {ACCOUNTING_WORKFLOWS_SEARCH_KEYS, FLAT_NAV_ONLY_SEARCH_KEYS} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, buildSearchQueryString, getQueryJSONWithoutTripGroupBy, getSearchRootDestinationFromRootState} from '@libs/SearchQueryUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';
import {getSuggestedSearches, getSuggestedSearchesVisibility, omitSuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {defaultExpensifyCardSelector} from '@src/selectors/Card';

import type {NavigationState} from '@react-navigation/routers';

import {useNavigation} from '@react-navigation/native';
import React, {useState} from 'react';

import type {AppliedSearchRoute, AppliedSearchCoordinator} from './hooks/useAppliedSearch';
import type {SearchQueryActionsValue, SearchQueryContextValue} from './types';

import useAppliedSearch from './hooks/useAppliedSearch';
import useSearchKeyParam from './hooks/useSearchKeyParam';
import {SearchQueryActionsContext, SearchQueryContext} from './SearchContextDefinitions';

type SearchQueryProviderProps = {
    children: React.ReactNode;
    appliedSearchCoordinator?: AppliedSearchCoordinator;
};

/**
 * Joins `q` and `rawQuery` so they can't drift apart. Restoring only `q` would drop `rawFilterList` while keeping the same hash.
 * Returns `undefined` when no tab navigator has Search state, so `usePreviousDefined` keeps the last real query
 * instead of resetting to the default. This happens once the Spend navigator is dropped, for example after
 * "Go to room" and "Go to workspace" push two more tab navigators.
 */
function selectSearchQueryParams(state: NavigationState | undefined) {
    const destination = getSearchRootDestinationFromRootState(state);
    if (!destination?.params) {
        return undefined;
    }
    return JSON.stringify({...destination.params, routeKey: destination.routeKey, navigatorKey: destination.navigatorKey});
}

function parseAppliedSearchRoute(serialized: string | undefined): AppliedSearchRoute {
    const value: unknown = serialized ? JSON.parse(serialized) : undefined;
    if (!value || typeof value !== 'object' || !('q' in value) || typeof value.q !== 'string') {
        return {q: buildSearchQueryString()};
    }
    return {
        q: value.q,
        rawQuery: 'rawQuery' in value && typeof value.rawQuery === 'string' ? value.rawQuery : undefined,
        searchKey: 'searchKey' in value && typeof value.searchKey === 'string' ? value.searchKey : undefined,
        searchScope: 'searchScope' in value && typeof value.searchScope === 'string' ? value.searchScope : undefined,
        searchWorkspace: 'searchWorkspace' in value && typeof value.searchWorkspace === 'string' ? value.searchWorkspace : undefined,
        appliedSearchOperation: 'appliedSearchOperation' in value && typeof value.appliedSearchOperation === 'string' ? value.appliedSearchOperation : undefined,
        routeKey: 'routeKey' in value && typeof value.routeKey === 'string' ? value.routeKey : undefined,
        navigatorKey: 'navigatorKey' in value && typeof value.navigatorKey === 'string' ? value.navigatorKey : undefined,
    };
}

function SearchQueryProvider({children, appliedSearchCoordinator}: SearchQueryProviderProps) {
    const navigation = useNavigation();
    const {accountID, email} = useCurrentUserPersonalDetails();
    // Extract only the primitive values we need from the resolved Search root route to avoid
    // re-renders from new object references returned by getSearchRootParamsFromRootState.
    const queryParams = useRootNavigationState((state) => selectSearchQueryParams(state ?? navigation.getState()));
    const retainedParams = usePreviousDefined(queryParams, accountID);
    const activeView = useRootNavigationState((state) => {
        const focused = getDeepestFocusedScreen(state ?? navigation.getState());
        return focused?.name;
    });
    const route = {...parseAppliedSearchRoute(retainedParams), activeView};
    const {
        query: appliedQuery,
        scope: appliedSearchScope,
        viewKey: appliedSearchView,
        revision: appliedSearchRevision,
        applySearchQuery,
    } = useAppliedSearch(accountID, route, appliedSearchCoordinator);
    const definedQueryParam = appliedQuery.q;
    const rawQueryParam = appliedQuery.rawQuery;
    const parsedSearchQueryJSON = buildSearchQueryJSON(definedQueryParam, rawQueryParam);
    const shouldReturnTripRooms = useShouldReturnTripRooms(parsedSearchQueryJSON?.type);
    const currentSearchQueryJSON = getQueryJSONWithoutTripGroupBy(parsedSearchQueryJSON, shouldReturnTripRooms, rawQueryParam);
    const shouldLoadCategoryData = currentSearchQueryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY) ?? false;
    useLoadSearchCategoryData({shouldLoad: shouldLoadCategoryData});

    const {defaultCardFeed, activeExpensifyCardFeedID} = useCardFeedsForDisplay();
    const defaultExpensifyCardID = useNonPersonalAndWorkspaceCardList((card) => defaultExpensifyCardSelector(card)?.id);
    const [suggestedSearchesFlags] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const {visibility, shouldShowExpensifyCard: shouldShowCard} = getSuggestedSearchesVisibility(email, {}, policies, undefined);
            return {shouldShowExpensifyCard: shouldShowCard, isSubmitterAndApprover: visibility[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]};
        },
    });
    const shouldShowExpensifyCard = suggestedSearchesFlags?.shouldShowExpensifyCard ?? false;
    const [hasFreshSearchPageData = false] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA);
    const isSubmitterAndApproverUser = suggestedSearchesFlags?.isSubmitterAndApprover;
    const defaultCardFeedID = defaultCardFeed?.id;
    const {isBetaEnabledOrUnknown} = usePermissions();
    const allSuggestedSearches = getSuggestedSearches(accountID, defaultCardFeedID ?? defaultExpensifyCardID, shouldShowExpensifyCard, activeExpensifyCardFeedID);
    // Unknown betas keep the flatNav-only searches, so a My expenses or My reports link opened meanwhile doesn't get the Expenses or Reports key for good
    const isFlatNavEnabled = isBetaEnabledOrUnknown(CONST.BETAS.FLAT_NAV);
    let suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>> = allSuggestedSearches;
    if (isFlatNavEnabled === false) {
        suggestedSearches = omitSuggestedSearches(allSuggestedSearches, FLAT_NAV_ONLY_SEARCH_KEYS);
    } else if (isSubmitterAndApproverUser === false && hasFreshSearchPageData) {
        // Cached policies, or the workspaces OpenApp sends without their members, can wrongly show no dual role. Pruning then would move a My expenses link to another key for good,
        // so prune only once OpenSearchPage (all workspaces with members) has returned. Pruning later is safe: a key that no longer exists is re-derived from the query.
        suggestedSearches = omitSuggestedSearches(allSuggestedSearches, new Set([CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]));
    }
    // Without both betas the Exceptions and Audit searches stay keyless, so their last query and column widths are not stored
    // under a search the user doesn't have
    if (isFlatNavEnabled === false || isBetaEnabledOrUnknown(CONST.BETAS.ACCOUNTING_WORKFLOWS) === false) {
        suggestedSearches = omitSuggestedSearches(suggestedSearches, ACCOUNTING_WORKFLOWS_SEARCH_KEYS);
    }

    const currentSearchHash = currentSearchQueryJSON?.hash ?? -1;
    const currentSimilarSearchHash = currentSearchQueryJSON?.similarSearchHash ?? -1;

    const {currentSearchKey, currentDefaultSearchQueryJSON, getSearchKeyForQuery, isSearchKeyConfirmed} = useSearchKeyParam(currentSearchQueryJSON, suggestedSearches, {
        // A false role may still be stale. A My expenses link keeps its key, but a plain query isn't resolved to it, as that would show a tab for a search the user may not have.
        shouldResolveMyExpensesFromQuery: isSubmitterAndApproverUser !== false,
    });
    const currentDefaultSearchQueryFilterKeys = new Set(currentDefaultSearchQueryJSON?.flatFilters.map((filter) => filter.key));

    const [shouldResetSearchQuery, setShouldResetSearchQuery] = useState(false);

    useRememberFlatNavSectionSearch(currentSearchKey, isSearchKeyConfirmed);

    const queryValue: SearchQueryContextValue = {
        currentSearchHash,
        currentSimilarSearchHash,
        currentSearchKey,
        currentSearchQueryJSON,
        currentDefaultSearchQueryJSON,
        currentDefaultSearchQueryFilterKeys,
        suggestedSearches,
        shouldResetSearchQuery,
        appliedSearchScope,
        appliedSearchView,
        appliedSearchRevision,
    };

    const queryActionsValue: SearchQueryActionsValue = {
        setShouldResetSearchQuery,
        getSearchKeyForQuery,
        applySearchQuery,
    };

    return (
        <SearchQueryContext value={queryValue}>
            <SearchQueryActionsContext value={queryActionsValue}>{children}</SearchQueryActionsContext>
        </SearchQueryContext>
    );
}

export default SearchQueryProvider;
