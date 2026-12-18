import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {SearchFilters} from '@src/types/onyx';

import type {NavigationState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';

import {CommonActions, TabActions} from '@react-navigation/native';

import type {FlatNavItem} from './Navigation/FlatNav/types';
import type {SearchKey} from './SearchKeyUtils';

import {setSearchContext} from './actions/Search';
import FLAT_NAV from './Navigation/FlatNav/FLAT_NAV';
import Navigation from './Navigation/Navigation';
import navigationRef from './Navigation/navigationRef';
import {buildCannedSearchQuery, getValidLastQuery, normalizeDatePresetsInQuery} from './SearchQueryUtils';
import {getLastSearchQuery} from './SearchUIUtils';

/** The Spend searches that have a tab of their own on narrow layouts. Every user has both. */
type SpendTabSearchKey = typeof CONST.SEARCH.SEARCH_KEYS.EXPENSES | typeof CONST.SEARCH.SEARCH_KEYS.REPORTS;

/** Returns the route of a canned search on the query the user last left it with. */
function getCannedSpendSearchRoute(searchKey: SearchKey, searchQuery: string, lastSearchQuery: string | undefined): Route {
    const query = getValidLastQuery(lastSearchQuery, searchQuery, searchKey);
    return ROUTES.SEARCH_ROOT.getRoute({query, searchKey});
}

function navigateToCannedSpendSearch(searchKey: SearchKey, searchQuery: string, lastSearchQuery: string | undefined, clearSelectedTransactions: () => void) {
    clearSelectedTransactions();
    setSearchContext(false);
    Navigation.navigate(getCannedSpendSearchRoute(searchKey, searchQuery, lastSearchQuery));
}

/** A search a Spend tab opens: the canned search and the query it starts from */
type SpendTabSearch = {
    searchKey: SearchKey;
    searchQuery: string;
};

/** The search of the Expenses or Reports tab itself, e.g. all reports for Reports */
function getSpendTabSearch(searchKey: SpendTabSearchKey): SpendTabSearch {
    return {searchKey, searchQuery: buildCannedSearchQuery(searchKey === CONST.SEARCH.SEARCH_KEYS.REPORTS ? {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} : undefined)};
}

/** Opens a Spend tab search on the query the user last left it with. */
function navigateToSpendTab({searchKey, searchQuery}: SpendTabSearch, lastSearchQuery: string | undefined, clearSelectedTransactions: () => void) {
    navigateToCannedSpendSearch(searchKey, searchQuery, lastSearchQuery, clearSelectedTransactions);
}

/**
 * Shows a Spend tab search on the Search page that is already mounted, the way its type tabs do: the page
 * takes the new query as params, so it stays mounted and only its list is replaced. Opening the route instead would
 * push a second Search page and mount it from scratch. From another tab, the Search tab is then focused as it is.
 */
function showSpendTabSearchOnMountedSearchPage(
    {searchKey, searchQuery}: SpendTabSearch,
    lastSearchQuery: string | undefined,
    clearSelectedTransactions: () => void,
    searchNavigatorState: NavigationState,
    tabNavigatorStateKeyToFocusSearchIn: string | undefined,
) {
    clearSelectedTransactions();
    setSearchContext(false);
    const params = {q: normalizeDatePresetsInQuery(getValidLastQuery(lastSearchQuery, searchQuery, searchKey)), name: undefined, rawQuery: undefined, searchKey};
    if (!tabNavigatorStateKeyToFocusSearchIn) {
        navigationRef.dispatch({type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params}, target: searchNavigatorState.key});
        return;
    }
    // From another tab the new search replaces the one Search had, and the params history of the page starts again from
    // it. A step kept from an earlier visit would take a Back of its own on Android before Back returns to the tab the
    // press came from. The route keeps its key, so the page stays mounted.
    const focusedRoute = searchNavigatorState.routes.at(searchNavigatorState.index);
    // Pages an earlier visit left under the Search page, such as the search a More menu entry was opened from, would
    // each take a Back of their own in the same way, so only the Search page is kept.
    if (focusedRoute && searchNavigatorState.routes.length > 1) {
        navigationRef.dispatch({...CommonActions.reset({...searchNavigatorState, index: 0, routes: [focusedRoute]}), target: searchNavigatorState.key});
    }
    navigationRef.dispatch({...CommonActions.replaceParams({...focusedRoute?.params, ...params}), target: searchNavigatorState.key});
    navigationRef.dispatch({...TabActions.jumpTo(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR), target: tabNavigatorStateKeyToFocusSearchIn});
}

/** Opens a search as it was last seen, such as a saved search. */
function navigateToSearch({query, searchKey, name}: {query: string; searchKey?: SearchKey; name?: string}) {
    setSearchContext(false);
    Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, name, searchKey}));
}

/** The route of a flat nav item: its search on the query the user last left it with. */
function getFlatNavItemRoute(item: FlatNavItem, searchFilters: OnyxEntry<SearchFilters>): Route {
    const lastSearchQuery = getLastSearchQuery(searchFilters, item.key);

    if (item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH) {
        return getCannedSpendSearchRoute(item.key, item.searchQuery, lastSearchQuery);
    }
    return ROUTES.SEARCH_ROOT.getRoute({
        query: normalizeDatePresetsInQuery(getValidLastQuery(lastSearchQuery, item.query, item.key)),
        name: item.name,
        searchKey: item.key,
    });
}

/** Opens a flat nav route on a clean Search state, so no selection or search context carries over from the last page. */
function navigateToFlatNavRoute(route: Route, clearSelectedTransactions: () => void) {
    clearSelectedTransactions();
    setSearchContext(false);
    Navigation.navigate(route);
}

/** Opens a flat nav item on the query the user last left it with. */
function navigateToFlatNavItem(item: FlatNavItem, searchFilters: OnyxEntry<SearchFilters>, clearSelectedTransactions: () => void) {
    navigateToFlatNavRoute(getFlatNavItemRoute(item, searchFilters), clearSelectedTransactions);
}

export default navigateToCannedSpendSearch;
export {
    getCannedSpendSearchRoute,
    getFlatNavItemRoute,
    getSpendTabSearch,
    navigateToFlatNavItem,
    navigateToFlatNavRoute,
    navigateToSearch,
    navigateToSpendTab,
    showSpendTabSearchOnMountedSearchPage,
};
export type {SpendTabSearch, SpendTabSearchKey};
