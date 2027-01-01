import type {ASTNode, QueryFilter, SearchFilterKey, SearchQueryJSON} from '@components/Search/types';

import {generatePolicyID} from '@libs/actions/Policy/Policy';
import {clearPreservedNavigatorStates, setPreservedNavigatorState} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import {getDisplayDefaultSort, getGroupCurrencyValue, isSearchQuerySavable, getChangedDisplayOptions, getChangedDisplayOptionsCount} from '@libs/SearchDisplayUtils';
import {EXPENSE_REPORT_TODO_SEARCH_KEYS} from '@libs/SearchKeyUtils';
import isDefaultOwnQuery from '@libs/SearchOwnQueryUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import DateUtils from '@src/libs/DateUtils';
import {getPinnedColumns} from '@src/libs/SearchPinnedColumnsUtils';
import {
    applyContainsOperatorToTextFields,
    buildFilterFormValuesFromQuery,
    buildFilterQueryWithSortDefaults,
    buildFilterValuesString,
    buildQueryStringFromFilterFormValues,
    buildSearchBoxTextQueryJSON,
    buildSearchQueryJSON,
    buildSearchQueryString,
    buildUserReadableQueryString,
    doesQueryMatchDefaultFilterKeysAndType,
    doesQueryMatchSearchContext,
    getAllPolicyValues,
    getAllPolicyValuesMap,
    getConnectedIntegrationNamesForPolicies,
    getCurrentSearchQueryJSON,
    getDateRangeDisplayValueFromFormValue,
    getDisplayQueryFiltersForKey,
    getFilterDisplayValue,
    getFilterFormValues,
    getFilterFromQuery,
    getMerchantFilterFormValues,
    getFooterSelectionFromQuery,
    getQueryWithFooterSelection,
    getQueryWithoutGroupBy,
    queryHasViolationFilter,
    hasValuesIncludeViolationFilter,
    getEffectiveSortBy,
    getPositiveHasFilterValues,
    shouldRefetchSearchOnReportActionChange,
    getDateFilterRange,
    getKeywordQueryWithCurrentSearchContext,
    getLastRouteByName,
    getParamsState,
    getQueryHashWithoutFilters,
    getQueryWithUpdatedValues,
    getQueryWithPreservedSort,
    getRangeBoundariesFromFormValue,
    getRoutes,
    getSearchQueryError,
    getSearchRootParamsFromRootState,
    getUserFriendlyValue,
    getValidLastQuery,
    hasFiltersChangedFromDefault,
    isFilterNegated,
    normalizeDatePresetsInQuery,
    isDefaultExpenseReportsQuery,
    isDefaultExpensesQuery,
    isSearchBeforeViolationsSnapshotStarted,
    isSearchRootParams,
    serializeQueryJSONForBackend,
    resolvePolicyIDFromName,
    sanitizeFilterValue,
    sanitizeSearchValue,
    sanitizeTagParentValue,
    shouldHighlight,
    shouldResetSort,
    shouldResetSortForViewChange,
    sortOptionsWithEmptyValue,
    buildQueryStringWithResetDisplay,
    buildQueryStringWithResetFilters,
    getDisplayDefaultQueryJSON,
} from '@src/libs/SearchQueryUtils';
import {getKeywordQueryForSearchInput} from '@src/libs/SearchQueryValueUtils';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';
import type {MerchantMatchType} from '@src/types/form/SearchAdvancedFiltersForm';
import type * as OnyxTypes from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

/* eslint-disable hosted/naming-convention */
// we need "dirty" object key names in these tests
import type {NavigationState} from '@react-navigation/native';
import type {OnyxCollection} from 'react-native-onyx';

import createMock from 'tests/utils/createMock';

import createRandomPolicy from '../../utils/collections/policies';
import {formatPhoneNumber, localeCompare, translateLocal} from '../../utils/TestHelper';

const mockGetRootState = jest.fn();

describe('hidden unresolved rejection filter', () => {
    it.each(['declinedUnresolved:yes', '-declinedUnresolved:no'])('preserves %s when switching from expenses to reports and back', (predicate) => {
        // Given Rejected restricts expenses with a hidden predicate that must also apply to reports
        const queryJSON = buildSearchQueryJSON(`type:expense ${predicate}`);
        if (!queryJSON) {
            throw new Error('Expected the unresolved rejection search to parse');
        }

        // When the Type filter switches the search to Reports
        const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
        const reportsQuery = buildQueryStringFromFilterFormValues({...form, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
        const reportsQueryJSON = buildSearchQueryJSON(reportsQuery);

        // Then the hidden predicate survives instead of broadening to all reports
        expect(reportsQuery).toContain(predicate);
        expect(reportsQueryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);
        expect(reportsQueryJSON?.flatFilters).toEqual(expect.arrayContaining(queryJSON.flatFilters));
        if (!reportsQueryJSON) {
            throw new Error('Expected the unresolved rejection reports search to parse');
        }

        // When switching back to Expenses, the same restriction must still survive
        const reportsForm = buildFilterFormValuesFromQuery(reportsQueryJSON, {}, {}, {}, {}, {}, {});
        const expensesQuery = buildQueryStringFromFilterFormValues({...reportsForm, type: CONST.SEARCH.DATA_TYPES.EXPENSE});
        expect(expensesQuery).toContain(predicate);
        expect(buildSearchQueryJSON(expensesQuery)?.flatFilters).toEqual(expect.arrayContaining(queryJSON.flatFilters));
    });

    it.each([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT])(
        'keeps a short report reference keyword a keyword when a %s search is saved as an expense search from the advanced filters',
        (type) => {
            // Given a search for a short report reference as text
            const queryJSON = buildSearchQueryJSON(`type:${type} keyword:R00321AGdhZN`);
            if (!queryJSON) {
                throw new Error('Expected the keyword search to parse');
            }

            // When the advanced filters open with it and are saved as an expense search
            const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            const query = buildQueryStringFromFilterFormValues({...form, type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            // Then the keyword field quotes the reference, because the parser reads a bare one in an expense search as a report filter, and it stays a keyword
            expect(form.keyword).toBe('"R00321AGdhZN"');
            expect(buildSearchQueryJSON(query)?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'R00321AGdhZN'}],
            });
        },
    );

    it.each(['declinedUnresolved:yes', '-declinedUnresolved:no'])('preserves %s when another filter is edited', (predicate) => {
        // Given an internal suggested-search predicate, not ordinary keyword text
        const queryJSON = buildSearchQueryJSON(`type:expense ${predicate}`);
        if (!queryJSON) {
            throw new Error('Expected the unresolved rejection search to parse');
        }
        expect(queryJSON.flatFilters).toContainEqual(expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED_UNRESOLVED}));

        // When the advanced filters form is opened and a visible filter is added
        const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
        const updatedQuery = buildQueryStringFromFilterFormValues({...form, merchant: 'Coffee'});

        // Then applying filters preserves the hidden predicate rather than broadening the search
        expect(updatedQuery).toContain(predicate);
        expect(updatedQuery).toContain('merchant*:Coffee');
        expect(buildSearchQueryJSON(updatedQuery)?.flatFilters).toEqual(expect.arrayContaining(queryJSON.flatFilters));
    });
});

describe('currency-qualified amount filters', () => {
    it.each([
        {filterKey: 'amount', type: 'expense', lower: '50.00 AUD', upper: '100.00 AUD'},
        {filterKey: 'convertedAmount', type: 'expense', lower: '12.50 EUR', upper: '20.00 EUR'},
        {filterKey: 'purchaseAmount', type: 'expense', lower: '12.50 EUR', upper: '20.00 EUR'},
        {filterKey: 'total', type: 'expense-report', lower: '5000', upper: '10000'},
        {filterKey: 'amountDebited', type: 'expense-report', lower: '5000', upper: '10000'},
        {filterKey: 'amountReimbursed', type: 'expense-report', lower: '5000', upper: '10000'},
    ] as const)('preserves inclusive $filterKey bounds through the filter form', ({filterKey, type, lower, upper}) => {
        // Given NL searches include both endpoints, unlike the existing strict Between editor.
        const query = `type:${type} ${filterKey}>=${sanitizeSearchValue(lower)} ${filterKey}<=${sanitizeSearchValue(upper)}`;
        const queryJSON = buildSearchQueryJSON(query);
        if (!queryJSON) {
            throw new Error('Expected the inclusive range to parse');
        }

        // When the query is opened in Filters and reapplied through the type-specific allowlist.
        const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
        const savedQuery = buildFilterQueryWithSortDefaults(form, {}, queryJSON) ?? '';

        // Then neither the currencies nor equality at the endpoints can be lost.
        expect(form).toMatchObject({[`${filterKey}GreaterThanOrEqualTo`]: lower, [`${filterKey}LessThanOrEqualTo`]: upper});
        expect(form[`${filterKey}GreaterThan`]).toBeUndefined();
        expect(form[`${filterKey}LessThan`]).toBeUndefined();
        expect(savedQuery).toContain(`${filterKey}>=${sanitizeSearchValue(lower)}`);
        expect(savedQuery).toContain(`${filterKey}<=${sanitizeSearchValue(upper)}`);
        expect(buildSearchQueryJSON(savedQuery)?.flatFilters).toEqual(expect.arrayContaining(queryJSON.flatFilters));
    });

    it.each(['amount>="50.00 AUD"', 'amount<="100.00 AUD"', 'amount>="50.00 AUD" amount<"100.00 AUD"', 'amount>5000 amount<=10000'])(
        'preserves open-ended and mixed amount bounds: %s',
        (query) => {
            // Given a range may have one bound or mix inclusive and exclusive endpoints.
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Expected the amount comparison to parse');
            }

            // When another filter edit rebuilds the query from its form values.
            const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            const savedQuery = buildQueryStringFromFilterFormValues(form);

            // Then the original comparisons survive rather than becoming strict or disappearing.
            expect(buildSearchQueryJSON(savedQuery)?.flatFilters).toEqual(expect.arrayContaining(queryJSON.flatFilters));
        },
    );

    it.each([CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT, CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT])(
        'round-trips Any currency for %s using the legacy request format',
        (filterKey) => {
            // Given an Any currency operand already expressed in legacy hundredths.
            const form: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, [`${filterKey}EqualTo`]: '10'};

            // When the filter becomes a backend query and is reopened.
            const query = buildFilterQueryWithSortDefaults(form, {}, {}) ?? '';
            const queryJSON = buildSearchQueryJSON(getQueryWithUpdatedValues(query, true) ?? '');
            if (!queryJSON) {
                throw new Error('Expected the legacy amount query to parse');
            }
            const reopenedForm = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the request has a bare operand and reopening does not add a currency or rescale it.
            expect(query).toContain(`${filterKey}:10`);
            expect(serializeQueryJSONForBackend(queryJSON)).toContain('"right":"10"');
            expect(reopenedForm).toMatchObject({[`${filterKey}EqualTo`]: '10'});
            expect(buildQueryStringFromFilterFormValues(reopenedForm)).toContain(`${filterKey}:10`);
        },
    );

    it.each([CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT, CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT])(
        'round-trips the selected currency for %s',
        (filterKey) => {
            // Given a bare amount in the current query and a currency selected in its filter editor.
            const currentQuery = buildSearchQueryJSON(`type:expense ${filterKey}:1199 total:1250`);
            const form: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, [`${filterKey}EqualTo`]: '11.99 GBP', totalEqualTo: '1250'};

            // When the form becomes a backend query and is reopened from that query.
            const query = buildFilterQueryWithSortDefaults(form, {}, currentQuery ?? {}) ?? '';
            const updatedQuery = getQueryWithUpdatedValues(query, true);
            const queryJSON = buildSearchQueryJSON(updatedQuery ?? '');
            if (!queryJSON) {
                throw new Error('Expected the currency-qualified query to parse');
            }
            const reopenedForm = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the currency stays quoted, major units are not multiplied by 100, and legacy totals stay in hundredths.
            expect(query).toContain(`${filterKey}:"11.99 GBP"`);
            expect(serializeQueryJSONForBackend(queryJSON)).toContain('"right":"11.99 GBP"');
            expect(reopenedForm).toMatchObject({[`${filterKey}EqualTo`]: '11.99 GBP', totalEqualTo: '1250'});
            expect(buildQueryStringFromFilterFormValues(reopenedForm)).toContain(`${filterKey}:"11.99 GBP"`);
        },
    );

    it('preserves currencies on both range bounds and on negated purchase amounts', () => {
        // Given a range whose bounds have their own currencies, plus a negated purchase amount.
        const form: Partial<SearchAdvancedFiltersForm> = {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            amountGreaterThan: '10.00 USD',
            amountLessThan: '20.00 GBP',
            purchaseAmountNot: '-3.00 EUR',
        };

        // When the query is serialized and parsed back into filter form values.
        const query = buildQueryStringFromFilterFormValues(form);
        const queryJSON = buildSearchQueryJSON(query);
        if (!queryJSON) {
            throw new Error('Expected the currency-qualified range to parse');
        }
        const reopenedForm = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

        // Then each operand retains its amount, currency, and operator.
        expect(query).toContain('amount>"10.00 USD" amount<"20.00 GBP"');
        expect(query).toContain('-purchaseAmount:"-3.00 EUR"');
        expect(reopenedForm).toMatchObject(form);
    });

    it('converts bare user-entered amounts but leaves qualified amounts in major units', () => {
        // Given a typed query mixing qualified and legacy amounts.
        const query = 'amount:"11.99 GBP" purchase-amount:"-3.00 EUR" total:12.50';

        // When the search input prepares its operands for the backend.
        const updatedQuery = getQueryWithUpdatedValues(query);

        // Then only the bare amount is converted to hundredths.
        expect(updatedQuery).toContain('amount:"11.99 GBP"');
        expect(updatedQuery).toContain('purchaseAmount:"-3.00 EUR"');
        expect(updatedQuery).toContain('total:1250');
    });

    it('reads converted-amount as the convertedAmount filter', () => {
        // Given a typed query using the hyphenated converted amount key, with a bare and a qualified amount.
        const query = 'type:expense converted-amount>12.50 converted-amount<"20.00 EUR"';

        // When the search input prepares its operands for the backend.
        const updatedQuery = getQueryWithUpdatedValues(query);

        // Then both use the convertedAmount key Search expects, and only the bare amount is converted to hundredths.
        expect(updatedQuery).toContain('convertedAmount>1250');
        expect(updatedQuery).toContain('convertedAmount<"20.00 EUR"');
    });
});

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(() => false),
    },
}));

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        getRootState: () => mockGetRootState() as unknown,
    },
}));

jest.mock('@libs/SearchParser/searchParser', () => {
    const actual = jest.requireActual<{parse: (...args: unknown[]) => unknown}>('@libs/SearchParser/searchParser');
    return {
        ...actual,
        parse: jest.fn(actual.parse),
    };
});

// The default query is generated by default values from parser, which are defined in grammar.
// We don't want to test or mock the grammar and the parser, so we're simply defining this string directly here.
// Note: view:table is not included because it's only added when explicitly set by the user.
const defaultQuery = `type:expense sortBy:date sortOrder:desc`;

describe('SearchQueryUtils', () => {
    beforeEach(() => {
        mockGetRootState.mockReset();
    });

    describe('getCurrentSearchQueryJSON', () => {
        test('reads nested Search params from an unmounted tab route', () => {
            mockGetRootState.mockReturnValue({
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {
                            screen: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                            params: {
                                screen: SCREENS.SEARCH.ROOT,
                                params: {q: 'type:invoice'},
                            },
                        },
                    },
                ],
            });

            expect(getCurrentSearchQueryJSON()?.type).toBe(CONST.SEARCH.DATA_TYPES.INVOICE);
        });

        test('reads query from a mounted search navigator state', () => {
            mockGetRootState.mockReturnValue({
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 2,
                            routes: [
                                {name: SCREENS.HOME},
                                {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                                {
                                    name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                    state: {
                                        routes: [
                                            {
                                                name: SCREENS.SEARCH.ROOT,
                                                params: {q: 'type:invoice'},
                                            },
                                        ],
                                    },
                                },
                            ],
                        },
                    },
                ],
            });

            expect(getCurrentSearchQueryJSON()?.type).toBe(CONST.SEARCH.DATA_TYPES.INVOICE);
        });

        test('reads nested Search params from tab params state', () => {
            mockGetRootState.mockReturnValue({
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {
                            state: {
                                index: 2,
                                routes: [
                                    {name: SCREENS.HOME},
                                    {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                                    {
                                        name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                        params: {
                                            screen: SCREENS.SEARCH.ROOT,
                                            params: {q: 'type:invoice'},
                                        },
                                    },
                                ],
                            },
                        },
                    },
                ],
            });

            expect(getCurrentSearchQueryJSON()?.type).toBe(CONST.SEARCH.DATA_TYPES.INVOICE);
        });
    });

    // getSearchRootParamsFromRootState walks navigation states structurally with runtime type guards,
    // so these fixtures only need the fields it actually reads.
    describe('getSearchRootParamsFromRootState', () => {
        const CHAT_QUERY = 'sortBy:date sortOrder:desc type:chat';

        function searchRootRoute(q: string, rawQuery?: string) {
            return {key: 'search-root-1', name: SCREENS.SEARCH.ROOT, params: rawQuery ? {q, rawQuery} : {q}};
        }

        function rhpRoute() {
            return {
                key: 'rhp-1',
                name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                state: {index: 0, routes: [{key: 'report-1', name: SCREENS.SEARCH.MONEY_REQUEST_REPORT, params: {reportID: '1'}}]},
            };
        }

        afterEach(() => {
            clearPreservedNavigatorStates();
        });

        it('returns the Search root query when an RHP is stacked above the Search tab', () => {
            // This is the https://github.com/Expensify/App/issues/100605 case: the focused route is the RHP report,
            // which carries no `q`, but the Search root route underneath it still does.
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY)]}}],
                        },
                    },
                    rhpRoute(),
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(CHAT_QUERY);
        });

        it('returns the Search root query from nested route params on a cold boot', () => {
            // After a refresh the state is rebuilt from the path, so the Search tab exists as
            // `params: {screen, params}` rather than as a mounted `state`.
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {screen: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, params: {screen: SCREENS.SEARCH.ROOT, params: {q: CHAT_QUERY}}},
                    },
                    rhpRoute(),
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(CHAT_QUERY);
        });

        it('returns rawQuery alongside q when the Search root has one', () => {
            const rootState = {
                index: 0,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY, 'type:chat')]}}],
                        },
                    },
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)?.rawQuery).toBe('type:chat');
        });

        it('falls back to the preserved navigator state when the Search tab is not focused', () => {
            // A non-focused tab navigator has its nested state dropped from the live tree, so the query
            // has to come from the preserved-state map instead.
            const preservedSearchNavigatorState: NavigationState = {
                key: 'search-nav-1',
                index: 0,
                routeNames: [SCREENS.SEARCH.ROOT],
                routes: [searchRootRoute(CHAT_QUERY)],
                type: 'stack',
                stale: false,
            };
            setPreservedNavigatorState('search-nav-1', preservedSearchNavigatorState);

            const rootState = {
                index: 0,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 1,
                            routes: [
                                {key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
                                {key: 'reports-nav-1', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                            ],
                        },
                    },
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(CHAT_QUERY);
        });

        it('falls back to the canned query when the Search tab has never been visited', () => {
            const rootState = {
                index: 0,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'reports-nav-1', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(buildSearchQueryString());
        });

        it('falls back to the canned query when there is no tab navigator at all', () => {
            expect(getSearchRootParamsFromRootState(undefined)?.q).toBe(buildSearchQueryString());
        });

        it('walks back to an older tab navigator that still holds the Search state when the newest one has none', () => {
            // Given the Search tab was used in the first tab navigator, and a second tab navigator was pushed from the
            // side panel (e.g. "Go to room") without ever visiting Search
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY)]}}],
                        },
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'reports-nav-2', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                ],
            };

            // When the query is resolved, with and without the default-query fallback
            // Then both get the older tab navigator's query, because the still-mounted Spend page keeps showing it
            expect(getSearchRootParamsFromRootState(rootState, false)?.q).toBe(CHAT_QUERY);
            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(CHAT_QUERY);
        });

        it('prefers the newest tab navigator with Search state over an older one', () => {
            // Given two tab navigators that both have live Search state, with a different query in each
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [
                                {
                                    key: 'search-nav-1',
                                    name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                    state: {index: 0, routes: [searchRootRoute('sortBy:date sortOrder:desc type:expense')]},
                                },
                            ],
                        },
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-2', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY)]}}],
                        },
                    },
                ],
            };

            // When the query is resolved
            const searchRootParams = getSearchRootParamsFromRootState(rootState);

            // Then the newest one wins, because it is the Search page the user sees, like the tab bar's `getLastRoute`
            expect(searchRootParams?.q).toBe(CHAT_QUERY);
        });

        it('consults the preserved state of an older, non-focused tab navigator', () => {
            // Given an older tab navigator whose nested state was dropped from the live tree, so its Search state
            // only lives in the preserved-state map, and a newer tab navigator without Search state
            const preservedSearchNavigatorState: NavigationState = {
                key: 'search-nav-1',
                index: 0,
                routeNames: [SCREENS.SEARCH.ROOT],
                routes: [searchRootRoute(CHAT_QUERY)],
                type: 'stack',
                stale: false,
            };
            const preservedTabState: NavigationState = {
                key: 'tab-1',
                index: 0,
                routeNames: [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR],
                routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: preservedSearchNavigatorState}],
                type: 'stack',
                stale: false,
            };
            setPreservedNavigatorState('tab-1', preservedTabState);

            const rootState = {
                index: 1,
                routes: [
                    {key: 'tab-1', name: NAVIGATORS.TAB_NAVIGATOR},
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'reports-nav-2', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                ],
            };

            // When the query is resolved
            const searchRootParams = getSearchRootParamsFromRootState(rootState);

            // Then the preserved query is returned, because preserved state is as current as live state
            expect(searchRootParams?.q).toBe(CHAT_QUERY);
        });

        it('ignores the nested route params of an older tab navigator whose Search navigator is not mounted', () => {
            // Given an older tab navigator that only has the nested route params it was first opened with, and a
            // newer tab navigator without Search state
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {screen: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, params: {screen: SCREENS.SEARCH.ROOT, params: {q: CHAT_QUERY}}},
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'reports-nav-2', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                ],
            };

            // When the query is resolved, with and without the default-query fallback
            // Then the older params are skipped, because the user may have changed the query since, so they can be stale
            expect(getSearchRootParamsFromRootState(rootState, false)).toBeUndefined();
            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(buildSearchQueryString());
        });

        it('prefers the nested route params of the newest tab navigator over the Search state of an older one', () => {
            // Given an older tab navigator with live Search state, and a newer one that only has nested route params
            // because its Search navigator has not mounted yet
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY)]}}],
                        },
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {
                            screen: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                            params: {screen: SCREENS.SEARCH.ROOT, params: {q: 'sortBy:date sortOrder:desc type:expense'}},
                        },
                    },
                ],
            };

            // When the query is resolved
            const searchRootParams = getSearchRootParamsFromRootState(rootState);

            // Then the newest tab navigator's params win, because they describe the Search page being opened
            expect(searchRootParams?.q).toBe('sortBy:date sortOrder:desc type:expense');
        });

        it('returns undefined instead of the canned query when no tab navigator has Search state and the fallback is disabled', () => {
            // Given two tab navigators and neither has Search state, e.g. after the Spend navigator was dropped
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'reports-nav-1', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{key: 'workspace-nav-2', name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR}]},
                    },
                ],
            };

            // When the reactive reader disables the default-query fallback
            // Then it gets undefined, so it can keep the last real query instead of overwriting it with the default
            expect(getSearchRootParamsFromRootState(rootState, false)).toBeUndefined();

            // And imperative callers keep getting the default query
            expect(getSearchRootParamsFromRootState(rootState)?.q).toBe(buildSearchQueryString());
        });

        it('does not walk past a mounted Search navigator that has no usable Search root params', () => {
            // Given an older tab navigator with a real query, and a newer one whose mounted Search navigator has a
            // root route without params
            const rootState = {
                index: 1,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [searchRootRoute(CHAT_QUERY)]}}],
                        },
                    },
                    {
                        key: 'tab-2',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-2', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [{key: 'search-root-2', name: SCREENS.SEARCH.ROOT}]}}],
                        },
                    },
                ],
            };

            // When the query is resolved
            const searchRootParams = getSearchRootParamsFromRootState(rootState);

            // Then it is undefined, because the newest Search navigator is the one shown and the older query would be wrong
            expect(searchRootParams).toBeUndefined();
        });

        it('still returns nested route params when the fallback is disabled and the Search navigator is not mounted', () => {
            // Given a cold boot where the Search tab exists only as nested route params
            const rootState = {
                index: 0,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        params: {screen: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, params: {screen: SCREENS.SEARCH.ROOT, params: {q: CHAT_QUERY}}},
                    },
                ],
            };

            // When the default-query fallback is disabled
            // Then the real query from the route params is still returned
            expect(getSearchRootParamsFromRootState(rootState, false)?.q).toBe(CHAT_QUERY);
        });

        it('returns undefined when a mounted Search navigator has no usable Search root params', () => {
            // The provider keeps its own `?? buildSearchQueryString()` fallback for this case; the resolver
            // must not invent a query, so that `getCurrentSearchQueryJSON` callers still see `undefined`.
            const rootState = {
                index: 0,
                routes: [
                    {
                        key: 'tab-1',
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{key: 'search-nav-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [{key: 'search-root-1', name: SCREENS.SEARCH.ROOT}]}}],
                        },
                    },
                ],
            };

            expect(getSearchRootParamsFromRootState(rootState)).toBeUndefined();
        });
    });

    describe('getLastRouteByName', () => {
        const state = {
            routes: [
                {key: 'home-key', name: SCREENS.HOME},
                {key: 'search-key-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
                {key: 'reports-key', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                {key: 'search-key-2', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
            ],
        };

        it('returns the last matching route', () => {
            expect(getLastRouteByName(state, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR)?.key).toBe('search-key-2');
        });

        it('returns undefined when no route matches', () => {
            expect(getLastRouteByName(state, SCREENS.SETTINGS.ROOT)).toBeUndefined();
        });

        it('returns undefined for non-object state', () => {
            expect(getLastRouteByName(null, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR)).toBeUndefined();
            expect(getLastRouteByName('invalid', NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR)).toBeUndefined();
        });
    });

    describe('getRoutes', () => {
        it('returns the routes array from a valid state', () => {
            const routes = [{key: 'a', name: SCREENS.HOME}];
            expect(getRoutes({routes})).toBe(routes);
        });

        it('returns undefined when routes is not an array', () => {
            expect(getRoutes({routes: 'invalid'})).toBeUndefined();
        });

        it('returns undefined for non-object state', () => {
            expect(getRoutes(null)).toBeUndefined();
            expect(getRoutes('invalid')).toBeUndefined();
        });
    });

    describe('getParamsState', () => {
        it('returns the state property from a record', () => {
            const nestedState = {routes: []};
            expect(getParamsState({state: nestedState})).toBe(nestedState);
        });

        it('returns undefined for non-object params', () => {
            expect(getParamsState(null)).toBeUndefined();
            expect(getParamsState('invalid')).toBeUndefined();
        });
    });

    describe('isSearchRootParams', () => {
        it('returns true for valid params with only q', () => {
            expect(isSearchRootParams({q: 'type:expense'})).toBe(true);
        });

        it('returns true for valid params with q and rawQuery', () => {
            expect(isSearchRootParams({q: 'type:expense', rawQuery: 'expense'})).toBe(true);
        });

        it('returns false when q is missing', () => {
            expect(isSearchRootParams({rawQuery: 'expense'})).toBe(false);
        });

        it('returns false when q is not a string', () => {
            expect(isSearchRootParams({q: 42})).toBe(false);
        });

        it('returns false when rawQuery is present but not a string', () => {
            expect(isSearchRootParams({q: 'type:expense', rawQuery: 42})).toBe(false);
        });

        it('returns false for non-object input', () => {
            expect(isSearchRootParams(null)).toBe(false);
            expect(isSearchRootParams('string')).toBe(false);
        });
    });

    describe('getDateRangeDisplayValueFromFormValue', () => {
        test('returns full range display when both boundaries exist', () => {
            const result = getDateRangeDisplayValueFromFormValue(undefined, '2025-03-01,2025-03-10');

            expect(result).toBe(DateUtils.getFormattedDateRangeForSearch('2025-03-01', '2025-03-10', undefined, true));
        });

        test('returns single boundary display when only one boundary exists', () => {
            const result = getDateRangeDisplayValueFromFormValue(undefined, '2025-03-01');

            expect(result).toBe(DateUtils.formatToReadableString('2025-03-01', undefined));
        });

        test('falls back to inclusive boundaries when range value is invalid', () => {
            const result = getDateRangeDisplayValueFromFormValue(undefined, 'invalid', '2025-03-01', '2025-03-10');

            expect(result).toBe(DateUtils.getFormattedDateRangeForSearch('2025-03-02', '2025-03-09', undefined, true));
        });

        test('returns empty string when no valid range boundaries exist', () => {
            const result = getDateRangeDisplayValueFromFormValue(undefined, 'invalid');

            expect(result).toBe('');
        });
    });

    describe('getRangeBoundariesFromFormValue', () => {
        test('falls back to inclusive boundaries when range value is missing', () => {
            expect(getRangeBoundariesFromFormValue(undefined, '2025-03-01', '2025-03-10')).toEqual({
                from: '2025-03-02',
                to: '2025-03-09',
            });
        });
    });

    describe('getQueryWithUpdatedValues', () => {
        test('returns default query for empty value', () => {
            const userQuery = '';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual(defaultQuery);
        });

        test('returns query with updated amounts', () => {
            const userQuery = 'foo test amount:20000';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual(`${defaultQuery} amount:2000000 foo test`);
        });

        test('keeps the Spend footer selections when a typed query is rebuilt', () => {
            const result = getQueryWithUpdatedValues('type:expense footer-count:reports footer-total:reimbursable footer-currency:eur');

            expect(result).toContain('footerCount:reports');
            expect(result).toContain('footerTotal:reimbursable');
            // The currency is read back upper-cased. The query keeps whatever case was typed, which nothing depends on.
            expect(result).toContain('footerCurrency:eur');
        });

        test('sends travel values typed in any case with their stored spelling', () => {
            // Given travel values typed in other cases, while Auth only matches the stored camelCase spelling
            const userQuery = 'type:expense travel-type:HotelBlock travel-platform:AmexGbt,NAVAN';

            // When the typed query is rebuilt before it's submitted
            const result = getQueryWithUpdatedValues(userQuery);

            // Then each value is sent with its stored spelling, so the search still finds those expenses
            expect(result).toContain('travelType:hotelBlock');
            expect(result).toContain('travelPlatform:amexGBT,navan');
        });

        test('maps a typed year to date preset to this year', () => {
            // Given a typed query on the deprecated year to date preset
            const userQuery = 'type:expense date:year-to-date';

            // When the typed query is rebuilt before it's submitted
            const result = getQueryWithUpdatedValues(userQuery);

            // Then it uses this year, so the URL matches what the date picker shows and a saved search stores
            expect(result).toContain(`date:${CONST.SEARCH.DATE_PRESETS.THIS_YEAR}`);
            expect(result).not.toContain(CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE);
        });

        test('rebuilds a single value containing a comma as one value', () => {
            expect(getQueryWithUpdatedValues(String.raw`merchant:Globex\,Ltd`)).toEqual(`${defaultQuery} merchant*:"Globex,Ltd"`);
            expect(getQueryWithUpdatedValues('merchant:"Globex,Ltd"')).toEqual(`${defaultQuery} merchant*:"Globex,Ltd"`);
        });

        test('rebuilds a comma separated list as separate values', () => {
            expect(getQueryWithUpdatedValues('category:Travel,Meals')).toEqual(`${defaultQuery} category:Travel,Meals`);
        });

        // Logins are resolved to account IDs upstream, in getQueryWithSubstitutions, so that the raw query carries
        // account IDs too. This function only has to leave whatever it is handed alone.
        test('leaves user logins untouched', () => {
            const userQuery = 'from:johndoe@example.com hello';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual(`${defaultQuery} from:johndoe@example.com hello`);
        });

        test('preserves user ids', () => {
            const userQuery = 'from:12345 to:112233';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual(`${defaultQuery} from:12345 to:112233`);
        });

        test('returns query with all of the fields correctly substituted', () => {
            const userQuery = 'from:9876,87654 to:78901 hello amount:150 test';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual(`${defaultQuery} from:9876,87654 to:78901 amount:15000 hello test`);
        });

        test('ignores unsupported groupBy and preserves other filters', () => {
            // Given a saved expense query with a From filter and an unsupported grouping
            const userQuery = 'type:expense from:12345 group-by: reports';

            // When the router normalizes the submitted query
            const result = getQueryWithUpdatedValues(userQuery);

            // Then the unsupported grouping is omitted and the From filter remains
            expect(result).toEqual(`${defaultQuery} from:12345`);
        });

        test('keeps a supported groupBy when followed by an unsupported groupBy', () => {
            // Given a query with a valid grouping followed by an unsupported grouping
            const userQuery = 'type:expense from:12345 group-by:merchant group-by:reports';

            // When the router normalizes the submitted query
            const result = getQueryWithUpdatedValues(userQuery);

            // Then the valid grouping and From filter remain applied
            expect(result).toEqual('type:expense sortBy:groupMerchant sortOrder:asc groupBy:merchant from:12345');
        });

        test('adds both violation has values to a typed violation grouping', () => {
            // Given typed violation groupings with no has filter, a receipt has value, and a negated receipt has value
            const violationHasValues = `${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION},${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`;

            // When the router normalizes the submitted queries
            const withoutHas = getQueryWithUpdatedValues(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);
            const withReceipt = getQueryWithUpdatedValues(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:${CONST.SEARCH.HAS_VALUES.RECEIPT}`);
            const withoutReceipt = getQueryWithUpdatedValues(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} -has:${CONST.SEARCH.HAS_VALUES.RECEIPT}`);

            // Then all get the violation has values, the same as choosing the grouping in the filters UI, so the Has pill shows.
            // The negated receipt value stays on its own, so the violation values aren't negated along with it.
            expect(withoutHas).toContain(`has:${violationHasValues}`);
            expect(withReceipt).toContain(`has:${CONST.SEARCH.HAS_VALUES.RECEIPT},${violationHasValues}`);
            expect(withoutReceipt).toContain(`-has:${CONST.SEARCH.HAS_VALUES.RECEIPT} `);
            expect(withoutReceipt).toContain(` has:${violationHasValues}`);
        });

        test('keeps the violation has values typed with a violation grouping', () => {
            // Given violation groupings typed with their own violation has value, positive and negated
            const approvedOnly = `type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`;
            const excludingSubmitted = `type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`;

            // When the router normalizes the submitted queries
            const approvedOnlyResult = getQueryWithUpdatedValues(approvedOnly);
            const excludingSubmittedResult = getQueryWithUpdatedValues(excludingSubmitted);

            // Then the stages the user picked are kept as typed
            expect(approvedOnlyResult).toContain(`has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);
            expect(approvedOnlyResult).not.toContain(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION);
            expect(excludingSubmittedResult).toContain(`-has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            expect(excludingSubmittedResult).not.toContain(CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION);
        });

        test('returns query with updated view', () => {
            const userQuery = 'from:12345 view:bar';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual('type:expense sortBy:groupCategory sortOrder:asc view:bar groupBy:category from:12345');
        });

        test('returns query with view:line', () => {
            const userQuery = 'type:expense view:line category:travel';

            const result = getQueryWithUpdatedValues(userQuery);

            // LINE view defaults to sortBy:groupmonth, sortOrder:asc (chronological), and groupBy:month
            expect(result).toEqual('type:expense sortBy:groupmonth sortOrder:asc view:line groupBy:month category:travel');
        });

        test('returns query with view:pie', () => {
            const userQuery = 'type:expense view:pie merchant:Amazon';

            const result = getQueryWithUpdatedValues(userQuery);

            expect(result).toEqual('type:expense sortBy:groupCategory sortOrder:asc view:pie groupBy:category merchant*:Amazon');
        });

        test('deduplicates conflicting type filters keeping the last occurrence', () => {
            const userQuery = 'type:expense-report action:submit from:me type:expense';

            const result = getQueryWithUpdatedValues(userQuery);
            expect(result).toEqual(`${defaultQuery} action:submit from:me`);

            const queryJSON = buildSearchQueryJSON(result ?? '', userQuery);
            expect(queryJSON?.rawFilterList).toEqual([
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'submit', isDefault: false},
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'me', isDefault: false},
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.DATA_TYPES.EXPENSE, isDefault: true},
            ]);
        });
    });

    describe('buildQueryStringFromFilterFormValues', () => {
        test('keeps the quotes of names that start or end with one', () => {
            // Given a filter form naming a category, a description and a report field that start or end with a quote of their own
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                category: ['"Acme"'],
                description: '"Acme"',
                'reportField-project': '“Acme”',
            };

            // When the query string is built from the form and parsed again
            const queryJSON = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(filterValues));

            // Then every name keeps its quotes
            expect(getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY).value).toEqual(['"Acme"']);
            expect(getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION).value).toEqual(['"Acme"']);
            expect(queryJSON?.flatFilters.find(({key}) => key === 'reportField-project')?.filters.at(0)?.value).toBe('“Acme”');
        });

        test('tells a column named with a comma apart from two columns', () => {
            // Given a search with one report field column named "Project,title", and a search with the Project and Title columns
            const singleColumnQuery = buildSearchQueryJSON(buildQueryStringFromFilterFormValues({type: 'expense-report', columns: ['reportField-project,title', 'total']}));
            const twoColumnsQuery = buildSearchQueryJSON(buildQueryStringFromFilterFormValues({type: 'expense-report', columns: ['reportField-project', 'title', 'total']}));

            // When their hashes are compared
            // Then they differ, so one search doesn't show the results saved for the other
            expect(singleColumnQuery?.columns).toEqual(['reportField-project,title', 'total']);
            expect(singleColumnQuery?.hash).not.toBe(twoColumnsQuery?.hash);
        });

        test('tells a lone column named with a comma apart from two columns', () => {
            // Given the same two searches without any other column, so the parser returns the first one's column as a string
            const singleColumnQuery = buildSearchQueryJSON('type:expense-report columns:"reportField-project,title"');
            const twoColumnsQuery = buildSearchQueryJSON('type:expense-report columns:reportField-project,title');

            // When their hashes are compared
            // Then they still differ
            expect(singleColumnQuery?.columns).toBe('reportField-project,title');
            expect(singleColumnQuery?.hash).not.toBe(twoColumnsQuery?.hash);
        });

        test('keeps a sort by a column named with a comma as one value', () => {
            // Given a reports search sorted by a report field whose name has a comma, as saving the columns keeps it
            const filterValues: Partial<SearchAdvancedFiltersForm> = {type: 'expense-report', columns: ['reportField-cost,-center', 'total']};

            // When the query string is built from the form and parsed again
            const queryJSON = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(filterValues, {sortBy: 'reportField-cost,-center'}));

            // Then the sort stays on that one column instead of splitting at the comma
            expect(queryJSON?.sortBy).toBe('reportField-cost,-center');
        });

        test('simple filter value', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                policyID: ['12345'],
                amountLessThan: '100',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense policyID:12345 amount<100');
        });

        test('vendor filter value', () => {
            // Given a filter form with a picked vendor and the "No vendor" option
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                vendor: ['Acme', 'none'],
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then both values are written to one vendor filter so the search matches either of them
            expect(result).toEqual('type:expense vendor:Acme,none');
        });

        test('negated vendor filter value', () => {
            // Given a filter form that excludes a vendor
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                vendorNot: ['Acme'],
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the vendor filter keeps its negation so the exclusion is not turned into a match
            expect(result).toEqual('type:expense -vendor:Acme');
        });

        test('receipt type filter value', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                receiptType: ['ereceipt', 'hotel'],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense receiptType:ereceipt,hotel');
        });

        test('transaction status filter value', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                transactionStatus: 'pending',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense transactionStatus:pending');
        });

        test('negated transaction status filter value', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                transactionStatusNot: 'pending',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense -transactionStatus:pending');
        });

        test('declined filter value', () => {
            // Given the Rejected filter set to yes on an expense report search
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                declined: 'yes',
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the filter is written with the declined key used by the backend
            expect(result).toEqual('type:expense-report declined:yes');
        });

        test('negated declined filter value', () => {
            // Given the Rejected filter negated on an expense search
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                declinedNot: 'no',
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the declined key gets the "-" prefix
            expect(result).toEqual('type:expense -declined:no');
        });

        test('held filter value', () => {
            // Given the Held filter set to yes on an expense search
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                held: 'yes',
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the filter is written with the held key
            expect(result).toEqual('type:expense held:yes');
        });

        test('negated held filter value', () => {
            // Given the Held filter negated on an expense search
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                heldNot: 'no',
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the held key gets the "-" prefix
            expect(result).toEqual('type:expense -held:no');
        });

        test('held filter is dropped for expense reports', () => {
            // Given the Held filter set on an expense report search, which only supports it for expenses
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                held: 'yes',
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the held filter is not written
            expect(result).toEqual('type:expense-report');
        });

        test('negated receipt type filter value', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                receiptTypeNot: ['hotel'],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense -receiptType:hotel');
        });

        test('with Policy ID', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                policyID: ['12345'],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('policyID:12345');
        });

        test('with keywords', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                policyID: ['67890'],
                merchant: 'Amazon',
                description: 'Electronics',
                keyword: 'laptop',
                category: ['electronics', 'gadgets'],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense policyID:67890 merchant*:Amazon description:Electronics laptop category:electronics,gadgets');
        });

        test.each([CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, undefined])('builds a contains merchant query when the merchant operator is %s', (merchantOperator) => {
            // Given a merchant filter stored as contains, or with no operator
            const filterValues: Partial<SearchAdvancedFiltersForm> = {type: 'expense', merchant: 'Amazon', merchantOperator};

            // When the query string is built
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then it uses contains, because partial matching is the default merchant behavior
            expect(result).toEqual('type:expense merchant*:Amazon');
        });

        test('preserves multiple merchant clauses when the form value is unchanged', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant*:Amazon merchant*:Uber');
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                merchant: 'Uber',
                merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS,
            };

            const result = buildQueryStringFromFilterFormValues(filterValues, {flatFilters: queryJSON?.flatFilters});

            expect(result).toEqual('type:expense merchant*:Amazon merchant*:Uber');
        });

        test('applies a changed merchant operator to every merchant clause', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant*:Amazon merchant*:Uber');
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                merchant: 'Uber',
                merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
            };

            const result = buildQueryStringFromFilterFormValues(filterValues, {flatFilters: queryJSON?.flatFilters});

            expect(result).toEqual('type:expense merchant=Amazon merchant=Uber');
        });

        test('currencies and categories', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                category: ['services', 'consulting'],
                currency: ['USD', 'EUR'],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense category:services,consulting currency:USD,EUR');
        });

        test('has empty category values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                category: ['equipment', 'consulting', CONST.SEARCH.CATEGORY_EMPTY_VALUE],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual(`type:expense category:equipment,consulting,${CONST.SEARCH.CATEGORY_EMPTY_VALUE}`);
        });

        test('empty filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {};

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('');
        });

        test('array of from', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                from: ['user1@gmail.com', 'user2@gmail.com'],
                to: ['user3@gmail.com'],
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense from:user1@gmail.com,user2@gmail.com to:user3@gmail.com');
        });

        test('array of approver', () => {
            // Given form values holding the approver picked from the filter bar
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                approver: ['12345', '67890'],
            };

            // When the query string is rebuilt from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then the approver filter is written back to the query so the search keeps narrowing by it
            expect(result).toEqual('type:expense approver:12345,67890');
        });

        test('complex filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                from: ['user1@gmail.com', 'user2@gmail.com'],
                to: ['user3@gmail.com'],
                dateAfter: '2025-03-01',
                dateBefore: '2025-03-10',
                amountLessThan: '1000',
                amountGreaterThan: '1',
                category: ['finance', 'insurance'],
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense from:user1@gmail.com,user2@gmail.com to:user3@gmail.com category:finance,insurance date>2025-03-01 date<2025-03-10 amount>1 amount<1000');
            expect(result).not.toMatch(CONST.VALIDATE_FOR_HTML_TAG_REGEX);
        });

        test('serializes explicit date range with inclusive boundaries', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                dateRange: '2025-03-01,2025-03-10',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);
            expect(result).toContain('date>=2025-03-01');
            expect(result).toContain('date<=2025-03-10');
            expect(result).not.toContain('date>2025-03-01');
            expect(result).not.toContain('date<2025-03-10');

            const queryJSON = buildSearchQueryJSON(result);
            const dateOperators = queryJSON?.flatFilters
                .filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE)
                .flatMap((filter) => filter.filters.map((dateFilter) => dateFilter.operator));
            expect(dateOperators).toEqual(expect.arrayContaining([CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO]));
        });

        test('serializes explicit report field range with inclusive boundaries', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                'reportFieldRange-start-date': '2025-03-01,2025-03-10',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);
            expect(result).toContain('reportField-start-date>=2025-03-01');
            expect(result).toContain('reportField-start-date<=2025-03-10');
            expect(result).not.toContain('reportField-start-date>2025-03-01');
            expect(result).not.toContain('reportField-start-date<2025-03-10');
        });

        test('serializes explicit range with only before boundary using leading comma', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                dateRange: ',2025-03-10',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);
            expect(result).toContain('date<=2025-03-10');

            const queryJSON = buildSearchQueryJSON(result);
            expect(queryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE)?.filters).toEqual([
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, value: '2025-03-10'},
            ]);
        });

        test('invalid range value keeps after and before filters exclusive', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                dateRange: 'invalid',
                dateAfter: '2025-03-01',
                dateBefore: '2025-03-10',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);
            expect(result).toContain('date>2025-03-01');
            expect(result).toContain('date<2025-03-10');
            expect(result).not.toContain('date>=2025-03-01');
            expect(result).not.toContain('date<=2025-03-10');
        });

        test('invalid report field range value keeps after and before filters exclusive', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                'reportFieldRange-start-date': 'invalid',
                'reportFieldAfter-start-date': '2025-03-01',
                'reportFieldBefore-start-date': '2025-03-10',
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);
            expect(result).toContain('reportField-start-date>2025-03-01');
            expect(result).toContain('reportField-start-date<2025-03-10');
            expect(result).not.toContain('reportField-start-date>=2025-03-01');
            expect(result).not.toContain('reportField-start-date<=2025-03-10');
        });

        test('total filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                totalLessThan: '1000',
                totalGreaterThan: '1',
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense total>1 total<1000');
        });

        test('conversion amount filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                amountDebitedGreaterThan: '1',
                amountDebitedLessThan: '1000',
                amountReimbursedEqualTo: '500',
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense-report amountDebited>1 amountDebited<1000 amountReimbursed:500');
        });

        test('conversion amount filters are dropped on an expense search, since a payment pays a whole report', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                amountDebitedEqualTo: '1694',
                amountReimbursedGreaterThan: '1000',
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense');
        });

        test('equal to filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                amountEqualTo: '500',
                totalEqualTo: '750',
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense amount:500 total:750');
        });

        test('combined equal to and range filter values', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                amountEqualTo: '100',
                totalGreaterThan: '50',
                totalLessThan: '200',
            };
            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense amount:100 total>50 total<200');
        });

        test('with withdrawal type filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                withdrawalType: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD,
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense withdrawalType:expensify-card');
        });

        test('with single withdrawal status filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                withdrawalStatus: [CONST.SEARCH.SETTLEMENT_STATUS.PENDING],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense withdrawalStatus:pending');
        });

        test('with multi-value withdrawal status filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                withdrawalStatus: [CONST.SEARCH.SETTLEMENT_STATUS.PENDING, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense withdrawalStatus:pending,cleared,failed');
        });

        test('with single paid status filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                paidStatus: [CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense-report paidStatus:markedAsPaid');
        });

        test('with multi-value paid status filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                paidStatus: [CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID, CONST.SEARCH.PAID_STATUS.WITHDRAWING, CONST.SEARCH.PAID_STATUS.CONFIRMED],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense-report paidStatus:markedAsPaid,withdrawing,confirmed');
        });

        test('with approval change filters', () => {
            // Given an expense report search filtered to two approval changes and excluding reports with none
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense-report',
                approvalChange: [CONST.SEARCH.APPROVAL_CHANGE.ADD, CONST.SEARCH.APPROVAL_CHANGE.REASSIGN],
                approvalChangeNot: [CONST.SEARCH.APPROVAL_CHANGE.NONE],
            };

            // When the query string is built from the form
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then both filters are written with the approvalChange key, the excluded one negated
            expect(result).toEqual('type:expense-report approvalChange:add,reassign -approvalChange:none');
        });

        test('with withdrawn filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: 'expense',
                withdrawnOn: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense withdrawn:last-month');
        });

        test('with Expensify Card current balance view transactions filters', () => {
            const feedKey = '21557189_Expensify Card';
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                feed: [feedKey],
                withdrawalStatus: [CONST.SEARCH.SETTLEMENT_STATUS.NEVER, CONST.SEARCH.SETTLEMENT_STATUS.PENDING],
            };

            const result = buildQueryStringFromFilterFormValues(filterValues);

            expect(result).toEqual('type:expense feed:"21557189_Expensify Card" withdrawalStatus:never,pending');

            const queryJSON = buildSearchQueryJSON(result);
            expect(queryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(queryJSON?.flatFilters).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: feedKey}],
                    }),
                    expect.objectContaining({
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                        filters: [
                            {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.SETTLEMENT_STATUS.NEVER},
                            {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.SETTLEMENT_STATUS.PENDING},
                        ],
                    }),
                ]),
            );
        });

        describe('limit option', () => {
            test('includes limit in query string when provided in form values', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    limit: '10',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:expense limit:10');
            });

            test('combines limit with sort options', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    merchant: 'Amazon',
                    limit: '25',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues, {sortBy: 'amount', sortOrder: 'asc'});

                expect(result).toEqual('sortBy:amount sortOrder:asc type:expense merchant*:Amazon limit:25');
            });

            test('omits limit when not provided', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).not.toContain('limit:');
            });

            test('omits limit when form value is empty string (user cleared the field)', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    limit: '',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).not.toContain('limit:');
            });

            test('non-integer limit value is discarded to prevent keyword contamination', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    keyword: 'hi',
                    limit: '10 90',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                // "10 90" is not a valid positive integer, so limit is dropped entirely
                expect(result).not.toContain('limit');
                expect(result).toEqual('type:expense hi');
            });

            test('non-numeric limit value (JSON-like) is discarded to prevent keyword contamination', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    keyword: 'hi',
                    limit: '{ "keyword": "hi", "limit": 10 }',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                // JSON-like string is not a valid positive integer, so limit is dropped
                expect(result).not.toContain('limit');
                expect(result).toEqual('type:expense hi');

                // Round-trip: keyword must NOT be contaminated
                const queryJSON = buildSearchQueryJSON(result);
                expect(queryJSON?.limit).toBeUndefined();
                const keywordFilter = queryJSON?.flatFilters.find((filter) => filter.key === 'keyword');
                expect(keywordFilter?.filters).toHaveLength(1);
                expect(keywordFilter?.filters.at(0)?.value).toBe('hi');
            });

            test('valid integer limit is included in query string', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    limit: '25',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);
                expect(result).toContain('limit:25');
            });

            test('valid limit round-trips through parser without keyword contamination', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    keyword: 'hello',
                    limit: '50',
                };

                const queryString = buildQueryStringFromFilterFormValues(filterValues);
                expect(queryString).toEqual('type:expense hello limit:50');

                const queryJSON = buildSearchQueryJSON(queryString);
                expect(queryJSON?.limit).toBe(50);

                const keywordFilter = queryJSON?.flatFilters.find((filter) => filter.key === 'keyword');
                expect(keywordFilter?.filters).toHaveLength(1);
                expect(keywordFilter?.filters.at(0)?.value).toBe('hello');
            });

            test('limit only comes from form values, not options', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    limit: '30',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);
                expect(result).toContain('limit:30');
            });

            test('omits limit when form has no limit key (reset filters scenario)', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues, {sortBy: 'date', sortOrder: 'desc'});
                expect(result).not.toContain('limit');
            });
        });

        describe('Bank account filter (#99090)', () => {
            test('keeps the bank account filter in the query for expense so the withdrawal section row reaches the backend', () => {
                // Given an expense filter form (the type Bank Reconciliation uses) with a bank account picked
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    bankAccount: ['42'],
                };

                // When the query string is built
                const result = buildQueryStringFromFilterFormValues(filterValues);

                // Then the bank account filter is not stripped as unsupported
                expect(result).toEqual('type:expense bankAccount:42');
            });

            test('keeps a negated bank account filter in the query for expense', () => {
                // Given an expense filter form excluding a bank account
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    bankAccountNot: ['42'],
                };

                // When the query string is built
                const result = buildQueryStringFromFilterFormValues(filterValues);

                // Then the negated filter survives too
                expect(result).toEqual('type:expense -bankAccount:42');
            });

            test.each([CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE, CONST.SEARCH.DATA_TYPES.TRIP])(
                'still drops the bank account filter for %s, which Search does not accept it for',
                (type) => {
                    // Given a filter form for another type carrying a bank account from a previous expense search
                    const filterValues: Partial<SearchAdvancedFiltersForm> = {
                        type,
                        bankAccount: ['42'],
                    };

                    // When the query string is built
                    const result = buildQueryStringFromFilterFormValues(filterValues);

                    // Then the unsupported filter is stripped as before
                    expect(result).toEqual(`type:${type}`);
                },
            );
        });

        describe('Spend footer selections', () => {
            test('includes every footer selection in the query string', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS,
                    footerTotal: CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE,
                    footerCurrency: 'EUR',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:expense-report footerCount:reports footerTotal:non-reimbursable footerCurrency:EUR');
            });

            test('omits footer selections that are not set', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    footerTotal: CONST.SEARCH.FOOTER_TOTAL.BILLABLE,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:expense footerTotal:billable');
            });

            test('drops footer selections for a type that has no Spend footer', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.TRIP,
                    footerCount: CONST.SEARCH.FOOTER_COUNT.EXPENSES,
                    footerTotal: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE,
                    footerCurrency: 'EUR',
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:trip');
            });
        });

        describe('compare option', () => {
            test('includes valid compare mode in query string when provided in form values', () => {
                // Given form values carrying a valid compare mode
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD,
                };

                // When building the query string
                const result = buildQueryStringFromFilterFormValues(filterValues);

                // Then the compare key is preserved
                expect(result).toContain('compare:previousPeriod');
            });

            test('omits compare when not provided', () => {
                // Given form values without a compare mode
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                };

                // When building the query string
                const result = buildQueryStringFromFilterFormValues(filterValues);

                // Then no compare key is emitted
                expect(result).not.toContain('compare:');
            });

            test('discards invalid compare value', () => {
                // Given form values with an unrecognized compare mode
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    compare: 'garbage',
                };

                // When building the query string
                const result = buildQueryStringFromFilterFormValues(filterValues);

                // Then the invalid compare key is dropped
                expect(result).not.toContain('compare');
            });

            test('compare is preserved across a form round-trip so other filter changes do not drop it', () => {
                // Given a query that carries a compare mode
                const queryJSON = buildSearchQueryJSON('type:expense compare:average');

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                // When converting to form values and back to a query string
                const filtersForm = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                const result = buildQueryStringFromFilterFormValues(filtersForm);

                // Then the compare key survives the round-trip
                expect(filtersForm.compare).toBe(CONST.SEARCH.COMPARE.AVERAGE);
                expect(result).toContain('compare:average');
            });

            test('compare survives even when the type is changed during the round-trip', () => {
                // Given a query that carries a compare mode
                const queryJSON = buildSearchQueryJSON('type:expense compare:average');

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                // When converting to form values, switching the type, and rebuilding the query string
                const filtersForm = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                const editedForm: Partial<SearchAdvancedFiltersForm> = {...filtersForm, type: CONST.SEARCH.DATA_TYPES.INVOICE};
                const result = buildQueryStringFromFilterFormValues(editedForm);

                // Then the compare key is not dropped by the type-strip step
                expect(result).toContain('type:invoice');
                expect(result).toContain('compare:average');
            });

            test('invalid compare value does not affect the primary hash', () => {
                // Given one query with an invalid compare mode and one with no compare key
                const withInvalid = buildSearchQueryJSON('type:expense compare:garbage');
                const withNone = buildSearchQueryJSON('type:expense');

                // Then the invalid compare value is normalized away and the hashes match
                expect(withInvalid?.compare).toBeUndefined();
                expect(withInvalid?.hash).toBe(withNone?.hash);
            });

            test('valid compare value does affect the primary hash', () => {
                // Given one query with a valid compare mode and one with no compare key
                const withCompare = buildSearchQueryJSON('type:expense compare:previousPeriod');
                const withNone = buildSearchQueryJSON('type:expense');

                // Then the valid compare value is kept and changes the hash
                expect(withCompare?.compare).toBe(CONST.SEARCH.COMPARE.PREVIOUS_PERIOD);
                expect(withCompare?.hash).not.toBe(withNone?.hash);
            });
        });

        describe('view parameter', () => {
            test('with view parameter set to bar', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    view: CONST.SEARCH.VIEW.BAR,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:expense groupBy:category view:bar');
            });

            test('with view parameter set to table', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    view: CONST.SEARCH.VIEW.TABLE,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual('type:expense groupBy:category view:table');
            });

            test('without view parameter omits view from query', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).not.toContain('view:');
            });

            test('view is omitted from query when groupBy is not set', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    view: CONST.SEARCH.VIEW.BAR,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).not.toContain('view:');
                expect(result).not.toContain('groupBy:');
            });

            test('view is omitted when groupBy is cleared but view remains in form', () => {
                // This simulates the case where groupBy was set (with view), then groupBy was reset
                // but view wasn't explicitly cleared from the form
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: 'expense',
                    groupBy: undefined,
                    view: CONST.SEARCH.VIEW.BAR,
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).not.toContain('view:');
                expect(result).toEqual('type:expense');
            });
        });

        describe('violations column', () => {
            test('omits violations from columns when no violation has-filter is set', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    columns: [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT],
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toEqual(`type:expense columns:${CONST.SEARCH.TABLE_COLUMNS.MERCHANT},${CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT}`);
            });

            test('keeps violations in columns when submitted-violation has-filter is set', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    has: [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION],
                    columns: [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT],
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toContain(`columns:${CONST.SEARCH.TABLE_COLUMNS.MERCHANT},${CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS},${CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT}`);
                expect(result).toContain(`has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            });

            test('keeps violations in columns when approved-violation has-filter is set', () => {
                const filterValues: Partial<SearchAdvancedFiltersForm> = {
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    has: [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION],
                    columns: [CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT],
                };

                const result = buildQueryStringFromFilterFormValues(filterValues);

                expect(result).toContain(`columns:${CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS},${CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT}`);
                expect(result).toContain(`has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);
            });
        });
    });

    describe('buildUserReadableQueryString', () => {
        const emptyReports: OnyxCollection<OnyxTypes.Report> = {};
        const emptyCardList: OnyxTypes.CardList = {};
        const emptyCardFeeds: OnyxCollection<OnyxTypes.CardFeeds> = {};
        const emptyPolicies: OnyxCollection<OnyxTypes.Policy> = {};
        const emptyTaxRates: Record<string, string[]> = {};
        const currentUserAccountID = 0;

        test('preserves manual filter order for raw queries', () => {
            const queryString = 'type:expense date:this-month groupBy:from tag:travel';
            const canonicalQueryString = getQueryWithUpdatedValues(queryString);

            if (!canonicalQueryString) {
                throw new Error('Failed to standardize query string');
            }

            const queryJSON = buildSearchQueryJSON(canonicalQueryString, queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toBe('type:expense date:this-month group-by:from tag:travel');
        });

        test.each([
            {query: 'type:expense keyword:R00321AGdhZN', expected: 'type:expense keyword:R00321AGdhZN'},
            {query: 'type:expense R00321AGdhZN', expected: 'type:expense report-id:R00321AGdhZN'},
            {query: 'type:expense-report R00321AGdhZN', expected: 'type:expense-report R00321AGdhZN'},
            {query: 'type:expense R00000000000', expected: 'type:expense R00000000000'},
        ])('shows the short report reference in $query in the search box as it will be searched', ({query, expected}) => {
            // Given a search with a short report reference
            const queryJSON = buildSearchQueryJSON(query, query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box
            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            // Then a reference searched as text keeps its keyword: prefix, so pressing Enter again doesn't turn it into a report filter
            expect(result).toBe(expected);
        });

        /** Shows a query in the search box and parses that text again, as when the user presses Enter without edits */
        function searchAgainFromSearchBox(queryJSON: SearchQueryJSON) {
            const searchBoxQuery = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });
            return buildSearchQueryJSON(searchBoxQuery);
        }

        test.each(['"Acme"', ''])('keeps the tag level and parent "%s" of a typed search', (tagParent) => {
            // Given a dependent tag search the user typed, so the search box is built from the typed filters
            const queryString = `type:expense tag:Downtown tagLevel:3 tagParent:${sanitizeTagParentValue(tagParent)}`;
            const queryJSON = buildSearchQueryJSON(queryString, queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const searchedQueryJSON = searchAgainFromSearchBox(queryJSON);

            // Then the search still matches the tag under the same parent, instead of another parent or every parent
            expect(searchedQueryJSON?.tagLevel).toBe(3);
            expect(searchedQueryJSON?.tagParent).toBe(tagParent);
        });

        test.each(['"Acme"', ''])('keeps the tag level and parent "%s" of a chart drill-down', (tagParent) => {
            // Given a dependent tag search opened from a chart, without typed filters
            const queryJSON = buildSearchQueryJSON(`type:expense tag:Downtown tagLevel:3 tagParent:${sanitizeTagParentValue(tagParent)}`);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const searchedQueryJSON = searchAgainFromSearchBox(queryJSON);

            // Then the search still matches the tag under the same parent, instead of another parent or every parent
            expect(searchedQueryJSON?.tagLevel).toBe(3);
            expect(searchedQueryJSON?.tagParent).toBe(tagParent);
        });

        test('keeps a column named with a comma as one column', () => {
            // Given a saved report search showing and pinning a report field whose name has a comma, without typed filters
            const queryJSON = buildSearchQueryJSON('type:expense-report columns:"reportField-cost,-center",total leftPinnedColumns:"reportField-cost,-center"');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const searchedQueryJSON = searchAgainFromSearchBox(queryJSON);

            // Then the comma stays inside the column name, so the column and its pin aren't lost
            expect(searchedQueryJSON?.columns).toEqual(['reportField-cost,-center', 'total']);
            expect([searchedQueryJSON?.leftPinnedColumns].flat()).toEqual(['reportField-cost,-center']);
        });

        test('keeps the filters after a column named with quotes', () => {
            // Given a saved report search showing a report field named a"b"c and narrowed to a title that needs quotes, without typed filters
            const queryJSON = buildSearchQueryJSON(`type:expense-report columns:${sanitizeFilterValue('reportField-a"b"c')},total title:"foo bar"`);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const searchedQueryJSON = searchAgainFromSearchBox(queryJSON);

            // Then the quotes in the column name don't swallow the title filter
            expect(searchedQueryJSON?.columns).toEqual(['reportField-a"b"c', 'total']);
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE).value).toEqual(['foo bar']);
        });

        test('keeps the filters after a column named with quotes in a typed search', () => {
            // Given a report search the user typed, so the search box is built from the typed filters, showing a report field named a"b"c
            const queryString = `type:expense-report columns:${sanitizeFilterValue('reportField-a"b"c')},total title:"foo bar"`;
            const queryJSON = buildSearchQueryJSON(queryString, queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const searchedQueryJSON = searchAgainFromSearchBox(queryJSON);

            // Then the quotes in the column name don't swallow the title filter
            expect(searchedQueryJSON?.columns).toEqual(['reportField-a"b"c', 'total']);
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE).value).toEqual(['foo bar']);
        });

        test('keeps the filters after a column named with quotes when the search URL is rebuilt', () => {
            // Given a report search showing, pinning and sorting by a report field named a"b"c, and narrowed to a title that needs quotes
            const column = 'reportField-a"b"c';
            const columnValue = sanitizeFilterValue(column);
            const queryJSON = buildSearchQueryJSON(`type:expense-report sortBy:${columnValue} sortOrder:asc columns:${columnValue},total leftPinnedColumns:${columnValue} title:"foo bar"`);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the search URL is built from it and parsed again, as sorting the table does
            const rebuiltQueryJSON = buildSearchQueryJSON(buildSearchQueryString(queryJSON));

            // Then the quotes in the column name don't swallow the title filter or change the columns
            expect(rebuiltQueryJSON?.sortBy).toBe(column);
            expect(rebuiltQueryJSON?.columns).toEqual([column, 'total']);
            expect([rebuiltQueryJSON?.leftPinnedColumns].flat()).toEqual([column]);
            expect(getFilterFromQuery(rebuiltQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE).value).toEqual(['foo bar']);
        });

        test('keeps the filters after a column named with quotes when columns are saved', () => {
            // Given the filter form of a report search with a report field column named a"b"c, pinned, and a title that needs quotes
            const column = 'reportField-a"b"c';
            const filterValues: Partial<SearchAdvancedFiltersForm> = {type: 'expense-report', columns: [column, 'total'], leftPinnedColumns: [column], title: 'foo bar'};

            // When the form is saved with that column as the sort
            const queryJSON = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(filterValues, {sortBy: column, sortOrder: 'asc'}));

            // Then the quotes in the column name don't swallow the title filter or change the columns
            expect(queryJSON?.sortBy).toBe(column);
            expect(queryJSON?.columns).toEqual([column, 'total']);
            expect([queryJSON?.leftPinnedColumns].flat()).toEqual([column]);
            expect(getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE).value).toEqual(['foo bar']);
        });

        test('keeps the filters after a tag parent with a quote in the middle', () => {
            // Given a chart drill-down into a tag under a parent named Mo"bile
            const queryJSON = buildSearchQueryJSON(`type:expense tag:"App Dev" tagLevel:2 tagParent:${sanitizeTagParentValue('Mo"bile')}`);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the search URL is built from it and parsed again, which writes the parent before the tag
            const searchedQueryJSON = buildSearchQueryJSON(buildSearchQueryString(queryJSON));

            // Then the quote doesn't swallow the tag filter, so the search still narrows to App Dev under Mo"bile
            expect(searchedQueryJSON?.tagParent).toBe('Mo"bile');
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG).value).toEqual(['App Dev']);
        });

        test.each([...new Set([...Object.values(CONST.SEARCH.SYNTAX_FILTER_KEYS), ...Object.values(CONST.SEARCH.SYNTAX_ROOT_KEYS)])])(
            'writes the user-friendly spellings of %s that the parser reads back',
            (key) => {
                // Given every value with a user-friendly spelling of its own
                const spelledValues = Object.entries(CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_MAP).filter(([value, userFriendlyValue]) => value !== userFriendlyValue);

                // When each spelling is parsed for the key
                const valuesReadBack = spelledValues
                    .filter(([value, userFriendlyValue]) => {
                        const queryJSON = buildSearchQueryJSON(`${key}:${sanitizeSearchValue(userFriendlyValue)}`);
                        const queryFields: Record<string, unknown> = {...queryJSON};
                        const filterValues = queryJSON?.flatFilters.find((filter) => filter.key === key)?.filters.map((filter) => filter.value) ?? [];
                        return [...filterValues, queryFields[key]].flat().includes(value);
                    })
                    .map(([value]) => value);

                // Then the map lists exactly the values read back, so it can't drift from the grammar
                const mappedValues = (CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_BY_KEY[key] ?? []).filter((value) => getUserFriendlyValue(value) !== value);
                expect([...valuesReadBack].sort()).toEqual([...mappedValues].sort());
            },
        );

        test('keeps names like drafts and constructor when searching again from the search box', () => {
            // Given a typed query with names spelled like keywords next to the keywords themselves
            const queryString = 'type:expense merchant=drafts category:perDiem description:constructor tag:A tagLevel:2 tagParent:drafts expense-type:per-diem status:drafts';
            const queryJSON = buildSearchQueryJSON(getQueryWithUpdatedValues(queryString) ?? '', queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is shown in the search box and searched again without edits
            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });
            const searchedQueryJSON = buildSearchQueryJSON(result);

            // Then the names come back unchanged, while the keywords are shown in their user-friendly spelling and still read as keywords
            expect(result).toContain('expense-type:per-diem');
            expect(result).toContain('status:draft');
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT).value).toEqual(['drafts']);
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY).value).toEqual(['perDiem']);
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION).value).toEqual(['constructor']);
            expect(searchedQueryJSON?.tagParent).toBe('drafts');
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE).value).toEqual([CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM]);
            expect(getFilterFromQuery(searchedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS).value).toEqual([CONST.SEARCH.STATUS.EXPENSE.DRAFTS]);
        });

        test('preserves status all default value from manual query', () => {
            const queryString = 'type:expense status:all merchant:Uber';
            const canonicalQueryString = getQueryWithUpdatedValues(queryString);

            if (!canonicalQueryString) {
                throw new Error('Failed to standardize query string');
            }

            const queryJSON = buildSearchQueryJSON(canonicalQueryString, queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toBe('type:expense status:all merchant*:Uber');
        });

        test('shows travel types and platforms by their names', async () => {
            // Given English copy and a query that filters on stored travel values, which aren't what people call them
            await IntlStore.load('en');
            const queryString = 'type:expense travel-type:flight,car travel-platform:amexGBT';
            const canonicalQueryString = getQueryWithUpdatedValues(queryString);
            if (!canonicalQueryString) {
                throw new Error('Failed to standardize query string');
            }
            const queryJSON = buildSearchQueryJSON(canonicalQueryString, queryString);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is turned into the text shown in the search bar
            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            // Then each value shows the name from the filter list, so "car" reads as "Car rental"
            expect(result).toBe('type:expense travel-type:Flight,"Car rental" travel-platform:"Amex GBT/Egencia"');
        });

        test('maps workspace names and maintains manual order', () => {
            const queryString = 'policyID:123 type:expense merchant:Starbucks';
            const canonicalQueryString = getQueryWithUpdatedValues(queryString);

            if (!canonicalQueryString) {
                throw new Error('Failed to standardize query string');
            }

            const queryJSON = buildSearchQueryJSON(canonicalQueryString, queryString);
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}123`]: createMock<OnyxTypes.Policy>({
                    name: 'Team Space',
                }),
            };

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toBe('workspace:"Team Space" type:expense merchant*:Starbucks');
        });

        test('rawQuery overrides canonical filter values when provided', () => {
            const queryString = 'type:expense merchant:Uber';
            const canonicalQueryString = getQueryWithUpdatedValues(queryString);

            if (!canonicalQueryString) {
                throw new Error('Failed to standardize query string');
            }

            const overriddenRawQuery = 'type:expense merchant:Lyft';
            const queryJSON = buildSearchQueryJSON(canonicalQueryString, overriddenRawQuery);
            const merchantFilter = queryJSON?.rawFilterList?.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);

            expect(merchantFilter?.value).toBe('Lyft');
        });

        test('renders the Spend footer selections in their user-friendly spelling, so an edited query keeps them', () => {
            const queryJSON = buildSearchQueryJSON('type:expense footer-count:reports footer-total:non-reimbursable footer-currency:EUR');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain('footer-count:reports');
            expect(result).toContain('footer-total:non-reimbursable');
            expect(result).toContain('footer-currency:EUR');
        });

        test('includes limit in readable query string when present', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:25');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain('limit:25');
        });

        test('does not include limit in readable query string when not specified', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Test');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).not.toContain('limit:');
        });

        test('includes limit with other root parameters in readable query string', () => {
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:category limit:50');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain('limit:50');
            expect(result).toContain('group-by:category');
        });
    });

    describe('buildFilterFormValuesFromQuery', () => {
        test.each([
            ['merchant=Uber', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO],
            ['merchant:Uber', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
            ['merchant*:Uber', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
        ])('restores the merchant operator from %s', (merchantQuery, merchantOperator) => {
            // Given a query with an explicit exact, legacy, or contains merchant filter
            const queryJSON = buildSearchQueryJSON(`sortBy:date sortOrder:desc type:expense ${merchantQuery}`);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then only `=` restores Equal to, because legacy `:` keeps its partial-match behavior
            expect(result).toEqual({type: 'expense', merchant: 'Uber', merchantOperator});
        });

        test('approver filter is kept when the approver has personal details', () => {
            // Given a query from an approver chart drill-down, where only one of the approvers is a known user
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense approver:12345,99999');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }
            const personalDetails = {12345: {accountID: 12345, login: 'approver@expensify.com'}};

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, personalDetails, {}, {}, {});

            // Then the known approver is kept like a from filter, so changing another filter does not drop it
            expect(result).toEqual({type: 'expense', approver: ['12345']});
        });

        test('category filter includes empty values', () => {
            const policyID = generatePolicyID();
            const queryString = 'sortBy:date sortOrder:desc type:expense category:none,Uncategorized,Maintenance';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`]: {
                    Maintenance: {
                        enabled: true,
                        name: 'Maintenance',
                    },
                    Travel: {
                        enabled: true,
                        name: 'Travel',
                    },
                    Meals: {
                        enabled: true,
                        name: 'Meals',
                    },
                },
            };
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                category: ['Maintenance', 'none'],
            });
        });

        test('vendor filter keeps the typed names and the empty value', () => {
            // Given a typed query with a quoted vendor name and the empty value
            const queryString = 'sortBy:date sortOrder:desc type:expense vendor:"Acme Tools",none';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the filter form is built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then both values are kept as typed, since vendor names are matched by text and not checked against a list
            expect(result).toEqual({
                type: 'expense',
                vendor: ['Acme Tools', 'none'],
            });
        });

        test('negated vendor filter is kept in the negated form key', () => {
            // Given a typed query that excludes a vendor
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense -vendor:"Acme Tools"');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the filter form is built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the exclusion lands in vendorNot so applying the form keeps it an exclusion
            expect(result).toEqual({
                type: 'expense',
                vendorNot: ['Acme Tools'],
            });
        });

        test('action filter should be set to undefined if the input value is invalid', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            let queryString = 'sortBy:date sortOrder:desc type:expense action:submit';
            let queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            let result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                action: 'submit',
            });

            // invalid action value
            queryString = 'sortBy:date sortOrder:desc type:expense action:INVALID,submit';
            queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                action: undefined,
            });
        });

        test('reads the Spend footer selections back into the filter form', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report footer-count:reports footer-total:reimbursable footer-currency:EUR');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            expect(result).toMatchObject({
                footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS,
                footerTotal: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE,
                footerCurrency: 'EUR',
            });
        });

        test('conversion amount filters parse from either spelling of the key', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report amount-debited>1000 amountReimbursed<2000');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            expect(result).toMatchObject({
                type: 'expense-report',
                amountDebitedGreaterThan: '1000',
                amountReimbursedLessThan: '2000',
            });
        });

        test('withdrawal status filter parses valid values and drops invalid ones', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            let queryString = 'sortBy:date sortOrder:desc type:expense withdrawal-status:pending,cleared,failed';
            let queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            let result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                withdrawalStatus: [CONST.SEARCH.SETTLEMENT_STATUS.PENDING, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
            });

            // invalid values are dropped, valid ones retained
            queryString = 'sortBy:date sortOrder:desc type:expense withdrawal-status:pending,INVALID,failed';
            queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                withdrawalStatus: [CONST.SEARCH.SETTLEMENT_STATUS.PENDING, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
            });
        });

        test('paid status filter parses valid values and drops invalid ones', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            let queryString = 'sortBy:date sortOrder:desc type:expense-report paid-status:markedAsPaid,withdrawing,confirmed';
            let queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            let result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense-report',
                paidStatus: [CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID, CONST.SEARCH.PAID_STATUS.WITHDRAWING, CONST.SEARCH.PAID_STATUS.CONFIRMED],
            });

            // invalid values are dropped, valid ones retained
            queryString = 'sortBy:date sortOrder:desc type:expense-report paid-status:markedAsPaid,INVALID,confirmed';
            queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense-report',
                paidStatus: [CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID, CONST.SEARCH.PAID_STATUS.CONFIRMED],
            });
        });

        test('approval change filter parses valid values, drops invalid ones, and keeps negated values apart', () => {
            // Given an expense report query with an approval change filter holding an unknown value, and a negated one
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense-report approval-change:bypass,INVALID,add -approval-change:none');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the filter form is built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then only the known approval changes are kept, and the negated one goes to its "is not" field
            expect(result).toEqual({
                type: 'expense-report',
                approvalChange: [CONST.SEARCH.APPROVAL_CHANGE.BYPASS, CONST.SEARCH.APPROVAL_CHANGE.ADD],
                approvalChangeNot: [CONST.SEARCH.APPROVAL_CHANGE.NONE],
            });
        });

        test('parses negative backend amounts into filter form values', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            const queryString = 'sortBy:date sortOrder:desc type:expense amount<-12345 amount>-67890 amount:-54321';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result).toEqual({
                type: 'expense',
                amountLessThan: '-12345',
                amountGreaterThan: '-67890',
                amountEqualTo: '-54321',
            });
        });

        test('attendee filter preserves name-only attendees without filtering by personalDetails', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {
                12345: {accountID: 12345, login: 'user@example.com'},
            };
            const cardList = {};
            const reports = {};
            const taxRates = {};

            // Test with mix of accountID and name-only attendee
            const queryString = 'sortBy:date sortOrder:desc type:expense attendee:12345,ZZ';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // Both values should be preserved - name-only attendees should not be filtered out
            expect(result).toEqual({
                type: 'expense',
                attendee: ['12345', 'ZZ'],
            });
        });

        test('hydrates explicit date range flag from inclusive range boundaries', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};
            const queryString = 'sortBy:date sortOrder:desc type:expense date>=2025-03-01 date<=2025-03-10';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result.dateAfter).toBeUndefined();
            expect(result.dateBefore).toBeUndefined();
            expect(result.dateRange).toBe('2025-03-01,2025-03-10');
        });

        test('does not set explicit date range flag when only date boundaries are provided', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};
            const queryString = 'sortBy:date sortOrder:desc type:expense date>2025-03-01 date<2025-03-10';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result.dateRange).toBeUndefined();
        });

        describe('date preset and range merging', () => {
            beforeEach(() => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-04-15T12:00:00Z'));
            });

            afterEach(() => {
                jest.useRealTimers();
            });

            test('merges date preset with inclusive range into a single range', () => {
                const queryString = 'type:expense date:last-30-days date>=2026-04-01 date<=2026-04-30';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.dateOn).toBeUndefined();
                expect(result.dateAfter).toBeUndefined();
                expect(result.dateBefore).toBeUndefined();
                expect(result.dateRange).toBe('2026-04-01,2026-04-15');
            });

            test('removes redundant date preset when date is fully included in the preset range', () => {
                const queryString = 'type:expense date:last-12-months date>=2026-04-01 date<=2026-04-30';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.dateOn).toBeUndefined();
                expect(result.dateAfter).toBeUndefined();
                expect(result.dateBefore).toBeUndefined();
                expect(result.dateRange).toBe('2026-04-01,2026-04-30');
            });

            test('merges all date-based filters, not only "date"', () => {
                const queryString = 'type:expense approved:last-30-days approved>=2026-04-01 approved<=2026-04-30';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.approvedOn).toBeUndefined();
                expect(result.approvedAfter).toBeUndefined();
                expect(result.approvedBefore).toBeUndefined();
                expect(result.approvedRange).toBe('2026-04-01,2026-04-15');
            });

            test('merges date preset and strict inequalities into a single range', () => {
                const queryString = 'type:expense date:last-30-days date>2026-04-01 date<2026-04-30';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.dateOn).toBeUndefined();
                expect(result.dateAfter).toBeUndefined();
                expect(result.dateBefore).toBeUndefined();
                expect(result.dateRange).toBe('2026-04-02,2026-04-15');
            });

            test('does not modify a standalone preset without other date constraints', () => {
                const queryString = 'type:expense date:last-12-months';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.dateOn).toBe('last-12-months');
                expect(result.dateRange).toBeUndefined();
            });

            test('reads the deprecated year-to-date preset as this-year', () => {
                // Given a saved search from before Year to date was replaced by This year
                const queryJSON = buildSearchQueryJSON('type:expense date:year-to-date approved!=year-to-date');
                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                // When the form values are built from the query
                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

                // Then both read as this-year, so the date picker checks the This year row it lists
                expect(result.dateOn).toBe(CONST.SEARCH.DATE_PRESETS.THIS_YEAR);
                expect(result.approvedNot).toBe(CONST.SEARCH.DATE_PRESETS.THIS_YEAR);
            });

            test('merges multiple ranges into one', () => {
                const queryString = 'type:expense date>=2026-04-01 date<=2026-04-30 date>=2026-03-01 date<=2026-04-15';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
                expect(result.dateRange).toBe('2026-04-01,2026-04-15');
            });
        });

        test('hydrates explicit report field range flag from inclusive range boundaries', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};
            const queryString = 'sortBy:date sortOrder:desc type:expense reportField-start-date>=2025-03-01 reportField-start-date<=2025-03-10';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result['reportFieldAfter-start-date']).toBeUndefined();
            expect(result['reportFieldBefore-start-date']).toBeUndefined();
            expect(result['reportFieldRange-start-date']).toBe('2025-03-01,2025-03-10');
        });

        test('does not set explicit report field range flag when only date boundaries are provided', () => {
            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};
            const queryString = 'sortBy:date sortOrder:desc type:expense reportField-start-date>2025-03-01 reportField-start-date<2025-03-10';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result['reportFieldRange-start-date']).toBeUndefined();
        });

        describe('view parameter', () => {
            const emptyParams = {
                policyCategories: {},
                currencyList: {},
                personalDetails: {},
                cardList: {},
                reports: {},
                taxRates: {},
            };

            test('sets view in form when groupBy is also set', () => {
                const queryString = 'type:expense groupBy:category view:bar';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(
                    queryJSON,
                    emptyParams.policyCategories,
                    emptyParams.currencyList,
                    emptyParams.personalDetails,
                    emptyParams.cardList,
                    emptyParams.reports,
                    emptyParams.taxRates,
                );

                expect(result.groupBy).toEqual(CONST.SEARCH.GROUP_BY.CATEGORY);
                expect(result.view).toEqual(CONST.SEARCH.VIEW.BAR);
            });

            test('defaults groupBy to category when chart view is specified without groupBy', () => {
                const queryString = 'type:expense view:bar';
                const queryJSON = buildSearchQueryJSON(queryString);

                if (!queryJSON) {
                    throw new Error('Failed to parse query string');
                }

                const result = buildFilterFormValuesFromQuery(
                    queryJSON,
                    emptyParams.policyCategories,
                    emptyParams.currencyList,
                    emptyParams.personalDetails,
                    emptyParams.cardList,
                    emptyParams.reports,
                    emptyParams.taxRates,
                );

                // When a chart view is specified without groupBy, groupBy defaults to category
                expect(result.groupBy).toEqual(CONST.SEARCH.GROUP_BY.CATEGORY);
                expect(result.view).toEqual(CONST.SEARCH.VIEW.BAR);
            });
        });

        test('tag filter keeps values without validating against local tag data', () => {
            const policyID = generatePolicyID();
            const queryString = `sortBy:date sortOrder:desc type:expense tag:Engineering,Marketing,NonExistent policyID:${policyID}`;
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // Local tag data is never complete with server-side tag pagination, so all values are kept
            expect(result.tag).toEqual(['Engineering', 'Marketing', 'NonExistent']);
        });

        test('currency filter validates against currency list', () => {
            const queryString = 'sortBy:date sortOrder:desc type:expense currency:USD,EUR,INVALID';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = createMock<OnyxTypes.CurrencyList>({USD: {}, EUR: {}, GBP: {}});
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // INVALID should be filtered out
            expect(result.currency).toEqual(['USD', 'EUR']);
        });

        test('tax rate filter validates against tax rates', () => {
            const queryString = 'sortBy:date sortOrder:desc type:expense taxRate:id_vat,id_gst,nonexistent';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {VAT: ['id_vat'], GST: ['id_gst']};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // nonexistent should be filtered out
            expect(result.taxRate).toEqual(['id_vat', 'id_gst']);
        });

        test('expense type filter validates against valid types', () => {
            const queryString = 'sortBy:date sortOrder:desc type:expense expenseType:cash,card,invalid';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // invalid should be filtered out, cash and card are valid CONST.SEARCH.TRANSACTION_TYPE values
            expect(result.expenseType).toEqual(['cash', 'card']);
        });

        test('receipt type filter validates against valid types', () => {
            const queryString = 'sortBy:date sortOrder:desc type:expense receipt-type:ereceipt,hotel,invalid';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // invalid should be filtered out, ereceipt and hotel are valid CONST.SEARCH.RECEIPT_TYPE values
            expect(result.receiptType).toEqual(['ereceipt', 'hotel']);
        });

        test('transaction status filter validates against valid statuses', () => {
            const queryString = 'sortBy:date sortOrder:desc type:expense transaction-status:pending,invalid';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            // Pending and posted are mutually exclusive, so the form holds a single value: the first valid one, with the invalid value discarded
            expect(result.transactionStatus).toEqual('pending');
        });

        test('transaction status filter keeps only the first value when a query lists several', () => {
            // A hand-typed query can carry a comma-separated list, but the filter is single-select so only one value survives into the form.
            const queryString = 'sortBy:date sortOrder:desc type:expense transaction-status:posted,pending';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            expect(result.transactionStatus).toEqual('posted');
        });

        test('negated transaction status filter populates transactionStatusNot', () => {
            // Negation in the query syntax uses the "-" prefix, which round-trips to the transactionStatusNot form value.
            const queryString = 'sortBy:date sortOrder:desc type:expense -transaction-status:pending';
            const queryJSON = buildSearchQueryJSON(queryString);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            expect(result.transactionStatusNot).toEqual('pending');
            expect(result.transactionStatus).toBeUndefined();
        });

        test('declined filter populates the form with a yes or no value', () => {
            // Given a query that filters expenses on whether they were rejected
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense declined:yes');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the Rejected filter holds the yes value
            expect(result.declined).toEqual('yes');
        });

        test('declined filter ignores values other than yes and no', () => {
            // Given a hand-typed query with a value the boolean filter does not accept
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense declined:maybe');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the invalid value is dropped instead of being shown as a selection
            expect(result.declined).toBeUndefined();
        });

        test('negated declined filter populates declinedNot', () => {
            // Given a query that excludes rejected expense reports with the "-" prefix
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense-report -declined:yes');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the value lands in the negated form key only
            expect(result.declinedNot).toEqual('yes');
            expect(result.declined).toBeUndefined();
        });

        test('held filter populates the form with a yes or no value', () => {
            // Given a query that filters expenses on whether they are on hold
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense held:yes');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the Held filter holds the yes value
            expect(result.held).toEqual('yes');
        });

        test('held filter ignores values other than yes and no', () => {
            // Given a hand-typed query with a value the boolean filter does not accept
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense held:maybe');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the invalid value is dropped instead of being shown as a selection
            expect(result.held).toBeUndefined();
        });

        test('negated held filter populates heldNot', () => {
            // Given a query that excludes held expenses with the "-" prefix
            const queryJSON = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense -held:yes');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the form values are built from the query
            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the value lands in the negated form key only
            expect(result.heldNot).toEqual('yes');
            expect(result.held).toBeUndefined();
        });

        test('negated receipt type filter populates receiptTypeNot', () => {
            // Negation in the query syntax uses the "-" prefix, which round-trips to the receiptTypeNot form value.
            const queryString = 'sortBy:date sortOrder:desc type:expense -receipt-type:hotel';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {};
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result.receiptTypeNot).toEqual(['hotel']);
            expect(result.receiptType).toBeUndefined();
        });

        test.each([
            {
                query: 'type:expense violation:missingCategory,overLimit',
                formKey: 'violationName',
                otherFormKey: 'violationNameNot',
                expectedQuery: 'type:expense violationName:missingCategory,overLimit',
            },
            {
                query: 'type:expense -violation:missingCategory,overLimit',
                formKey: 'violationNameNot',
                otherFormKey: 'violationName',
                expectedQuery: 'type:expense -violationName:missingCategory,overLimit',
            },
        ] as const)('violation filter round trips through the advanced filters form: $query', ({query, formKey, otherFormKey, expectedQuery}) => {
            // Given a query using the user-friendly violation key, which is what people type in the search bar
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When it is loaded into the advanced filters form and serialized back, as happens when the filters page saves
            const formValues = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            const result = buildQueryStringFromFilterFormValues(formValues);

            // Then the names land on the matching positive or negated form key and come back unchanged, so editing other filters never drops or flips them
            expect(formValues[formKey]).toEqual(['missingCategory', 'overLimit']);
            expect(formValues[otherFormKey]).toBeUndefined();
            expect(result).toEqual(expectedQuery);
        });

        test.each([
            {
                query: 'type:expense travel-type:flight,car travel-platform:other',
                expectedTravelType: ['flight', 'car'],
                expectedTravelPlatform: ['other'],
                expectedQuery: 'type:expense travelType:flight,car travelPlatform:other',
            },
            {
                query: 'type:expense -travel-type:hotel -travel-platform:expensifyTravel',
                expectedTravelTypeNot: ['hotel'],
                expectedTravelPlatformNot: ['expensifyTravel'],
                expectedQuery: 'type:expense -travelType:hotel -travelPlatform:expensifyTravel',
            },
        ])('travel filters round trip through the advanced filters form: $query', ({query, expectedQuery, ...expectedFormValues}) => {
            // Given a query using the user-friendly travel keys, which is what people type in the search bar
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When it is loaded into the advanced filters form and serialized back, as happens when the filters page saves
            const formValues = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            const result = buildQueryStringFromFilterFormValues(formValues);

            // Then the values land on the positive or negated form keys and come back unchanged, so "is not" filters keep their meaning
            expect(formValues.travelType).toEqual('expectedTravelType' in expectedFormValues ? expectedFormValues.expectedTravelType : undefined);
            expect(formValues.travelTypeNot).toEqual('expectedTravelTypeNot' in expectedFormValues ? expectedFormValues.expectedTravelTypeNot : undefined);
            expect(formValues.travelPlatform).toEqual('expectedTravelPlatform' in expectedFormValues ? expectedFormValues.expectedTravelPlatform : undefined);
            expect(formValues.travelPlatformNot).toEqual('expectedTravelPlatformNot' in expectedFormValues ? expectedFormValues.expectedTravelPlatformNot : undefined);
            expect(result).toEqual(expectedQuery);
        });

        test('travel filters drop values that are not travel types or platforms', () => {
            // Given a query with typos next to real travel values
            const queryJSON = buildSearchQueryJSON('type:expense travel-type:flight,plane travel-platform:navan,kayak');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is loaded into the advanced filters form
            const formValues = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then only the real values are kept, because Auth would never match the unknown ones
            expect(formValues.travelType).toEqual(['flight']);
            expect(formValues.travelPlatform).toEqual(['navan']);
        });

        test('violation filter drops names that are not violations', () => {
            // Given a query with a typo next to a real violation name
            const queryJSON = buildSearchQueryJSON('type:expense violation:missingCategory,notAViolation');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is loaded into the advanced filters form
            const formValues = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then only the real name is kept, because Auth would never match the unknown one
            expect(formValues.violationName).toEqual(['missingCategory']);
        });

        test('from:me resolves to current user account ID when currentUserAccountID is provided', () => {
            const currentUserAccountID = 12345;
            const queryString = 'type:expense from:me';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {
                '12345': {
                    accountID: 12345,
                    login: 'testuser@example.com',
                    displayName: 'Test User',
                },
            };
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates, currentUserAccountID);

            expect(result.from).toEqual(['12345']);
        });

        test('from:me is filtered out when currentUserAccountID is not provided', () => {
            const queryString = 'type:expense from:me';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {
                '12345': {
                    accountID: 12345,
                    login: 'testuser@example.com',
                    displayName: 'Test User',
                },
            };
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates);

            expect(result.from).toEqual([]);
        });

        test('to:me resolves to current user account ID', () => {
            const currentUserAccountID = 99999;
            const queryString = 'type:expense to:me';
            const queryJSON = buildSearchQueryJSON(queryString);

            const policyCategories = {};
            const currencyList = {};
            const personalDetails = {
                '99999': {
                    accountID: 99999,
                    login: 'otheruser@example.com',
                    displayName: 'Other User',
                },
            };
            const cardList = {};
            const reports = {};
            const taxRates = {};

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, policyCategories, currencyList, personalDetails, cardList, reports, taxRates, currentUserAccountID);

            expect(result.to).toEqual(['99999']);
        });
    });

    describe('has:approved-violation filter', () => {
        test('round-trips a positive has:approved-violation filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                has: [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION],
            };

            const queryString = buildQueryStringFromFilterFormValues(filterValues);
            expect(queryString).toBe(`type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);

            const queryJSON = buildSearchQueryJSON(queryString);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            expect(result.has).toEqual([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]);
            expect(result.hasNot).toBeUndefined();
        });

        test('round-trips a negated -has:approved-violation filter', () => {
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                hasNot: [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION],
            };

            const queryString = buildQueryStringFromFilterFormValues(filterValues);
            expect(queryString).toBe(`type:expense -has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);

            const queryJSON = buildSearchQueryJSON(queryString);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
            expect(result.hasNot).toEqual([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]);
            expect(result.has).toBeUndefined();
        });
    });

    describe('anyApproval date filter', () => {
        const anyApprovalFormKeys = [
            FILTER_KEYS.ANY_APPROVAL_ON,
            FILTER_KEYS.ANY_APPROVAL_AFTER,
            FILTER_KEYS.ANY_APPROVAL_BEFORE,
            FILTER_KEYS.ANY_APPROVAL_RANGE,
            FILTER_KEYS.ANY_APPROVAL_NOT,
        ] as const;

        test.each([
            {
                modifier: 'ON',
                formKey: FILTER_KEYS.ANY_APPROVAL_ON,
                formValue: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
                expectedQuery: `type:expense ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}:${CONST.SEARCH.DATE_PRESETS.LAST_MONTH}`,
            },
            {
                modifier: 'never',
                formKey: FILTER_KEYS.ANY_APPROVAL_ON,
                formValue: CONST.SEARCH.DATE_PRESETS.NEVER,
                expectedQuery: `type:expense ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}:${CONST.SEARCH.DATE_PRESETS.NEVER}`,
            },
            {
                modifier: 'AFTER',
                formKey: FILTER_KEYS.ANY_APPROVAL_AFTER,
                formValue: '2026-04-01',
                expectedQuery: `type:expense ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}>2026-04-01`,
            },
            {
                modifier: 'BEFORE',
                formKey: FILTER_KEYS.ANY_APPROVAL_BEFORE,
                formValue: '2026-04-30',
                expectedQuery: `type:expense ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}<2026-04-30`,
            },
            {
                modifier: 'RANGE',
                formKey: FILTER_KEYS.ANY_APPROVAL_RANGE,
                formValue: '2026-04-01,2026-04-30',
                expectedQuery: `type:expense ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}>=2026-04-01 ${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}<=2026-04-30`,
            },
            {
                modifier: 'negated',
                formKey: FILTER_KEYS.ANY_APPROVAL_NOT,
                formValue: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
                expectedQuery: `type:expense -${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL}:${CONST.SEARCH.DATE_PRESETS.LAST_MONTH}`,
            },
        ])('round-trips the $modifier form', ({formKey, formValue, expectedQuery}) => {
            // Given an expense search with an anyApproval date filter
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                [formKey]: formValue,
            };

            // When the form is converted to a query and back
            const queryString = buildQueryStringFromFilterFormValues(filterValues);
            expect(queryString).toBe(expectedQuery);

            const queryJSON = buildSearchQueryJSON(queryString);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the original form key is preserved and the other anyApproval keys are empty
            expect(result[formKey]).toBe(formValue);
            for (const otherKey of anyApprovalFormKeys) {
                if (otherKey !== formKey) {
                    expect(result[otherKey]).toBeUndefined();
                }
            }
        });

        test('anyApproval date filters are dropped on an expense-report search', () => {
            // Given an expense-report search with an anyApproval date filter
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                [FILTER_KEYS.ANY_APPROVAL_ON]: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            };

            // When the form is converted to a query
            const result = buildQueryStringFromFilterFormValues(filterValues);

            // Then anyApproval is stripped because Auth only supports it for type:expense
            expect(result).toBe(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}`);
        });
    });

    describe('exportFailed date filter', () => {
        const exportFailedFormKeys = [
            FILTER_KEYS.EXPORT_FAILED_ON,
            FILTER_KEYS.EXPORT_FAILED_AFTER,
            FILTER_KEYS.EXPORT_FAILED_BEFORE,
            FILTER_KEYS.EXPORT_FAILED_RANGE,
            FILTER_KEYS.EXPORT_FAILED_NOT,
        ] as const;

        test.each([
            {
                modifier: 'range start',
                formKey: FILTER_KEYS.EXPORT_FAILED_RANGE,
                formValue: '2026-11-08',
                expectedQuery: `type:expense-report ${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}>=2026-11-08`,
            },
            {
                modifier: 'RANGE',
                formKey: FILTER_KEYS.EXPORT_FAILED_RANGE,
                formValue: '2026-11-08,2026-11-30',
                expectedQuery: `type:expense-report ${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}>=2026-11-08 ${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}<=2026-11-30`,
            },
            {
                modifier: 'never',
                formKey: FILTER_KEYS.EXPORT_FAILED_ON,
                formValue: CONST.SEARCH.DATE_PRESETS.NEVER,
                expectedQuery: `type:expense-report ${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.NEVER}`,
            },
            {
                modifier: 'negated never',
                formKey: FILTER_KEYS.EXPORT_FAILED_NOT,
                formValue: CONST.SEARCH.DATE_PRESETS.NEVER,
                expectedQuery: `type:expense-report -${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.NEVER}`,
            },
        ])('round-trips the $modifier form on an expense-report search', ({formKey, formValue, expectedQuery}) => {
            // Given an expense-report search with an exportFailed date filter
            const filterValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                [formKey]: formValue,
            };

            // When the form is converted to a query and back
            const queryString = buildQueryStringFromFilterFormValues(filterValues);
            expect(queryString).toBe(expectedQuery);

            const queryJSON = buildSearchQueryJSON(queryString);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // Then the query passes validation, because the search does not run when validation returns an error
            expect(getSearchQueryError(queryJSON)).toBeUndefined();

            const result = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});

            // Then the original form key is preserved and the other exportFailed keys are empty
            expect(result[formKey]).toBe(formValue);
            for (const otherKey of exportFailedFormKeys) {
                if (otherKey !== formKey) {
                    expect(result[otherKey]).toBeUndefined();
                }
            }
        });

        it('accepts the exportFailed filter on an expense search', () => {
            // Given an expense search with an exportFailed filter, because Auth supports the filter for expenses and for reports
            const queryJSON = buildSearchQueryJSON(`type:expense -${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.NEVER}`);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the query is validated
            const queryError = getSearchQueryError(queryJSON);

            // Then there is no error, because the search does not run when validation returns an error
            expect(queryError).toBeUndefined();
        });
    });

    describe('shouldHighlight', () => {
        it('returns false if either input is empty', () => {
            expect(shouldHighlight('', 'test')).toBe(false);
            expect(shouldHighlight('Some text', '')).toBe(false);
        });

        it('matches exact word at beginning', () => {
            expect(shouldHighlight('Take a 2-minute tour', 'Take')).toBe(true);
        });

        it('matches word with accent', () => {
            expect(shouldHighlight('f200é', 'f200e')).toBe(true);
        });

        it('matches exact word in middle', () => {
            expect(shouldHighlight('Take a 2-minute tour', '2-minute')).toBe(true);
        });

        it('matches phrase with leading space', () => {
            expect(shouldHighlight('Take a 2-minute tour', ' 2-minute tour')).toBe(true);
        });

        it('matches with special characters', () => {
            // cspell:disable-next-line
            expect(shouldHighlight('Explore the #%tự đặc biệt!', '#%tự')).toBe(true);
        });

        it('is case-insensitive', () => {
            expect(shouldHighlight('Take a 2-minute tour', 'TOUR')).toBe(true);
        });

        it('does not match partial word in the middle', () => {
            expect(shouldHighlight('Take a 2-minute tour', 'in')).toBe(false);
        });

        it('does not match incomplete trailing text', () => {
            expect(shouldHighlight('Take a 2-minute tour', '2-minute to')).toBe(false);
        });

        it('matches multi-word phrase exactly', () => {
            expect(shouldHighlight('Take a 2-minute tour', '2-minute tour')).toBe(true);
        });

        it('does not match words out of order', () => {
            expect(shouldHighlight('Take a 2-minute tour', 'tour 2-minute')).toBe(false);
        });
    });

    describe('sortOptionsWithEmptyValue', () => {
        it('should prioritize empty values at the start', () => {
            const options = ['B', 'A', CONST.SEARCH.CATEGORY_EMPTY_VALUE, 'C'];
            const sortedOptions = options.sort((a, b) => sortOptionsWithEmptyValue(a, b, localeCompare));

            expect(sortedOptions).toEqual([CONST.SEARCH.CATEGORY_EMPTY_VALUE, 'A', 'B', 'C']);
        });

        it('should sort non-empty values properly', () => {
            const options = ['B', 'A', 'C'];
            const sortedOptions = options.sort((a, b) => sortOptionsWithEmptyValue(a, b, localeCompare));

            expect(sortedOptions).toEqual(['A', 'B', 'C']);
        });
    });

    describe('similarSearchHash', () => {
        it('should return same similarSearchHash for two queries that are the same but use different sorting', () => {
            const queryJSONa = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense category:none,Uncategorized,Maintenance');
            const queryJSONb = buildSearchQueryJSON('sortBy:date sortOrder:asc type:expense category:none,Uncategorized,Maintenance');

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return same similarSearchHash for two queries that have same filters but different values', () => {
            const queryJSONa = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense feed:"oauth.americanexpressfdx.com 1001" posted:last-statement');
            const queryJSONb = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense feed:"1234_stripe" posted:last-month');

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return same similarSearchHash for queries with a date range', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense withdrawal-type:reimbursement withdrawn:last-month');
            const queryJSONb = buildSearchQueryJSON('type:expense withdrawal-type:reimbursement withdrawn>2025-01-01 withdrawn<2025-01-03');

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return different similarSearchHash for two queries that have different types', () => {
            const queryJSONa = buildSearchQueryJSON('sortBy:date sortOrder:desc type:expense feed:"oauth.americanexpressfdx.com 1001"');
            const queryJSONb = buildSearchQueryJSON('sortBy:date sortOrder:desc type:trip feed:"oauth.americanexpressfdx.com 1001"');

            expect(queryJSONa?.similarSearchHash).not.toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return different similarSearchHash for queries with different has values', () => {
            const queryJSONa = buildSearchQueryJSON(`type:expense groupBy:from submitted:last-month has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            const queryJSONb = buildSearchQueryJSON(`type:expense groupBy:from submitted:last-month has:${CONST.SEARCH.HAS_VALUES.RECEIPT}`);

            expect(queryJSONa?.similarSearchHash).not.toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return same similarSearchHash for queries with the same has value but different dates', () => {
            const queryJSONa = buildSearchQueryJSON(`type:expense groupBy:from submitted:last-month has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            const queryJSONb = buildSearchQueryJSON(`type:expense groupBy:from submitted:last-year has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
        });

        it('should return different primary hash for queries with different explicit views but the same similarSearchHash', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense groupBy:category view:pie');
            const queryJSONb = buildSearchQueryJSON('type:expense groupBy:category view:bar');

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
            expect(queryJSONa?.hash).not.toEqual(queryJSONb?.hash);
        });

        it('should return different primary hash for implicit table view and explicit view:table', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense groupBy:category');
            const queryJSONb = buildSearchQueryJSON('type:expense groupBy:category view:table', 'type:expense groupBy:category view:table');

            expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
            expect(queryJSONa?.hash).not.toEqual(queryJSONb?.hash);
        });

        it('should not include view in query string when groupBy is removed after chart drill-down', () => {
            const parsed = buildSearchQueryJSON('type:expense date:this-month groupBy:category view:bar');

            if (!parsed) {
                throw new Error('Failed to parse query string');
            }

            const queryJSON: SearchQueryJSON = {
                ...parsed,
                groupBy: undefined,
                view: CONST.SEARCH.VIEW.TABLE,
            };

            const result = buildSearchQueryString(queryJSON);

            expect(result).not.toContain('view:');
        });

        describe('limit filter hashing', () => {
            it('should return same similarSearchHash for queries with different limit values', () => {
                const queryJSONa = buildSearchQueryJSON('type:expense limit:10');
                const queryJSONb = buildSearchQueryJSON('type:expense limit:50');

                expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
            });

            it('should return different primaryHash for queries with different limit values', () => {
                const queryJSONa = buildSearchQueryJSON('type:expense limit:10');
                const queryJSONb = buildSearchQueryJSON('type:expense limit:50');

                expect(queryJSONa?.hash).not.toEqual(queryJSONb?.hash);
            });

            it('should return same primaryHash for queries without limit (hash stability)', () => {
                const queryJSONa = buildSearchQueryJSON('type:expense');
                const queryJSONb = buildSearchQueryJSON('type:expense');

                expect(queryJSONa?.hash).toEqual(queryJSONb?.hash);
            });

            it('should return different primaryHash for query with valid limit vs without limit', () => {
                const withoutLimit = buildSearchQueryJSON('type:expense');
                const withLimit = buildSearchQueryJSON('type:expense limit:10');

                expect(withoutLimit?.hash).not.toEqual(withLimit?.hash);
            });

            it('should return same primaryHash for same limit value queried twice', () => {
                const queryJSONa = buildSearchQueryJSON('type:expense limit:25');
                const queryJSONb = buildSearchQueryJSON('type:expense limit:25');

                expect(queryJSONa?.hash).toEqual(queryJSONb?.hash);
            });

            it('should not include limit in hash when limit is not in query string', () => {
                const queryJSON = buildSearchQueryJSON('type:expense merchant:test');

                expect(queryJSON?.limit).toBeUndefined();
                expect(queryJSON?.hash).toBeDefined();
            });

            it('should return same primaryHash for invalid limit as no limit (normalization before hashing)', () => {
                const withoutLimit = buildSearchQueryJSON('type:expense');
                const withZeroLimit = buildSearchQueryJSON('type:expense limit:0');
                const withNegativeLimit = buildSearchQueryJSON('type:expense limit:-5');
                const withDecimalLimit = buildSearchQueryJSON('type:expense limit:10.5');

                // All invalid limits should normalize to undefined and produce same hash as no limit
                expect(withZeroLimit?.hash).toEqual(withoutLimit?.hash);
                expect(withNegativeLimit?.hash).toEqual(withoutLimit?.hash);
                expect(withDecimalLimit?.hash).toEqual(withoutLimit?.hash);
            });
        });

        describe('compare hashing', () => {
            it('should return different primaryHash for queries with different compare modes', () => {
                // Given two queries that differ only by compare mode
                const queryJSONa = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);
                const queryJSONb = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE}`);

                // Then compare affects the primary hash
                expect(queryJSONa?.hash).not.toEqual(queryJSONb?.hash);
            });

            it('should return different primaryHash for a query with compare vs without', () => {
                // Given a query with compare and the same query without it
                const withoutCompare = buildSearchQueryJSON('type:expense');
                const withCompare = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);

                // Then the primary hashes differ
                expect(withoutCompare?.hash).not.toEqual(withCompare?.hash);
            });

            it('should return same primaryHash for the same compare mode queried twice', () => {
                // Given the same compare query built twice
                const queryJSONa = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE}`);
                const queryJSONb = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE}`);

                // Then the primary hash is stable
                expect(queryJSONa?.hash).toEqual(queryJSONb?.hash);
            });

            it('should not include compare in the similar or recent search hashes', () => {
                // Given two queries that differ only by compare mode
                const queryJSONa = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);
                const queryJSONb = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE}`);

                // Then only the primary hash differs; similar and recent hashes ignore compare
                expect(queryJSONa?.similarSearchHash).toEqual(queryJSONb?.similarSearchHash);
                expect(queryJSONa?.recentSearchHash).toEqual(queryJSONb?.recentSearchHash);
            });
        });
    });

    describe('buildQueryStringWithResetFilters', () => {
        function parse(query: string) {
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }
            return queryJSON;
        }

        const currentQuery = parse('type:expense category:travel merchant:Amazon group-currency:USD sortBy:merchant sortOrder:asc groupBy:from columns:merchant,category coffee');

        it('restores the filter chips of the default query', () => {
            const resetQuery = buildQueryStringWithResetFilters(currentQuery, parse('type:expense status:approved'));

            expect(resetQuery).toContain('status:approved');
            expect(resetQuery).not.toContain('category:travel');
            expect(resetQuery).not.toContain('merchant:Amazon');
        });

        it('clears every filter chip when there is no default query', () => {
            const resetQuery = buildQueryStringWithResetFilters(currentQuery, undefined);

            expect(resetQuery).not.toContain('category:travel');
            expect(resetQuery).not.toContain('merchant:Amazon');
        });

        it('keeps the keyword, sorting, grouping, and columns, which are not filters', () => {
            const resetQuery = buildQueryStringWithResetFilters(currentQuery, parse('type:expense status:approved'));
            expect(resetQuery).toContain('sortBy:merchant');
            expect(resetQuery).toContain('sortOrder:asc');
            expect(resetQuery).toContain('groupBy:from');
            expect(resetQuery).toContain('groupCurrency:USD');
            expect(resetQuery).toContain('columns:merchant,category');
            expect(resetQuery).toContain('coffee');
        });

        it('keeps the keyword and the group currency of the current query over the ones of the default query', () => {
            const resetQuery = buildQueryStringWithResetFilters(currentQuery, parse('type:expense group-currency:EUR tea'));

            expect(resetQuery).toContain('groupCurrency:USD');
            expect(resetQuery).toContain('coffee');
            expect(resetQuery).not.toContain('groupCurrency:EUR');
            expect(resetQuery).not.toContain('tea');
        });

        it('drops the violation grouping when the reset removes its violation has value', () => {
            // Given a violation grouping chosen in the filters UI, which paired it with both violation has values
            const violationQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:submitted-violation,approved-violation columns:groupViolation,groupTotal`);

            // When the filters are reset to a default with no violation has value
            const resetQuery = parse(buildQueryStringWithResetFilters(violationQuery, parse('type:expense')));

            // Then the grouping goes too, like clearing the Has pill, and the sorting and columns go back to the defaults
            expect(resetQuery.groupBy).toBeUndefined();
            expect(resetQuery.columns).toBeUndefined();
            expect(resetQuery.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(resetQuery.flatFilters).toEqual([]);
        });

        it('drops the group currency along with the violation grouping', () => {
            // Given a violation grouping with a group currency, paired with both violation has values
            const violationQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:submitted-violation,approved-violation group-currency:EUR`);

            // When the filters are reset to a default with no violation has value, which drops the grouping
            const resetQuery = parse(buildQueryStringWithResetFilters(violationQuery, parse('type:expense')));

            // Then the group currency goes too, because it only applies to the group totals of the dropped grouping
            expect(resetQuery.groupBy).toBeUndefined();
            expect(resetQuery.flatFilters).toEqual([]);
        });

        it('restores the violation grouping of the default query when the reset brings back its violation has value', () => {
            // Given a saved violation grouping, and the same search after clearing its Has pill, which also dropped the
            // grouping and moved the sorting and columns back to the defaults
            const savedQuery = parse(
                `type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} view:bar has:submitted-violation,approved-violation sortBy:groupTotal sortOrder:asc columns:groupViolation,groupTotal`,
            );
            const clearedQuery = parse('type:expense sortBy:date sortOrder:desc');

            // When the filters are reset to the saved search
            const resetQuery = parse(buildQueryStringWithResetFilters(clearedQuery, savedQuery));

            // Then the grouping and the rest of its display come back with the restored Has pill, so there is nothing left to save
            expect(resetQuery.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
            expect(resetQuery.view).toBe(CONST.SEARCH.VIEW.BAR);
            expect(resetQuery.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
            expect(resetQuery.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
            expect(resetQuery.columns).toEqual(savedQuery.columns);
            expect(isSearchQuerySavable(resetQuery, savedQuery)).toBe(false);
        });

        it('keeps a grouping chosen after clearing the violation has value when the reset brings it back', () => {
            // Given a saved violation grouping that was cleared from the Has pill and then grouped by category instead
            const savedQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:submitted-violation,approved-violation`);
            const regroupedQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.CATEGORY}`);

            // When the filters are reset to the saved search
            const resetQuery = parse(buildQueryStringWithResetFilters(regroupedQuery, savedQuery));

            // Then the category grouping stays, since the user chose it on its own and Reset only resets filters
            expect(resetQuery.groupBy).toBe(CONST.SEARCH.GROUP_BY.CATEGORY);
        });

        it('keeps the violation grouping when the default query restores a violation has value', () => {
            // Given a violation grouping whose default search already asks for approved violations
            const violationQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:submitted-violation,approved-violation category:travel`);

            // When the filters are reset to that default
            const resetQuery = parse(buildQueryStringWithResetFilters(violationQuery, parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} has:approved-violation`)));

            // Then the grouping stays, since the Has pill still says which stage the groups count
            expect(resetQuery.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
        });

        it('keeps a typed violation grouping that never had a violation has value', () => {
            // Given a typed violation grouping with no has filter, which Auth reads across both stages
            const violationQuery = parse(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} category:travel`);

            // When the filters are reset
            const resetQuery = parse(buildQueryStringWithResetFilters(violationQuery, undefined));

            // Then the grouping stays, since resetting didn't remove anything it was paired with
            expect(resetQuery.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
        });
    });
    describe('Spend footer selection hashing', () => {
        it('gives the footer count selection no effect on any hash, so switching it needs no new search', () => {
            const expenses = buildSearchQueryJSON('type:expense-report footer-count:expenses');
            const reports = buildSearchQueryJSON('type:expense-report footer-count:reports');
            const noSelection = buildSearchQueryJSON('type:expense-report');

            expect(getFooterSelectionFromQuery(expenses).footerCount).toEqual(CONST.SEARCH.FOOTER_COUNT.EXPENSES);
            expect(getFooterSelectionFromQuery(reports).footerCount).toEqual(CONST.SEARCH.FOOTER_COUNT.REPORTS);
            expect(expenses?.hash).toEqual(reports?.hash);
            expect(expenses?.hash).toEqual(noSelection?.hash);
            expect(expenses?.recentSearchHash).toEqual(noSelection?.recentSearchHash);
            expect(expenses?.similarSearchHash).toEqual(noSelection?.similarSearchHash);
        });

        it('leaves the plain total out of the query, so switching back to it returns the query to what it was', () => {
            const queryJSON = buildSearchQueryJSON('type:expense footer-total:billable footer-currency:EUR');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const backToPlainTotal = getQueryWithFooterSelection(queryJSON, {footerTotal: CONST.SEARCH.FOOTER_TOTAL.TOTAL});

            expect(backToPlainTotal).not.toContain('footerTotal');
            // The currency rides along untouched.
            expect(backToPlainTotal).toContain('footerCurrency:EUR');
        });

        it("leaves the type's own count out of the query, so resetting it returns the query to what it was", () => {
            // Given an Expenses, Reports, and Bills search each switched to the other count
            const expensesQueryJSON = buildSearchQueryJSON('type:expense footer-count:reports');
            const reportsQueryJSON = buildSearchQueryJSON('type:expense-report footer-count:expenses');
            const billsQueryJSON = buildSearchQueryJSON('type:bill footer-count:expenses');
            if (!expensesQueryJSON || !reportsQueryJSON || !billsQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When each is reset to the count its type shows by default
            const expensesReset = getQueryWithFooterSelection(expensesQueryJSON, {footerCount: CONST.SEARCH.FOOTER_COUNT.EXPENSES});
            const reportsReset = getQueryWithFooterSelection(reportsQueryJSON, {footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS});
            const billsReset = getQueryWithFooterSelection(billsQueryJSON, {footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS});

            // Then none spells the default out
            expect(expensesReset).not.toContain('footerCount');
            expect(reportsReset).not.toContain('footerCount');
            expect(billsReset).not.toContain('footerCount');
        });

        it('still writes the count that is not the type default', () => {
            // Given an Expenses search with no count selection
            const queryJSON = buildSearchQueryJSON('type:expense');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the footer switches it to reports
            const result = getQueryWithFooterSelection(queryJSON, {footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS});

            // Then the choice is kept in the query
            expect(result).toContain('footerCount:reports');
        });

        it('leaves every hash alone for the footer total, so one search keeps one snapshot', () => {
            const noSelection = buildSearchQueryJSON('type:expense');
            const reimbursable = buildSearchQueryJSON('type:expense footer-total:reimbursable');
            const billable = buildSearchQueryJSON('type:expense footer-total:billable');

            // The breakdown is a different aggregate over the same rows, so it keys nothing: the list keeps its
            // snapshot, its pages and its selection across a switch, and the footer refreshes the figures itself.
            expect(reimbursable?.hash).toEqual(noSelection?.hash);
            expect(billable?.hash).toEqual(noSelection?.hash);
            expect(reimbursable?.recentSearchHash).toEqual(noSelection?.recentSearchHash);
            expect(reimbursable?.similarSearchHash).toEqual(noSelection?.similarSearchHash);
        });

        it('leaves every hash alone for the footer currency, which Search ignores and a separate command converts', () => {
            const noSelection = buildSearchQueryJSON('type:expense');
            const usd = buildSearchQueryJSON('type:expense footer-currency:USD');
            const eur = buildSearchQueryJSON('type:expense footer-currency:EUR');

            expect(usd?.hash).toEqual(eur?.hash);
            expect(usd?.hash).toEqual(noSelection?.hash);
        });

        it('leaves a query carrying only footer selections the default one, since they filter nothing', () => {
            const isDefaultExpenses = (query: string) => {
                const queryJSON = buildSearchQueryJSON(query);
                return queryJSON ? isDefaultExpensesQuery(queryJSON) : undefined;
            };
            const isDefaultExpenseReports = (query: string) => {
                const queryJSON = buildSearchQueryJSON(query);
                return queryJSON ? isDefaultExpenseReportsQuery(queryJSON) : undefined;
            };

            expect(isDefaultExpenses('type:expense footer-total:billable footer-currency:EUR')).toBe(true);
            expect(isDefaultExpenses('type:expense footer-total:billable category:Travel')).toBe(false);
            expect(isDefaultExpenseReports('type:expense-report footer-count:expenses')).toBe(true);
            expect(isDefaultExpenseReports('type:expense-report groupBy:merchant')).toBe(false);
        });

        it('keeps every footer selection out of the recent and similar search hashes, since none of them changes a result', () => {
            const noSelection = buildSearchQueryJSON('type:expense');
            const withSelections = buildSearchQueryJSON('type:expense footer-count:reports footer-total:billable footer-currency:EUR');

            expect(withSelections?.recentSearchHash).toEqual(noSelection?.recentSearchHash);
            expect(withSelections?.similarSearchHash).toEqual(noSelection?.similarSearchHash);
        });

        it('drops a footer selection the footer cannot render, so it hashes as no selection at all', () => {
            const noSelection = buildSearchQueryJSON('type:expense');
            const junk = buildSearchQueryJSON('type:expense footer-count:pandas footer-total:whatever');

            expect(getFooterSelectionFromQuery(junk).footerCount).toBeUndefined();
            expect(getFooterSelectionFromQuery(junk).footerTotal).toBeUndefined();
            expect(junk?.hash).toEqual(noSelection?.hash);
        });

        it('drops a group-by and the group sort it brought, landing on the plain query', () => {
            // Given a trip query saved with a group-by, which trip rooms can't use
            const grouped = buildSearchQueryJSON('type:trip status:upcoming group-by:from');

            // When the group-by is dropped
            const stripped = grouped ? buildSearchQueryJSON(getQueryWithoutGroupBy(grouped)) : undefined;

            // Then it's the plain trip query, sorted by date again instead of by the group
            expect(stripped?.groupBy).toBeUndefined();
            expect(stripped?.sortBy).toEqual(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(stripped?.hash).toEqual(buildSearchQueryJSON('type:trip status:upcoming')?.hash);
        });

        it('keeps a non-group sort when the group-by is dropped', () => {
            // Given a grouped trip query sorted by trip name on purpose
            const grouped = buildSearchQueryJSON('type:trip group-by:from sortBy:title sortOrder:asc');

            // When the group-by is dropped
            const stripped = grouped ? buildSearchQueryJSON(getQueryWithoutGroupBy(grouped)) : undefined;

            // Then the chosen sort stays
            expect(stripped?.groupBy).toBeUndefined();
            expect(stripped?.sortBy).toEqual(CONST.SEARCH.TABLE_COLUMNS.TITLE);
            expect(stripped?.sortOrder).toEqual(CONST.SEARCH.SORT_ORDER.ASC);
        });

        it('reads the footer currency back in upper case, so the same currency in either case is one selection', () => {
            const lower = buildSearchQueryJSON('type:expense footer-currency:eur');
            const upper = buildSearchQueryJSON('type:expense footer-currency:EUR');

            expect(getFooterSelectionFromQuery(lower).footerCurrency).toEqual('EUR');
            expect(getFooterSelectionFromQuery(upper).footerCurrency).toEqual('EUR');
        });

        it('leaves the hashes of a query carrying no footer selection unchanged, so existing saved searches keep theirs', () => {
            // Captured before the footer keys existed. These hashes key saved searches and snapshots, so they must not drift.
            expect(buildSearchQueryJSON('type:expense')?.hash).toEqual(959171759);
            expect(buildSearchQueryJSON('type:expense-report')?.hash).toEqual(1657503970);
            // `merchant:` parses as contains and hashes as `merchant*:`, so this hash differs from the one before the match type existed.
            expect(buildSearchQueryJSON('type:expense merchant:Amazon')?.hash).toEqual(1712664595);
        });
    });

    describe('getQueryHashWithoutFilters', () => {
        const noExcludedFilters = new Set<SearchFilterKey>();
        const excludedFilters = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD, CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY]);

        it('returns the same hash for identical queries', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense category:travel merchant:Amazon');
            const queryJSONb = buildSearchQueryJSON('type:expense category:travel merchant:Amazon');

            if (!queryJSONa || !queryJSONb) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(queryJSONa, noExcludedFilters)).toEqual(getQueryHashWithoutFilters(queryJSONb, noExcludedFilters));
        });

        it('ignores excluded keyword filters when computing the hash', () => {
            const withoutKeyword = buildSearchQueryJSON('type:expense category:travel');
            const withKeyword = buildSearchQueryJSON('type:expense category:travel hello world');

            if (!withoutKeyword || !withKeyword) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(withKeyword, excludedFilters)).toEqual(getQueryHashWithoutFilters(withoutKeyword, excludedFilters));
        });

        it('ignores excluded group-currency filters when computing the hash', () => {
            const withoutGroupCurrency = buildSearchQueryJSON('type:expense groupBy:category');
            const withGroupCurrency = buildSearchQueryJSON('type:expense groupBy:category group-currency:USD');

            if (!withoutGroupCurrency || !withGroupCurrency) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(withGroupCurrency, excludedFilters)).toEqual(getQueryHashWithoutFilters(withoutGroupCurrency, excludedFilters));
        });

        it('takes filters that are not excluded into account', () => {
            const withoutKeyword = buildSearchQueryJSON('type:expense category:travel');
            const withKeyword = buildSearchQueryJSON('type:expense category:travel hello world');

            if (!withoutKeyword || !withKeyword) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(withKeyword, noExcludedFilters)).not.toEqual(getQueryHashWithoutFilters(withoutKeyword, noExcludedFilters));
        });

        it('only ignores the filters that are excluded', () => {
            const onlyKeywordExcluded = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD]);
            const withoutGroupCurrency = buildSearchQueryJSON('type:expense groupBy:category hello');
            const withGroupCurrency = buildSearchQueryJSON('type:expense groupBy:category group-currency:USD');

            if (!withoutGroupCurrency || !withGroupCurrency) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(withGroupCurrency, onlyKeywordExcluded)).not.toEqual(getQueryHashWithoutFilters(withoutGroupCurrency, onlyKeywordExcluded));
        });

        it('is independent of the order in which filters appear', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense category:travel merchant:Amazon');
            const queryJSONb = buildSearchQueryJSON('type:expense merchant:Amazon category:travel');

            if (!queryJSONa || !queryJSONb) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(queryJSONa, noExcludedFilters)).toEqual(getQueryHashWithoutFilters(queryJSONb, noExcludedFilters));
        });

        it('is independent of the order of values within a filter', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense category:travel,food');
            const queryJSONb = buildSearchQueryJSON('type:expense category:food,travel');

            if (!queryJSONa || !queryJSONb) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(queryJSONa, noExcludedFilters)).toEqual(getQueryHashWithoutFilters(queryJSONb, noExcludedFilters));
        });

        it('returns different hashes for queries with different filter values', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense category:travel');
            const queryJSONb = buildSearchQueryJSON('type:expense category:food');

            if (!queryJSONa || !queryJSONb) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(queryJSONa, noExcludedFilters)).not.toEqual(getQueryHashWithoutFilters(queryJSONb, noExcludedFilters));
        });

        it('returns different hashes for queries with different filter keys', () => {
            const queryJSONa = buildSearchQueryJSON('type:expense category:travel');
            const queryJSONb = buildSearchQueryJSON('type:expense merchant:travel');

            if (!queryJSONa || !queryJSONb) {
                throw new Error('Failed to parse query string');
            }

            expect(getQueryHashWithoutFilters(queryJSONa, noExcludedFilters)).not.toEqual(getQueryHashWithoutFilters(queryJSONb, noExcludedFilters));
        });
    });

    describe('hasFiltersChangedFromDefault', () => {
        it('returns false when the current query only differs by filters that are kept when resetting', () => {
            const defaultQueryJSON = buildSearchQueryJSON('type:expense groupBy:category category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category category:travel group-currency:USD hello');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns true when the current query has a different filter value', () => {
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:food');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns true when the current query has an extra filter', () => {
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel merchant:Amazon');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns true when the current query only differs by a filter that is no longer ignored', () => {
            // Given a query that only adds a keyword to the default query
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel hello');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When only the group currency is ignored, as when checking whether there's something to save
            const onlyGroupCurrencyIgnored = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY]);

            // Then the keyword counts as a change
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON, onlyGroupCurrencyIgnored)).toBe(true);
        });

        it('returns false when the current query only differs by the given ignored filters', () => {
            // Given a query that only adds a group currency to the default query
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel group-currency:USD');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the group currency is ignored
            const onlyGroupCurrencyIgnored = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY]);

            // Then the group currency doesn't count as a change
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON, onlyGroupCurrencyIgnored)).toBe(false);
        });

        it('returns false when a saved year to date search is applied again as this year', () => {
            // Given a saved search on the deprecated year to date preset, which the date picker shows as this year
            const defaultQueryJSON = buildSearchQueryJSON('type:expense date:year-to-date');

            // When the unchanged date filter is applied, which writes this year back into the query
            const currentQueryJSON = buildSearchQueryJSON('type:expense date:this-year');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // Then the saved search isn't treated as edited, so Reset and Save stay hidden
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns true when a saved year to date search is changed to another date preset', () => {
            // Given a saved search on the deprecated year to date preset
            const defaultQueryJSON = buildSearchQueryJSON('type:expense date:year-to-date');

            // When a different preset is applied
            const currentQueryJSON = buildSearchQueryJSON('type:expense date:last-year');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // Then the change still counts, so Reset and Save appear
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns false when a saved year to date report field date search is applied again as this year', () => {
            // Given a saved search on a report field date using the deprecated year to date preset, which the date picker shows as this year
            const defaultQueryJSON = buildSearchQueryJSON('type:expense report-field-trip-date:year-to-date');

            // When the unchanged report field filter is applied, which writes this year back into the query
            const currentQueryJSON = buildSearchQueryJSON('type:expense report-field-trip-date:this-year');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // Then the saved search isn't treated as edited, so Reset and Save stay hidden
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns true when a saved negated report field search on year to date is changed to this year', () => {
            // Given a saved search excluding the year to date text from a report field, which the filter form keeps as text
            const defaultQueryJSON = buildSearchQueryJSON('type:expense -report-field-trip-date:year-to-date');

            // When the excluded text is changed to this year
            const currentQueryJSON = buildSearchQueryJSON('type:expense -report-field-trip-date:this-year');

            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // Then the change still counts, so Reset and Save appear
            expect(hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });
    });

    describe('normalizeDatePresetsInQuery', () => {
        const getFilterValues = (query: string, filterKey: string) =>
            buildSearchQueryJSON(query)
                ?.flatFilters.find((filter) => filter.key === filterKey)
                ?.filters.map((queryFilter) => ({operator: queryFilter.operator, value: queryFilter.value}));

        it('maps year to date to this year on a date filter', () => {
            // Given a search saved with the deprecated year to date preset
            const query = 'type:expense date:year-to-date';

            // When the query is normalized before it's opened or saved
            const normalizedQuery = normalizeDatePresetsInQuery(query);

            // Then it uses this year, the preset the date picker lists in its place
            expect(getFilterValues(normalizedQuery, CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE)).toEqual([
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.DATE_PRESETS.THIS_YEAR},
            ]);
        });

        it('maps year to date on a report field date but keeps a negated report field value', () => {
            // Given a search with year to date on a report field date and as excluded text on another report field
            const query = 'type:expense report-field-trip-date:year-to-date -report-field-notes:year-to-date';

            // When the query is normalized
            const normalizedQuery = normalizeDatePresetsInQuery(query);

            // Then only the date value changes, because the filter form keeps negated report field values as text
            expect(getFilterValues(normalizedQuery, 'reportField-trip-date')).toEqual([{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.DATE_PRESETS.THIS_YEAR}]);
            expect(getFilterValues(normalizedQuery, 'reportField-notes')).toEqual([{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE}]);
        });

        it('returns the query unchanged when it has no year to date preset', () => {
            // Given a search on a current date preset
            const query = 'type:expense date:last-year';

            // When the query is normalized
            const normalizedQuery = normalizeDatePresetsInQuery(query);

            // Then the same query string comes back, so searches without the deprecated preset open exactly as saved
            expect(normalizedQuery).toBe(query);
        });
    });

    describe('isSearchQuerySavable', () => {
        it.each([
            ['type:expense reportID:0', undefined],
            ['type:expense merchant:coffee', CONST.JSON_CODE.INVALID_SEARCH_QUERY],
        ])('returns false when the search is invalid (%s, %s)', (query, responseJsonCode) => {
            // Given a query rejected by client validation or by Auth
            const currentQueryJSON = buildSearchQueryJSON(query);
            const search = {hash: currentQueryJSON?.hash ?? -1, responseJsonCode};

            // When checking whether it can be saved
            const canSave = isSearchQuerySavable(currentQueryJSON, undefined, search);

            // Then the invalid query cannot be saved
            expect(canSave).toBe(false);
        });

        it('ignores an invalid response for a previous query while the current query is pending', () => {
            // Given a valid edit to a search whose previous query was rejected by Auth
            const previousQueryJSON = buildSearchQueryJSON('type:expense merchant:tea');
            const currentQueryJSON = buildSearchQueryJSON('type:expense merchant:coffee');
            const search = {hash: previousQueryJSON?.hash ?? -1, responseJsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY};

            // When checking whether the edited query can be saved before its response arrives
            const canSave = isSearchQuerySavable(currentQueryJSON, undefined, search);

            // Then the previous query's failure does not block saving the current query
            expect(canSave).toBe(true);
        });

        it('returns true when there is no default query, even without filters or a keyword', () => {
            // Given a query that isn't bound to any suggested or saved search
            const currentQueryJSON = buildSearchQueryJSON('type:trip');

            // When checking whether it can be saved without a default query to compare against
            // Then it's savable because nothing in the LHN already covers it
            expect(isSearchQuerySavable(currentQueryJSON, undefined)).toBe(true);
        });

        it('returns false when there is no current query', () => {
            // Given no current query
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');

            // When checking whether it can be saved
            // Then there is nothing to save
            expect(isSearchQuerySavable(undefined, defaultQueryJSON)).toBe(false);
        });

        it('returns false when only a Spend footer selection differs from the default query', () => {
            // Given a saved search on the reimbursable total
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel footer-total:reimbursable');

            // When only the footer selections change, which the footer's own Reset undoes
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel footer-total:billable footer-count:reports footer-currency:EUR');

            // Then the header doesn't offer Save
            expect(isSearchQuerySavable(currentQueryJSON, defaultQueryJSON)).toBe(false);
        });

        it('still returns true when a row filter changes alongside a footer selection', () => {
            // Given a search on one category
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');

            // When the category changes along with the footer total
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:meals footer-total:billable');

            // Then the header offers Save, since a row filter changed
            expect(isSearchQuerySavable(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns false when the query equals the default query', () => {
            // Given a query that matches its default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel');

            // When checking whether it can be saved
            // Then there is nothing new to save
            expect(isSearchQuerySavable(currentQueryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns true when only a keyword is added to the default query', () => {
            // Given a query that only adds a keyword to its default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense category:travel');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel hello');

            // When checking whether it can be saved
            // Then the keyword makes it a new search worth saving
            expect(isSearchQuerySavable(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns true when only a display option differs from the default query', () => {
            // Given a query that only groups the default expenses by category, without any filter or keyword
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category');

            // When checking whether it can be saved
            // Then the grouping alone is a view worth saving
            expect(isSearchQuerySavable(currentQueryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns true when only the column pins differ from the default query', () => {
            // Given a saved search that pins Category to the left
            const defaultQueryJSON = buildSearchQueryJSON('type:expense leftPinnedColumns:category');

            // When the pin moves to the right, or is removed, without any other change
            const movedPinQueryJSON = buildSearchQueryJSON('type:expense rightPinnedColumns:category');
            const unpinnedQueryJSON = buildSearchQueryJSON('type:expense');

            // Then the header offers Save, so the new layout can be kept
            expect(isSearchQuerySavable(movedPinQueryJSON, defaultQueryJSON)).toBe(true);
            expect(isSearchQuerySavable(unpinnedQueryJSON, defaultQueryJSON)).toBe(true);
        });
    });

    describe('getChangedDisplayOptions', () => {
        it('marks nothing as changed when the display options match the default query', () => {
            // Given a query that only adds a filter to its default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel');

            // When checking which display options changed
            // Then none did, so no option offers Reset
            expect(getChangedDisplayOptions(currentQueryJSON, defaultQueryJSON)).toEqual({
                sort: false,
                sortOrder: false,
                groupBy: false,
                view: false,
                limit: false,
                groupCurrency: false,
                columns: false,
            });
        });

        it('marks only the options that differ from the default query', () => {
            // Given a grouped query with a group currency and a limit, on top of an ungrouped default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category groupCurrency:EUR limit:10');

            // When checking which display options changed
            const changedOptions = getChangedDisplayOptions(currentQueryJSON, defaultQueryJSON);

            // Then the grouping, group currency and limit offer Reset, while the view still matches the default
            expect(changedOptions?.groupBy).toBe(true);
            expect(changedOptions?.groupCurrency).toBe(true);
            expect(changedOptions?.limit).toBe(true);
            expect(changedOptions?.view).toBe(false);
        });

        it('marks the sort as changed when only the sort order differs', () => {
            // Given a query that keeps the default sort column but flips its order
            const defaultQueryJSON = buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:date sortOrder:asc');

            // When checking which display options changed
            const changedOptions = getChangedDisplayOptions(currentQueryJSON, defaultQueryJSON);

            // Then both the sort order and the sort offer Reset, since resetting the sort puts back the order too
            expect(changedOptions?.sortOrder).toBe(true);
            expect(changedOptions?.sort).toBe(true);
        });

        it('marks the sort but not the sort order as changed when only the sort column differs', () => {
            // Given a query that keeps the default sort order but sorts by another column
            const defaultQueryJSON = buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:desc');

            // When checking which display options changed
            const changedOptions = getChangedDisplayOptions(currentQueryJSON, defaultQueryJSON);

            // Then only the sort offers Reset, since the order already matches the default
            expect(changedOptions?.sort).toBe(true);
            expect(changedOptions?.sortOrder).toBe(false);
        });

        it("doesn't mark the sort as changed when it's the one a new grouping starts with", () => {
            // Given an ungrouped default and a query grouped by category, which sorts its groups A-Z
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category');

            // When checking which display options changed
            const changedOptions = getChangedDisplayOptions(currentQueryJSON, defaultQueryJSON);

            // Then only the grouping offers Reset, since the user didn't pick the sort
            expect(changedOptions?.groupBy).toBe(true);
            expect(changedOptions?.sort).toBe(false);
            expect(changedOptions?.sortOrder).toBe(false);
        });
    });

    describe('getDisplayDefaultSort', () => {
        it("returns the default query's sort while the grouping matches it", () => {
            // Given a default query that sorts by amount, and a query that keeps its grouping
            const defaultQueryJSON = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:asc');
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse the queries');
            }

            // When getting the default sort
            // Then it's the default query's own sort
            expect(getDisplayDefaultSort(currentQueryJSON, defaultQueryJSON)).toEqual({sortBy: defaultQueryJSON.sortBy, sortOrder: CONST.SEARCH.SORT_ORDER.ASC});
        });

        it('returns the sort the new grouping starts with when the grouping differs', () => {
            // Given an ungrouped default and a query grouped by category, sorted by the group total
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category sortBy:groupTotal sortOrder:desc');
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse the queries');
            }

            // When getting the default sort
            // Then it's the category grouping's own A-Z sort, which Reset goes back to
            expect(getDisplayDefaultSort(currentQueryJSON, defaultQueryJSON)).toEqual({
                sortBy: buildSearchQueryJSON('type:expense groupBy:category')?.sortBy,
                sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            });
        });
    });

    describe('getChangedDisplayOptionsCount', () => {
        it('returns nothing when the display options match the default query', () => {
            // Given a query that only adds a filter to its default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel');

            // When counting the changed display options
            // Then filters don't count, because they aren't part of the Display popover
            expect(getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON)).toBe(0);
        });

        it("returns 0 without a default query when the query uses its type's defaults", () => {
            // Given a task query that isn't bound to any suggested or saved search and keeps the task defaults
            const currentQueryJSON = buildSearchQueryJSON('type:task');

            // When counting the changed display options without a default query
            // Then nothing differs, because the task type's own defaults are the baseline
            expect(getChangedDisplayOptionsCount(currentQueryJSON, undefined)).toBe(0);
        });

        it("counts options that differ from the type's defaults without a default query", () => {
            // Given a task query that isn't bound to any suggested or saved search and sorts by title
            const currentQueryJSON = buildSearchQueryJSON('type:task sortBy:title sortOrder:asc');

            // When counting the changed display options without a default query
            // Then the sort counts, since it differs from the task type's default sort
            expect(getChangedDisplayOptionsCount(currentQueryJSON, undefined)).toBe(1);
        });

        it('counts each changed display option once', () => {
            // Given a query that changes the sort, the limit, and the columns of its default
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:asc limit:10 columns:merchant,category');

            // When counting the changed display options
            // Then sort by and sort order count once, since the popover edits them as one option
            expect(getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON)).toBe(3);
        });

        it('counts a sort the user picked on top of a new grouping', () => {
            // Given a query that groups by category and then sorts the groups by total
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category sortBy:groupTotal sortOrder:desc');

            // When counting the changed display options
            // Then both the grouping and the sort count
            expect(getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON)).toBe(2);
        });

        it('counts the columns and their pins as one display option', () => {
            // Given a default query and one that picks its columns and pins one of them
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense columns:date,merchant,category leftPinnedColumns:category');

            // When counting the changed display options
            // Then the table layout counts once, since the pins belong to the columns
            expect(getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON)).toBe(1);
        });

        it('counts the group currency and the view of a grouped query', () => {
            // Given a grouped default and a query that changes its currency and shows it as a bar chart
            const defaultQueryJSON = buildSearchQueryJSON('type:expense groupBy:category');
            const currentQueryJSON = buildSearchQueryJSON('type:expense groupBy:category group-currency:EUR view:bar');

            // When counting the changed display options
            // Then the currency and the view each count once
            expect(getChangedDisplayOptionsCount(currentQueryJSON, defaultQueryJSON)).toBe(2);
        });
    });

    describe('getDisplayDefaultQueryJSON', () => {
        it('returns the provided default query', () => {
            // Given a current query with a custom sort and a default query with its own sort
            const defaultQueryJSON = buildSearchQueryJSON('type:expense sortBy:merchant sortOrder:asc');
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:desc');
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When getting the display default query
            const result = getDisplayDefaultQueryJSON(currentQueryJSON, defaultQueryJSON);

            // Then the provided default is used as is, since it reflects the default of the current search
            expect(result).toBe(defaultQueryJSON);
        });

        it('falls back to the default query of the current type when no default query is provided', () => {
            // Given a current query with a custom sort order and no default query
            const currentQueryJSON = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:asc');
            if (!currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When getting the display default query
            const result = getDisplayDefaultQueryJSON(currentQueryJSON, undefined);

            // Then the default display options of the type are used, so resetting the sort order restores descending instead of the first option
            expect(result?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(result?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(result?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });
    });

    describe('getGroupCurrencyValue', () => {
        it('returns the group currency of the query', () => {
            // Given a grouped query with a group currency
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:category group-currency:USD');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When getting the group currency value
            const result = getGroupCurrencyValue(queryJSON);

            // Then the currency is returned, so the group currency picker can reset to it
            expect(result).toBe('USD');
        });

        it('returns undefined when the query has no group currency', () => {
            // Given a query without a group currency
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:category');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When getting the group currency value
            const result = getGroupCurrencyValue(queryJSON);

            // Then nothing is returned, so resetting the group currency clears it
            expect(result).toBeUndefined();
        });
    });

    describe('buildQueryStringWithResetDisplay', () => {
        it('restores the default display options and keeps the filters', () => {
            // Given a default query and a query that adds filters, a keyword, and several display options to it
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');
            const currentQueryJSON = buildSearchQueryJSON('type:expense category:travel coffee groupBy:category group-currency:EUR view:bar limit:10');
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When resetting the display options
            const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetDisplay(currentQueryJSON, defaultQueryJSON));

            // Then none of the display options differ from the default anymore, while the filters and the keyword stay
            expect(getChangedDisplayOptionsCount(resetQueryJSON, defaultQueryJSON)).toBe(0);
            expect(resetQueryJSON?.flatFilters).toEqual(expect.arrayContaining([expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY})]));
            expect(resetQueryJSON?.flatFilters).toEqual(expect.arrayContaining([expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD})]));
        });

        it("restores the default query's column pins", () => {
            // Given a saved search that pins Category to the left, viewed with Merchant pinned to the right instead
            const defaultQueryJSON = buildSearchQueryJSON('type:expense leftPinnedColumns:category');
            const currentQueryJSON = buildSearchQueryJSON('type:expense rightPinnedColumns:merchant');
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When resetting the display options
            const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetDisplay(currentQueryJSON, defaultQueryJSON));

            // Then the saved pins come back, so the Display count drops to zero
            expect(getPinnedColumns(resetQueryJSON ?? {})).toEqual({left: ['category'], right: []});
            expect(getChangedDisplayOptionsCount(resetQueryJSON, defaultQueryJSON)).toBe(0);
        });
    });

    describe('limit filter parsing', () => {
        it('parses limit value as a number', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:25');

            expect(queryJSON?.limit).toBe(25);
            expect(typeof queryJSON?.limit).toBe('number');
        });

        it('preserves limit when combined with other filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:100 merchant:Amazon');

            expect(queryJSON?.limit).toBe(100);
            expect(queryJSON?.type).toBe('expense');
        });

        it('returns undefined limit when not specified in query', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Amazon');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('handles large limit values', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:9999');

            expect(queryJSON?.limit).toBe(9999);
        });

        it('converts limit:0 to undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:0');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('converts negative limit to undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:-10');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('converts decimal limit to undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:10.5');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('converts non-numeric limit to undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:abc');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('converts comma-separated limit to undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:10,20');

            expect(queryJSON?.limit).toBeUndefined();
        });

        it('uses last limit value when multiple limits specified', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:10 limit:20');

            expect(queryJSON?.limit).toBe(20);
        });

        it('treats empty limit as keyword, not limit filter', () => {
            const queryJSON = buildSearchQueryJSON('type:expense limit:');

            expect(queryJSON?.limit).toBeUndefined();
            const keywordFilter = queryJSON?.flatFilters.find((filter) => filter.key === 'keyword');
            expect(keywordFilter?.filters.some((f) => f.value === 'limit:')).toBe(true);
        });

        it('treats negated limit as keyword since limit is non-negatable', () => {
            const queryJSON = buildSearchQueryJSON('type:expense -limit:10');

            expect(queryJSON?.limit).toBeUndefined();
            const keywordFilter = queryJSON?.flatFilters.find((filter) => filter.key === 'keyword');
            expect(keywordFilter?.filters.some((f) => f.value === '-limit:10')).toBe(true);
        });
    });

    describe('contains filter parsing', () => {
        it('treats negated contains as a keyword', () => {
            const queryJSON = buildSearchQueryJSON('type:expense -merchant*:Uber');
            const keywordFilter = queryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.some((filter) => filter.value === '-merchant*:Uber')).toBe(true);
            expect(queryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT)).toBe(false);
        });
    });

    describe('getFilterDisplayValue', () => {
        const mockCardList = {};
        const mockCardFeeds = {};
        const mockPolicies = {};
        const mockReports = {};
        const currentUserAccountID = 12345;

        it('preserves literal prefixes in editable Search syntax', () => {
            // Given an existing template whose name starts with template:
            // When displaying its exported-to value
            // Then leave the literal name intact
            expect(
                getFilterDisplayValue({
                    filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO,
                    filterValue: 'template:NetSuite',
                    personalDetails: {},
                    reports: {},
                    cardList: {},
                    cardFeeds: {},
                    policies: {},
                    currentUserAccountID,
                    translate: translateLocal,
                    formatPhoneNumber,
                }),
            ).toBe('template:NetSuite');
        });

        it('should return clean phone number without @expensify.sms for SMS login users', () => {
            const personalDetails = {
                '99999': {
                    accountID: 99999,
                    login: '+15551234567@expensify.sms',
                    displayName: '+15551234567@expensify.sms',
                },
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: '99999',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(formatPhoneNumber('+15551234567@expensify.sms'));
            expect(result).not.toContain('@expensify.sms');
        });

        it('should return display name for regular email users', () => {
            const personalDetails = {
                '78901': {
                    accountID: 78901,
                    login: 'janedoe@example.com',
                    displayName: 'Jane Doe',
                },
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: '78901',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('Jane Doe');
        });

        it('should return "Me" for current user account ID', () => {
            const personalDetails = {
                '12345': {
                    accountID: 12345,
                    login: 'currentuser@example.com',
                    displayName: 'Current User',
                },
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: '12345',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(CONST.SEARCH.ME);
        });

        it('should return "me" when filterValue is the literal "me" keyword', () => {
            const personalDetails = {};

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: CONST.SEARCH.ME,
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(CONST.SEARCH.ME);
        });

        it('should return fallback value when personal details not found', () => {
            const personalDetails = {};

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: '88888',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('88888');
        });

        it('should handle SMS login with custom display name', () => {
            const personalDetails = {
                '77777': {
                    accountID: 77777,
                    login: '+15559876543@expensify.sms',
                    displayName: 'Custom Name',
                },
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filterValue: '77777',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('Custom Name');
            expect(result).not.toContain('@expensify.sms');
        });

        it('should work with TO filter key', () => {
            const personalDetails = {
                '66666': {
                    accountID: 66666,
                    login: '+15551112222@expensify.sms',
                    displayName: '+15551112222@expensify.sms',
                },
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
                filterValue: '66666',
                personalDetails,
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(formatPhoneNumber('+15551112222@expensify.sms'));
            expect(result).not.toContain('@expensify.sms');
        });

        it('should work with other user-related filter keys (ASSIGNEE, PAYER, EXPORTER, ATTENDEE)', () => {
            const personalDetails = {
                '55555': {
                    accountID: 55555,
                    login: '+15553334444@expensify.sms',
                    displayName: '+15553334444@expensify.sms',
                },
            };

            const filterKeys = [
                CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.PAYER,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTER,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE,
            ];

            for (const filterKey of filterKeys) {
                const result = getFilterDisplayValue({
                    filterName: filterKey,
                    filterValue: '55555',
                    personalDetails,
                    reports: mockReports,
                    cardList: mockCardList,
                    cardFeeds: mockCardFeeds,
                    policies: mockPolicies,
                    currentUserAccountID,
                    translate: translateLocal,
                    formatPhoneNumber,
                });

                expect(result).toBe(formatPhoneNumber('+15553334444@expensify.sms'));
                expect(result).not.toContain('@expensify.sms');
            }
        });
    });

    describe('buildSearchQueryString', () => {
        test.each([
            {query: 'type:expense R00321AGdhZN', expected: 'reportID:R00321AGdhZN'},
            {query: 'type:expense keyword:R00321AGdhZN', expected: 'keyword:R00321AGdhZN'},
            {query: 'type:expense "R00321AGdhZN"', expected: 'keyword:R00321AGdhZN'},
            {query: 'type:expense lunch R00321AGdhZN', expected: 'lunch keyword:R00321AGdhZN'},
            {query: 'type:expense-report R00321AGdhZN', expected: 'R00321AGdhZN'},
        ])('keeps the meaning of the short report reference in $query after saving and reopening', ({query, expected}) => {
            // Given a search with a short report reference, which the parser reads as a report filter when it is the only bare text
            const queryJSON = buildSearchQueryJSON(query);

            // When the search is written back to a query string and parsed again, as saving and reopening it does
            const result = buildSearchQueryString(queryJSON);
            const reopenedQueryJSON = buildSearchQueryJSON(result);

            // Then a reference searched as text keeps its keyword: prefix, so reopening it doesn't turn it into a report filter
            expect(result).toContain(expected);
            expect(reopenedQueryJSON?.filters).toEqual(queryJSON?.filters);
        });

        test('includes view when explicitly set in rawFilterList', () => {
            const queryJSON = buildSearchQueryJSON('type:expense view:line', 'type:expense view:line');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:line');
        });

        test('keeps a column named with a comma as one value when rebuilding the query', () => {
            // Given a report search showing and sorted by a report field whose name has a comma, quoted the way the column picker saves it
            const queryJSON = buildSearchQueryJSON('type:expense-report columns:"reportField-cost,-center",total sortBy:"reportField-cost,-center"');

            // When the query is rebuilt, as sorting does, and parsed again
            const rebuiltQueryJSON = buildSearchQueryJSON(buildSearchQueryString(queryJSON));

            // Then the comma stays inside the column and sort values instead of splitting them into two
            expect(rebuiltQueryJSON?.columns).toEqual(['reportField-cost,-center', 'total']);
            expect(rebuiltQueryJSON?.sortBy).toBe('reportField-cost,-center');
        });

        test('includes view when differs from default even without rawFilterList', () => {
            const queryJSON = buildSearchQueryJSON('type:expense view:pie');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:pie');
        });

        test('includes view when set to bar', () => {
            const queryJSON = buildSearchQueryJSON('type:expense view:bar');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:bar');
        });

        test('skips view when not explicitly set and matches default', () => {
            const queryJSON = buildSearchQueryJSON('type:expense');

            const result = buildSearchQueryString(queryJSON);

            expect(result).not.toContain('view:table');
        });

        test('includes view when explicitly set to table in rawFilterList', () => {
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:category view:table', 'type:expense groupBy:category view:table');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:table');
        });

        test('round-trips the Spend footer selections, normalizing the user-friendly spellings', () => {
            const queryJSON = buildSearchQueryJSON('type:expense footer-count:reports footer-total:non-billable footer-currency:EUR');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('footerCount:reports');
            expect(result).toContain('footerTotal:non-billable');
            expect(result).toContain('footerCurrency:EUR');
            expect(buildSearchQueryJSON(result)?.hash).toEqual(queryJSON?.hash);
        });

        test('omits the Spend footer selections a query does not carry', () => {
            const queryJSON = buildSearchQueryJSON('type:expense');

            const result = buildSearchQueryString(queryJSON);

            expect(result).not.toContain('footerCount:');
            expect(result).not.toContain('footerTotal:');
            expect(result).not.toContain('footerCurrency:');
        });

        test('preserves view along with other filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense view:line category:travel');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:line');
            expect(result).toContain('category:travel');
        });

        test('handles view with rawFilterList containing other filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense view:pie merchant:Amazon', 'type:expense view:pie merchant:Amazon');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('view:pie');
            expect(result).toContain('merchant*:Amazon');
        });

        test('serializes the compare root key', () => {
            // Given a query JSON carrying a compare mode
            const queryJSON = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);

            const result = buildSearchQueryString(queryJSON);

            // Then compare round-trips into the query string
            expect(result).toContain(`compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);
        });

        test('serializes compare alongside other filters', () => {
            // Given a query JSON with compare and a regular filter
            const queryJSON = buildSearchQueryJSON(`type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE} category:travel`);

            const result = buildSearchQueryString(queryJSON);

            // Then both the compare key and the filter are serialized
            expect(result).toContain(`compare:${CONST.SEARCH.COMPARE.AVERAGE}`);
            expect(result).toContain('category:travel');
        });

        test('omits compare when not present in the query', () => {
            // Given a query JSON with no compare mode
            const queryJSON = buildSearchQueryJSON('type:expense');

            const result = buildSearchQueryString(queryJSON);

            // Then no compare key is emitted
            expect(result).not.toContain('compare:');
        });

        test('wraps keyword values in quotes so they are not re-interpreted as filter syntax', () => {
            // A quoted keyword that looks like the `type` filter should round-trip back as a quoted keyword
            const queryJSON = buildSearchQueryJSON('type:expense "type:expense"');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('"type:expense"');
        });

        test('does not quote plain keywords that cannot be confused with filter syntax', () => {
            const queryJSON = buildSearchQueryJSON('type:expense foo bar');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('foo bar');
        });

        test('keyword escaping round-trips through the parser preserving the keyword value', () => {
            const queryJSON = buildSearchQueryJSON('type:expense "status:done"');
            const result = buildSearchQueryString(queryJSON);

            // Re-parsing the built string must keep "status:done" as a keyword, not a status filter
            const newQueryJSON = buildSearchQueryJSON(result);
            const keywordFilter = newQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            expect(keywordFilter?.filters.at(0)?.value).toBe('status:done');
            expect(getFilterFromQuery(newQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS).value).toBe(undefined);
        });

        test.each([
            ['a straight quote', 'A"B'],
            ['a straight quote after an astral character', '😀"B'],
            ['a curly quote', 'A“B'],
            ['a backslash', 'A\\B'],
        ])('round-trips a bare keyword containing %s', (_label, keyword) => {
            const result = buildSearchQueryString(buildSearchQueryJSON(`type:expense ${keyword}`));

            const keywordFilter = buildSearchQueryJSON(result)?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            expect(keywordFilter?.filters.at(0)?.value).toBe(keyword);
        });

        test('uses the explicit exact operator for exact merchant filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant=Amazon');

            const result = buildSearchQueryString(queryJSON);

            expect(result).toContain('merchant=Amazon');
            expect(result).not.toContain('"Amazon"');
        });
    });

    describe('buildFilterValuesString', () => {
        test('joins keyword values with spaces using a leading space', () => {
            const queryFilters: QueryFilter[] = [
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'hello'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'world'},
            ];

            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD, queryFilters);

            expect(result.trim()).toBe('hello world');
        });

        test('joins equal-to values for non-keyword filters with commas', () => {
            const queryFilters: QueryFilter[] = [
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'a'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'b'},
            ];

            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, queryFilters);

            expect(result.trim()).toBe('category:a,b');
        });

        test('renders not-equal-to values with a negated key prefix', () => {
            const queryFilters: QueryFilter[] = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'travel'}];

            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, queryFilters);

            expect(result.trim()).toBe('-category:travel');
        });

        test('expands a range operator into inclusive boundary expressions', () => {
            const queryFilters: QueryFilter[] = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.RANGE, value: '2025-03-01,2025-03-10'}];

            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, queryFilters);

            expect(result.trim()).toBe('date>=2025-03-01 date<=2025-03-10');
        });

        test('renders comparison operators using their operator character', () => {
            const queryFilters: QueryFilter[] = [
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, value: '100'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN, value: '500'},
            ];

            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, queryFilters);

            expect(result.trim()).toBe('amount>100 amount<500');
        });

        test('returns an empty string when there are no filters', () => {
            const result = buildFilterValuesString(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, []);

            expect(result).toBe('');
        });
    });

    describe('getQueryWithPreservedSort', () => {
        test.each([
            ['amount ascending', 'sortBy:amount sortOrder:asc', 'type:expense from:123 merchant:Coffee', 'amount', 'asc'],
            ['amount descending', 'sortBy:amount sortOrder:desc', 'type:expense from:123 merchant:Coffee', 'amount', 'desc'],
            ['unsupported grouping ascending', 'sortBy:amount sortOrder:asc', 'type:expense from:123 group-by:reports', 'amount', 'asc'],
            ['unsupported grouping descending', 'sortBy:amount sortOrder:desc', 'type:expense from:123 group-by:reports', 'amount', 'desc'],
            ['default sorting', 'sortBy:date sortOrder:desc', 'type:expense from:123 merchant:Coffee', 'date', 'desc'],
            ['explicit sort column', 'sortBy:amount sortOrder:asc', 'type:expense from:123 sort-by:date', 'date', 'desc'],
            ['explicit sort direction', 'sortBy:amount sortOrder:desc', 'type:expense from:123 sort-order:asc', 'date', 'asc'],
            ['both explicit sort fields', 'sortBy:amount sortOrder:desc', 'type:expense from:123 sort-by:date sort-order:asc', 'date', 'asc'],
            ['changed search type', 'sortBy:amount sortOrder:asc', 'type:expense-report from:123', 'date', 'desc'],
            ['added grouping', 'sortBy:amount sortOrder:desc', 'type:expense from:123 group-by:category', 'groupCategory', 'asc'],
            ['removed grouping', 'groupBy:category sortBy:groupCategory sortOrder:asc', 'type:expense from:123', 'date', 'desc'],
            ['changed grouping', 'groupBy:category sortBy:groupCategory sortOrder:asc', 'type:expense from:123 group-by:month', 'groupmonth', 'desc'],
            ['line view', 'groupBy:month view:table sortBy:groupmonth sortOrder:desc', 'type:expense from:123 group-by:month view:line', 'groupmonth', 'asc'],
            ['table view', 'groupBy:month view:line sortBy:groupmonth sortOrder:asc', 'type:expense from:123 group-by:month view:table', 'groupmonth', 'desc'],
            ['bar view', 'groupBy:month view:table sortBy:amount sortOrder:asc', 'type:expense from:123 group-by:month view:bar', 'amount', 'asc'],
            ['unchanged grouping', 'groupBy:category sortBy:amount sortOrder:desc', 'type:expense from:123 group-by:category merchant:Coffee', 'amount', 'desc'],
        ])('handles %s when editing a saved query', (_scenario, previousSort, rawQuery, sortBy, sortOrder) => {
            // Given a saved query and edited input whose normalization supplies default sort fields
            const previousQuery = buildSearchQueryJSON(`type:expense from:123 ${previousSort}`);
            const normalizedQuery = getQueryWithUpdatedValues(rawQuery);
            if (!previousQuery || !normalizedQuery) {
                throw new Error('Invalid test query');
            }

            // When the saved sorting is considered after normalizing the edited input
            const result = getQueryWithPreservedSort(normalizedQuery, previousQuery, rawQuery);
            const parsedResult = buildSearchQueryJSON(result);

            // Then sorting follows explicit input and grouping/view rules without losing the From filter
            expect(parsedResult).toMatchObject({sortBy, sortOrder});
            expect(parsedResult?.flatFilters).toEqual(buildSearchQueryJSON(normalizedQuery)?.flatFilters);
            expect(parsedResult?.flatFilters).toEqual(expect.arrayContaining([expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM})]));
        });

        test('leaves the submitted query unchanged when parsing fails', () => {
            // Given a valid saved query and a parser failure for the replacement query
            const previousQuery = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:asc');
            if (!previousQuery) {
                throw new Error('Invalid test query');
            }
            const parser = jest.requireMock<{parse: jest.Mock}>('@libs/SearchParser/searchParser');
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            parser.parse.mockImplementationOnce(() => {
                throw new Error('Unable to parse edited query');
            });

            try {
                // When sort preservation cannot interpret the replacement query
                const query = 'type:expense merchant:unparseable-sort-preservation';
                const result = getQueryWithPreservedSort(query, previousQuery, query);

                // Then it leaves error handling to the caller without replacing the submitted query
                expect(result).toBe(query);
                expect(consoleError).toHaveBeenCalled();
            } finally {
                consoleError.mockRestore();
            }
        });

        test.each(['', '   '])('uses defaults when the input is cleared to %j', (rawQuery) => {
            // Given a saved Amount sort and an empty replacement search
            const previousQuery = buildSearchQueryJSON('type:expense sortBy:amount sortOrder:asc');
            if (!previousQuery) {
                throw new Error('Invalid test query');
            }

            // When the input is cleared instead of editing its filters
            const result = getQueryWithPreservedSort(defaultQuery, previousQuery, rawQuery);

            // Then the fresh search keeps its defaults rather than inheriting saved sorting
            expect(result).toBe(defaultQuery);
        });
    });

    describe('buildFilterQueryWithSortDefaults', () => {
        describe('Merchant predicates', () => {
            function updateQuery(input: string, updates: Partial<SearchAdvancedFiltersForm>) {
                const originalQuery = buildSearchQueryJSON(input);
                if (!originalQuery) {
                    throw new Error('Invalid test query');
                }

                const form = buildFilterFormValuesFromQuery(originalQuery, {}, {}, {}, {}, {}, {});
                const result = buildFilterQueryWithSortDefaults({...form, ...updates}, originalQuery, originalQuery);
                const updatedQuery = buildSearchQueryJSON(result ?? '');
                if (!updatedQuery) {
                    throw new Error('Invalid updated query');
                }

                return {originalQuery, updatedQuery};
            }

            test.each([
                // Mixed operators, both orders
                'merchant="Coffee Shop" merchant*:Coffee',
                'merchant*:Coffee merchant="Coffee Shop"',
                // Mixed operators with lists and quoted commas
                'merchant="Coffee Shop",Uber merchant*:Coffee,Tea',
                'merchant="Coffee, Shop" merchant*:"Coffee, Shop"',
                // Three clauses, and positive mixed with negated
                'merchant=I merchant*:I merchant*:g',
                'merchant=I merchant*:I -merchant:Ig',
                // Same operator repeated
                'merchant*:Coffee merchant*:Shop',
                // Single clause of each kind
                'merchant=I',
                'merchant*:I',
                'merchant=Amazon,Uber',
                // Negated
                '-merchant:Amazon -merchant:Prime',
                '-merchant:"Coffee, Shop",Uber',
            ])('preserves Merchant predicates when changing Currency: %s', (input) => {
                // Given a query with Merchant predicates
                // When only the Currency filter changes
                const {originalQuery, updatedQuery} = updateQuery(input, {currency: ['USD']});

                // Then every Merchant predicate is kept as it was and the Currency filter is added
                expect(updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(originalQuery.flatFilters.filter((filter) => filter.key === 'merchant'));
                expect(updatedQuery.flatFilters).toContainEqual({key: 'currency', filters: [{operator: 'eq', value: 'USD'}]});
            });

            test.each<Partial<SearchAdvancedFiltersForm>>([{description: 'Lunch'}, {dateAfter: '2026-01-01'}, {groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.BAR}])(
                'preserves Merchant predicates when changing other filters: %j',
                (updates) => {
                    const {originalQuery, updatedQuery} = updateQuery('merchant=I merchant*:I', updates);

                    expect(updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(originalQuery.flatFilters);
                },
            );

            test('preserves Merchant predicates through consecutive form updates', () => {
                const firstUpdate = updateQuery('merchant=I merchant*:I', {description: 'Lunch'});
                const secondUpdate = updateQuery(buildSearchQueryString(firstUpdate.updatedQuery), {currency: ['USD']});

                expect(secondUpdate.updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(firstUpdate.originalQuery.flatFilters);
                expect(secondUpdate.updatedQuery.flatFilters).toContainEqual({key: 'description', filters: [{operator: 'eq', value: 'Lunch'}]});
            });

            test.each<{input: string; operator: MerchantMatchType; expectedValue: string | string[]}>([
                {input: 'merchant*:I,Ig', operator: 'eq', expectedValue: ['I', 'Ig']},
                {input: 'merchant=I,Ig', operator: 'contains', expectedValue: ['I', 'Ig']},
                {input: 'merchant:I,Ig', operator: 'eq', expectedValue: ['I', 'Ig']},
                {input: 'merchant*:"I,Ig"', operator: 'eq', expectedValue: 'I,Ig'},
                {input: 'merchant="I,Ig"', operator: 'contains', expectedValue: 'I,Ig'},
                {input: 'merchant*:"Coffee, Shop",Uber', operator: 'eq', expectedValue: ['Coffee, Shop', 'Uber']},
                {input: 'merchant="Coffee, Shop",Uber', operator: 'contains', expectedValue: ['Coffee, Shop', 'Uber']},
            ])('preserves Merchant values when changing only the match type: %j', ({input, operator, expectedValue}) => {
                const {updatedQuery} = updateQuery(input, {merchantOperator: operator});

                expect(updatedQuery.filters).toEqual({operator, left: 'merchant', right: expectedValue});
            });

            test.each<{input: string; operator: MerchantMatchType}>([
                {input: 'merchant=I merchant*:I,Ig', operator: 'eq'},
                {input: 'merchant*:I merchant=I,Ig', operator: 'contains'},
            ])('applies a changed match type to every Merchant predicate: %j', ({input, operator}) => {
                const {updatedQuery} = updateQuery(input, {merchantOperator: operator});

                expect(updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual([
                    {key: 'merchant', filters: [{operator, value: 'I'}]},
                    {
                        key: 'merchant',
                        filters: [
                            {operator, value: 'I'},
                            {operator, value: 'Ig'},
                        ],
                    },
                ]);
            });

            test.each([
                'merchant:Amazon merchant:Prime',
                'merchant=Amazon merchant=Prime',
                'merchant=Amazon merchant*:Prime',
                'merchant:Amazon,Prime',
                'merchant:"Coffee, Shop",Uber merchant:Prime',
            ])('applies negation to every original Merchant value: %s', (input) => {
                const originalQuery = buildSearchQueryJSON(input);
                if (!originalQuery) {
                    throw new Error('Invalid test query');
                }
                const form = buildFilterFormValuesFromQuery(originalQuery, {}, {}, {}, {}, {}, {});
                const {updatedQuery} = updateQuery(input, {
                    merchant: undefined,
                    merchantNot: form.merchantNot ?? form.merchant,
                    merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                });

                expect(updatedQuery.flatFilters).toEqual(
                    originalQuery?.flatFilters.map((filter) => ({
                        ...filter,
                        filters: filter.filters.map((item) => ({...item, operator: 'neq'})),
                    })),
                );
            });

            test.each(['-merchant:Amazon -merchant:Prime', '-merchant:Amazon,Prime', '-merchant:"Coffee, Shop",Uber -merchant:Prime', 'merchant:Amazon -merchant:Prime'])(
                'applies positive matching to every original Merchant value: %s',
                (input) => {
                    const originalQuery = buildSearchQueryJSON(input);
                    if (!originalQuery) {
                        throw new Error('Invalid test query');
                    }
                    const form = buildFilterFormValuesFromQuery(originalQuery, {}, {}, {}, {}, {}, {});
                    const {updatedQuery} = updateQuery(input, {
                        merchant: form.merchantNot,
                        merchantNot: undefined,
                        merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    });

                    expect(updatedQuery.flatFilters).toEqual(
                        originalQuery?.flatFilters.map((filter) => ({
                            ...filter,
                            filters: filter.filters.map((item) => ({...item, operator: 'eq'})),
                        })),
                    );
                },
            );

            test.each(['merchant:Amazon merchant:Prime', '-merchant:Amazon -merchant:Prime', 'merchant=Amazon -merchant:Prime'])(
                'removes every Merchant predicate without changing other filters: %s',
                (input) => {
                    const {updatedQuery} = updateQuery(`type:expense description:Lunch ${input}`, {merchant: undefined, merchantNot: undefined});

                    expect(updatedQuery.type).toBe('expense');
                    expect(updatedQuery.flatFilters).toEqual([{key: 'description', filters: [{operator: 'eq', value: 'Lunch'}]}]);
                },
            );

            test('preserves both Merchant values through negation and match type round trips', () => {
                const negative = updateQuery('merchant:Amazon merchant:Prime', {merchant: undefined, merchantNot: 'Prime', merchantOperator: 'eq'});
                const positive = updateQuery(buildSearchQueryString(negative.updatedQuery), {merchant: 'Prime', merchantNot: undefined, merchantOperator: 'eq'});
                const contains = updateQuery(buildSearchQueryString(positive.updatedQuery), {merchantOperator: 'contains'});

                expect(contains.updatedQuery.filters).toEqual(negative.originalQuery.filters);
            });

            test('keeps a Merchant list through successive match type and Currency changes without mutating the original query', () => {
                const {originalQuery, updatedQuery} = updateQuery('merchant*:I,Ig', {merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO});
                const currencyUpdate = updateQuery(buildSearchQueryString(updatedQuery), {currency: ['USD']});

                expect(originalQuery.filters).toEqual({operator: 'contains', left: 'merchant', right: ['I', 'Ig']});
                expect(currencyUpdate.updatedQuery.flatFilters).toContainEqual({
                    key: 'merchant',
                    filters: [
                        {operator: 'eq', value: 'I'},
                        {operator: 'eq', value: 'Ig'},
                    ],
                });
                expect(currencyUpdate.updatedQuery.flatFilters).toContainEqual({key: 'currency', filters: [{operator: 'eq', value: 'USD'}]});
            });

            test.each<{updates: Partial<SearchAdvancedFiltersForm>; expected: string}>([
                {updates: {merchant: 'Tea'}, expected: 'merchant*:Tea'},
                {updates: {merchant: 'I,Ig', merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO}, expected: 'merchant="I,Ig"'},
                {updates: {merchant: undefined}, expected: ''},
            ])('replaces or removes a Merchant list on an explicit change: %j', ({updates, expected}) => {
                const {updatedQuery} = updateQuery('merchant*:Amazon,Uber', updates);

                expect(updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(buildSearchQueryJSON(expected)?.flatFilters);
            });

            test.each<{updates: Partial<SearchAdvancedFiltersForm>; expected: string}>([
                {updates: {merchant: 'Tea'}, expected: 'merchant*:Tea'},
                {updates: {merchantOperator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO}, expected: 'merchant=I'},
                {updates: {merchant: undefined}, expected: ''},
                {updates: {merchant: undefined, merchantNot: 'I'}, expected: '-merchant:I'},
                {updates: {type: CONST.SEARCH.DATA_TYPES.CHAT}, expected: ''},
            ])('replaces or removes Merchant predicates on an explicit change: %j', ({updates, expected}) => {
                const {updatedQuery} = updateQuery('merchant=I merchant*:I', updates);

                expect(updatedQuery.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(buildSearchQueryJSON(expected)?.flatFilters);
            });

            test('clears all Merchant predicates when resetting advanced filters', () => {
                const queryJSON = buildSearchQueryJSON('merchant=I merchant*:I');
                if (!queryJSON) {
                    throw new Error('Invalid test query');
                }

                const updatedQuery = buildSearchQueryJSON(buildQueryStringWithResetFilters(queryJSON, undefined));

                expect(updatedQuery?.flatFilters).toEqual([]);
            });
        });

        test.each<{
            input: string;
            groupBy?: SearchAdvancedFiltersForm['groupBy'];
            view?: SearchAdvancedFiltersForm['view'];
            sortBy: string;
            sortOrder: string;
        }>([
            {input: 'sortBy:date sortOrder:asc', groupBy: 'day', sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY, sortOrder: 'asc'},
            {input: 'sortBy:date sortOrder:desc', groupBy: 'category', sortBy: 'groupCategory', sortOrder: 'asc'},
            {input: 'sortBy:merchant sortOrder:asc', groupBy: 'day', sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY, sortOrder: 'asc'},
            {input: 'sortBy:amount sortOrder:asc', groupBy: 'day', sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY, sortOrder: 'asc'},
            {input: 'groupBy:day sortOrder:asc', groupBy: 'month', sortBy: 'groupmonth', sortOrder: 'asc'},
            {input: 'groupBy:category sortOrder:desc', groupBy: 'day', sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY, sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:groupTotal sortOrder:desc', groupBy: 'day', sortBy: 'groupTotal', sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:groupExpenses sortOrder:asc', groupBy: 'day', sortBy: 'groupExpenses', sortOrder: 'asc'},
            {input: 'groupBy:merchant sortBy:groupTotal sortOrder:asc', groupBy: 'day', sortBy: 'groupTotal', sortOrder: 'asc'},
            {input: 'groupBy:day view:bar sortOrder:asc', groupBy: 'month', view: 'table', sortBy: 'groupmonth', sortOrder: 'desc'},
            {input: 'groupBy:day view:bar sortOrder:desc', groupBy: 'month', view: 'bar', sortBy: 'groupmonth', sortOrder: 'desc'},
            {input: 'groupBy:day sortOrder:asc', sortBy: 'date', sortOrder: 'asc'},
            {input: 'groupBy:category sortBy:groupTotal sortOrder:asc', sortBy: 'date', sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:amount sortOrder:desc', sortBy: 'amount', sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:glcode sortOrder:desc', sortBy: 'glcode', sortOrder: 'desc'},
            {input: 'groupBy:card sortBy:groupFeed sortOrder:desc', groupBy: 'day', sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY, sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:groupTotal sortOrder:desc', groupBy: 'paid-by', sortBy: 'date', sortOrder: 'desc'},
            {input: 'groupBy:category sortBy:groupExpenses sortOrder:desc', groupBy: 'workflow-stage', sortBy: 'date', sortOrder: 'desc'},
        ])('updates grouping to $groupBy without losing compatible sorting: $input', ({input, groupBy, view = CONST.SEARCH.VIEW.TABLE, sortBy, sortOrder}) => {
            // Given sorting that may differ from the old grouping's defaults
            const originalQuery = buildSearchQueryJSON(input);
            if (!originalQuery) {
                throw new Error('Invalid test query');
            }
            const form = buildFilterFormValuesFromQuery(originalQuery, {}, {}, {}, {}, {}, {});

            // When the grouping changes, possibly together with the view
            const result = buildFilterQueryWithSortDefaults({...form, groupBy, view}, originalQuery, originalQuery);
            const queryJSON = buildSearchQueryJSON(result ?? '');

            // Then compatible columns and non-default directions survive, while other values use the new defaults
            expect(queryJSON).toMatchObject({sortBy, sortOrder});
            expect(queryJSON?.groupBy).toBe(groupBy);
        });

        test('groupBy change replaces stale sortBy with new default', () => {
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY},
            );
            const queryJSON = buildSearchQueryJSON(result ?? '');

            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(queryJSON?.sortOrder).toBe('asc');
        });

        test('sortBy is reset to groupBy default on groupBy change even when previously set to a custom value', () => {
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.WEEK, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: 'amount'},
            );
            const queryJSON = buildSearchQueryJSON(result ?? '');

            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK);
        });

        test('non-time groupBy change gets desc sort order', () => {
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN},
            );
            const queryJSON = buildSearchQueryJSON(result ?? '');

            expect(queryJSON?.sortOrder).toBe('desc');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN);
        });

        test('preserves sort when groupBy does not change', () => {
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.CATEGORY, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, sortOrder: 'desc'},
            );

            expect(result).toContain('sortBy:groupCategory');
            expect(result).toContain('sortOrder:desc');
        });

        test('view switches between table and bar/pie preserve sort for non-time groupBy', () => {
            // Bar → Table
            let result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.CATEGORY, view: CONST.SEARCH.VIEW.TABLE},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            expect(result).toContain('sortBy:groupTotal');
            expect(result).toContain('sortOrder:desc');

            // Table → Bar
            result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.CATEGORY, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            expect(result).toContain('sortBy:groupTotal');
            expect(result).toContain('sortOrder:desc');
        });

        test('view switch to line with time-based groupBy resets sort for chronological display', () => {
            // With default sortBy (groupMonth)
            let result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.LINE},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.MONTH},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            let queryJSON = buildSearchQueryJSON(result ?? '');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);

            // With custom sortBy (groupTotal) - should also reset to groupBy default
            result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.LINE},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.MONTH},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            queryJSON = buildSearchQueryJSON(result ?? '');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });

        test('view switch to bar with time-based groupBy preserves sort', () => {
            // Bar charts can display data in any order (e.g., top spending months first)
            // With default sortBy
            let result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.WEEK, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.WEEK},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            expect(result).toContain('sortBy:groupweek');
            expect(result).toContain('sortOrder:desc');

            // With custom sortBy (groupTotal)
            result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.WEEK, view: CONST.SEARCH.VIEW.BAR},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.WEEK},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            expect(result).toContain('sortBy:groupTotal');
            expect(result).toContain('sortOrder:desc');
        });

        test('view switch from bar to line with time-based groupBy resets sort', () => {
            // Switching from bar (any order) to line (needs chronological)
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.LINE},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.MONTH},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            );
            const queryJSON = buildSearchQueryJSON(result ?? '');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });

        test('view switch from bar/pie to table with time-based groupBy resets to table default', () => {
            // Table → Line → Bar → Table flow: table should get its default desc back
            // This ensures sort doesn't get "stuck" on asc after visiting line view
            let result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.MONTH, view: CONST.SEARCH.VIEW.TABLE},
                {view: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.MONTH},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH, sortOrder: CONST.SEARCH.SORT_ORDER.ASC},
            );
            let queryJSON = buildSearchQueryJSON(result ?? '');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);

            // Also test pie → table
            result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.WEEK, view: CONST.SEARCH.VIEW.TABLE},
                {view: CONST.SEARCH.VIEW.PIE, groupBy: CONST.SEARCH.GROUP_BY.WEEK},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK, sortOrder: CONST.SEARCH.SORT_ORDER.ASC},
            );
            queryJSON = buildSearchQueryJSON(result ?? '');
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });

        test('switching to approver from the Display menu derives sort-by:group-approver and sort-order:asc', () => {
            // Given a category grouping whose sort is the category default
            // When the Display menu switches group by to approver
            const result = buildFilterQueryWithSortDefaults(
                {type: 'expense', groupBy: CONST.SEARCH.GROUP_BY.APPROVER, view: CONST.SEARCH.VIEW.TABLE},
                {view: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY},
                {sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, sortOrder: CONST.SEARCH.SORT_ORDER.ASC},
            );
            const queryJSON = buildSearchQueryJSON(result ?? '');

            // Then the parser re-derives the approver defaults from GROUP_BY_DEFAULT_SORT and GROUP_BY_DEFAULT_SORT_ORDER
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });
    });

    describe('group-by:approver parser round trip', () => {
        test('round-trips group-by:approver and a customized group column list', () => {
            // Given a query that groups by approver and customizes the group columns
            const query = `type:expense group-by:${CONST.SEARCH.GROUP_BY.APPROVER} columns:group-approver,group-expenses,group-total`;

            // When it is parsed and then rebuilt into a query string and parsed again
            const parsed = buildSearchQueryJSON(query);
            const rebuilt = buildSearchQueryString(parsed);
            const roundTripped = buildSearchQueryJSON(rebuilt);

            // Then the group by and customized columns survive the round trip
            expect(roundTripped?.groupBy).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
            expect(roundTripped?.columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]);
        });
    });

    describe('group-by:violation parser round trip', () => {
        test('round-trips group-by:violation and its default sort by translated label', () => {
            // Given a query that groups by violation and customizes the group columns
            const query = `type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} columns:group-violation,group-expenses,group-total`;

            // When it is parsed and then rebuilt into a query string and parsed again
            const parsed = buildSearchQueryJSON(query);
            const rebuilt = buildSearchQueryString(parsed);
            const roundTripped = buildSearchQueryJSON(rebuilt);

            // Then the grouping, its columns and the ascending sort by violation survive the round trip
            expect(roundTripped?.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
            expect(roundTripped?.columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]);
            expect(roundTripped?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION);
            expect(roundTripped?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });
    });

    describe('export-failed column parser round trip', () => {
        test('reads the user-friendly export-failed column as the Export failed column, and keeps it through a round trip', () => {
            // Given a report query that shows the Export failed column by its user-friendly name and sorts by it
            const query = `type:expense-report columns:date,export-failed sort-by:${CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED}`;

            // When it is parsed and then rebuilt into a query string and parsed again
            const parsed = buildSearchQueryJSON(query);
            const roundTripped = buildSearchQueryJSON(buildSearchQueryString(parsed));

            // Then both parses send the column key that the backend reads, and keep the sort on it
            expect(parsed?.columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED]);
            expect(roundTripped?.columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED]);
            expect(roundTripped?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED);
        });
    });

    describe('shouldResetSort', () => {
        test('returns true when groupBy changes', () => {
            expect(shouldResetSort({newGroupBy: 'week', oldGroupBy: 'month'})).toBe(true);
        });

        test('returns false when groupBy stays the same', () => {
            expect(shouldResetSort({newGroupBy: 'category', oldGroupBy: 'category'})).toBe(false);
        });

        test('returns false when both groupBys are undefined', () => {
            expect(shouldResetSort({newGroupBy: undefined, oldGroupBy: undefined})).toBe(false);
        });

        test('returns true when groupBy is added', () => {
            expect(shouldResetSort({newGroupBy: 'week', oldGroupBy: undefined})).toBe(true);
        });

        test('returns true when groupBy is removed', () => {
            expect(shouldResetSort({newGroupBy: undefined, oldGroupBy: 'month'})).toBe(true);
        });
    });

    describe('shouldResetSortForViewChange', () => {
        test('returns true for line view transitions with time-based groupBy', () => {
            // Line charts need chronological order - reset when entering or leaving line view
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.DAY})).toBe(true);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.MONTH})).toBe(true);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.WEEK})).toBe(true);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.TABLE, oldView: CONST.SEARCH.VIEW.LINE, groupBy: CONST.SEARCH.GROUP_BY.WEEK})).toBe(true);
        });

        test('returns false when switching TO bar/pie with time-based groupBy', () => {
            // Bar and pie charts can display data in any order - preserve sort when entering
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.BAR, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.WEEK})).toBe(false);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.PIE, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.YEAR})).toBe(false);
        });

        test('returns true when switching FROM bar/pie TO table with time-based groupBy', () => {
            // Table needs its default desc sort - reset when entering from bar/pie
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.TABLE, oldView: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.MONTH})).toBe(true);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.TABLE, oldView: CONST.SEARCH.VIEW.PIE, groupBy: CONST.SEARCH.GROUP_BY.YEAR})).toBe(true);
        });

        test('returns false when view does not change', () => {
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.BAR, oldView: CONST.SEARCH.VIEW.BAR, groupBy: CONST.SEARCH.GROUP_BY.MONTH})).toBe(false);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.LINE, groupBy: CONST.SEARCH.GROUP_BY.MONTH})).toBe(false);
        });

        test('returns false for non-time groupBy even when switching to line view', () => {
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: CONST.SEARCH.GROUP_BY.MERCHANT})).toBe(false);
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.TABLE, oldView: CONST.SEARCH.VIEW.LINE, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY})).toBe(false);
        });

        test('returns false when groupBy is undefined', () => {
            expect(shouldResetSortForViewChange({newView: CONST.SEARCH.VIEW.LINE, oldView: CONST.SEARCH.VIEW.TABLE, groupBy: undefined})).toBe(false);
        });
    });

    describe('buildSearchQueryJSON cache', () => {
        test('mutating a spread copy does not affect the cached frozen object or later calls', () => {
            const query = `type:expense groupBy:category view:bar date:last-month merchant:test${Date.now()}`;

            const parsed = buildSearchQueryJSON(query);
            expect(parsed).toBeDefined();
            expect(Object.isFrozen(parsed)).toBe(true);

            const mutableCopy = {...parsed};
            mutableCopy.groupBy = undefined;
            mutableCopy.view = CONST.SEARCH.VIEW.TABLE;

            expect(buildSearchQueryJSON(query)?.groupBy).toBe('category');
            expect(buildSearchQueryJSON(query)?.view).toBe('bar');
            expect(mutableCopy.groupBy).toBeUndefined();
        });

        test('returns the same reference on repeated calls with the same query', () => {
            const query = 'type:expense status:outstanding';

            const first = buildSearchQueryJSON(query);
            const second = buildSearchQueryJSON(query);

            expect(first).toEqual(second);
            expect(first).toBe(second);
            expect(Object.isFrozen(first)).toBe(true);
        });

        test('returns independent results for the same query with different rawQuery values', () => {
            const query = 'type:expense';
            const rawQueryA = 'type:expense status:drafts';
            const rawQueryB = 'type:expense status:paid';

            const resultA = buildSearchQueryJSON(query, rawQueryA);
            const resultB = buildSearchQueryJSON(query, rawQueryB);

            expect(resultA?.rawFilterList).not.toEqual(resultB?.rawFilterList);
        });

        test('does not cache a failed parse result so subsequent calls retry the parser', () => {
            // Force the parser to throw on the first call only, then succeed on the second.
            // Verifies that a failed parse is not stored in the cache.
            const searchParserModule: {parse: jest.Mock} = jest.requireMock('@libs/SearchParser/searchParser');
            const originalImpl = jest.requireActual<{parse: (...args: unknown[]) => unknown}>('@libs/SearchParser/searchParser').parse;

            const query = `type:expense merchant:cache-err-test${Date.now()}`;
            let callCount = 0;
            searchParserModule.parse.mockImplementation((...args: unknown[]) => {
                callCount++;
                if (callCount === 1) {
                    throw new Error('Simulated parser failure');
                }
                return originalImpl(...args);
            });

            const firstResult = buildSearchQueryJSON(query);
            const secondResult = buildSearchQueryJSON(query);

            expect(firstResult).toBeUndefined();
            expect(secondResult?.type).toBe('expense');

            searchParserModule.parse.mockImplementation(originalImpl);
        });

        test('evicts the oldest entry when the cache exceeds max size', () => {
            // Insert 51 entries (max is 50) to trigger eviction, then verify
            // the evicted entry can still be re-parsed correctly.
            const uniquePrefix = `type:expense merchant:evict${Date.now()}x`;
            for (let i = 0; i < 51; i++) {
                buildSearchQueryJSON(`${uniquePrefix}${i}`);
            }

            const afterEviction = buildSearchQueryJSON(`${uniquePrefix}0`);

            expect(afterEviction).toBeDefined();
            expect(afterEviction?.type).toBe('expense');
        });
    });

    describe('getFilterDisplayValue', () => {
        const mockCardList = {};
        const mockCardFeeds = {};
        const mockPolicies = {};
        const currentUserAccountID = 12345;

        it('should resolve report name for "in" filter with a report', () => {
            const reportID = '999';
            const mockReports: OnyxCollection<OnyxTypes.Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {
                    reportID,
                    reportName: 'Concierge Chat',
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
                } as OnyxTypes.Report,
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN,
                filterValue: reportID,
                personalDetails: {},
                reports: mockReports,
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            // The result depends on getReportName internal logic, but
            // what matters is that reportAttributes is passed through
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
        });

        it('should return filterValue when report is not found for "in" filter', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN,
                filterValue: 'nonexistent-report-id',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('nonexistent-report-id');
        });

        it('should handle amount filter correctly regardless of reportAttributes', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
                filterValue: '150000',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('1500');
        });

        it('should handle exported_to filter correctly regardless of reportAttributes', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO,
                filterValue: CONST.REPORT.EXPORT_OPTIONS.REPORT_LEVEL_EXPORT,
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT);
        });

        it('should display the label the backend records for the Canadian multiple tax export template', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO,
                filterValue: CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT,
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(CONST.REPORT.EXPORT_OPTION_LABELS.MULTIPLE_TAX_EXPORT);
        });

        it('should return a custom export template name as-is', () => {
            const customTemplateName = 'Custom Export Layout';
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO,
                filterValue: customTemplateName,
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe(customTemplateName);
        });

        it('should handle policyID filter by looking up policy name', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}abc123`]: createMock<OnyxTypes.Policy>({
                    name: 'My Workspace',
                }),
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                filterValue: 'abc123',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('My Workspace');
        });

        it('should return cleaned tag name for tag filter with escaped colons', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
                filterValue: 'GL\\:travel',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
            });

            expect(result).toBe('GL:travel');
        });

        it('should format bankAccount filter as "<bank> xx<last4>" using bankAccountList', () => {
            const bankAccountList: OnyxTypes.BankAccountList = {
                42: createMock<OnyxTypes.BankAccountList[string]>({
                    accountData: {
                        bankAccountID: 42,
                        accountNumber: '123456789012',
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                }),
            };

            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
                filterValue: '42',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList,
            });

            expect(result).toBe('Chase xx9012');
        });

        it('should return the bankAccountID when no matching bank account is found', () => {
            const result = getFilterDisplayValue({
                filterName: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
                filterValue: '99',
                personalDetails: {},
                reports: {},
                cardList: mockCardList,
                cardFeeds: mockCardFeeds,
                policies: mockPolicies,
                currentUserAccountID,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
            });

            expect(result).toBe('99');
        });
    });

    describe('getDisplayQueryFiltersForKey', () => {
        const emptyPersonalDetails = {};
        const emptyReports: OnyxCollection<OnyxTypes.Report> = {};
        const emptyCardList: OnyxTypes.CardList = {};
        const emptyCardFeeds: OnyxCollection<OnyxTypes.CardFeeds> = {};
        const emptyPolicies: OnyxCollection<OnyxTypes.Policy> = {};
        const emptyTaxRates: Record<string, string[]> = {};
        const currentUserAccountID = 12345;

        it('should resolve all names for each tax rate ID in query order and keep unknown IDs', () => {
            // Given a tax rate ID with multiple names and a query with an unknown ID
            const taxRates: Record<string, string[]> = {
                'PST 5%': ['tax_id_2'],
                'GST 10%': ['tax_id_1'],
                'GST 15%': ['tax_id_1'],
            };

            const operator = CONST.SEARCH.SYNTAX_OPERATORS.AND;
            const queryFilter = [
                {operator, value: 'tax_id_1'},
                {operator, value: 'unknown_tax_id'},
                {operator, value: 'tax_id_2'},
            ];

            // When formatting the tax rate filters for display
            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                taxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            // Then the search title still represents every filter, even when a tax rate ID can no longer be resolved
            expect(result).toEqual([
                {operator, value: 'GST 10%'},
                {operator, value: 'GST 15%'},
                {operator, value: 'unknown_tax_id'},
                {operator, value: 'PST 5%'},
            ]);
        });

        it('should deduplicate tax rate names', () => {
            const taxRates: Record<string, string[]> = {
                'GST 10%': ['tax_id_1', 'tax_id_2'],
            };

            const queryFilter = [
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: 'tax_id_1'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: 'tax_id_2'},
            ];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                taxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe('GST 10%');
        });

        it('should resolve user ID to display name for from filter', () => {
            const personalDetails = {
                '78901': {
                    accountID: 78901,
                    login: 'janedoe@example.com',
                    displayName: 'Jane Doe',
                },
            };

            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: '78901'}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                queryFilter,
                personalDetails,
                emptyReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe('Jane Doe');
        });

        it('should return "Me" for current user ID', () => {
            const personalDetails = {
                '12345': {
                    accountID: 12345,
                    login: 'currentuser@example.com',
                    displayName: 'Current User',
                },
            };

            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: '12345'}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                queryFilter,
                personalDetails,
                emptyReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe(CONST.SEARCH.ME);
        });

        it('should convert amount values from backend to frontend format', () => {
            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: '150000'}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe('1500');
        });

        it('should resolve report name for in filter', () => {
            const reportID = '555';
            const mockReports: OnyxCollection<OnyxTypes.Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {
                    reportID,
                    reportName: 'Test Chat Room',
                } as OnyxTypes.Report,
            };

            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: reportID}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.IN,
                queryFilter,
                emptyPersonalDetails,
                mockReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(typeof result.at(0)?.value).toBe('string');
        });

        it('should resolve a regular Expensify Card feed filter to its label', () => {
            const cardList: OnyxTypes.CardList = {
                '111': createMock<OnyxTypes.Card>({
                    cardID: 111,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    fundID: '12345',
                }),
            };

            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: `12345_${CONST.EXPENSIFY_CARD.BANK}`}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                emptyTaxRates,
                cardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe(CONST.EXPENSIFY_CARD.BANK);
        });

        it('should resolve a Travel Billing feed filter (3-segment key) to the translated label', () => {
            const cardList: OnyxTypes.CardList = {
                '222': createMock<OnyxTypes.Card>({
                    cardID: 222,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    fundID: '12345',
                    nameValuePairs: {feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US},
                }),
            };

            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: `12345_${CONST.EXPENSIFY_CARD.BANK}_${CONST.TRAVEL.PROGRAM_TRAVEL_US}`}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                emptyTaxRates,
                cardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe(translateLocal('search.filters.card.travelBilling'));
        });

        it('should fall back to the raw feed key when a non-Plaid feed is not in the display table', () => {
            const feedKey = '99999_Unknown Bank';
            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: feedKey}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.value).toBe(feedKey);
        });

        it('should drop a Plaid feed filter when the display table has no matching entry', () => {
            const queryFilter = [{operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, value: `99999_${CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID}_unknown`}];

            const result = getDisplayQueryFiltersForKey(
                CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
                queryFilter,
                emptyPersonalDetails,
                emptyReports,
                emptyTaxRates,
                emptyCardList,
                emptyCardFeeds,
                emptyPolicies,
                currentUserAccountID,
                translateLocal,
                formatPhoneNumber,
            );

            expect(result).toHaveLength(0);
        });
    });

    describe('buildUserReadableQueryString', () => {
        const emptyReports: OnyxCollection<OnyxTypes.Report> = {};
        const emptyCardList: OnyxTypes.CardList = {};
        const emptyCardFeeds: OnyxCollection<OnyxTypes.CardFeeds> = {};
        const emptyPolicies: OnyxCollection<OnyxTypes.Policy> = {};
        const emptyTaxRates: Record<string, string[]> = {};
        const currentUserAccountID = 12345;

        test('resolves in-filter queries with report names', () => {
            const reportID = '777';
            const reports: OnyxCollection<OnyxTypes.Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {
                    reportID,
                    reportName: 'Test Room',
                } as OnyxTypes.Report,
            };

            const queryJSON = buildSearchQueryJSON(`type:expense in:${reportID}`);

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain('in:');
            expect(typeof result).toBe('string');
        });

        test('resolves from filter with personal details', () => {
            const personalDetails = {
                '78901': {
                    accountID: 78901,
                    login: 'janedoe@example.com',
                    displayName: 'Jane Doe',
                },
            } as OnyxTypes.PersonalDetailsList;

            const queryJSON = buildSearchQueryJSON('type:expense from:78901');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: personalDetails,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain('from:"Jane Doe"');
        });

        test('shows "Me" for current user in from filter', () => {
            const personalDetails = {
                '12345': {
                    accountID: 12345,
                    login: 'currentuser@example.com',
                    displayName: 'Current User',
                },
            } as OnyxTypes.PersonalDetailsList;

            const queryJSON = buildSearchQueryJSON('type:expense from:12345');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: personalDetails,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: false,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result).toContain(`from:${CONST.SEARCH.ME}`);
        });

        test('adds trailing space when autoCompleteWithSpace is true', () => {
            const queryJSON = buildSearchQueryJSON('type:expense');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const result = buildUserReadableQueryString({
                queryJSON,
                PersonalDetails: undefined,
                reports: emptyReports,
                taxRates: emptyTaxRates,
                cardList: emptyCardList,
                cardFeeds: emptyCardFeeds,
                policies: emptyPolicies,
                currentUserAccountID,
                autoCompleteWithSpace: true,
                translate: translateLocal,
                formatPhoneNumber,
                reportAttributes: undefined,
            });

            expect(result.endsWith(' ')).toBe(true);
        });
    });

    function findNode(node: ASTNode, field: string): ASTNode | null {
        if (typeof node.left === 'string' && node.left === field) {
            return node;
        }
        if (typeof node.left === 'object' && node.left) {
            const found = findNode(node.left, field);
            if (found) {
                return found;
            }
        }
        if (typeof node.right === 'object' && !Array.isArray(node.right) && node.right) {
            const found = findNode(node.right, field);
            if (found) {
                return found;
            }
        }
        return null;
    }

    describe('Spend footer selections and the filters Reset button', () => {
        it('does not count a footer selection as a filter change, so Reset stays hidden', () => {
            const defaultFooterQuery = buildSearchQueryJSON('type:expense');
            const withFooterSelections = buildSearchQueryJSON('type:expense footer-count:reports footer-total:billable footer-currency:EUR');

            if (!defaultFooterQuery || !withFooterSelections) {
                throw new Error('Failed to parse query string');
            }

            expect(hasFiltersChangedFromDefault(withFooterSelections, defaultFooterQuery)).toBe(false);
        });

        it('still counts a real filter as a change', () => {
            const defaultFooterQuery = buildSearchQueryJSON('type:expense');
            const withFilter = buildSearchQueryJSON('type:expense merchant:Amazon footer-total:billable');

            if (!defaultFooterQuery || !withFilter) {
                throw new Error('Failed to parse query string');
            }

            expect(hasFiltersChangedFromDefault(withFilter, defaultFooterQuery)).toBe(true);
        });

        it('keeps the footer selections when the filters are reset', () => {
            const defaultFooterQuery = buildSearchQueryJSON('type:expense');
            const current = buildSearchQueryJSON('type:expense merchant:Amazon footer-count:reports footer-total:billable');

            if (!current || !defaultFooterQuery) {
                throw new Error('Failed to parse query string');
            }

            const reset = buildQueryStringWithResetFilters(current, defaultFooterQuery);

            expect(reset).not.toContain('merchant');
            expect(reset).toContain('footerCount:reports');
            expect(reset).toContain('footerTotal:billable');
        });
    });

    describe('Spend footer selections sent to the backend', () => {
        it('serializes the footer selections inside the filters, which is where the backend reads them', () => {
            const queryJSON = buildSearchQueryJSON('type:expense footer-count:reports footer-total:billable footer-currency:EUR');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            const serialized = serializeQueryJSONForBackend(queryJSON);

            expect(serialized).toContain('"left":"footerTotal","right":"billable"');
            expect(serialized).toContain('"left":"footerCount","right":"reports"');
            expect(serialized).toContain('"left":"footerCurrency","right":"EUR"');
        });
    });

    describe('merchant multi-value query serialization', () => {
        test.each(['merchant*:Amazon,Uber', 'merchant:Amazon,Uber'])('preserves array AST for %s', (input) => {
            const queryJSON = buildSearchQueryJSON(input);
            if (!queryJSON?.filters) {
                throw new Error('Expected merchant filters to be defined');
            }

            const merchantNode = findNode(queryJSON.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
            if (!merchantNode) {
                throw new Error('Expected merchant node to be found in AST');
            }

            expect(merchantNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS);
            expect(merchantNode.right).toEqual(['Amazon', 'Uber']);

            const builtQuery = buildSearchQueryString(queryJSON);
            const updatedQuery = getQueryWithUpdatedValues(input, true);
            if (!updatedQuery) {
                throw new Error('Expected updated query to be defined');
            }

            expect(updatedQuery).toBe(builtQuery);
            expect(buildSearchQueryJSON(builtQuery)?.filters).toEqual(queryJSON.filters);
            expect(buildSearchQueryJSON(updatedQuery)?.filters).toEqual(queryJSON.filters);

            const canonicalQueryJSON = buildSearchQueryJSON(updatedQuery);
            if (!canonicalQueryJSON?.filters) {
                throw new Error('Expected canonical merchant filters to be defined');
            }

            expect(serializeQueryJSONForBackend(canonicalQueryJSON)).toBe(JSON.stringify(canonicalQueryJSON));
            expect(getQueryWithUpdatedValues(updatedQuery, true)).toBe(updatedQuery);
            expect(buildSearchQueryString(buildSearchQueryJSON(updatedQuery))).toBe(updatedQuery);
        });

        test.each([
            ['merchant=Amazon,Uber', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, ['Amazon', 'Uber'], 'merchant=Amazon,Uber'],
            ['-merchant:Amazon,Uber', CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, ['Amazon', 'Uber'], '-merchant:Amazon,Uber'],
            ['merchant*:Amazon', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, 'Amazon', 'merchant*:Amazon'],
            ['merchant*:"Amazon,Uber"', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, 'Amazon,Uber', 'merchant*:"Amazon,Uber"'],
        ])('keeps merchant operator semantics for %s', (input, operator, value, expectedQuery) => {
            const queryJSON = buildSearchQueryJSON(input);
            if (!queryJSON?.filters) {
                throw new Error('Expected merchant filters to be defined');
            }

            const merchantNode = findNode(queryJSON.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
            if (!merchantNode) {
                throw new Error('Expected merchant node to be found in AST');
            }

            expect(merchantNode.operator).toBe(operator);
            expect(merchantNode.right).toEqual(value);
            const rebuiltQueryString = buildSearchQueryString(queryJSON);
            expect(rebuiltQueryString).toContain(expectedQuery);
            expect(buildSearchQueryJSON(rebuiltQueryString)?.filters).toEqual(queryJSON.filters);
        });

        test('preserves separate merchant contains filters when rebuilding', () => {
            const queryJSON = buildSearchQueryJSON('merchant*:Amazon merchant*:Uber');
            if (!queryJSON?.filters) {
                throw new Error('Expected merchant query to be defined');
            }

            expect(queryJSON.filters.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.AND);
            expect(buildSearchQueryJSON(buildSearchQueryString(queryJSON))?.filters).toEqual(queryJSON.filters);
        });

        test('keeps category comma lists on the exact operator', () => {
            const queryJSON = buildSearchQueryJSON('category:Travel,Meals');
            if (!queryJSON?.filters) {
                throw new Error('Expected category filters to be defined');
            }

            const categoryNode = findNode(queryJSON.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
            if (!categoryNode) {
                throw new Error('Expected category node to be found in AST');
            }

            expect(categoryNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
            expect(categoryNode.right).toEqual(['Travel', 'Meals']);
            expect(buildSearchQueryString(queryJSON)).toContain('category:Travel,Meals');
        });
    });

    describe('applyContainsOperatorToTextFields', () => {
        it.each([
            ['merchant=coffee', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO],
            ['merchant:coffee', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
            ['merchant*:coffee', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
        ])('should preserve the parsed merchant operator for %s', (merchantQuery, merchantOperator) => {
            // Given a query with an explicit exact, legacy, or contains merchant filter
            const queryJSON = buildSearchQueryJSON(`type:expense ${merchantQuery}`);
            if (!queryJSON?.filters) {
                throw new Error('Expected filters to be defined');
            }

            // When text field operators are normalized
            const merchantNode = findNode(applyContainsOperatorToTextFields(queryJSON.filters), 'merchant');

            // Then the parsed merchant operator is kept, because the parser already maps legacy `:` to contains
            expect(merchantNode?.operator).toBe(merchantOperator);
            expect(merchantNode?.right).toBe('coffee');
        });

        it('should transform description eq to contains', () => {
            const queryJSON = buildSearchQueryJSON('type:expense description:lunch');
            if (!queryJSON?.filters) {
                throw new Error('Expected filters to be defined');
            }
            const transformed = applyContainsOperatorToTextFields(queryJSON.filters);
            const descriptionNode = findNode(transformed, 'description');
            if (!descriptionNode) {
                throw new Error('Expected description node to be found in AST');
            }
            expect(descriptionNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS);
        });

        it('should not transform non-text fields like category', () => {
            const queryJSON = buildSearchQueryJSON('type:expense category:food');
            if (!queryJSON?.filters) {
                throw new Error('Expected filters to be defined');
            }
            const transformed = applyContainsOperatorToTextFields(queryJSON.filters);
            const categoryNode = findNode(transformed, 'category');
            if (!categoryNode) {
                throw new Error('Expected category node to be found in AST');
            }
            expect(categoryNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
        });

        it('should not transform negated merchant operator', () => {
            const queryJSON = buildSearchQueryJSON('type:expense -merchant:coffee');
            if (!queryJSON?.filters) {
                throw new Error('Expected filters to be defined');
            }
            const transformed = applyContainsOperatorToTextFields(queryJSON.filters);
            const merchantNode = findNode(transformed, 'merchant');
            if (!merchantNode) {
                throw new Error('Expected merchant node to be found in AST');
            }
            expect(merchantNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO);
        });

        it('should preserve legacy merchant contains and category exact in a compound query', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant:coffee category:travel');
            if (!queryJSON?.filters) {
                throw new Error('Expected filters to be defined');
            }
            const transformed = applyContainsOperatorToTextFields(queryJSON.filters);

            const merchantNode = findNode(transformed, 'merchant');
            if (!merchantNode) {
                throw new Error('Expected merchant node to be found in AST');
            }
            expect(merchantNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS);

            const categoryNode = findNode(transformed, 'category');
            if (!categoryNode) {
                throw new Error('Expected category node to be found in AST');
            }
            expect(categoryNode.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
        });
    });

    describe('serializeQueryJSONForBackend', () => {
        it.each([
            ['merchant:coffee', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
            ['merchant*:coffee', CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS],
            ['merchant=coffee', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO],
        ])('should preserve the merchant operator in AST filters for %s', (merchantQuery, merchantOperator) => {
            // Given a query with a legacy, contains, or explicit exact merchant filter
            const queryJSON = buildSearchQueryJSON(`type:expense ${merchantQuery}`);
            if (!queryJSON) {
                throw new Error('Expected queryJSON to be defined');
            }

            // When the query is serialized for the backend
            const result = serializeQueryJSONForBackend(queryJSON);

            // Then the merchant filter is sent unchanged with its parsed operator
            expect(result).toBe(JSON.stringify(queryJSON));
            expect(findNode(queryJSON.filters, 'merchant')?.operator).toBe(merchantOperator);
        });

        it.each([CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS])('should preserve the %s merchant operator in rawFilterList', (operator) => {
            // Given a raw merchant filter with an exact or contains operator
            const rawFilterList = [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, operator, value: 'coffee'}];

            // When the query is serialized for the backend
            const result = serializeQueryJSONForBackend({filters: undefined, rawFilterList});

            // Then the merchant operator is not rewritten
            expect(result).toBe(JSON.stringify({filters: undefined, rawFilterList}));
        });

        it('should apply contains to description in rawFilterList', () => {
            const rawFilterList = [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'coffee'}];
            const normalizedRawFilterList = rawFilterList.map((filter) => ({...filter, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS}));
            expect(serializeQueryJSONForBackend({filters: undefined, rawFilterList})).toBe(JSON.stringify({filters: undefined, rawFilterList: normalizedRawFilterList}));
        });

        it('should keep merchant eq and turn description eq into contains', () => {
            // Given a query with an exact merchant list and a description filter, both parsed as `eq`
            const queryJSON = buildSearchQueryJSON('type:expense merchant=Amazon,"Amazon Marketplace" description:order');
            if (!queryJSON) {
                throw new Error('Expected queryJSON to be defined');
            }

            // When the query is serialized for the backend
            const result = serializeQueryJSONForBackend(queryJSON);

            // Then merchant keeps exact matching, because the parser already tells `merchant=` from `merchant:`,
            // and description still uses partial matching on the backend
            expect(result).toContain('"operator":"eq","left":"merchant","right":["Amazon","Amazon Marketplace"]');
            expect(result).toContain('"operator":"contains","left":"description","right":"order"');
            expect(result).not.toContain('"operator":"contains","left":"merchant"');
        });

        it('should not affect non-text fields in rawFilterList', () => {
            const rawFilterList = [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'food'}];
            expect(serializeQueryJSONForBackend({filters: undefined, rawFilterList})).toBe(JSON.stringify({filters: undefined, rawFilterList}));
        });
    });

    describe('getKeywordQueryWithCurrentSearchContext', () => {
        it('keeps the report filter for typed keywords or an empty box, and replaces it with typed short report references', () => {
            // Given the search box shows only its keywords, and is submitted on top of the current search
            const submitFromSearchBox = (text: string, queryJSON: SearchQueryJSON | undefined) =>
                queryJSON ? buildSearchQueryJSON(getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(text, queryJSON)) ?? '') : undefined;
            const getReportIDValues = (queryJSON: SearchQueryJSON | undefined) =>
                queryJSON?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID).flatMap((filter) => filter.filters.map(({value}) => value));

            // When a reference is typed, then a keyword, then the box is cleared, then another reference is typed
            const referenceQueryJSON = submitFromSearchBox('R00321AGdhZN', buildSearchQueryJSON('type:expense status:outstanding'));
            const keywordQueryJSON = submitFromSearchBox('test', referenceQueryJSON);
            const clearedQueryJSON = submitFromSearchBox('', keywordQueryJSON);
            const replacedQueryJSON = submitFromSearchBox('R00XfZH8CO33', clearedQueryJSON);

            // Then the report filter stays a pill for keywords and an empty box, since a Report ID chosen in Filters looks the same,
            // and other references replace it, since both reports would have to match and two different reports match no expense
            expect(getReportIDValues(referenceQueryJSON)).toEqual(['R00321AGdhZN']);
            expect(getReportIDValues(keywordQueryJSON)).toEqual(['R00321AGdhZN']);
            expect(keywordQueryJSON?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'test'}],
            });
            expect(getReportIDValues(clearedQueryJSON)).toEqual(['R00321AGdhZN']);
            expect(getReportIDValues(replacedQueryJSON)).toEqual(['R00XfZH8CO33']);
            expect(replacedQueryJSON?.flatFilters).toContainEqual(expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS}));
        });

        it('keeps a Report ID chosen in Filters when a keyword is typed into the search box', () => {
            // Given an expense search filtered by a short Report ID chosen in Filters, as copied from the report's details
            const currentQueryJSON = buildSearchQueryJSON('type:expense reportID:R00321AGdhZN');

            // When a keyword is typed into the search box
            const result = currentQueryJSON ? buildSearchQueryJSON(getKeywordQueryWithCurrentSearchContext('test', currentQueryJSON)) : undefined;

            // Then the Report ID filter stays next to the keyword, since the box only replaces it with other typed references
            expect(result?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'R00321AGdhZN'}],
            });
        });

        it('keeps a numeric report filter when short report references are typed into the search box', () => {
            // Given an expense search filtered by a numeric report ID, which typed references never make
            const currentQueryJSON = buildSearchQueryJSON('type:expense reportID:123456');

            // When a short report reference is typed into the search box
            const result = currentQueryJSON ? buildSearchQueryJSON(getKeywordQueryWithCurrentSearchContext('R00321AGdhZN', currentQueryJSON)) : undefined;

            // Then the numeric filter stays, since typed references replace only a report filter of short references
            expect(result?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '123456'}],
            });
        });

        it('keeps a report filter when references are typed next to a word', () => {
            // Given an expense search with a report filter of short references
            const currentQueryJSON = buildSearchQueryJSON('type:expense reportID:R00321AGdhZN');

            // When a reference and a word are typed into the search box, which the parser reads as two keywords
            const result = currentQueryJSON ? buildSearchQueryJSON(getKeywordQueryWithCurrentSearchContext('R00XfZH8CO33 lunch', currentQueryJSON)) : undefined;

            // Then the report filter stays, since the typed text makes no report filter to replace it
            expect(result?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'R00321AGdhZN'}],
            });
        });

        it.each([
            {description: 'a report exclusion', query: 'type:expense R00321AGdhZN R00XfZH8CO33 -reportID:R00XfZH8CO33'},
            {description: 'two report clauses that both have to match', query: 'type:expense report-id:R00321AGdhZN R00XfZH8CO33'},
        ])('keeps $description when short report references are typed into the search box', ({query}) => {
            // Given an expense search with more than one report clause, such as after a bulk action on all matching expenses
            const currentQueryJSON = buildSearchQueryJSON(query);
            const currentReportIDGroups = currentQueryJSON?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID);

            // When a short report reference is typed into the search box
            const result = currentQueryJSON ? buildSearchQueryJSON(getKeywordQueryWithCurrentSearchContext('R00AAAAAAAAA', currentQueryJSON)) : undefined;

            // Then every clause stays, since the box writes one clause and replacing them would change which reports match
            for (const group of currentReportIDGroups ?? []) {
                expect(result?.flatFilters).toContainEqual(group);
            }
        });

        it.each([
            {text: 'R00321AGdhZN', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: ['R00321AGdhZN'], expectedKeywords: []},
            {text: 'R00321AGdhZN R00XfZH8CO33', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: ['R00321AGdhZN', 'R00XfZH8CO33'], expectedKeywords: []},
            {text: 'R00321AGdhZN "team dinner"', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: ['R00321AGdhZN'], expectedKeywords: ['team dinner']},
            {text: 'type:foo R00321AGdhZN', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: ['R00321AGdhZN'], expectedKeywords: ['type:foo']},
            {text: 'R00321AGdhZN lunch', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: [], expectedKeywords: ['R00321AGdhZN', 'lunch']},
            {text: '"R00321AGdhZN"', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedReportIDs: [], expectedKeywords: ['R00321AGdhZN']},
            {text: 'R00321AGdhZN', searchType: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, expectedReportIDs: [], expectedKeywords: ['R00321AGdhZN']},
        ])('parses search box text $text in a $searchType search as it is submitted', ({text, searchType, expectedReportIDs, expectedKeywords}) => {
            // Given text submitted from the search box, which keeps only its keywords once its references become the Report ID filter
            // When it is parsed the way it is submitted
            const result = buildSearchBoxTextQueryJSON(text, searchType);

            // Then bare short references become a report filter, as the parser decides, even next to quoted or escaped words
            const getValues = (key: string) => result?.flatFilters.filter((filter) => filter.key === key).flatMap((filter) => filter.filters.map(({value}) => value.toString())) ?? [];
            expect(getValues(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID)).toEqual(expectedReportIDs);
            expect(getValues(CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD)).toEqual(expectedKeywords);
        });

        it('replaces a report filter with a short report reference typed next to a quoted phrase', () => {
            // Given an expense search with a report filter of short references
            const currentQueryJSON = buildSearchQueryJSON('type:expense reportID:R00321AGdhZN');

            // When another reference is typed next to a quoted phrase, which the parser still reads as a report filter
            const result = currentQueryJSON ? buildSearchQueryJSON(getKeywordQueryWithCurrentSearchContext('R00XfZH8CO33 "team dinner"', currentQueryJSON)) : undefined;

            // Then the new reference replaces the old one, since both reports would have to match and two different reports match no expense
            expect(result?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID)).toEqual([
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'R00XfZH8CO33'}]},
            ]);
        });

        it('searches a short report reference typed into the expense search box as a report filter', () => {
            // Given an expense search and a short report reference typed into the search box
            const currentQueryJSON = buildSearchQueryJSON('type:expense status:outstanding');

            // When the typed text is combined with the current search
            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('R00321AGdhZN', currentQueryJSON) : '';

            // Then the reference becomes a reportID filter, which Auth finds through the report's index instead of reading every expense
            expect(buildSearchQueryJSON(result)?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'R00321AGdhZN'}],
            });
        });

        it('should prepend current search context to keyword-only input', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:outstanding');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('hello', currentQueryJSON) : '';
            expect(result).toContain('hello');
            expect(result).toContain('type:trip');
            expect(result).toContain('status:outstanding');
        });

        it('should keep the current context without keywords when input is empty', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all existing');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('', currentQueryJSON) : '';
            expect(result).toContain('type:trip');
            expect(result).not.toContain('existing');
        });

        it('should strip existing keyword filters from current context before prepending', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense status:all existing');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('new-keyword', currentQueryJSON) : '';
            expect(result).toContain('new-keyword');
            expect(result).not.toContain('existing');
        });

        it('should handle multi-word keyword input', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('hello world', currentQueryJSON) : '';
            expect(result).toContain('hello world');
            expect(result).toContain('type:trip');
        });

        it('should escape input that looks like filter syntax so it is treated as a keyword', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('type:expense', currentQueryJSON) : '';
            // The user typed "type:expense" as free text, so it must be quoted instead of overriding the context type
            expect(result).toContain('"type:expense"');
            expect(result).toContain('type:trip');
        });

        it('should escape input that uses the contains operator so it is treated as a keyword', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('merchant*:Uber', currentQueryJSON) : '';
            expect(result).toContain('"merchant*:Uber"');
            expect(result).toContain('type:trip');
        });

        it('should stop escaping after the unquoted filter value', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('type:expense foo bar', currentQueryJSON) : '';

            expect(result).toContain('"type:expense" foo bar');
            expect(result).not.toContain('"type:expense foo bar"');
        });

        it('should escape syntax with whitespace between the operator and value', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense from:me');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('group-by: reports', currentQueryJSON) : '';

            expect(result).toContain('"group-by: reports"');
        });

        it('should preserve a valid quoted group-by value as syntax', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('group-by: "from"', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');

            expect(resultQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(result).not.toContain('"group-by: \\"from\\""');
        });

        it('should preserve a valid smart-quoted group-by value as syntax', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('group-by: “from”', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');

            expect(resultQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(result).not.toContain('"group-by: \\“from\\”"');
        });

        it('should recognize a valid group-by value with an unclosed quote', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('group-by: "from', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');

            expect(resultQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(result).not.toContain('"group-by: \\"from"');
        });

        it('should preserve a valid group-by value with a trailing comma as syntax', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('group-by: from,', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');

            expect(resultQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(result).not.toContain('"group-by: from,"');
        });

        it('should preserve valid filter syntax with whitespace between the operator and value', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('from: me', currentQueryJSON) : '';
            const updatedResult = getQueryWithUpdatedValues(result);
            const resultQueryJSON = buildSearchQueryJSON(updatedResult ?? '');

            expect(getFilterFromQuery(resultQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM).value).toEqual([CONST.SEARCH.ME]);
            expect(updatedResult).not.toContain('"from: me"');
        });

        it('should preserve terms after consecutive incomplete syntax tokens', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('type: status: foo', currentQueryJSON) : '';

            expect(result).toContain('"type: status:" foo');
        });

        it('should preserve a trailing keyword after consecutive incomplete filter names', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('merchant: description: coffee', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            const displayedKeyword = keywordFilter?.filters.map((filter) => sanitizeSearchValue(filter.value.toString())).join(' ') ?? '';

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(['merchant: description:', 'coffee']);
            expect(displayedKeyword).toBe('"merchant: description:" coffee');
        });

        it('should preserve syntax with a quoted multi-word value as separate keyword terms', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('from:"John Doe"', currentQueryJSON) : '';
            const updatedResult = getQueryWithUpdatedValues(result);
            const resultQueryJSON = buildSearchQueryJSON(updatedResult ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(['from:"John', 'Doe"']);
            expect(getFilterFromQuery(resultQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM).value).toBeUndefined();

            const displayedKeyword = keywordFilter?.filters.map((filter) => sanitizeSearchValue(filter.value.toString())).join(' ') ?? '';
            expect(displayedKeyword).toBe('from:\\"John Doe\\"');

            const resubmittedResult = resultQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, resultQueryJSON)) : undefined;
            const resubmittedQueryJSON = buildSearchQueryJSON(resubmittedResult ?? '');
            const resubmittedKeywordFilter = resubmittedQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(resubmittedKeywordFilter?.filters).toEqual(keywordFilter?.filters);
            expect(getFilterFromQuery(resubmittedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM).value).toBeUndefined();
        });

        it('should preserve a multi-word keyword phrase with mixed straight and smart quote delimiters', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('"coffee shop”', currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(['coffee shop']);
            expect(getKeywordQueryForSearchInput(keywordFilter?.filters.map((filter) => filter.value.toString()) ?? [], CONST.SEARCH.DATA_TYPES.EXPENSE)).toBe('"coffee shop"');
        });

        it.each([
            ['foo"bar baz"', ['foo"bar baz"']],
            ['foo"bar baz"tail', ['foo"bar baz"tail']],
            ['foo:"bar baz" x', ['foo:"bar baz"', 'x']],
            ['foo"bar from:me baz"', ['foo"bar from:me baz"']],
            ['foo:"bar type:expense"', ['foo:"bar type:expense"']],
            ['foo"bar baz', ['foo"bar', 'baz']],
        ])('should preserve quoted keyword text with an embedded opening quote in %s', (keyword, expectedKeywords) => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(keyword, currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(expectedKeywords);

            const displayedKeyword = getKeywordQueryForSearchInput(keywordFilter?.filters.map((filter) => filter.value.toString()) ?? [], CONST.SEARCH.DATA_TYPES.EXPENSE);
            const resubmittedResult = resultQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, resultQueryJSON)) : undefined;
            const resubmittedKeywordFilter = buildSearchQueryJSON(resubmittedResult ?? '')?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            expect(resubmittedKeywordFilter?.filters).toEqual(keywordFilter?.filters);
        });

        it('should preserve malformed quote and backslash keyword text', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');

            const unmatchedQuoteResult = currentQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('foo "bar', currentQueryJSON)) : '';
            const unmatchedQuoteJSON = buildSearchQueryJSON(unmatchedQuoteResult ?? '');
            const unmatchedQuoteKeywordFilter = unmatchedQuoteJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(unmatchedQuoteKeywordFilter?.filters.map((filter) => filter.value)).toEqual(['foo', '"bar']);

            const trailingBackslashResult = currentQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('back\\', currentQueryJSON)) : '';
            const trailingBackslashJSON = buildSearchQueryJSON(trailingBackslashResult ?? '');
            const trailingBackslashKeywordFilter = trailingBackslashJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(trailingBackslashKeywordFilter?.filters.map((filter) => filter.value)).toEqual(['back\\']);
        });

        it.each([
            ['"foo bar', ['"foo', 'bar']],
            ['foo "bar baz', ['foo', '"bar', 'baz']],
        ])('should keep incomplete quoted input %s as separate keywords across submissions', (keyword, expectedKeywords) => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(keyword, currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(expectedKeywords);

            const displayedKeyword = getKeywordQueryForSearchInput(keywordFilter?.filters.map((filter) => filter.value.toString()) ?? [], CONST.SEARCH.DATA_TYPES.EXPENSE);
            if (keyword === '"foo bar') {
                expect(displayedKeyword).toBe(keyword);
            }
            const resubmittedResult = resultQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, resultQueryJSON)) : undefined;
            const resubmittedKeywordFilter = buildSearchQueryJSON(resubmittedResult ?? '')?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            expect(resubmittedKeywordFilter?.filters).toEqual(keywordFilter?.filters);
        });

        it.each([
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE, expectedDisplayedKeyword: '"R00321AGdhZN"'},
            {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, expectedDisplayedKeyword: 'R00321AGdhZN'},
        ])('should keep a short report reference keyword a keyword when a $type search is submitted again from the search box', ({type, expectedDisplayedKeyword}) => {
            // Given a search for a short report reference as text
            const queryJSON = buildSearchQueryJSON(`type:${type} keyword:R00321AGdhZN`);
            if (!queryJSON) {
                throw new Error('Expected queryJSON to be defined');
            }
            const keywordFilter = queryJSON.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            // When the search box shows the keyword and the user submits it again without edits
            const displayedKeyword = getKeywordQueryForSearchInput(keywordFilter?.filters.map((filter) => filter.value.toString()) ?? [], queryJSON.type);
            const resubmittedQueryJSON = buildSearchQueryJSON(getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, queryJSON)) ?? '');

            // Then an expense search shows it in quotes, because the parser reads a bare reference there as a report filter, and it stays a keyword
            expect(displayedKeyword).toBe(expectedDisplayedKeyword);
            expect(resubmittedQueryJSON?.flatFilters).toEqual(queryJSON.flatFilters);
        });

        it('should keep a complete quoted keyword as one phrase', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext('"foo bar"', currentQueryJSON));
            const keywordFilter = buildSearchQueryJSON(result ?? '')?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(['foo bar']);
            expect(getKeywordQueryForSearchInput(keywordFilter?.filters.map((filter) => filter.value.toString()) ?? [], CONST.SEARCH.DATA_TYPES.EXPENSE)).toBe('"foo bar"');
        });

        it('should keep an escaped opening quote when a later quoted keyword could close it', () => {
            expect(getKeywordQueryForSearchInput(['"foo', 'bar,baz'], CONST.SEARCH.DATA_TYPES.EXPENSE)).toBe(String.raw`\"foo "bar,baz"`);
        });

        it('should preserve backslashes in filter-like keyword text across submissions', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const keyword = String.raw`description:C:\Temp`;

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(keyword, currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.at(0)?.value).toBe(keyword);

            const displayedKeyword = keywordFilter?.filters.map((filter) => sanitizeSearchValue(filter.value.toString())).join(' ') ?? '';
            expect(displayedKeyword).toBe(String.raw`description:C:\\Temp`);

            const resubmittedResult = resultQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, resultQueryJSON)) : undefined;
            const resubmittedQueryJSON = buildSearchQueryJSON(resubmittedResult ?? '');
            const resubmittedKeywordFilter = resubmittedQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(resubmittedKeywordFilter?.filters).toEqual(keywordFilter?.filters);
        });

        it('should consume a backslash used to escape a comma in keyword text', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(String.raw`foo\,bar`, currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            const displayedKeyword = keywordFilter?.filters.map((filter) => sanitizeSearchValue(filter.value.toString())).join(' ') ?? '';

            expect(keywordFilter?.filters.at(0)?.value).toBe('foo,bar');
            expect(displayedKeyword).toBe('"foo,bar"');
        });

        it('should keep backslashes around whitespace as separate keywords', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const keyword = String.raw`foo\ \bar`;
            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(keyword, currentQueryJSON));
            const resultQueryJSON = buildSearchQueryJSON(result ?? '');
            const keywordFilter = resultQueryJSON?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual(['foo\\', String.raw`\bar`]);

            const displayedKeyword = keywordFilter?.filters.map((filter) => sanitizeSearchValue(filter.value.toString())).join(' ') ?? '';
            const resubmittedResult = resultQueryJSON ? getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(displayedKeyword, resultQueryJSON)) : undefined;
            const resubmittedKeywordFilter = buildSearchQueryJSON(resubmittedResult ?? '')?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
            expect(resubmittedKeywordFilter?.filters).toEqual(keywordFilter?.filters);
        });

        it('should keep an explicitly quoted backslash-space keyword as one phrase', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:expense');
            if (!currentQueryJSON) {
                throw new Error('Expected currentQueryJSON to be defined');
            }

            const result = getQueryWithUpdatedValues(getKeywordQueryWithCurrentSearchContext(String.raw`"foo\ \bar"`, currentQueryJSON));
            const keywordFilter = buildSearchQueryJSON(result ?? '')?.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);

            expect(keywordFilter?.filters.map((filter) => filter.value)).toEqual([String.raw`foo\ \bar`]);
        });

        it('should escape input that uses a comparison operator with a filter key', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('amount>100 amount=100 amount<100 amount<=100 amount>=100', currentQueryJSON) : '';
            // "amount>100" matches real filter syntax, so it must be quoted to be treated as a keyword
            expect(result).toContain('"amount>100" "amount=100" "amount<100" "amount<=100" "amount>=100"');
        });

        it('should escape input that looks like filter syntax regardless of case', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('TYPE:expense', currentQueryJSON) : '';
            // The filter key is matched case-insensitively, so the original-case input is still quoted
            expect(result).toContain('"TYPE:expense"');
        });

        it('should escape negated input that looks like filter syntax', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('-type:expense', currentQueryJSON) : '';
            // A negated filter like "-type:expense" must also be quoted when typed as free text
            expect(result).toContain('"-type:expense"');
        });

        it('should not escape input that is not a real filter key', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('foo:bar', currentQueryJSON) : '';
            // "foo" is not a filter key, so it is kept as a plain keyword and not quoted
            expect(result).toContain('foo:bar');
            expect(result).not.toContain('"foo:bar"');
        });

        it('should keep an already-quoted phrase as a single token without re-escaping it', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('"type:expense"', currentQueryJSON) : '';
            // The phrase is already quoted, so it must not be wrapped in another set of quotes
            expect(result).toContain('"type:expense"');
            expect(result).not.toContain('""type:expense""');
        });

        it('should not split a quoted multi-word phrase when escaping', () => {
            const currentQueryJSON = buildSearchQueryJSON('type:trip status:all');

            const result = currentQueryJSON ? getKeywordQueryWithCurrentSearchContext('"hello world" type:expense', currentQueryJSON) : '';
            // The quoted phrase stays intact and the filter-like keyword is escaped separately
            expect(result).toContain('"hello world"');
            expect(result).toContain('"type:expense"');
        });
    });

    describe('isNegated', () => {
        it('returns true for negated filter keys (ending with the NOT modifier)', () => {
            expect(isFilterNegated(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT}${CONST.SEARCH.NOT_MODIFIER}`)).toBe(true);
            expect(isFilterNegated(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM}${CONST.SEARCH.NOT_MODIFIER}`)).toBe(true);
            expect(isFilterNegated(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.TO}${CONST.SEARCH.NOT_MODIFIER}`)).toBe(true);
            expect(isFilterNegated(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS}${CONST.SEARCH.NOT_MODIFIER}`)).toBe(true);
            expect(isFilterNegated(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY}${CONST.SEARCH.NOT_MODIFIER}`)).toBe(true);
        });

        it('returns false for base (non-negated) filter keys', () => {
            expect(isFilterNegated(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT)).toBe(false);
            expect(isFilterNegated(CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM)).toBe(false);
            expect(isFilterNegated(CONST.SEARCH.SYNTAX_FILTER_KEYS.TO)).toBe(false);
            expect(isFilterNegated(CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY)).toBe(false);
        });
    });

    describe('getFilterFormValues', () => {
        it('sets the base key and clears the negated key when not negated', () => {
            const result = getFilterFormValues(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, 'coffee', false);

            expect(result).toEqual({
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]: 'coffee',
                [`${CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT}${CONST.SEARCH.NOT_MODIFIER}`]: undefined,
            });
        });

        it('sets the negated key and clears the base key when negated', () => {
            const result = getFilterFormValues(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, 'coffee', true);

            expect(result).toEqual({
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]: undefined,
                [`${CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT}${CONST.SEARCH.NOT_MODIFIER}`]: 'coffee',
            });
        });
    });

    describe('getMerchantFilterFormValues', () => {
        it('keeps the match type when not negated', () => {
            // Given a Merchant filter that is not negated
            // When the form values are built
            const result = getMerchantFilterFormValues('coffee', false, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);

            // Then the match type is kept, because it decides between Contains and Equal to
            expect(result).toEqual({
                [FILTER_KEYS.MERCHANT]: 'coffee',
                [FILTER_KEYS.MERCHANT_NOT]: undefined,
                [FILTER_KEYS.MERCHANT_OPERATOR]: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
            });
        });

        it('clears the match type when negated', () => {
            // Given a negated Merchant filter
            // When the form values are built
            const result = getMerchantFilterFormValues('coffee', true, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);

            // Then the match type is cleared, because a negated Merchant filter always uses the not-equal operator
            expect(result).toEqual({
                [FILTER_KEYS.MERCHANT]: undefined,
                [FILTER_KEYS.MERCHANT_NOT]: 'coffee',
                [FILTER_KEYS.MERCHANT_OPERATOR]: undefined,
            });
        });
    });

    describe('getFilterFromQuery', () => {
        test('returns all comma-separated values for a non-negated filter', () => {
            const queryJSON = buildSearchQueryJSON('type:expense policyID:123,456');

            const result = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

            expect(result.value).toEqual(['123', '456']);
            expect(result.isNegated).toBe(false);
        });

        test('flags a negated filter as negated', () => {
            const queryJSON = buildSearchQueryJSON('type:expense -policyID:123');

            const result = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

            expect(result.value).toEqual(['123']);
            expect(result.isNegated).toBe(true);
        });

        test('reads a filter with a single value', () => {
            const queryJSON = buildSearchQueryJSON('type:expense policyID:123');

            const result = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

            expect(result.value).toEqual(['123']);
            expect(result.isNegated).toBe(false);
        });

        test('returns undefined value when the filter is not present in the query', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Amazon');

            const result = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

            expect(result.value).toBeUndefined();
            expect(result.isNegated).toBe(false);
        });

        test('returns undefined value for an undefined queryJSON', () => {
            const result = getFilterFromQuery(undefined, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

            expect(result.value).toBeUndefined();
            expect(result.isNegated).toBe(false);
        });
    });

    describe('shouldRefetchSearchOnReportActionChange', () => {
        test('returns true when grouped by approver', () => {
            // Given a query grouped by approver, whose groups change when a report is approved
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:${CONST.SEARCH.GROUP_BY.APPROVER}`);

            // When checking whether approval actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because the approver groups come from the server
            expect(shouldRefetch).toBe(true);
        });

        test('returns true when grouped by violation, even without a has filter', () => {
            // Given a typed query grouped by violation with no has value, which Auth answers from both stages
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:${CONST.SEARCH.GROUP_BY.VIOLATION}`);

            // When checking whether workflow actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because submitting or approving a report saves the violations its groups count
            expect(shouldRefetch).toBe(true);
        });

        test('returns true for a positive has:approved-violation filter', () => {
            // Given a query filtered to approved violations, whose matches change when a report is approved
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);

            // When checking whether approval actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because approving the report adds its expenses to the results
            expect(shouldRefetch).toBe(true);
        });

        test('returns true for a negated has:approved-violation filter', () => {
            // Given a query that excludes approved violations
            const queryJSON = buildSearchQueryJSON(`type:expense -has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);

            // When checking whether approval actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because approving a report with violations moves its expenses out of the results
            expect(shouldRefetch).toBe(true);
        });

        test('returns true for a positive has:submitted-violation filter', () => {
            // Given a query filtered to submitted violations, whose matches change when a report is submitted
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            // When checking whether workflow actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because submitting the report adds its expenses to the results
            expect(shouldRefetch).toBe(true);
        });

        test('returns true for a negated has:submitted-violation filter', () => {
            // Given a query that excludes submitted violations
            const queryJSON = buildSearchQueryJSON(`type:expense -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            // When checking whether workflow actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because submitting a report with violations moves its expenses out of the results
            expect(shouldRefetch).toBe(true);
        });

        test('returns false for other groupings and has filters', () => {
            // Given a query whose results don't depend on submission or approval state
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:from has:${CONST.SEARCH.HAS_VALUES.RECEIPT}`);

            // When checking whether workflow actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it shouldn't, so these searches skip walking the report actions
            expect(shouldRefetch).toBe(false);
        });

        test.each(['approver:1', 'anyApproval:this-month', 'submitted:this-month', 'approved:this-month'])('returns true for the %s filter', (filter) => {
            // Given a query filtered by an approver or a workflow date, whose matches change when a report is submitted, approved or forwarded
            const queryJSON = buildSearchQueryJSON(`type:expense ${filter}`);

            // When checking whether workflow actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because those actions change the report's approver and workflow dates without changing a transaction
            expect(shouldRefetch).toBe(true);
        });

        test.each([
            `${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.THIS_MONTH}`,
            `-${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.NEVER}`,
        ])('returns true for the %s filter', (filter) => {
            // Given a query filtered by the export failure date, whose matches change when an export fails, succeeds or is reconciled
            const queryJSON = buildSearchQueryJSON(`type:expense-report ${filter}`);

            // When checking whether report actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because each of those exports adds a report action and changes the report's export failure date
            expect(shouldRefetch).toBe(true);
        });

        test.each([
            `${CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE}:${CONST.SEARCH.APPROVAL_CHANGE.NONE}`,
            `-${CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE}:${CONST.SEARCH.APPROVAL_CHANGE.NONE}`,
        ])('returns true for the %s filter', (filter) => {
            // Given a query filtered by approval change, whose matches change when an approver is added, reassigned or bypassed
            const queryJSON = buildSearchQueryJSON(`type:expense-report ${filter}`);

            // When checking whether report actions should refetch it
            const shouldRefetch = queryJSON && shouldRefetchSearchOnReportActionChange(queryJSON);

            // Then it should, because each of those adds a report action and changes the report's approval changes
            expect(shouldRefetch).toBe(true);
        });
    });

    describe('queryHasViolationFilter', () => {
        test('returns true for a positive has:submitted-violation filter', () => {
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            expect(queryHasViolationFilter(queryJSON)).toBe(true);
        });

        test('returns true for a positive has:approved-violation filter', () => {
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}`);

            expect(queryHasViolationFilter(queryJSON)).toBe(true);
        });

        test('returns false when the has filter is negated', () => {
            const queryJSON = buildSearchQueryJSON(`type:expense -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            expect(queryHasViolationFilter(queryJSON)).toBe(false);
        });

        test('returns false when submitted-violation is negated alongside other positive has filters', () => {
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:from has:${CONST.SEARCH.HAS_VALUES.RECEIPT} -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            expect(queryHasViolationFilter(queryJSON)).toBe(false);
        });

        test('returns true when submitted-violation is positive alongside other has filters', () => {
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:from has:${CONST.SEARCH.HAS_VALUES.RECEIPT} has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            expect(queryHasViolationFilter(queryJSON)).toBe(true);
        });

        test('returns false when the query has no violation has-filter', () => {
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:from');

            expect(queryHasViolationFilter(queryJSON)).toBe(false);
        });

        test('returns false for an undefined queryJSON', () => {
            expect(queryHasViolationFilter(undefined)).toBe(false);
        });
    });

    describe('hasValuesIncludeViolationFilter', () => {
        test('returns true when has includes submitted-violation', () => {
            expect(hasValuesIncludeViolationFilter([CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION])).toBe(true);
        });

        test('returns true when has includes approved-violation', () => {
            expect(hasValuesIncludeViolationFilter([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION])).toBe(true);
        });

        test('returns false when has has no violation values', () => {
            expect(hasValuesIncludeViolationFilter([CONST.SEARCH.HAS_VALUES.RECEIPT])).toBe(false);
        });

        test('returns false for undefined has values', () => {
            expect(hasValuesIncludeViolationFilter(undefined)).toBe(false);
        });
    });

    describe('getPositiveHasFilterValues', () => {
        test('returns the positive has values and leaves out negated ones', () => {
            // Given a query that includes approved violations and receipts but excludes submitted violations
            const queryJSON = buildSearchQueryJSON(
                `type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION} has:${CONST.SEARCH.HAS_VALUES.RECEIPT} -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`,
            );

            // When the has values are read from the query
            const hasValues = getPositiveHasFilterValues(queryJSON);

            // Then only the positive values are returned, so the Violations column never lists a stage the query excludes
            expect(hasValues).toEqual(expect.arrayContaining([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION, CONST.SEARCH.HAS_VALUES.RECEIPT]));
            expect(hasValues).not.toContain(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION);
        });

        test('returns an empty list when the query has no has filter', () => {
            // Given a query without any has filter
            const queryJSON = buildSearchQueryJSON('type:expense');

            // When the has values are read from the query
            const hasValues = getPositiveHasFilterValues(queryJSON);

            // Then nothing is returned, so no violation labels are computed for the rows
            expect(hasValues).toEqual([]);
        });
    });

    describe('getEffectiveSortBy', () => {
        test('falls back to date for a Violations sort without a violation has filter', () => {
            // Given a Violations sort on a query that has no violation data to sort by
            const queryJSON = buildSearchQueryJSON(`type:expense sortBy:${CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS}`);

            // When the client sort column is resolved
            const sortBy = getEffectiveSortBy(queryJSON);

            // Then the rows sort by date, the same order the backend returns for this query
            expect(sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.DATE);
        });

        test('falls back to date when the violation has filter is negated', () => {
            // Given a Violations sort on a query that excludes approved violations instead of including them
            const queryJSON = buildSearchQueryJSON(`type:expense -has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION} sortBy:${CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS}`);

            // When the client sort column is resolved
            const sortBy = getEffectiveSortBy(queryJSON);

            // Then the rows sort by date, because a negated filter doesn't give the rows any violation labels
            expect(sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.DATE);
        });

        test('keeps the Violations sort when the query includes a violation has filter', () => {
            // Given a Violations sort on an expense query that includes approved violations
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION} sortBy:${CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS}`);

            // When the client sort column is resolved
            const sortBy = getEffectiveSortBy(queryJSON);

            // Then the rows sort by their violation labels
            expect(sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('keeps any other sort column as it is', () => {
            // Given a query sorted by merchant without any violation has filter
            const queryJSON = buildSearchQueryJSON(`type:expense sortBy:${CONST.SEARCH.TABLE_COLUMNS.MERCHANT}`);

            // When the client sort column is resolved
            const sortBy = getEffectiveSortBy(queryJSON);

            // Then the fallback only applies to the Violations column
            expect(sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
        });
    });

    describe('getAllPolicyValues', () => {
        const policy1 = createRandomPolicy(1, undefined, 'Workspace 1');
        const policy2 = createRandomPolicy(2, undefined, 'Workspace 2');
        const policy3 = createRandomPolicy(3, undefined, 'Workspace 3');
        const policyData: OnyxCollection<OnyxTypes.Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: policy3,
        };

        test('returns the matching policy values for a non-negated filter', () => {
            const result = getAllPolicyValues({value: ['1', '2'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual([policy1, policy2]);
        });

        test('returns every policy value except the excluded ones for a negated filter', () => {
            const result = getAllPolicyValues({value: ['1'], isNegated: true}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual([policy2, policy3]);
        });

        test('skips ids that do not exist in the policy data', () => {
            const result = getAllPolicyValues({value: ['1', '999'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual([policy1]);
        });

        test('resolves workspace names to policy IDs when filtering policies', () => {
            const result = getAllPolicyValues({value: ['Workspace 1', 'Workspace 2'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual([policy1, policy2]);
        });

        test('resolves negated workspace names to policy IDs when filtering policies', () => {
            const result = getAllPolicyValues({value: ['Workspace 1'], isNegated: true}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual([policy2, policy3]);
        });

        test('resolves workspace names using provided policies collection for other collections', () => {
            const tagList1: OnyxTypes.PolicyTagLists = {
                TagList: {name: 'TagList', required: false, orderWeight: 0, tags: {Tag1: {name: 'Tag1', enabled: true}}},
            };
            const tagList2: OnyxTypes.PolicyTagLists = {
                TagList: {name: 'TagList', required: false, orderWeight: 0, tags: {Tag2: {name: 'Tag2', enabled: true}}},
            };
            const policyTagsData = {
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}1`]: tagList1,
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}2`]: tagList2,
            };
            const result = getAllPolicyValues({value: ['Workspace 1'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY_TAGS, policyTagsData, policyData);

            expect(result).toEqual([tagList1]);
        });

        test('returns every policy value when the filter is undefined', () => {
            expect(getAllPolicyValues(undefined, ONYXKEYS.COLLECTION.POLICY, policyData)).toEqual([policy1, policy2, policy3]);
        });

        test('returns every policy value when the filter has no value', () => {
            expect(getAllPolicyValues({value: undefined, isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData)).toEqual([policy1, policy2, policy3]);
        });

        test('returns an empty array when the policy data is undefined', () => {
            expect(getAllPolicyValues({value: ['1'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, undefined)).toEqual([]);
        });
    });

    describe('getAllPolicyValues category projections', () => {
        test('selects projected names and skips undefined collection members', () => {
            // Given category selectors retain only names and collection members may not have loaded
            const names: OnyxCollection<Record<string, Pick<OnyxTypes.PolicyCategory, 'name'>>> = {
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}1`]: {foodKey: {name: 'Food'}},
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}2`]: {travelKey: {name: 'Travel'}},
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}3`]: undefined,
            };
            // When workspace filters must work without complete category metadata
            const projected = getAllPolicyValues({value: ['1'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY_CATEGORIES, names);
            const negated = getAllPolicyValues({value: ['1'], isNegated: true}, ONYXKEYS.COLLECTION.POLICY_CATEGORIES, names);
            const all = getAllPolicyValues(undefined, ONYXKEYS.COLLECTION.POLICY_CATEGORIES, names);
            // Then filtering must skip unloaded members without reconstructing the selected projections
            expect(projected).toEqual([{foodKey: {name: 'Food'}}]);
            expect(projected.at(0)).toBe(names[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}1`]);
            expect(negated).toEqual([{travelKey: {name: 'Travel'}}]);
            expect(all).toEqual([...projected, ...negated]);
        });
    });

    describe('getAllPolicyValuesMap', () => {
        const policy1 = createRandomPolicy(1, undefined, 'Workspace 1');
        const policy2 = createRandomPolicy(2, undefined, 'Workspace 2');
        const policy3 = createRandomPolicy(3, undefined, 'Workspace 3');
        const policyData: OnyxCollection<OnyxTypes.Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: policy3,
        };

        test('returns a keyed map of the matching policy values for a non-negated filter', () => {
            const result = getAllPolicyValuesMap({value: ['1', '2'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual({
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
            });
        });

        test('returns every policy value except the excluded ones for a negated filter', () => {
            const result = getAllPolicyValuesMap({value: ['1'], isNegated: true}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual({
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
                [`${ONYXKEYS.COLLECTION.POLICY}3`]: policy3,
            });
        });

        test('resolves workspace names to policy IDs when filtering policies', () => {
            const result = getAllPolicyValuesMap({value: ['Workspace 1'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual({
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
            });
        });

        test('resolves negated workspace names to policy IDs when filtering policies', () => {
            const result = getAllPolicyValuesMap({value: ['Workspace 1'], isNegated: true}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual({
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
                [`${ONYXKEYS.COLLECTION.POLICY}3`]: policy3,
            });
        });

        test('skips ids that do not exist in the policy data', () => {
            const result = getAllPolicyValuesMap({value: ['1', '999'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData);

            expect(result).toEqual({
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
            });
        });

        test('returns an empty map when the filter is undefined', () => {
            expect(getAllPolicyValuesMap(undefined, ONYXKEYS.COLLECTION.POLICY, policyData)).toEqual({});
        });

        test('returns an empty map when the filter has no value', () => {
            expect(getAllPolicyValuesMap({value: undefined, isNegated: false}, ONYXKEYS.COLLECTION.POLICY, policyData)).toEqual({});
        });

        test('returns an empty map when the policy data is undefined', () => {
            expect(getAllPolicyValuesMap({value: ['1'], isNegated: false}, ONYXKEYS.COLLECTION.POLICY, undefined)).toEqual({});
        });
    });

    describe('isDefaultExpensesQuery', () => {
        test('returns true for a bare expense query with no filters or groupBy', () => {
            const queryJSON = buildSearchQueryJSON('type:expense');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpensesQuery(queryJSON)).toBe(true);
        });

        test('returns false when the query has filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Amazon');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpensesQuery(queryJSON)).toBe(false);
        });

        test('returns false when the query has a groupBy', () => {
            const queryJSON = buildSearchQueryJSON('type:expense groupBy:category');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpensesQuery(queryJSON)).toBe(false);
        });

        test('returns false for a non-expense type', () => {
            const queryJSON = buildSearchQueryJSON('type:invoice');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpensesQuery(queryJSON)).toBe(false);
        });

        test('returns false for an expense report type', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpensesQuery(queryJSON)).toBe(false);
        });
    });

    describe('isDefaultOwnQuery', () => {
        const ACCOUNT_ID = 18439984;
        const parse = (query: string) => {
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }
            return queryJSON;
        };

        test('returns true for the own query of the given type, ignoring footer filters', () => {
            // Given the My reports and My expenses queries of the current user, one with footer filters
            const myReports = parse(`type:expense-report from:${ACCOUNT_ID}`);
            const myExpenses = parse(`type:expense from:${ACCOUNT_ID} footer-total:billable footer-currency:EUR`);

            // When checking them against their own type
            // Then both are the bare own query
            expect(isDefaultOwnQuery(myReports, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, ACCOUNT_ID)).toBe(true);
            expect(isDefaultOwnQuery(myExpenses, CONST.SEARCH.DATA_TYPES.EXPENSE, ACCOUNT_ID)).toBe(true);
        });

        test.each([
            ['another person in From', `type:expense-report from:${ACCOUNT_ID + 1}`],
            ['several people in From', `type:expense-report from:${ACCOUNT_ID},${ACCOUNT_ID + 1}`],
            ['a negated From', `type:expense-report -from:${ACCOUNT_ID}`],
            ['the own From repeated as negated', `type:expense-report from:${ACCOUNT_ID} -from:${ACCOUNT_ID}`],
            ['a second From with another person', `type:expense-report from:${ACCOUNT_ID} from:${ACCOUNT_ID + 1}`],
            ['a negated From before the own From', `type:expense-report -from:${ACCOUNT_ID + 1} from:${ACCOUNT_ID}`],
            ['no From', 'type:expense-report'],
            ['an extra filter', `type:expense-report from:${ACCOUNT_ID} status:draft`],
            ['a groupBy', `type:expense-report from:${ACCOUNT_ID} groupBy:from`],
            ['another type', `type:expense from:${ACCOUNT_ID}`],
        ])('returns false for a query with %s', (_name, query) => {
            // Given a query that is not exactly the own expense reports search
            // When checking it
            // Then it is not the bare own query, so its empty state stays the generic one
            expect(isDefaultOwnQuery(parse(query), CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, ACCOUNT_ID)).toBe(false);
        });
    });

    describe('isDefaultExpenseReportsQuery', () => {
        test('returns true for a bare expense report query with no filters or groupBy', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpenseReportsQuery(queryJSON)).toBe(true);
        });

        test('returns false when the query has filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report merchant:Amazon');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpenseReportsQuery(queryJSON)).toBe(false);
        });

        test('returns false when the query has a groupBy', () => {
            const queryJSON = buildSearchQueryJSON('type:expense-report groupBy:category');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpenseReportsQuery(queryJSON)).toBe(false);
        });

        test('returns false for a plain expense type', () => {
            const queryJSON = buildSearchQueryJSON('type:expense');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isDefaultExpenseReportsQuery(queryJSON)).toBe(false);
        });
    });

    describe('getConnectedIntegrationNamesForPolicies', () => {
        it('returns empty Set when policies is undefined', () => {
            expect(getConnectedIntegrationNamesForPolicies(undefined, undefined)).toEqual(new Set());
        });

        it('returns empty Set when policies is empty object', () => {
            expect(getConnectedIntegrationNamesForPolicies({}, undefined)).toEqual(new Set());
        });

        it('returns Set with connection name when policy has verified connection', () => {
            const policyWithXero = createMock<OnyxTypes.Policy>({
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                        lastSync: {isConnected: true},
                    },
                }),
            });
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policyWithXero,
            };
            expect(getConnectedIntegrationNamesForPolicies(policies, undefined)).toEqual(new Set([CONST.POLICY.CONNECTIONS.NAME.XERO]));
        });

        it('filters by policyIDs when provided', () => {
            const policy1WithQBO = createMock<OnyxTypes.Policy>({
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {lastSync: {isConnected: true}},
                }),
            });
            const policy2WithXero = createMock<OnyxTypes.Policy>({
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {lastSync: {isConnected: true}},
                }),
            });
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1WithQBO,
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2WithXero,
            };
            expect(getConnectedIntegrationNamesForPolicies(policies, {value: ['1'], isNegated: false})).toEqual(new Set([CONST.POLICY.CONNECTIONS.NAME.QBO]));
        });

        it('returns all connection names when policies have different connections', () => {
            const policy1 = createMock<OnyxTypes.Policy>({
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {lastSync: {isConnected: true}},
                }),
            });

            const policy2 = createMock<OnyxTypes.Policy>({
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {lastSync: {isConnected: true}},
                }),
            });

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: policy1,
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: policy2,
            };
            const result = getConnectedIntegrationNamesForPolicies(policies, undefined);
            expect(result).toContain(CONST.POLICY.CONNECTIONS.NAME.QBO);
            expect(result).toContain(CONST.POLICY.CONNECTIONS.NAME.XERO);
            expect(result.size).toBe(2);
        });
    });

    describe('doesQueryMatchSearchContext', () => {
        it.each([...EXPENSE_REPORT_TODO_SEARCH_KEYS])('keeps %s after removing its other default filters', (searchKey) => {
            // Given a to-do search whose recipient and other default filters can be edited
            const todoDefaultQuery = `type:expense-report action:${searchKey} to:123 reimbursable:yes`;
            const editedQuery = `type:expense-report action:${searchKey} status:approved policyID:456`;

            // When the edited query is validated and restored with its explicit tab
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(editedQuery), buildSearchQueryJSON(todoDefaultQuery), searchKey);

            // Then its action keeps it on the same tab, including when revisiting
            expect(matches).toBe(true);
            expect(getValidLastQuery(editedQuery, todoDefaultQuery, searchKey)).toBe(editedQuery);
        });

        it.each([
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:approve'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:approve to:456'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:approve to:123,456'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:approve -to:123'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:pay to:123'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:123', 'type:bill action:pay'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:123', 'type:bill action:pay payer:456'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:123', 'type:bill action:pay -payer:123'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:123', 'type:bill action:approve payer:123'],
        ])('rejects %s when clearing or changing its action, to:, or payer: value (%s -> %s)', (searchKey, billDefaultQuery, editedQuery) => {
            // Given a bill to-do search whose action or user-scoped filter (to: or payer:) was cleared or changed
            // When the edited query is validated against the bill to-do context
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(editedQuery), buildSearchQueryJSON(billDefaultQuery), searchKey);

            // Then the query no longer belongs to that bill to-do tab, because its badge only counts the current user's bills
            expect(matches).toBe(false);
            expect(getValidLastQuery(editedQuery, billDefaultQuery, searchKey)).toBe(billDefaultQuery);
        });

        it.each([
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:123', 'type:bill action:approve to:123 policyID:456'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:123', 'type:bill action:pay payer:123 policyID:456'],
        ])('keeps %s when extra filters are added without changing action, to:, or payer:', (searchKey, billDefaultQuery, editedQuery) => {
            // Given a bill to-do search with an additional policy filter that keeps the same action and user filter
            // When the edited query is validated against the bill to-do context
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(editedQuery), buildSearchQueryJSON(billDefaultQuery), searchKey);

            // Then the query still belongs to that bill to-do tab
            expect(matches).toBe(true);
            expect(getValidLastQuery(editedQuery, billDefaultQuery, searchKey)).toBe(editedQuery);
        });

        it.each([
            'type:expense-report',
            'type:expense-report action:pay',
            'type:expense-report -action:approve',
            'type:expense-report action:approve,pay',
            'type:expense-report action:approve -action:approve',
            'type:expense-report action:approve action:pay',
            'type:expense-report action>approve',
            'type:expense action:approve',
        ])('rejects an incompatible Approve query: %s', (query) => {
            // Given the default Approve query and an incompatible type or action
            const todoDefaultQuery = 'type:expense-report action:approve to:123';

            // When checking and restoring the query with an explicit Approve key
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(query), buildSearchQueryJSON(todoDefaultQuery), CONST.SEARCH.SEARCH_KEYS.APPROVE);

            // Then an action key alone is insufficient to keep the Approve context
            expect(matches).toBe(false);
            expect(getValidLastQuery(query, todoDefaultQuery, CONST.SEARCH.SEARCH_KEYS.APPROVE)).toBe(todoDefaultQuery);
        });

        it('keeps My reports while it still lists only the user reports', () => {
            // Given the default My reports query and an edit that narrows it without touching its submitter
            const myReportsDefaultQuery = 'type:expense-report from:123';
            const editedQuery = 'type:expense-report from:123 status:approved';

            // When the edited query is validated and restored with the My reports key
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(editedQuery), buildSearchQueryJSON(myReportsDefaultQuery), CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);

            // Then it stays My reports, including when revisiting
            expect(matches).toBe(true);
            expect(getValidLastQuery(editedQuery, myReportsDefaultQuery, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS)).toBe(editedQuery);
        });

        it.each(['type:expense-report from:456', 'type:expense-report from:123,456', 'type:expense-report -from:123'])('rejects My reports for reports from someone else: %s', (query) => {
            // Given the default My reports query and a query whose submitter is not only the user
            const myReportsDefaultQuery = 'type:expense-report from:123';

            // When checking and restoring the query with the My reports key
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(query), buildSearchQueryJSON(myReportsDefaultQuery), CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);

            // Then the My reports label would misname the list, so the key no longer applies
            expect(matches).toBe(false);
            expect(getValidLastQuery(query, myReportsDefaultQuery, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS)).toBe(myReportsDefaultQuery);
        });

        it('keeps My expenses while the From filter names the same person', () => {
            // Given the default query of My expenses and a query that adds a filter on top of it
            const myExpensesDefaultQuery = 'type:expense from:123';
            const editedQuery = 'type:expense from:123 merchant:Amazon';

            // When the edited query is validated and restored with the My expenses key
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(editedQuery), buildSearchQueryJSON(myExpensesDefaultQuery), CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);

            // Then it stays on My expenses, as the default filters are all still there
            expect(matches).toBe(true);
            expect(getValidLastQuery(editedQuery, myExpensesDefaultQuery, CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES)).toBe(editedQuery);
        });

        it.each(['type:expense from:456', 'type:expense from:123,456', 'type:expense -from:123', 'type:expense merchant:Amazon'])(
            'does not keep a last query of My expenses that is not the expenses of the user: %s',
            (lastQuery) => {
                // Given the default query of My expenses and a last query whose From filter is another person, several people, negated or missing
                const myExpensesDefaultQuery = 'type:expense from:123';

                // When the last query is validated with the My expenses key
                const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(lastQuery), buildSearchQueryJSON(myExpensesDefaultQuery), CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);

                // Then it is rejected, so the item never reopens on someone else's expenses
                expect(matches).toBe(false);
                expect(getValidLastQuery(lastQuery, myExpensesDefaultQuery, CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES)).toBe(myExpensesDefaultQuery);
            },
        );

        it('does not apply the From check to the ordinary Expenses search', () => {
            // Given the default query of Expenses and a last query with a From filter
            const myExpensesDefaultQuery = 'type:expense';
            const lastQuery = 'type:expense from:456';

            // When the last query is validated with the Expenses key
            const matches = doesQueryMatchSearchContext(buildSearchQueryJSON(lastQuery), buildSearchQueryJSON(myExpensesDefaultQuery), CONST.SEARCH.SEARCH_KEYS.EXPENSES);

            // Then it is kept, because Expenses can be filtered by anyone
            expect(matches).toBe(true);
        });

        it('does not relax validation without a to-do key', () => {
            // Given a query missing a filter from the default
            const todoDefaultQuery = 'type:expense-report action:approve to:123';
            const query = 'type:expense-report action:approve';

            // When validating without a key or with an ordinary Reports key
            const queryJSON = buildSearchQueryJSON(query);
            const defaultQueryJSON = buildSearchQueryJSON(todoDefaultQuery);

            // Then both cases still require the default filter keys
            expect(doesQueryMatchSearchContext(queryJSON, defaultQueryJSON)).toBe(false);
            expect(doesQueryMatchSearchContext(queryJSON, defaultQueryJSON, CONST.SEARCH.SEARCH_KEYS.REPORTS)).toBe(false);
            expect(getValidLastQuery(query, todoDefaultQuery)).toBe(todoDefaultQuery);
        });
    });

    describe('getValidLastQuery', () => {
        const defaultSearchQuery = 'type:expense status:all';

        it('returns the default query when the last query is undefined', () => {
            expect(getValidLastQuery(undefined, defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        it('returns the default query when the last query is an empty string', () => {
            expect(getValidLastQuery('', defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        it('returns the default query when the last query cannot be parsed', () => {
            expect(getValidLastQuery('type:', defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        it('returns the last query when it contains all default filter keys and matches the type', () => {
            const lastQuery = 'type:expense status:all merchant:Amazon';
            expect(getValidLastQuery(lastQuery, defaultSearchQuery)).toBe(lastQuery);
        });

        it('returns the last query when it is identical to the default query', () => {
            expect(getValidLastQuery(defaultSearchQuery, defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        it('returns the default query when the last query is missing a default filter key', () => {
            const lastQuery = 'type:expense';
            expect(getValidLastQuery(lastQuery, defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        it('returns the default query when the last query type differs from the default type', () => {
            const lastQuery = 'type:invoice status:all';
            expect(getValidLastQuery(lastQuery, defaultSearchQuery)).toBe(defaultSearchQuery);
        });

        describe('with the Spend footer selections', () => {
            it('keeps a last query switched back to the default total, which leaves the total out', () => {
                // Given a saved search on the reimbursable total
                const savedQuery = 'type:expense status:all footer-total:reimbursable';

                // When it is switched back to the plain total, which leaves the total out of the last query
                const lastQuery = 'type:expense status:all';

                // Then the last choice comes back, the same as when switching to any other total
                expect(getValidLastQuery(lastQuery, savedQuery)).toBe(lastQuery);
                expect(getValidLastQuery('type:expense status:all footer-total:non-reimbursable', savedQuery)).toBe('type:expense status:all footer-total:non-reimbursable');
            });

            it('keeps a last query switched back to the default count, which leaves the count out', () => {
                // Given a saved search on the report count
                const savedQuery = 'type:expense status:all footer-count:reports';

                // When it is switched back to the expense count, which leaves the count out of the last query
                const lastQuery = 'type:expense status:all';

                // Then the last choice comes back
                expect(getValidLastQuery(lastQuery, savedQuery)).toBe(lastQuery);
            });

            it('still drops a last query that lost a real filter', () => {
                // Given a saved search with a footer total
                const savedQuery = 'type:expense status:all footer-total:reimbursable';

                // When its last query drops the status filter
                const lastQuery = 'type:expense footer-total:reimbursable';

                // Then the saved query comes back, since a row filter still decides
                expect(getValidLastQuery(lastQuery, savedQuery)).toBe(savedQuery);
            });
        });
    });

    describe('doesQueryMatchDefaultFilterKeysAndType', () => {
        const defaultQueryJSON = buildSearchQueryJSON('type:expense status:all merchant:Amazon');

        it('returns true when the query has all default filter keys and the same type', () => {
            const queryJSON = buildSearchQueryJSON('type:expense status:all merchant:Amazon category:travel');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns true when the query is identical to the default query', () => {
            const queryJSON = buildSearchQueryJSON('type:expense status:all merchant:Amazon');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON)).toBe(true);
        });

        it('returns false when the query is missing a default filter key', () => {
            const queryJSON = buildSearchQueryJSON('type:expense status:all');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns false when the query type differs from the default type', () => {
            const queryJSON = buildSearchQueryJSON('type:invoice status:all merchant:Amazon');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON)).toBe(false);
        });

        it('returns true when the default query has no extra filter keys to satisfy', () => {
            const queryJSON = buildSearchQueryJSON('type:expense status:all merchant:Amazon');
            const bareDefaultQueryJSON = buildSearchQueryJSON('type:expense');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, bareDefaultQueryJSON)).toBe(true);
        });

        it('returns true when both query and default query are undefined', () => {
            expect(doesQueryMatchDefaultFilterKeysAndType(undefined, undefined)).toBe(true);
        });

        it('returns true when the query is undefined since there is nothing to compare', () => {
            expect(doesQueryMatchDefaultFilterKeysAndType(undefined, defaultQueryJSON)).toBe(true);
        });

        it('returns true when the default query is undefined since there are no default filter keys to enforce', () => {
            const queryJSON = buildSearchQueryJSON('type:invoice');
            expect(doesQueryMatchDefaultFilterKeysAndType(queryJSON, undefined)).toBe(true);
        });
    });

    describe('getDateFilterRange', () => {
        test('returns start and end for an on-date filter', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date:2025-03-15');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(getDateFilterRange(queryJSON)).toEqual({
                start: '2025-03-15',
                end: '2025-03-15',
            });
        });

        test('returns start and end for an inclusive date range', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date>=2025-03-01 date<=2025-03-10');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(getDateFilterRange(queryJSON)).toEqual({
                start: '2025-03-01',
                end: '2025-03-10',
            });
        });

        test('excludes exact boundary days for exclusive greater than and less than filters', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date>2025-03-01 date<2025-03-10');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(getDateFilterRange(queryJSON)).toEqual({
                start: '2025-03-02',
                end: '2025-03-09',
            });
        });

        test('zero-pads dates typed without leading zeros so they compare correctly with other dates', () => {
            // Given a query whose dates are typed without leading zeros, which the search parser accepts
            const queryJSON = buildSearchQueryJSON('type:expense date>=2026-1-5 date<=2026-2-9');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            // When the date range is read from the query
            const range = getDateFilterRange(queryJSON);

            // Then both bounds are zero-padded yyyy-MM-dd dates, like the chart groups and today they are compared with
            expect(range).toEqual({start: '2026-01-05', end: '2026-02-09'});
        });
    });

    describe('isSearchBeforeViolationsSnapshotStarted', () => {
        const violationSnapshotStartedAt = '2026-06-20';

        test('returns false when violationSnapshotStartedAt is undefined', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date:2025-03-15');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isSearchBeforeViolationsSnapshotStarted(queryJSON, undefined)).toBe(false);
        });

        test('returns true when the start date is before the violation snapshot start date', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date>=2025-03-01 date<=2025-03-10');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isSearchBeforeViolationsSnapshotStarted(queryJSON, violationSnapshotStartedAt)).toBe(true);
        });

        test('returns true when the end date is before the violation snapshot start date', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date>=2026-01-01 date<=2026-06-01');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isSearchBeforeViolationsSnapshotStarted(queryJSON, violationSnapshotStartedAt)).toBe(true);
        });

        test('returns false when both start and end are on or after the violation snapshot start date', () => {
            const queryJSON = buildSearchQueryJSON('type:expense date>=2026-06-20 date<=2026-07-01');

            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }

            expect(isSearchBeforeViolationsSnapshotStarted(queryJSON, violationSnapshotStartedAt)).toBe(false);
        });
    });

    describe('sanitizeSearchValue', () => {
        it('leaves a value without a delimiter untouched', () => {
            expect(sanitizeSearchValue('Acme')).toBe('Acme');
        });

        it('quotes on a space or a non-breaking space', () => {
            expect(sanitizeSearchValue('Acme Inc')).toBe('"Acme Inc"');
            expect(sanitizeSearchValue('Acme\xA0Inc')).toBe('"Acme\xA0Inc"');
        });

        it('quotes on a comma, so a value containing one is not read back as two', () => {
            expect(sanitizeSearchValue('Globex,Ltd')).toBe('"Globex,Ltd"');
        });

        it('escapes quotes and backslashes so the parser reads them as part of the value', () => {
            expect(sanitizeSearchValue('A"B')).toBe('A\\"B');
            expect(sanitizeSearchValue('A\\B')).toBe('A\\\\B');
            expect(sanitizeSearchValue('Acme "US",Inc')).toBe('"Acme \\"US\\",Inc"');
            expect(sanitizeSearchValue('Acme “US” Inc')).toBe('"Acme \\“US\\” Inc"');
        });

        it('serializes a value with no character needing escaping exactly as before', () => {
            expect(sanitizeSearchValue('Acme, Inc.')).toBe('"Acme, Inc."');
            expect(sanitizeSearchValue('Travel')).toBe('Travel');
        });
    });

    describe('resolvePolicyIDFromName', () => {
        const ACME_ID = '26BE5C4005E188DB';
        const OTHER_ID = '312ECD05D0CD4B27';
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${ACME_ID}`]: {...createRandomPolicy(1, undefined, 'Acme, Inc.'), id: ACME_ID},
            [`${ONYXKEYS.COLLECTION.POLICY}${OTHER_ID}`]: {...createRandomPolicy(2, undefined, 'Beta Corp'), id: OTHER_ID},
        };

        it('resolves a name that matches exactly one workspace', () => {
            expect(resolvePolicyIDFromName('Acme, Inc.', policies)).toBe(ACME_ID);
        });

        it('matches the name regardless of case', () => {
            expect(resolvePolicyIDFromName('acme, inc.', policies)).toBe(ACME_ID);
        });

        it('leaves a value that is already a policy ID alone', () => {
            expect(resolvePolicyIDFromName(ACME_ID, policies)).toBe(ACME_ID);
        });

        it('leaves an unknown name alone', () => {
            expect(resolvePolicyIDFromName('Nonexistent', policies)).toBe('Nonexistent');
        });

        it('leaves an ambiguous name alone rather than guessing', () => {
            const duplicates = {
                ...policies,
                [`${ONYXKEYS.COLLECTION.POLICY}${OTHER_ID}`]: {...createRandomPolicy(2, undefined, 'Acme, Inc.'), id: OTHER_ID},
            };

            expect(resolvePolicyIDFromName('Acme, Inc.', duplicates)).toBe('Acme, Inc.');
        });
    });
});

describe('template destination queries', () => {
    it('keeps literal quotes in a template name selected in Filters', () => {
        // Given a template whose name includes quotation marks
        const name = '"Budget"';

        // When applying the selected template filter
        const query = buildQueryStringFromFilterFormValues({exportedTo: [`template:${name}`]});

        // Then the backend filter still includes the literal quotation marks
        expect(buildSearchQueryJSON(query)?.filters).toEqual({operator: 'eq', left: 'exportedToTemplate', right: name});
    });

    it('keeps repeated export clauses ANDed within each destination type', () => {
        // Given separate clauses for two integrations and two templates
        const query = 'exported-to:NetSuite exported-to:Xero exported-to-template:Budget exported-to-template:Payroll';

        // When Search builds the filter tree for Auth
        const parsedQuery = buildSearchQueryJSON(query);

        // Then either group can match, but a matching group must satisfy both of its clauses
        expect(parsedQuery?.filters).toEqual({
            operator: 'or',
            left: {operator: 'and', left: {operator: 'eq', left: 'exportedTo', right: 'NetSuite'}, right: {operator: 'eq', left: 'exportedTo', right: 'Xero'}},
            right: {operator: 'and', left: {operator: 'eq', left: 'exportedToTemplate', right: 'Budget'}, right: {operator: 'eq', left: 'exportedToTemplate', right: 'Payroll'}},
        });
    });

    it('keeps repeated export clauses when a different filter changes', () => {
        // Given a typed search with repeated integration clauses and a template clause
        const text = 'exported-to:NetSuite exported-to:Xero exported-to-template:Budget';
        const query = buildSearchQueryJSON(text);
        if (!query) {
            throw new Error('Expected valid query');
        }
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});

        // When applying a date filter without editing the destinations
        const updated = buildFilterQueryWithSortDefaults({...form, dateAfter: '2026-01-01'}, {}, query) ?? '';

        // Then the original integration clauses still require both integrations
        expect(buildSearchQueryJSON(updated)?.filters).toEqual(buildSearchQueryJSON(`${text} date>2026-01-01`)?.filters);
    });

    it('uses the picker’s any-match behavior after changing the selected destinations', () => {
        // Given a typed search requiring two integrations or a template
        const query = buildSearchQueryJSON('exported-to:NetSuite exported-to:Xero exported-to-template:Budget');
        if (!query) {
            throw new Error('Expected valid query');
        }
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});

        // When adding a destination in the picker
        const updated = buildFilterQueryWithSortDefaults({...form, exportedTo: ['NetSuite', 'Xero', 'COUNT', 'template:Budget']}, {}, query) ?? '';

        // Then a report exported to any selected destination can match
        expect(buildSearchQueryJSON(updated)?.filters).toEqual(buildSearchQueryJSON('exported-to:NetSuite,Xero,COUNT exported-to-template:Budget')?.filters);
    });

    it.each(['NetSuite', 'netsuite', 'COUNT'])('preserves a saved %s integration filter when reapplying Advanced Filters', (name) => {
        // Given a saved integration filter for a destination the picker may not list
        const query = buildSearchQueryJSON(`exported-to:${name}`);
        if (!query) {
            throw new Error('Expected valid query');
        }

        // When reopening and applying Advanced Filters
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
        const updatedQuery = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(form));

        // Then keep the integration constraint so applying the form cannot broaden the search
        expect(updatedQuery?.filters).toEqual(query.filters);
    });

    it.each(['template:Budget', 'template:NetSuite'])('preserves an existing literal template name %s when applying filters', (name) => {
        // Given a saved search for a template whose name already contains the old marker
        const query = buildSearchQueryJSON(`exported-to:${name}`);
        if (!query) {
            throw new Error('Expected valid query');
        }
        // When opening and applying Advanced filters
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
        const updatedQuery = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(form));
        // Then preserve the complete template name in the backend filter
        expect(form.exportedTo).toEqual([`template:${name}`]);
        expect(updatedQuery?.filters).toEqual({operator: 'eq', left: 'exportedToTemplate', right: name});
    });

    it.each([false, true])('round-trips mixed destinations with negation=%s', (isNegated) => {
        // Given both destinations selected in the same picker
        const key = isNegated ? FILTER_KEYS.EXPORTED_TO_NOT : FILTER_KEYS.EXPORTED_TO;
        // When applying and reopening the filters
        const values: Partial<SearchAdvancedFiltersForm> = isNegated ? {exportedToNot: ['NetSuite', 'template:NetSuite']} : {exportedTo: ['NetSuite', 'template:NetSuite']};
        const query = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(values));
        if (!query) {
            throw new Error('Expected valid query');
        }
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
        // Then positive selections match either destination and negative selections exclude both
        expect(query.filters).toEqual({
            operator: isNegated ? 'and' : 'or',
            left: {operator: isNegated ? 'neq' : 'eq', left: 'exportedTo', right: 'NetSuite'},
            right: {operator: isNegated ? 'neq' : 'eq', left: 'exportedToTemplate', right: 'NetSuite'},
        });
        expect(form[key]).toEqual(['NetSuite', 'template:NetSuite']);
    });

    it.each(['NetSuite', 'Budget', 'template:Budget'])('reapplies explicit template %s from a saved search', (name) => {
        // Given a saved search with an explicit template filter
        const query = buildSearchQueryJSON(`exported-to-template:${name}`);
        if (!query) {
            throw new Error('Expected valid query');
        }
        // When opening Advanced filters
        const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
        // Then applying the form cannot silently remove the template constraint
        expect(form.exportedTo).toEqual([`template:${name}`]);
        expect(buildSearchQueryJSON(buildQueryStringFromFilterFormValues(form))?.filters).toEqual(query.filters);
    });
});
