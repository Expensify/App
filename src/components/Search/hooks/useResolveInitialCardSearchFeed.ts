/** Applies the Feed when a card tab opens before Search data is available. */
import useRootNavigationState from '@hooks/useRootNavigationState';

import Navigation, {getDeepestFocusedScreen} from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {isAccountingCardSearch} from '@libs/SearchNavigationUtils';
import {buildSearchQueryJSON, buildSearchQueryString, getFilterFromQuery, isSearchRootParams} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/routers';

import {useEffect} from 'react';

function selectPendingCardSearchQuery(state: NavigationState | undefined) {
    const screen = getDeepestFocusedScreen(state);
    const params = screen?.params;
    if (screen?.name !== SCREENS.SEARCH.ROOT || !isSearchRootParams(params) || params.resolveCardFeed !== 'true' || !isAccountingCardSearch(params.searchKey)) {
        return undefined;
    }
    return getFilterFromQuery(buildSearchQueryJSON(params.q), CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED).value?.length ? undefined : params.q;
}

function useResolveInitialCardSearchFeed(defaultFeedID: string | undefined) {
    const pendingQuery = useRootNavigationState(selectPendingCardSearchQuery);

    useEffect(() => {
        if (!pendingQuery || !defaultFeedID || selectPendingCardSearchQuery(navigationRef.getRootState()) !== pendingQuery) {
            return;
        }

        const queryJSON = buildSearchQueryJSON(pendingQuery);
        const feedKey = CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED;
        if (!queryJSON || getFilterFromQuery(queryJSON, feedKey).value?.length) {
            return;
        }

        const flatFilters = [...queryJSON.flatFilters, {key: feedKey, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: defaultFeedID}]}];
        Navigation.setParams({q: buildSearchQueryString({...queryJSON, flatFilters}), rawQuery: undefined, resolveCardFeed: undefined});
    }, [defaultFeedID, pendingQuery]);

    return pendingQuery;
}

export default useResolveInitialCardSearchFeed;
