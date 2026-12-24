import {act, renderHook} from '@testing-library/react-native';

import useUpdateFilterQuery from '@components/Search/hooks/useUpdateFilterQuery';
import type {SearchQueryJSON} from '@components/Search/types';

import Navigation from '@libs/Navigation/Navigation';
import {buildFilterFormValuesFromQuery, buildQueryStringWithResetFilters, buildSearchQueryJSON, VIOLATION_HAS_VALUES} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';

const onyxData: Record<string, unknown> = {};

const mockUseOnyx = jest.fn((key: string) => [onyxData[key]]);

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => mockUseOnyx(key),
}));

const mockGetSearchKeyForQuery = jest.fn();
let mockApplySearchQuery: jest.Mock | undefined;
let mockRootState: unknown;

jest.mock('@libs/Navigation/navigationRef', () => ({__esModule: true, default: {getRootState: () => mockRootState}}));

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryActions: () => ({getSearchKeyForQuery: mockGetSearchKeyForQuery, applySearchQuery: mockApplySearchQuery}),
    useSearchQueryContext: () => ({currentSearchKey: 'expenses'}),
}));

jest.mock('@libs/Navigation/Navigation');
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

const baseQueryJSON: SearchQueryJSON = {
    hash: 0,
    recentSearchHash: 0,
    similarSearchHash: 0,
    groupBy: undefined,
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    view: CONST.SEARCH.VIEW.TABLE,
    flatFilters: [],
    inputQuery: '',
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, right: ''},
    columns: undefined,
    limit: undefined,
    rawFilterList: undefined,
};

/** The params of the single `Navigation.setParams` call made by `setFilterQueryParams`. */
function getSetParamsCall() {
    expect(Navigation.setParams).toHaveBeenCalledTimes(1);
    const [params] = jest.mocked(Navigation.setParams).mock.calls.at(0) ?? [];
    return params ?? {};
}

describe('useUpdateFilterQuery', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockApplySearchQuery = undefined;
        mockRootState = undefined;
        onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = {type: CONST.SEARCH.DATA_TYPES.EXPENSE} satisfies Partial<SearchAdvancedFiltersForm>;
        mockGetSearchKeyForQuery.mockReset();
        mockGetSearchKeyForQuery.mockReturnValue(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        jest.mocked(Navigation.setParams).mockClear();
    });

    describe('setFilterQueryParams', () => {
        it('persists type-changing Apply using the newly resolved search key', () => {
            // Given live Search and a draft changing its logical search type
            mockApplySearchQuery = jest.fn();
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            // When the draft is applied
            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.INVOICE});
            // Then it uses the persisted action rather than the legacy navigation fallback
            expect(mockApplySearchQuery).toHaveBeenCalledWith(expect.objectContaining({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS}), expect.any(Function));
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });
        it('publishes same-scope filter Apply through the coordinator action', () => {
            // Given live Search supplies its explicit application action
            mockApplySearchQuery = jest.fn();
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            // When the user applies a filter within the current logical search
            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.EXPENSE, merchant: 'Amazon'});
            // Then navigation is a projection responsibility, not a second application event
            expect(mockApplySearchQuery).toHaveBeenCalledWith(
                {q: 'sortBy:date sortOrder:desc type:expense merchant*:Amazon', rawQuery: undefined, searchKey: 'expenses'},
                expect.any(Function),
            );
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        it('targets the underlying Search route for a type-changing Apply while a panel is focused', () => {
            // Given a mounted Search navigator underneath the modal
            mockRootState = {
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            routes: [
                                {
                                    name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                    state: {
                                        key: 'search-navigator',
                                        routes: [{name: SCREENS.SEARCH.ROOT, key: 'search-root', params: {q: 'type:expense'}}],
                                    },
                                },
                            ],
                        },
                    },
                    {name: 'FocusedPanel'},
                ],
            };
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            // When Type changes through the still-local scope-transition path
            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.INVOICE});
            // Then the query is written to Search, not to the focused panel
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS}), 'search-root', 'search-navigator');
        });

        it('writes the re-derived search key to the route when the type changes', () => {
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.INVOICE});

            expect(mockGetSearchKeyForQuery).toHaveBeenCalledWith(expect.objectContaining({type: CONST.SEARCH.DATA_TYPES.INVOICE}));
            expect(getSetParamsCall()).toEqual(expect.objectContaining({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS}));
        });

        it('clears the search key when the new query matches no search', () => {
            mockGetSearchKeyForQuery.mockReturnValue(undefined);
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.INVOICE});

            expect(getSetParamsCall()).toHaveProperty('searchKey', undefined);
        });

        it('leaves the search key param alone when the type is set to the one the form already holds', () => {
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            expect(getSetParamsCall()).not.toHaveProperty('searchKey');
        });

        it('leaves the search key param alone when the type is unchanged', () => {
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            result.current.setFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.EXPENSE, merchant: 'Amazon'});

            expect(getSetParamsCall()).not.toHaveProperty('searchKey');
        });

        it('leaves the search key param alone when no type is provided', () => {
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            result.current.setFilterQueryParams({merchant: 'Amazon'});

            expect(getSetParamsCall()).not.toHaveProperty('searchKey');
        });
    });

    describe('required violation stages', () => {
        it('does not add violation stages when an unrelated date filter changes', () => {
            // Given a typed positive violation query with no explicit Has stages
            const query = buildSearchQueryJSON('violation:overLimit');
            if (!query) {
                throw new Error('Invalid test query');
            }
            const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
            onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = form;
            const {result} = renderHook(() => useUpdateFilterQuery(query));

            // When the user refines that query through the Date filter
            const updated = result.current.getUpdatedFilterFormValues(form, {dateAfter: '2026-01-01'});
            act(() => {
                result.current.updateFilterQueryParams({dateAfter: '2026-01-01'});
            });

            // Then the form and navigated query preserve the typed query's implicit stages
            expect(updated.has ?? []).toEqual([]);
            expect(updated.violationName).toEqual(['overLimit']);
            expect(getNavigatedQuery()?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS)).toEqual([]);
            expect(getNavigatedQuery()?.flatFilters).toContainEqual({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, filters: [{operator: 'eq', value: 'overLimit'}]});
        });

        it('does not add expense stages when a violation filter is edited on Chat', () => {
            // Given an unsupported search type, even if a stale violation filter remains in its draft
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When the update explicitly includes a positive violation filter
            const updated = result.current.getUpdatedFilterFormValues({type: CONST.SEARCH.DATA_TYPES.CHAT}, {violationName: ['overLimit']});

            // Then normalization still respects the search type restriction
            expect(updated.has).toBeUndefined();
        });

        it.each([{has: []}, {has: [CONST.SEARCH.HAS_VALUES.ATTACHMENT]}])('does not restore expense violation stages when switching to Chat (%j)', ({has}) => {
            // Given an expense search whose violation filter requires expense stages
            const currentValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                violationName: ['overLimit'],
                violationNameNot: ['missingCategory'],
                has: [...has, ...VIOLATION_HAS_VALUES],
            };
            onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = currentValues;
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When switching to Chat removes unsupported Has values
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {type: CONST.SEARCH.DATA_TYPES.CHAT});
            act(() => {
                result.current.updateFilterQueryParams({type: CONST.SEARCH.DATA_TYPES.CHAT});
            });

            // Then normalization does not restore hidden expense stages or serialize them into the Chat query
            expect(updated.has ?? []).toEqual(has);
            expect(updated.violationName).toBeUndefined();
            expect(updated.violationNameNot).toEqual(['missingCategory']);
            const query = getNavigatedQuery();
            expect(query?.type).toBe(CONST.SEARCH.DATA_TYPES.CHAT);
            expect(query?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION)).toEqual([]);
            expect(query?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS)).toEqual(
                has.length ? [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.HAS_VALUES.ATTACHMENT}]}] : [],
            );
        });

        it.each([undefined, [], [CONST.SEARCH.HAS_VALUES.RECEIPT]])('adds both stages without dropping existing Has values (%j)', (has) => {
            // Given a form with no positive violation stage
            const currentValues = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, has};
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When a positive violation filter is selected in the UI
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {violationName: ['overLimit']});

            // Then both stages are added and unrelated selections are kept without mutating the original form
            expect(updated.has).toEqual([...(has ?? []), ...VIOLATION_HAS_VALUES]);
            expect(currentValues.has).toEqual(has);
        });

        it.each(VIOLATION_HAS_VALUES)('preserves the explicitly chosen %s stage', (stage) => {
            // Given a form already scoped to one positive violation stage
            const currentValues = {has: [CONST.SEARCH.HAS_VALUES.RECEIPT, stage]};
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When the violation filter changes
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {violationName: ['overLimit']});

            // Then the other stage is not added
            expect(updated.has).toEqual(currentValues.has);
        });

        it('ignores a negated violation filter', () => {
            // Given a form without positive violation filters
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When only a negated violation filter is selected
            const updated = result.current.getUpdatedFilterFormValues({}, {violationNameNot: ['overLimit']});

            // Then no Has stages are added
            expect(updated.has).toBeUndefined();
        });

        it.each(['-has:receipt', '-has:submitted-violation,approved-violation'])('preserves a single negated Has filter when setting Violation on %s', (inputQuery) => {
            // Given a typed query with only a negated Has filter
            const query = buildSearchQueryJSON(inputQuery);
            if (!query) {
                throw new Error('Invalid test query');
            }
            const form = buildFilterFormValuesFromQuery(query, {}, {}, {}, {}, {}, {});
            onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = form;
            const {result} = renderHook(() => useUpdateFilterQuery(query));

            // When a positive violation filter is selected
            const updated = result.current.getUpdatedFilterFormValues(form, {violationName: ['overLimit']});
            act(() => {
                result.current.updateFilterQueryParams({violationName: ['overLimit']});
            });

            // Then no conflicting positive Has filter is added, matching the equivalent typed query
            expect(updated.has ?? []).toEqual([]);
            expect(updated.hasNot).toEqual(form.hasNot);
            expect(getNavigatedQuery()?.flatFilters).toEqual(buildSearchQueryJSON(`${inputQuery} violation:overLimit`)?.flatFilters);
        });

        it.each([undefined, [], [CONST.SEARCH.HAS_VALUES.RECEIPT]])('clears dependent positive violations when the last Has stage is removed (%j)', (has) => {
            // Given positive and negated violation filters with positive Has stages
            const currentValues: Partial<SearchAdvancedFiltersForm> = {
                violationName: ['overLimit'],
                violationNameNot: ['missingCategory'],
                has: [...VIOLATION_HAS_VALUES],
            };
            onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = currentValues;
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When a Has edit removes every positive violation stage without explicitly clearing Violation
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {has});
            act(() => {
                result.current.updateFilterQueryParams({has});
            });

            // Then neither positive filter is restored and the negated violation filter survives
            expect(updated.has).toEqual(has);
            expect(updated.violationName).toBeUndefined();
            expect(updated.violationNameNot).toEqual(['missingCategory']);
            expect(getNavigatedQuery()?.flatFilters).not.toContainEqual({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, filters: [{operator: 'eq', value: 'overLimit'}]});
        });

        it('keeps a positive violation filter when clearing negated Has', () => {
            // Given an implicit violation query with negated Has but no positive stages
            const currentValues: Partial<SearchAdvancedFiltersForm> = {violationName: ['overLimit'], hasNot: [CONST.SEARCH.HAS_VALUES.RECEIPT]};
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When only the negated Has pill is cleared
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {hasNot: undefined});

            // Then there were no positive stages to remove, so Violation stays implicit
            expect(updated.violationName).toEqual(['overLimit']);
            expect(updated.has).toBeUndefined();
        });

        it('keeps Has stages when clearing Violation', () => {
            // Given explicit positive violation stages that are also useful without a named violation
            const currentValues: Partial<SearchAdvancedFiltersForm> = {violationName: ['overLimit'], has: [...VIOLATION_HAS_VALUES]};
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));

            // When the Violation pill is cleared
            const updated = result.current.getUpdatedFilterFormValues(currentValues, {violationName: undefined});

            // Then removing the dependent filter does not remove its independent stages
            expect(updated.has).toEqual(VIOLATION_HAS_VALUES);
            expect(updated.violationName).toBeUndefined();
        });
    });

    describe('getUpdatedFilterFormValues with group-by:violation', () => {
        const VIOLATION_HAS = [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION, CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION];

        it.each([{hasNot: [CONST.SEARCH.HAS_VALUES.RECEIPT]}, {hasNot: [...VIOLATION_HAS_VALUES]}])('does not add conflicting stages to a negated Has filter (%j)', ({hasNot}) => {
            // Given a search with only a negated Has filter
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, hasNot};

            // When the user selects violation grouping and a positive violation filter together
            const values = result.current.getUpdatedFilterFormValues(currentValues, {groupBy: CONST.SEARCH.GROUP_BY.VIOLATION, violationName: ['overLimit']});

            // Then neither append path adds positive stages alongside the negated selection
            expect(values.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
            expect(values.violationName).toEqual(['overLimit']);
            expect(values.has).toBeUndefined();
            expect(values.hasNot).toEqual(hasNot);
        });

        it('adds both violation has values when the violation grouping is chosen', () => {
            // Given an expense search with only a receipt has value, which returns no violation groups
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, has: [CONST.SEARCH.HAS_VALUES.RECEIPT]};

            // When the Display menu groups it by violation
            const values = result.current.getUpdatedFilterFormValues(currentValues, {groupBy: CONST.SEARCH.GROUP_BY.VIOLATION});

            // Then the violation has values are added next to the existing one, so the grouping has violations to show
            expect(values.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
            expect(values.has).toEqual([CONST.SEARCH.HAS_VALUES.RECEIPT, ...VIOLATION_HAS]);
        });

        it('keeps the has values when one violation has value is already set', () => {
            // Given a search already limited to approved violations
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, has: [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]};

            // When it's grouped by violation
            const values = result.current.getUpdatedFilterFormValues(currentValues, {groupBy: CONST.SEARCH.GROUP_BY.VIOLATION});

            // Then the stage the user picked is left alone instead of widening it to both stages
            expect(values.has).toEqual([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]);
        });

        it('clears the violation grouping when the Has pill is cleared', () => {
            // Given a search grouped by violation, with the violation has values the grouping needs
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupBy: CONST.SEARCH.GROUP_BY.VIOLATION, has: VIOLATION_HAS};

            // When the Has pill's clear button removes every has value
            const values = result.current.getUpdatedFilterFormValues(currentValues, {has: undefined});

            // Then the grouping is dropped too, instead of adding the has values straight back
            expect(values.groupBy).toBeUndefined();
            expect(values.has).toBeUndefined();
        });

        it('drops the excluded violation types with the violation grouping', () => {
            // Given a search grouped by violation, opened from Insights Top violations with one violation type excluded
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
                has: VIOLATION_HAS,
                excludedViolations: [CONST.VIOLATIONS.DUPLICATED_TRANSACTION],
            };

            // When the Has pill is cleared, which drops the grouping
            const values = result.current.getUpdatedFilterFormValues(currentValues, {has: undefined});

            // Then the exclusion goes too, since it only leaves rows out of the violation grouping
            expect(values.groupBy).toBeUndefined();
            expect(values.excludedViolations).toBeUndefined();
        });

        it('keeps the excluded violation types when another filter changes on the violation grouping', () => {
            // Given a search grouped by violation with one violation type excluded
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
                has: VIOLATION_HAS,
                excludedViolations: [CONST.VIOLATIONS.DUPLICATED_TRANSACTION],
            };

            // When an unrelated filter is set from the filters bar
            const values = result.current.getUpdatedFilterFormValues(currentValues, {merchant: 'Taxi'});

            // Then the exclusion stays, because the grouping it applies to stays
            expect(values.excludedViolations).toEqual([CONST.VIOLATIONS.DUPLICATED_TRANSACTION]);
        });

        it('drops the violation grouping instead of re-adding expense-only has values when the type changes', () => {
            // Given an expense search grouped by violation, with the violation has values the grouping added
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupBy: CONST.SEARCH.GROUP_BY.VIOLATION, has: VIOLATION_HAS};

            // When Advanced filters switches the type to chat, which removes the violation has values
            const values = result.current.getUpdatedFilterFormValues(currentValues, {type: CONST.SEARCH.DATA_TYPES.CHAT});

            // Then the chat query isn't left with expense-only has values, and the grouping goes with them
            expect(values.has ?? []).not.toEqual(expect.arrayContaining([CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION]));
            expect(values.has ?? []).not.toEqual(expect.arrayContaining([CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]));
            expect(values.groupBy).toBeUndefined();
        });

        it('leaves a typed violation grouping without has values alone when another filter changes', () => {
            // Given a typed group-by:violation query with no has value, which Auth answers from both stages
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupBy: CONST.SEARCH.GROUP_BY.VIOLATION};

            // When an unrelated filter is set from the filters bar
            const values = result.current.getUpdatedFilterFormValues(currentValues, {merchant: 'Taxi'});

            // Then neither the grouping nor the has values change behind the user's back
            expect(values.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
            expect(values.has).toBeUndefined();
        });
    });

    describe('getUpdatedFilterFormValues with a group currency', () => {
        it.each([CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.TRIP])('clears the group currency when the type changes to %s, which drops the grouping', (type) => {
            // Given an expense search grouped by submitter, with a group currency for the group totals
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupBy: CONST.SEARCH.GROUP_BY.FROM, groupCurrency: 'EUR'};

            // When the type changes to one whose query can't keep the grouping
            const values = result.current.getUpdatedFilterFormValues(currentValues, {type});

            // Then the group currency goes too, because without a grouping there are no group totals for it to convert
            expect(values.groupCurrency).toBeUndefined();
        });

        it('clears the group currency when clearing the Has pill drops the violation grouping', () => {
            // Given a search grouped by violation, with a group currency and the violation has values the grouping needs
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
                groupCurrency: 'EUR',
                has: [...VIOLATION_HAS_VALUES],
            };

            // When the Has pill's clear button removes every has value, which also drops the grouping
            const values = result.current.getUpdatedFilterFormValues(currentValues, {has: undefined});

            // Then the group currency is dropped with the grouping instead of staying on an ungrouped search
            expect(values.groupBy).toBeUndefined();
            expect(values.groupCurrency).toBeUndefined();
        });

        it('keeps the group currency when another filter changes on a grouped search', () => {
            // Given an expense search grouped by submitter, with a group currency
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupBy: CONST.SEARCH.GROUP_BY.FROM, groupCurrency: 'EUR'};

            // When an unrelated filter is set
            const values = result.current.getUpdatedFilterFormValues(currentValues, {merchant: 'Taxi'});

            // Then the group currency stays, because the grouping it applies to is still there
            expect(values.groupCurrency).toBe('EUR');
        });

        it('keeps a group currency that was set without a grouping', () => {
            // Given a typed search with a group currency and no grouping
            const {result} = renderHook(() => useUpdateFilterQuery(baseQueryJSON));
            const currentValues: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, groupCurrency: 'EUR'};

            // When an unrelated filter is set
            const values = result.current.getUpdatedFilterFormValues(currentValues, {merchant: 'Taxi'});

            // Then the group currency stays, because no grouping was removed, so the user's typed value isn't dropped behind their back
            expect(values.groupCurrency).toBe('EUR');
        });
    });

    function setup() {
        const queryJSON = buildSearchQueryJSON('merchant=I merchant*:I');
        if (!queryJSON) {
            throw new Error('Invalid test query');
        }

        const form = buildFilterFormValuesFromQuery(queryJSON, {}, {}, {}, {}, {}, {});
        onyxData[ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM] = form;

        return {...renderHook(() => useUpdateFilterQuery(queryJSON)), form, queryJSON};
    }

    function getNavigatedQuery() {
        const [params] = jest.mocked(Navigation.setParams).mock.calls.at(-1) ?? [];
        if (!params || !('q' in params) || typeof params.q !== 'string') {
            throw new Error('Expected navigation to a search query');
        }

        return buildSearchQueryJSON(params.q);
    }

    test.each(['updateFilterQueryParams', 'setFilterQueryParams'] as const)('retains mixed Merchant predicates through %s', (method) => {
        const {result, form, queryJSON} = setup();
        const updates: Partial<SearchAdvancedFiltersForm> = {currency: ['VND']};

        act(() => {
            result.current[method](method === 'setFilterQueryParams' ? {...form, ...updates} : updates);
        });

        expect(getNavigatedQuery()?.flatFilters.filter((filter) => filter.key === 'merchant')).toEqual(queryJSON.flatFilters);
        expect(getNavigatedQuery()?.flatFilters).toContainEqual({key: 'currency', filters: [{operator: 'eq', value: 'VND'}]});
    });

    test('removes all positive Merchant predicates when clearing the Merchant chip', () => {
        const {result} = setup();

        act(() => {
            result.current.updateFilterQueryParams({merchant: undefined});
        });

        expect(getNavigatedQuery()?.flatFilters).toEqual([]);
    });

    test('removes Merchant predicates when resetting without a default search', () => {
        const {queryJSON} = setup();
        const resetQuery = buildSearchQueryJSON(buildQueryStringWithResetFilters(queryJSON, undefined));

        expect(resetQuery?.flatFilters).toEqual([]);
    });

    test('restores default Merchant predicates when resetting filters', () => {
        const {queryJSON} = setup();
        const defaultQuery = buildSearchQueryJSON('merchant*:Amazon,Uber');
        if (!defaultQuery) {
            throw new Error('Invalid default query');
        }
        const resetQuery = buildSearchQueryJSON(buildQueryStringWithResetFilters(queryJSON, defaultQuery));

        expect(resetQuery?.flatFilters).toEqual(defaultQuery.flatFilters);
    });
});
