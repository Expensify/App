/** Reads the Search tab route of the tab navigator state. Shared by the web flat nav bar and the native tab bar. */
import type {SearchKey} from '@libs/SearchKeyUtils';
import {isSearchRootParams} from '@libs/SearchQueryUtils';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState, PartialState} from '@react-navigation/native';

import type {FlatNavSectionID} from './types';

import {getFlatNavSectionIDForEmptyStateScreen} from './FlatNavUtils';

/** The Search tab route in the tab navigator state */
function findSearchTabRoute(tabState: NavigationState | PartialState<NavigationState> | undefined) {
    return tabState?.routes.find((tabRoute) => tabRoute.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
}

type SearchTabRoute = {state?: NavigationState | PartialState<NavigationState>};

/**
 * The section whose empty state the Search tab route shows. Reads a partial cold start state, which has no index, too.
 */
function getSearchTabEmptyStateSectionID(searchTabRoute: SearchTabRoute | undefined): FlatNavSectionID | undefined {
    const searchTabState = searchTabRoute?.state;
    return getFlatNavSectionIDForEmptyStateScreen(searchTabState?.routes.at(searchTabState.index ?? -1)?.name);
}

/**
 * The `searchKey` param of the search the Search tab route shows. Reads a partial cold start state too. An empty state
 * page shows no search, so no key is reported for it.
 */
function getSearchTabSearchKey(searchTabRoute: SearchTabRoute | undefined): SearchKey | undefined {
    if (getSearchTabEmptyStateSectionID(searchTabRoute)) {
        return undefined;
    }
    const params = searchTabRoute?.state?.routes.findLast((searchRoute) => searchRoute.name === SCREENS.SEARCH.ROOT)?.params;
    return isSearchRootParams(params) ? params.searchKey : undefined;
}

export {findSearchTabRoute, getSearchTabEmptyStateSectionID, getSearchTabSearchKey};
