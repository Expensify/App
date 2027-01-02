import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {setSearchContext} from '@libs/actions/Search';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavCannedSearchItem, FlatNavSavedSearchItem} from '@libs/Navigation/FlatNav/types';
import Navigation from '@libs/Navigation/Navigation';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import type {SpendTabSearchKey} from '@libs/SearchNavigationUtils';
import navigateToCannedSpendSearch, {
    getFlatNavItemRoute,
    getCannedSearchParams,
    getSpendTabSearch,
    navigateToFlatNavItem,
    navigateToSearch,
    navigateToSpendTab,
    showSpendTabSearchOnMountedSearchPage,
} from '@libs/SearchNavigationUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {SearchFilters} from '@src/types/onyx';

import type {NavigationState} from '@react-navigation/native';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));
const mockNavigationRefDispatch = jest.fn<void, [unknown]>();
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {dispatch: (action: unknown) => mockNavigationRefDispatch(action)},
}));
jest.mock('@libs/actions/MobileSelectionMode', () => ({
    turnOnMobileSelectionMode: jest.fn(),
    turnOffMobileSelectionMode: jest.fn(),
}));
jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Search'),
    setSearchContext: jest.fn(),
}));

const {SEARCH_KEYS} = CONST.SEARCH;
const EXPENSES_QUERY = buildCannedSearchQuery();
const REPORTS_QUERY = buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
const SAVED_SEARCH_ID = '42';
const SAVED_SEARCH_KEY = savedSearchIDToSearchKey(SAVED_SEARCH_ID);
const FILTER_TIMESTAMP = '2026-01-01 00:00:00';
const SAVED_QUERY = 'type:expense merchant:Starbucks';

const expensesItem: FlatNavCannedSearchItem = {
    type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
    key: SEARCH_KEYS.EXPENSES,
    sectionID: FLAT_NAV.SECTION.EXPENSES,
    translationPath: 'search.tabs.expenses',
    iconName: 'Receipt',
    searchQuery: EXPENSES_QUERY,
};

function createSavedSearchItem(overrides: Partial<FlatNavSavedSearchItem> = {}): FlatNavSavedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
        key: SAVED_SEARCH_KEY,
        sectionID: FLAT_NAV.SECTION.SAVED,
        savedSearchID: SAVED_SEARCH_ID,
        name: 'Coffee',
        title: 'Coffee',
        query: SAVED_QUERY,
        iconName: 'Bookmark',
        isDisabled: false,
        ...overrides,
    };
}

describe('SearchNavigationUtils', () => {
    const clearSelectedTransactions = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('navigateToCannedSpendSearch', () => {
        it.each([SEARCH_KEYS.STATEMENTS, SEARCH_KEYS.UNAPPROVED_CARD])('updates only Feed when reopening %s', (searchKey) => {
            // Given a tab last opened on another workspace with an added merchant filter
            const lastQuery = `${getSuggestedSearches(1, '42_vcf')[searchKey].searchQuery} merchant:Starbucks`;
            const defaultQuery = getSuggestedSearches(1, '72_Expensify Card')[searchKey].searchQuery;

            // When the user reopens the built-in tab
            const query = buildSearchQueryJSON(getCannedSearchParams(searchKey, defaultQuery, lastQuery).q);

            // Then the new workspace feed is selected and the merchant filter survives
            expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED).value).toEqual(['72_Expensify Card']);
            expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT).value).toEqual(['Starbucks']);
        });

        it('keeps refinements saved before the first feed loaded', () => {
            // Given a Card statements tab with a saved Merchant filter and no Feed
            const searchKey = SEARCH_KEYS.STATEMENTS;
            const lastQuery = `${getSuggestedSearches(1)[searchKey].searchQuery} merchant:Starbucks`;
            const defaultQuery = getSuggestedSearches(1, '42_vcf')[searchKey].searchQuery;

            // When the user returns after the workspace's feed has loaded
            const query = buildSearchQueryJSON(getCannedSearchParams(searchKey, defaultQuery, lastQuery).q);

            // Then the default Feed is added without dropping Merchant
            expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED).value).toEqual(['42_vcf']);
            expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT).value).toEqual(['Starbucks']);
        });

        it('keeps a feed named in a saved search', () => {
            // Given a saved search named for a particular company feed
            const query = `${SAVED_QUERY} feed:42_vcf`;
            const item = createSavedSearchItem({query});

            // When opening it from Saved
            const route = getFlatNavItemRoute(item, undefined);

            // Then the route keeps the saved feed
            expect(route).toBe(ROUTES.SEARCH_ROOT.getRoute({query, name: item.name, searchKey: item.key}));
        });

        it('restores the edited Approve query without restoring To or touching Reports', () => {
            // Given the last Approve query after removing To through advanced filters
            const defaultQuery = 'type:expense-report action:approve to:123';
            const lastQuery = 'type:expense-report action:approve status:approved';

            // When revisiting Needs approval
            navigateToCannedSpendSearch(SEARCH_KEYS.APPROVE, defaultQuery, lastQuery, clearSelectedTransactions);

            // Then the query and Approve context are restored together
            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, searchKey: SEARCH_KEYS.APPROVE}));
        });

        it('should clear the selection and open the default query when there is no last query', () => {
            // Given a canned search the user has never left a query on
            // When we navigate to it
            navigateToCannedSpendSearch(SEARCH_KEYS.EXPENSES, EXPENSES_QUERY, undefined, clearSelectedTransactions);

            // Then the selection is cleared, the search context is reset and the default query opens
            expect(clearSelectedTransactions).toHaveBeenCalledTimes(1);
            expect(setSearchContext).toHaveBeenCalledWith(false);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}));
        });
    });

    describe('navigateToSpendTab', () => {
        it('should open the expenses query for the Expenses tab', () => {
            // Given the Expenses tab and no last query
            const searchKey: SpendTabSearchKey = SEARCH_KEYS.EXPENSES;

            // When we navigate to it
            navigateToSpendTab(getSpendTabSearch(searchKey), undefined, clearSelectedTransactions);

            // Then the default expenses query opens under the expenses key
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}));
        });

        it('should open the expense report query for the Reports tab', () => {
            // Given the Reports tab and no last query
            // When we navigate to it
            navigateToSpendTab(getSpendTabSearch(SEARCH_KEYS.REPORTS), undefined, clearSelectedTransactions);

            // Then the default query is the one for expense reports, not for expenses
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: REPORTS_QUERY, searchKey: SEARCH_KEYS.REPORTS}));
        });

        it('should open the last query when it is still valid for the tab', () => {
            // Given a last query that keeps the default filters of the Expenses tab
            const lastQuery = `${EXPENSES_QUERY} merchant:Starbucks`;

            // When we navigate to the tab
            navigateToSpendTab(getSpendTabSearch(SEARCH_KEYS.EXPENSES), lastQuery, clearSelectedTransactions);

            // Then the user lands where they left off
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, searchKey: SEARCH_KEYS.EXPENSES}));
        });

        it('should fall back to the default query when the last query is for another type', () => {
            // Given a last query for expense reports left on the Expenses tab
            // When we navigate to the tab
            navigateToSpendTab(getSpendTabSearch(SEARCH_KEYS.EXPENSES), REPORTS_QUERY, clearSelectedTransactions);

            // Then the default expenses query opens, since the last one no longer is an expenses search
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}));
        });
    });

    describe('navigateToSearch', () => {
        it('should open the query with its name and search key', () => {
            // Given the query, name and key of a saved search
            // When we navigate to it
            navigateToSearch({query: SAVED_QUERY, name: 'Coffee', searchKey: SAVED_SEARCH_KEY});

            // Then the route carries all three and the search context is reset
            expect(setSearchContext).toHaveBeenCalledWith(false);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: SAVED_QUERY, name: 'Coffee', searchKey: SAVED_SEARCH_KEY}));
        });
    });

    describe('navigateToFlatNavItem', () => {
        it('restores Approve without To while preserving the separate Reports query', () => {
            // Given separate stored refinements for Approve and Reports
            const lastQuery = 'type:expense-report action:approve status:approved policyID:456';
            const reportsQuery = `${REPORTS_QUERY} merchant:Starbucks`;
            const searchFilters: SearchFilters = {
                [SEARCH_KEYS.APPROVE]: {query: lastQuery, timestamp: FILTER_TIMESTAMP},
                [SEARCH_KEYS.REPORTS]: {query: reportsQuery, timestamp: FILTER_TIMESTAMP},
            };
            const approveItem: FlatNavCannedSearchItem = {
                ...expensesItem,
                key: SEARCH_KEYS.APPROVE,
                searchQuery: 'type:expense-report action:approve to:123',
            };

            // When returning to Approve through flat navigation
            navigateToFlatNavItem(approveItem, searchFilters, clearSelectedTransactions);

            // Then the removed default stays removed and Reports keeps its own refinements
            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, searchKey: SEARCH_KEYS.APPROVE}));
            expect(searchFilters[SEARCH_KEYS.REPORTS]).toEqual({query: reportsQuery, timestamp: FILTER_TIMESTAMP});
        });

        it('should open the last query stored for a canned search', () => {
            // Given a last query stored for the expenses search
            const lastQuery = `${EXPENSES_QUERY} merchant:Starbucks`;
            const searchFilters: SearchFilters = {[SEARCH_KEYS.EXPENSES]: {query: lastQuery, timestamp: FILTER_TIMESTAMP}};

            // When we navigate to the item
            navigateToFlatNavItem(expensesItem, searchFilters, clearSelectedTransactions);

            // Then that query opens
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, searchKey: SEARCH_KEYS.EXPENSES}));
        });

        it('should open the default query for a canned search without a last query', () => {
            // Given no stored filters
            // When we navigate to the item
            navigateToFlatNavItem(expensesItem, undefined, clearSelectedTransactions);

            // Then the default query opens because there is no prior user query to restore
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}));
        });

        it('should fall back to the default query when the stored last query is not valid anymore', () => {
            // Given a stored last query of another type
            const searchFilters: SearchFilters = {[SEARCH_KEYS.EXPENSES]: {query: REPORTS_QUERY, timestamp: FILTER_TIMESTAMP}};

            // When we navigate to the item
            navigateToFlatNavItem(expensesItem, searchFilters, clearSelectedTransactions);

            // Then the default query opens
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}));
        });

        it('should open a saved search with its name and key, and clear the selection', () => {
            // Given a saved search
            // When we navigate to it
            navigateToFlatNavItem(createSavedSearchItem(), undefined, clearSelectedTransactions);

            // Then the selection is cleared and the saved query opens under the saved search key
            expect(clearSelectedTransactions).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: SAVED_QUERY, name: 'Coffee', searchKey: SAVED_SEARCH_KEY}));
        });

        it('should prefer the last query the user left a saved search with', () => {
            // Given a last query stored for the saved search, which keeps its type
            const lastQuery = 'type:expense merchant:Starbucks category:Coffee';
            const searchFilters: SearchFilters = {[SAVED_SEARCH_KEY]: {query: lastQuery, timestamp: FILTER_TIMESTAMP}};

            // When we navigate to it
            navigateToFlatNavItem(createSavedSearchItem(), searchFilters, clearSelectedTransactions);

            // Then the stored query opens
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, name: 'Coffee', searchKey: SAVED_SEARCH_KEY}));
        });

        it('should normalize legacy date presets in a saved search query before navigating', () => {
            // Given a saved search containing a legacy year-to-date date filter
            const legacySavedSearch = createSavedSearchItem({
                query: 'type:expense date:year-to-date',
            });

            // When we navigate to it
            navigateToFlatNavItem(legacySavedSearch, undefined, clearSelectedTransactions);

            // Then the legacy preset is normalized to this-year before navigation
            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.SEARCH_ROOT.getRoute({query: 'type:expense sortBy:date sortOrder:desc date:this-year', name: 'Coffee', searchKey: SAVED_SEARCH_KEY}),
            );
        });
    });

    describe('getFlatNavItemRoute', () => {
        it('should give the route the item opens, so a row links to the same search it navigates to', () => {
            // Given a saved search the user last left on another query
            const lastQuery = 'type:expense merchant:Starbucks category:Coffee';
            const searchFilters: SearchFilters = {[SAVED_SEARCH_KEY]: {query: lastQuery, timestamp: FILTER_TIMESTAMP}};
            const item = createSavedSearchItem();

            // When the row asks for its link and is then pressed
            const route = getFlatNavItemRoute(item, searchFilters);
            navigateToFlatNavItem(item, searchFilters, clearSelectedTransactions);

            // Then the link is the route the press opens: the saved search on its last query
            expect(route).toBe(ROUTES.SEARCH_ROOT.getRoute({query: lastQuery, name: 'Coffee', searchKey: SAVED_SEARCH_KEY}));
            expect(Navigation.navigate).toHaveBeenCalledWith(route);
        });
    });

    describe('showSpendTabSearchOnMountedSearchPage', () => {
        const LAST_REPORTS_QUERY = 'type:expense-report sortBy:date sortOrder:desc status:drafts';
        const searchRootRoute = {key: 'search-root-key', name: SCREENS.SEARCH.ROOT, params: {q: REPORTS_QUERY, name: 'Saved', searchKey: SEARCH_KEYS.REPORTS}};
        const searchNavigatorState: NavigationState = {
            key: 'search-state-key',
            index: 0,
            routeNames: [SCREENS.SEARCH.ROOT],
            routes: [searchRootRoute],
            stale: false,
            type: 'stack',
        };

        it('hands the mounted Search page the last Reports query as params, with no route opened', () => {
            // Given a mounted Search navigator, the query the user last left Reports with, and Search focused
            const clearSelection = jest.fn();

            // When the Reports search is shown on the mounted page
            showSpendTabSearchOnMountedSearchPage(getSpendTabSearch(SEARCH_KEYS.REPORTS), LAST_REPORTS_QUERY, clearSelection, searchNavigatorState, undefined);

            // Then the Search navigator alone gets the new params, the way the type tabs of the page change its search,
            // so the page stays mounted. The name of a saved search and a raw query do not carry over to the new search.
            expect(mockNavigationRefDispatch.mock.calls).toEqual([
                [
                    {
                        type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
                        payload: {params: {q: LAST_REPORTS_QUERY, name: undefined, rawQuery: undefined, searchKey: SEARCH_KEYS.REPORTS}},
                        target: 'search-state-key',
                    },
                ],
            ]);
            expect(Navigation.navigate).not.toHaveBeenCalled();
            // And the selection of the previous search is cleared and the search context reset, as opening the route does
            expect(clearSelection).toHaveBeenCalledTimes(1);
            // And mobile selection mode is turned off, since the page stays mounted and nothing else would exit it
            expect(turnOffMobileSelectionMode).toHaveBeenCalledTimes(1);
            expect(setSearchContext).toHaveBeenCalledWith(false);
        });

        it('focuses the Search tab after changing its search when the press came from another tab', () => {
            // Given a mounted Search navigator while another tab is focused, and no query left for Expenses
            // When the Expenses search is shown on the mounted page with the tab navigator to focus Search in
            showSpendTabSearchOnMountedSearchPage(getSpendTabSearch(SEARCH_KEYS.EXPENSES), undefined, jest.fn(), searchNavigatorState, 'tab-state-key');

            // Then the page first takes the default Expenses search in place of the search it had. Replacing the params
            // restarts the params history of the page, so Android Back from Search returns to the tab the press came
            // from and not to a search left from an earlier visit. No route is reset, so the page stays mounted. The
            // tab navigator then jumps to the Search tab as it is.
            const replaceParams = mockNavigationRefDispatch.mock.calls.at(0)?.at(0);
            const jumpTo = mockNavigationRefDispatch.mock.calls.at(1)?.at(0);
            expect(replaceParams).toEqual({
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE_PARAMS,
                payload: {params: {q: EXPENSES_QUERY, name: undefined, rawQuery: undefined, searchKey: SEARCH_KEYS.EXPENSES}},
                target: 'search-state-key',
            });
            expect(jumpTo).toEqual(expect.objectContaining({type: 'JUMP_TO', payload: expect.objectContaining({name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}), target: 'tab-state-key'}));
        });

        it('keeps only the Search page on top when the press came from another tab and other pages were left under it', () => {
            // Given a Search navigator left with a second Search page on top of the first, as a More menu search opened from Reports leaves it, while another tab is focused
            const searchPageOnTop = {key: 'search-root-on-top-key', name: SCREENS.SEARCH.ROOT, params: {q: EXPENSES_QUERY, searchKey: SEARCH_KEYS.EXPENSES}};
            const stateWithTwoPages: NavigationState = {...searchNavigatorState, index: 1, routes: [searchRootRoute, searchPageOnTop]};

            // When the Reports search is shown on the mounted page with the tab navigator to focus Search in
            showSpendTabSearchOnMountedSearchPage(getSpendTabSearch(SEARCH_KEYS.REPORTS), undefined, jest.fn(), stateWithTwoPages, 'tab-state-key');

            // Then the navigator is first reset to the page on top alone, because the page under it would take a Back
            // press of its own before Android Back returns to the tab the press came from. The page keeps its key, so
            // it stays mounted, and it takes the new search and the Search tab is focused as with a single page.
            const dispatchedActions = mockNavigationRefDispatch.mock.calls.map((call) => call.at(0));
            expect(dispatchedActions).toHaveLength(3);
            expect(dispatchedActions.at(0)).toEqual(
                expect.objectContaining({type: 'RESET', payload: expect.objectContaining({key: 'search-state-key', index: 0, routes: [searchPageOnTop]}), target: 'search-state-key'}),
            );
            expect(dispatchedActions.at(1)).toEqual({
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE_PARAMS,
                payload: {params: {q: REPORTS_QUERY, name: undefined, rawQuery: undefined, searchKey: SEARCH_KEYS.REPORTS}},
                target: 'search-state-key',
            });
            expect(dispatchedActions.at(2)).toEqual(expect.objectContaining({type: 'JUMP_TO', target: 'tab-state-key'}));
        });
    });
});
