import {renderHook, waitFor} from '@testing-library/react-native';

import useAutocompleteSuggestions from '@hooks/useAutocompleteSuggestions';
import useExportedToFilterOptions from '@hooks/useExportedToFilterOptions';
import useNetwork from '@hooks/useNetwork';

import {openSearchCategoryFiltersPage} from '@libs/actions/Search';
import {getSearchOptions} from '@libs/OptionsListUtils';
import type * as SearchAutocompleteUtils from '@libs/SearchAutocompleteUtils';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createMock from '../../utils/createMock';

const onyxData: Record<string, unknown> = {};

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => [onyxData[key]],
}));

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

jest.mock('@components/OnyxListItemProvider', () => ({
    useCardList: () => ({}),
    useWorkspaceCardList: () => ({}),
}));
jest.mock('@libs/actions/Search', () => ({openSearchCategoryFiltersPage: jest.fn()}));

const mockConvertToDisplayString = jest.fn(() => '$0.00');
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListState: () => ({
        currencyList: {
            USD: {symbol: '$', name: 'US Dollar'},
            EUR: {symbol: '€', name: 'Euro'},
            GBP: {symbol: '£', name: 'British Pound'},
            JPY: {symbol: '¥', name: 'Japanese Yen'},
            AUD: {symbol: 'A$', name: 'Australian Dollar'},
            RETIRED_CURRENCY: {symbol: 'X', name: 'Retired', retired: true},
        },
    }),
    useCurrencyListActions: () => ({convertToDisplayString: mockConvertToDisplayString}),
}));

jest.mock('@libs/SearchAutocompleteUtils', () => ({
    parseForAutocomplete: jest.fn(),
    getAutocompletePolicyData: jest.requireActual<typeof SearchAutocompleteUtils>('@libs/SearchAutocompleteUtils').getAutocompletePolicyData,
    getAutocompleteTags: jest.fn(() => ['Engineering', 'Marketing', 'Sales', 'Design']),
    getAutocompleteRecentTags: jest.fn(() => ['Engineering', 'Marketing']),
    getAutocompleteCategories: jest.fn(() => ['Travel', 'Office Supplies', 'Meals', 'Software']),
    getAutocompleteRecentCategories: jest.fn(() => ['Travel', 'Meals']),
    getAutocompleteTaxList: jest.fn(() => [
        {taxRateName: 'VAT 20%', taxRateIds: ['vat20']},
        {taxRateName: 'GST 10%', taxRateIds: ['gst10']},
    ]),
    CONTINUATION_DETECTION_SEARCH_FILTER_KEYS: jest.requireActual<typeof SearchAutocompleteUtils>('@libs/SearchAutocompleteUtils').CONTINUATION_DETECTION_SEARCH_FILTER_KEYS,
}));

jest.mock('@libs/OptionsListUtils', () => ({
    getSearchOptions: jest.fn(() => ({
        options: {
            personalDetails: [
                {text: 'John Doe', login: 'john@example.com', accountID: 1},
                {text: 'Jane Smith', login: 'jane@example.com', accountID: 2},
            ],
            recentReports: [
                {text: 'General Chat', reportID: 'report1'},
                {text: 'Team Updates', reportID: 'report2'},
            ],
        },
        hasMore: false,
    })),
}));

jest.mock('@libs/PolicyUtils', () => ({
    getAllTaxRates: jest.fn(() => ({})),
    getCleanedTagName: jest.fn((tag: string) => tag),
    shouldShowPolicy: jest.fn(() => true),
    getExpensifyTeamExclusions: jest.fn(() => ({})),
}));

jest.mock('@libs/CardFeedUtils', () => ({
    getCardFeedsForDisplay: jest.fn(() => ({feed1: {name: 'Company Visa', id: 'feed1'}})),
}));

jest.mock('@libs/CardUtils', () => ({
    getCardDescription: jest.fn(() => 'Visa *1234'),
    isCard: jest.fn(() => true),
    isCardHiddenFromSearch: jest.fn(() => false),
}));

jest.mock('@libs/CategoryUtils', () => ({
    getDecodedCategoryName: jest.fn((name: string) => name),
}));

jest.mock('@libs/SearchQueryUtils', () => ({
    getUserFriendlyKey: jest.fn((key: string) => key),
    getUserFriendlyValue: jest.fn((value: string) => value),
    isFilterSupported: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').isFilterSupported,
    resolvePolicyIDFromName: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').resolvePolicyIDFromName,
    getViolationDisplayName: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').getViolationDisplayName,
    VIOLATION_FILTER_VALUES: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').VIOLATION_FILTER_VALUES,
    isGroupBySupportedBySearch: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').isGroupBySupportedBySearch,
}));

jest.mock('@libs/SearchUIUtils', () => ({
    getDatePresets: jest.fn(() => ['today', 'yesterday', 'lastWeek', 'lastMonth']),
    getHasOptions: jest.fn(() => [{value: 'attachment'}, {value: 'note'}]),
    getHasOptionAvailability: jest.fn(() => ({shouldShowTag: true, shouldShowCategory: true, shouldShowViolations: true})),
}));

jest.mock('@hooks/useExportedToFilterOptions', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        exportedToFilterOptions: ['QuickBooks Online', 'Xero', 'NetSuite'],
        connectedIntegrationNames: new Set<string>(),
    })),
}));

const {parseForAutocomplete} = jest.requireMock<{parseForAutocomplete: jest.Mock}>('@libs/SearchAutocompleteUtils');
const {getUserFriendlyKey} = jest.requireMock<{getUserFriendlyKey: jest.Mock}>('@libs/SearchQueryUtils');
const {getExpensifyTeamExclusions} = jest.requireMock<{getExpensifyTeamExclusions: jest.Mock}>('@libs/PolicyUtils');
const {getHasOptionAvailability} = jest.requireMock<{getHasOptionAvailability: jest.Mock}>('@libs/SearchUIUtils');
const mockedUseNetwork = jest.mocked(useNetwork);
const mockedOpenSearchCategoryFiltersPage = jest.mocked(openSearchCategoryFiltersPage);
const mockedGetSearchOptions = jest.mocked(getSearchOptions);

type Params = Parameters<typeof useAutocompleteSuggestions>[0];

const defaultParams: Params = {
    autocompleteQueryValue: '',
    allCards: {},
    allFeeds: {},
    options: {reports: [], personalDetails: []},
    getReportByID: () => undefined,
    draftComments: {},
    isDefaultRoomsBetaEnabled: false,
    isTravelApprovalBetaEnabled: false,
    countryCode: 1,
    loginList: {},
    policies: {},
    visibleReportActionsData: undefined,
    currentUserAccountID: 100,
    currentUserEmail: 'me@example.com',
    personalDetails: {},
    feedKeysWithCards: undefined,
    translate: (key, ...parameters) => String([key, ...parameters].at(0)),
};

describe('useAutocompleteSuggestions', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedUseNetwork.mockReturnValue({isOffline: false} as ReturnType<typeof useNetwork>);
        for (const key of Object.keys(onyxData)) {
            delete onyxData[key];
        }
    });

    it('keeps accounting and template autocomplete values distinct after either is selected', () => {
        // Given an integration and template both named NetSuite
        const originalImplementation = jest.mocked(useExportedToFilterOptions).getMockImplementation();
        jest.mocked(useExportedToFilterOptions).mockReturnValue({exportedToFilterOptions: ['NetSuite', 'template:NetSuite'], connectedIntegrationNames: new Set()});
        parseForAutocomplete.mockReturnValue({autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, value: 'Net'}, ranges: []});
        // When searching for that destination
        const {result, rerender} = renderHook(({query}) => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: query}), {initialProps: {query: 'exported-to:Net'}});
        // Then both are suggested, and selecting either leaves the other available
        expect(result.current.map(({text}) => text)).toEqual(['NetSuite', 'template:NetSuite']);

        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE, value: 'NetSuite'}],
        });
        rerender({query: 'exported-to-template:NetSuite exported-to:'});
        expect(result.current.map(({text}) => text)).toEqual(['NetSuite']);

        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, value: 'NetSuite'}],
        });
        rerender({query: 'exported-to:NetSuite exported-to:'});
        expect(result.current.map(({text}) => text)).toEqual(['template:NetSuite']);
        if (originalImplementation) {
            jest.mocked(useExportedToFilterOptions).mockImplementation(originalImplementation);
        }
    });

    it('returns empty array when autocompleteKey is undefined (empty query)', () => {
        parseForAutocomplete.mockReturnValue({autocomplete: null, ranges: []});

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: ''}));

        expect(result.current).toEqual([]);
    });

    it.each([
        ['workspace:"USD Workspace" exported-to:', undefined, ['usd'], false],
        ['workspace:"CAD Workspace" exported-to:', undefined, ['cad'], false],
        ['workspace:usd exported-to:', undefined, ['usd'], false],
        ['-workspace:"CAD Workspace" exported-to:', undefined, ['cad'], true],
        ['workspace:"USD Workspace" -workspace:"CAD Workspace" exported-to:', undefined, ['usd'], false],
        ['-workspace:"CAD Workspace" workspace:"USD Workspace" exported-to:', undefined, ['usd'], false],
        ['workspace:"CAD Workspace" -workspace:"USD Workspace" exported-to:', undefined, ['cad'], false],
        ['-workspace:"USD Workspace" workspace:"CAD Workspace" exported-to:', undefined, ['cad'], false],
        ['workspace:"CAD Workspace" -workspace:"CAD Workspace" exported-to:', undefined, [], false],
        ['workspace:usd workspace:cad exported-to:', undefined, [], false],
        ['-workspace:usd -workspace:cad exported-to:', undefined, ['usd', 'cad'], true],
        ['workspace:"USD Workspace","CAD Workspace" exported-to:', undefined, ['usd', 'cad'], false],
        [
            'workspace:"Same name","Same name" exported-to:',
            {[`${CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID}:Same name`]: 'usd', [`${CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID}:Same name:1`]: 'cad'},
            ['usd', 'cad'],
            false,
        ],
        ['exported-to:', undefined, undefined, false],
    ] as const)('scopes exported-to options to the typed query %s', (query, substitutions, expectedPolicyIDs, isNegated) => {
        // Given both USD and CAD workspaces and the real autocomplete parser
        parseForAutocomplete.mockImplementation(jest.requireActual<typeof SearchAutocompleteUtils>('@libs/SearchAutocompleteUtils').parseForAutocomplete);
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}usd`]: createMock<Policy>({id: 'usd', name: 'USD Workspace', outputCurrency: CONST.CURRENCY.USD}),
            [`${ONYXKEYS.COLLECTION.POLICY}cad`]: createMock<Policy>({id: 'cad', name: 'CAD Workspace', outputCurrency: CONST.CURRENCY.CAD}),
        };

        // When a workspace is typed or selected without submitting the search
        renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: query, policies, autocompleteSubstitutions: substitutions}));

        // Then the export options receive the typed scope, including an explicit all-workspaces override
        expect(useExportedToFilterOptions).toHaveBeenLastCalledWith({value: expectedPolicyIDs, isNegated});
    });

    it('returns empty array when parseForAutocomplete returns undefined', () => {
        parseForAutocomplete.mockReturnValue(undefined);

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'random text'}));

        expect(result.current).toEqual([]);
    });

    it('keeps the same empty array reference across renders and hook instances', () => {
        parseForAutocomplete.mockReturnValue({autocomplete: null, ranges: []});

        // Each render builds a fresh params object, mirroring a parent re-render.
        const {result: first, rerender} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: ''}));
        const firstResult = first.current;
        rerender({});

        const {result: second} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: ''}));

        expect(first.current).toBe(firstResult);
        expect(second.current).toBe(firstResult);
    });

    it('returns tag suggestions when autocomplete key is tag', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, value: 'eng'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'tag:eng'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TAG);
        expect(result.current.at(0)?.mapKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
    });

    it('returns recent tags when autocomplete value is empty', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, value: ''},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'tag:'}));

        expect(result.current.length).toBe(2);
    });

    it('returns category suggestions when autocomplete key is category', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'tra'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'category:tra'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.CATEGORY);
    });

    it('loads category data when a pasted query contains a completed category filter', async () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = false;
        parseForAutocomplete.mockReturnValue({
            autocomplete: null,
            ranges: [
                {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 0, length: 12},
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'SecondTesting', start: 13, length: 22},
            ],
        });

        renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense category:SecondTesting'}));

        await waitFor(() => expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(1));
    });

    it('retries loading category data when category autocomplete is reopened after a failure', async () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = false;
        parseForAutocomplete.mockImplementation((query: string) => ({
            autocomplete: {
                key: query.startsWith('category:') ? CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY : CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
                value: 'tra',
            },
            ranges: [],
        }));

        const {rerender} = renderHook(({query}) => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: query}), {
            initialProps: {query: 'category:t'},
        });

        await waitFor(() => expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(1));

        rerender({query: 'category:tr'});
        expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(1);

        rerender({query: 'tag:t'});
        rerender({query: 'category:tr'});

        await waitFor(() => expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(2));

        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = true;
        rerender({query: 'tag:t'});
        rerender({query: 'category:tra'});

        expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(2);
    });

    it('does not load category data when it is already loaded', () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = true;
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'tra'},
            ranges: [],
        });

        renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'category:tra'}));

        expect(mockedOpenSearchCategoryFiltersPage).not.toHaveBeenCalled();
    });

    it('reloads category data when cache is cleared while a category query remains open', async () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = false;
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'second'},
            ranges: [],
        });

        const {rerender} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'category:second'}));
        await waitFor(() => expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(1));

        onyxData[ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA] = false;
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = true;
        rerender(undefined);

        delete onyxData[ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA];
        delete onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED];
        rerender(undefined);

        await waitFor(() => expect(mockedOpenSearchCategoryFiltersPage).toHaveBeenCalledTimes(2));
    });

    it('does not load category data while offline', () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = false;
        mockedUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'tra'},
            ranges: [],
        });

        renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'category:tra'}));

        expect(mockedOpenSearchCategoryFiltersPage).not.toHaveBeenCalled();
    });

    it('keeps showing only recent categories when autocomplete value is empty', () => {
        onyxData[ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED] = true;
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: ''},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'category:'}));

        expect(result.current.map((item) => item.text)).toEqual(['Meals', 'Travel']);
    });

    it('returns currency suggestions when autocomplete key is currency', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY, value: 'u'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'currency:u'}));

        expect(result.current.length).toBeGreaterThan(0);
        const currencies = result.current.map((item) => item.text);
        expect(currencies).toContain('USD');
        expect(currencies).toContain('AUD');
        expect(currencies).not.toContain('RETIRED_CURRENCY');
    });

    it('returns participant suggestions when autocomplete key is from', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, value: 'john'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'from:john'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
        expect(result.current.at(0)?.mapKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
    });

    it('returns type suggestions when autocomplete key is type', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: 'exp'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:exp'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TYPE);
    });

    it('suggests bill as a type only when the newDotBillPay beta is enabled', () => {
        // Given a user typing type:b in the search input
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: 'b'},
            ranges: [],
        });

        // When autocomplete suggestions are built without and with the newDotBillPay beta
        const {result: withoutBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, isBillPayBetaEnabled: false, autocompleteQueryValue: 'type:b'}));
        const {result: withBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, isBillPayBetaEnabled: true, autocompleteQueryValue: 'type:b'}));

        // Then bill is suggested only when the beta is enabled
        expect(withoutBeta.current.map((item) => item.text)).not.toContain(CONST.SEARCH.DATA_TYPES.BILL);
        expect(withBeta.current.map((item) => item.text)).toContain(CONST.SEARCH.DATA_TYPES.BILL);
    });

    it('suggests travel types by name and searches on their stored values', () => {
        // Given someone typing a travel type the way it reads in the filter list
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE, value: 'car'},
            ranges: [],
        });

        // When the suggestions are built
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'travel-type:car'}));

        // Then the car rental suggestion shows its name but fills in the stored value the backend matches on
        expect(result.current).toEqual([
            {
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TRAVEL_TYPE,
                text: 'search.filters.travelType.car',
                autocompleteID: CONST.SEARCH.TRAVEL_TYPE.CAR,
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE,
            },
        ]);
    });

    it('leaves out travel platforms that are already in the query', () => {
        // Given a query that already filters on Expensify Travel
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM, value: CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL, start: 16, length: 15}],
        });

        // When the platform suggestions are built for the next value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'travel-platform:expensifyTravel,'}));

        // Then every other platform is offered in the filter list's order, without repeating Expensify Travel
        expect(result.current.map((item) => item.autocompleteID)).toEqual(
            Object.values(CONST.SEARCH.TRAVEL_PLATFORM).filter((travelPlatform) => travelPlatform !== CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL),
        );
    });

    it('excludes already autocompleted keys from results', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, value: 'engineering', start: 0, length: 15}],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'tag:engineering tag:'}));

        const tagTexts = result.current.map((item) => item.text.toLowerCase());
        expect(tagTexts).not.toContain('engineering');
    });

    it('limits results to 10 items', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY, value: ''},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'currency:'}));

        expect(result.current.length).toBeLessThanOrEqual(10);
    });

    it('handles continuation detection for multi-word values', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: null,
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, value: 'John', start: 0, length: 9}],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'from:John Doe'}));

        expect(result.current.length).toBeGreaterThan(0);
    });

    it('returns tax rate suggestions when autocomplete key is taxRate', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE, value: 'vat'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'taxRate:vat'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TAX_RATE);
        expect(result.current.at(0)?.mapKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE);
    });

    it('returns status suggestions when autocomplete key is status', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 0, length: 12}],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense status:'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.STATUS);
    });

    it('suggests the trip room statuses for a trip search with the TravelApproval beta', () => {
        // Given a trip search typing a status, with and without the TravelApproval beta
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.TRIP, start: 0, length: 9}],
        });

        // When the suggestions are built
        const {result: withBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, isTravelApprovalBetaEnabled: true, autocompleteQueryValue: 'type:trip status:'}));
        const {result: withoutBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:trip status:'}));

        // Then trip rooms suggest their own statuses, including the approval ones, and the expense search keeps current and past
        expect(withBeta.current.map((suggestion) => suggestion.text)).toEqual(['canceled', 'done', 'outstanding', 'rejected', 'upcoming']);
        expect(withoutBeta.current.map((suggestion) => suggestion.text)).toEqual(['current', 'past']);
    });

    it('suggests no group-by for a trip search with the TravelApproval beta', () => {
        // Given a trip search typing a group-by, since trip rooms can't be grouped
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.TRIP, start: 0, length: 9}],
        });

        // When the suggestions are built with and without the beta
        const {result: withBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, isTravelApprovalBetaEnabled: true, autocompleteQueryValue: 'type:trip group-by:'}));
        const {result: withoutBeta} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:trip group-by:'}));

        // Then trip rooms get none, and the expense search keeps its group-by options
        expect(withBeta.current).toHaveLength(0);
        expect(withoutBeta.current.length).toBeGreaterThan(0);
    });

    it('leaves workflow stage out of the group-by suggestions', () => {
        // Given an expense search typing a group-by, since Search can't group expenses by workflow stage
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY, value: ''},
            ranges: [],
        });

        // When the suggestions are built
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'group-by:'}));

        // Then the Search group-bys are suggested, without workflow stage
        const suggestions = result.current.map((suggestion) => suggestion.text);
        expect(suggestions).toContain(CONST.SEARCH.GROUP_BY.FROM);
        expect(suggestions).not.toContain(CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE);
    });

    it.each([
        ['', true],
        ['', false],
        ['vio', false],
    ] as const)('filters group-by suggestions for "%s" when violation search availability is %s', (value, shouldShowViolations) => {
        // Given violation search availability reflects the user's accessible group workspaces, independently of Rules
        getHasOptionAvailability.mockReturnValueOnce({
            shouldShowTag: true,
            shouldShowCategory: true,
            shouldShowViolations,
        });
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY, value},
            ranges: [],
        });

        // When the user types a group-by value in the search input
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: `group-by:${value}`}));

        // Then Violation is only offered with an accessible group workspace, while other matching groupings remain available
        const suggestions = result.current.map((suggestion) => suggestion.text);
        expect(suggestions.includes(CONST.SEARCH.GROUP_BY.VIOLATION)).toBe(shouldShowViolations);
        if (!value) {
            expect(suggestions).toContain(CONST.SEARCH.GROUP_BY.FROM);
        }
    });

    it('removes the violation group-by suggestion when the last group workspace is removed', () => {
        // Given an accessible group workspace with Rules off still supports violation search
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({id: '1', type: CONST.POLICY.TYPE.TEAM, areRulesEnabled: false})};
        getHasOptionAvailability.mockReturnValueOnce({shouldShowTag: true, shouldShowCategory: true, shouldShowViolations: true});
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY, value: ''},
            ranges: [],
        });
        const {result, rerender} = renderHook((props: Pick<Params, 'policies'>) => useAutocompleteSuggestions({...defaultParams, ...props, autocompleteQueryValue: 'group-by:'}), {
            initialProps: {policies},
        });
        expect(getHasOptionAvailability).toHaveBeenLastCalledWith(policies);
        expect(result.current.map((suggestion) => suggestion.text)).toContain(CONST.SEARCH.GROUP_BY.VIOLATION);

        // When that workspace is removed while the search input stays open
        getHasOptionAvailability.mockReturnValueOnce({shouldShowTag: false, shouldShowCategory: false, shouldShowViolations: false});
        rerender({policies: {}});

        // Then the suggestions use the updated workspaces and retain other grouping choices
        expect(getHasOptionAvailability).toHaveBeenLastCalledWith({});
        expect(result.current.map((suggestion) => suggestion.text)).not.toContain(CONST.SEARCH.GROUP_BY.VIOLATION);
        expect(result.current.map((suggestion) => suggestion.text)).toContain(CONST.SEARCH.GROUP_BY.FROM);
    });

    it('returns empty array for date key (presets filter)', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, value: 'to'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'date:to'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE);
    });

    it('suggests date presets after anyApproval:', () => {
        // Given the user has typed the anyApproval filter key with no value yet
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL, value: ''},
            ranges: [],
        });

        // When the autocomplete suggestions are computed for that query
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'anyApproval:'}));

        // Then the date presets are suggested for the anyApproval key, since it is a date filter like the other date keys
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL);
        expect(result.current.map((item) => item.text)).toEqual(['today', 'yesterday', 'lastWeek', 'lastMonth'].sort());
        expect(getUserFriendlyKey).toHaveBeenCalledWith(CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL);
    });

    it('suggests date presets after exportFailed:', () => {
        // Given the user has typed the exportFailed filter key with no value yet
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, value: ''},
            ranges: [],
        });

        // When the autocomplete suggestions are computed for that query
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'exportFailed:'}));

        // Then the date presets are suggested for the exportFailed key, because it is a date filter like the other date keys
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED);
        expect(result.current.map((item) => item.text)).toEqual(['today', 'yesterday', 'lastWeek', 'lastMonth'].sort());
        expect(getUserFriendlyKey).toHaveBeenCalledWith(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED);
    });

    it('suggests date presets after exportFailed: on an explicit expense-report type', () => {
        // Given a query with type:expense-report, which supports the exportFailed filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, start: 0, length: 19}],
        });

        // When the user starts typing an exportFailed value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense-report exportFailed:'}));

        // Then the date presets are still suggested, because the expense-report type supports exportFailed
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED);
    });

    it('suggests date presets after exportFailed: on an explicit expense type', () => {
        // Given a query with type:expense, which supports the exportFailed filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 0, length: 12}],
        });

        // When the user starts typing an exportFailed value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense exportFailed:'}));

        // Then the date presets are still suggested, because the expense type supports exportFailed
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED);
    });

    it('returns boolean suggestions for reimbursable key', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE, value: ''},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'reimbursable:'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE);
    });

    it('returns yes and no suggestions for declined key', () => {
        // Given the user has typed the declined key with no value yet
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED, value: ''},
            ranges: [],
        });

        // When suggestions are computed
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'declined:'}));

        // Then both boolean values are suggested for the declined key
        expect(result.current.map((suggestion) => suggestion.text)).toEqual([CONST.SEARCH.BOOLEAN.NO, CONST.SEARCH.BOOLEAN.YES]);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED);
    });

    it('returns yes and no suggestions for held key', () => {
        // Given the user has typed the held key with no value yet
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD, value: ''},
            ranges: [],
        });

        // When suggestions are computed
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'held:'}));

        // Then both boolean values are suggested for the held key
        expect(result.current.map((suggestion) => suggestion.text)).toEqual([CONST.SEARCH.BOOLEAN.NO, CONST.SEARCH.BOOLEAN.YES]);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD);
    });

    it('returns in: suggestions for chat reports', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: 'gen'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'in:gen'}));

        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.IN);
        expect(result.current.at(0)?.mapKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.IN);
    });

    it('returns empty for in: with empty value when keys already completed', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: 'general', start: 0, length: 10}],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'in:general in:'}));

        expect(result.current).toEqual([]);
    });

    it('returns no in: suggestions when the query has an explicit type that does not support in:', () => {
        // Given a query with type:expense, which does not support the in: filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 0, length: 12}],
        });

        // When the user starts typing an in: value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense in:'}));

        // Then no chat suggestions are shown, because selecting one would build a query that can never match any expense
        expect(result.current).toEqual([]);
        expect(mockedGetSearchOptions).not.toHaveBeenCalled();
    });

    it('returns in: suggestions when the query has an explicit type that supports in:', () => {
        // Given a query with type:chat, which supports the in: filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.CHAT, start: 0, length: 9}],
        });

        // When the user starts typing an in: value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:chat in:'}));

        // Then chat suggestions are still shown
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.IN);
    });

    it('uses the last type filter to decide whether to show in: suggestions', () => {
        // Given a query with type:expense followed by type:chat, where the search parser uses the last type (chat)
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: ''},
            ranges: [
                {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 0, length: 12},
                {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.CHAT, start: 13, length: 9},
            ],
        });

        // When the user starts typing an in: value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense type:chat in:'}));

        // Then chat suggestions are shown, because the query that runs is a chat search
        expect(result.current.length).toBeGreaterThan(0);
        expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.IN);
    });

    it('hides in: suggestions when the last type filter does not support in:', () => {
        // Given a query with type:chat followed by type:expense, where the search parser uses the last type (expense)
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, value: ''},
            ranges: [
                {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.CHAT, start: 0, length: 9},
                {key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE, start: 10, length: 12},
            ],
        });

        // When the user starts typing an in: value
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:chat type:expense in:'}));

        // Then no chat suggestions are shown, because the query that runs is an expense search
        expect(result.current).toEqual([]);
        expect(mockedGetSearchOptions).not.toHaveBeenCalled();
    });

    it('hides category suggestions when the query type does not support categories', () => {
        // Given a chat search query where the user starts typing a category filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.CHAT, start: 0, length: 9}],
        });

        // When autocomplete suggestions are computed
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:chat category:'}));

        // Then no category suggestions are returned
        expect(result.current).toEqual([]);
    });

    it('hides expense-type suggestions when the query type is expense-report', () => {
        // Given an expense-report search query where the user starts typing an expense-type filter
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE, value: ''},
            ranges: [{key: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, value: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, start: 0, length: 19}],
        });

        // When autocomplete suggestions are computed
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'type:expense-report expense-type:'}));

        // Then no expense-type suggestions are returned
        expect(result.current).toEqual([]);
    });

    it('returns empty array for unknown autocomplete key', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: 'unknownKey', value: 'test'},
            ranges: [],
        });

        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'unknownKey:test'}));

        expect(result.current).toEqual([]);
    });

    test.each(['createdBy:alice', 'ReportID:123', 'TAXRATE:20', 'report-field-Custom:value'])('consumes real non-canonical parser keys in %s', (query) => {
        // Given the generated parser rather than the existing scenario stub.
        parseForAutocomplete.mockImplementation(jest.requireActual<typeof SearchAutocompleteUtils>('@libs/SearchAutocompleteUtils').parseForAutocomplete);
        // When the production hook consumes a key without a suggestion branch.
        const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: query}));
        // Then it returns no suggestions without narrowing the parser to canonical keys.
        expect(result.current).toEqual([]);
        expect(parseForAutocomplete).toHaveBeenCalledWith(query);
    });

    it.each([
        'workspace:"Test Workspace","Test Workspace",',
        'workspace:"Test Workspace" -workspace:"Test Workspace" workspace:',
        'workspace:"Test Workspace" workspace:"Test Workspace" workspace:',
    ])('excludes every selected duplicate-name workspace in %s', (query) => {
        // Given two selected workspaces whose display names collide but whose IDs differ.
        parseForAutocomplete.mockImplementation(jest.requireActual<typeof SearchAutocompleteUtils>('@libs/SearchAutocompleteUtils').parseForAutocomplete);
        const policies: NonNullable<OnyxCollection<Policy>> = {
            first: createMock<Policy>({id: 'A', name: 'Test Workspace'}),
            second: createMock<Policy>({id: 'B', name: 'Test Workspace'}),
            third: createMock<Policy>({id: 'C', name: 'Test Workspace'}),
        };
        // When the production branch resolves occurrences by the existing indexed substitution keys.
        const {result} = renderHook(() =>
            useAutocompleteSuggestions({
                ...defaultParams,
                autocompleteQueryValue: query,
                policies,
                autocompleteSubstitutions: Object.fromEntries([
                    ['policyID:Test Workspace', 'A'],
                    ['policyID:Test Workspace:1', 'B'],
                ]),
            }),
        );
        // Then only the unselected policy remains despite the repeated display value.
        expect(result.current).toHaveLength(1);
        expect(result.current.at(0)).toMatchObject({autocompleteID: 'C', text: 'Test Workspace'});
    });

    it('excludes already selected workspaces by policy ID when names are duplicated', () => {
        parseForAutocomplete.mockReturnValue({
            autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, value: 'test workspace'},
            ranges: [
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, value: 'Test Workspace', start: 0, length: 24},
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, value: 'Test Workspace', start: 25, length: 24},
            ],
        });

        const policiesWithSameName: NonNullable<OnyxCollection<Policy>> = {
            policyOne: createMock<Policy>({id: 'policyA', name: 'Test Workspace'}),
            policyTwo: createMock<Policy>({id: 'policyB', name: 'Test Workspace'}),
            policyThree: createMock<Policy>({id: 'policyC', name: 'Test Workspace'}),
        };

        const {result} = renderHook(() =>
            useAutocompleteSuggestions({
                ...defaultParams,
                autocompleteQueryValue: 'workspace:"Test Workspace","Test Workspace"',
                policies: policiesWithSameName,
                autocompleteSubstitutions: Object.fromEntries([
                    ['policyID:Test Workspace', 'policyA'],
                    ['policyID:Test Workspace:1', 'policyB'],
                ]),
            }),
        );

        expect(result.current).toHaveLength(1);
        expect(result.current.at(0)?.autocompleteID).toBe('policyC');
        expect(result.current.at(0)?.text).toBe('Test Workspace');
    });

    /* eslint-disable hosted/naming-convention -- test fixtures use accountID-keyed maps and email-keyed exclusion records */
    describe('Expensify team exclusions on user-filter autocomplete', () => {
        const personalDetailsWithMix = {
            '1': {accountID: 1, login: 'am@expensify.com'},
            '2': {accountID: 2, login: 'guide@team.expensify.com'},
            '3': {accountID: 3, login: 'customer@acme.com'},
        };

        const lastSearchOptionsCallExclusions = (): Record<string, boolean> | undefined => {
            return mockedGetSearchOptions.mock.calls.at(-1)?.[0]?.excludeFromSuggestionsOnly;
        };

        it('passes Expensify-team exclusions to getSearchOptions for from: autocomplete', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, value: ''},
                ranges: [],
            });
            getExpensifyTeamExclusions.mockReturnValue({'am@expensify.com': true, 'guide@team.expensify.com': true});

            renderHook(() =>
                useAutocompleteSuggestions({
                    ...defaultParams,
                    autocompleteQueryValue: 'from:',
                    currentUserEmail: 'customer@acme.com',
                    personalDetails: personalDetailsWithMix,
                }),
            );

            expect(lastSearchOptionsCallExclusions()).toEqual({'am@expensify.com': true, 'guide@team.expensify.com': true});
        });

        it('passes Expensify-team exclusions to getSearchOptions for to: autocomplete as well', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, value: ''},
                ranges: [],
            });
            getExpensifyTeamExclusions.mockReturnValue({'am@expensify.com': true});

            renderHook(() =>
                useAutocompleteSuggestions({
                    ...defaultParams,
                    autocompleteQueryValue: 'to:',
                    currentUserEmail: 'customer@acme.com',
                    personalDetails: personalDetailsWithMix,
                }),
            );

            expect(lastSearchOptionsCallExclusions()).toEqual({'am@expensify.com': true});
        });

        it('passes an empty exclusion map when the helper returns nothing', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, value: ''},
                ranges: [],
            });
            getExpensifyTeamExclusions.mockReturnValue({});

            renderHook(() =>
                useAutocompleteSuggestions({
                    ...defaultParams,
                    autocompleteQueryValue: 'from:',
                    currentUserEmail: 'customer@acme.com',
                    personalDetails: personalDetailsWithMix,
                }),
            );

            expect(lastSearchOptionsCallExclusions()).toEqual({});
        });
    });
    /* eslint-enable hosted/naming-convention */

    describe('approval-change autocomplete', () => {
        it('suggests the approval changes that match and are not already picked', () => {
            // Given "reassign" is already in the approval change filter and the user typed "s" for the next value
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE, value: 's'},
                ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE, length: 8, start: 16, value: 'reassign'}],
            });

            // When the suggestions are built
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'approval-change:reassign,s'}));

            // Then the other approval changes containing "s" are suggested, under the user-friendly key
            expect(result.current.map((item) => item.text)).toEqual(['bypass']);
            expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.APPROVAL_CHANGE);
        });
    });

    describe('approval-type autocomplete', () => {
        it('suggests the approval types that match and are not already picked', () => {
            // Given "self" is already in the approval type filter and the user typed "e" for the next value
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE, value: 'e'},
                ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE, length: 4, start: 14, value: 'self'}],
            });

            // When the suggestions are built
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'approval-type:self,e'}));

            // Then the other approval types containing "e" are suggested in order, under the user-friendly key
            expect(result.current.map((item) => item.text)).toEqual(['independent', 'none']);
            expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.APPROVAL_TYPE);
        });
    });

    describe('withdrawal-status autocomplete', () => {
        it('returns all settlement statuses when value is empty', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS, value: ''},
                ranges: [],
            });

            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'withdrawal-status:'}));

            const values = result.current.map((item) => item.text).sort();
            expect(values).toEqual(['cleared', 'failed', 'never', 'pending']);
            expect(result.current.at(0)?.filterKey).toBe(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.WITHDRAWAL_STATUS);
        });

        it('narrows to matching prefix', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS, value: 'pe'},
                ranges: [],
            });

            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'withdrawal-status:pe'}));

            expect(result.current).toHaveLength(1);
            expect(result.current.at(0)?.text).toBe('pending');
        });

        it('excludes already-selected values', () => {
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS, value: ''},
                ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS, length: 7, start: 18, value: 'pending'}],
            });

            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, autocompleteQueryValue: 'withdrawal-status:pending,'}));

            const values = result.current.map((item) => item.text).sort();
            expect(values).toEqual(['cleared', 'failed', 'never']);
        });
    });

    describe('violation autocomplete', () => {
        // Stand-in translations whose words never appear in the raw violation names, so a match proves the label was searched
        const violationLabels = new Map<string, string>([
            ['violations.shortName.missingCategory', 'Category absent'],
            ['violations.shortName.missingTag', 'Tag absent'],
            ['violations.shortName.overLimit', 'Spending ceiling passed'],
        ]);
        const translate: Params['translate'] = (key, ...parameters) => violationLabels.get(key) ?? String([key, ...parameters].at(0));

        it('suggests translated names and keeps the raw violation name as the value sent to the backend', () => {
            // Given the user types a word that only appears in the translated labels, not in the raw violation names
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: 'absent'},
                ranges: [],
            });

            // When autocomplete runs
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, translate, autocompleteQueryValue: 'violation:absent'}));

            // Then the suggestions match and show the translated label, while the substitution map gets the raw name Auth matches on
            expect(result.current).toEqual([
                {
                    filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.VIOLATION,
                    text: 'Category absent',
                    autocompleteID: CONST.VIOLATIONS.MISSING_CATEGORY,
                    mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                },
                {
                    filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.VIOLATION,
                    text: 'Tag absent',
                    autocompleteID: CONST.VIOLATIONS.MISSING_TAG,
                    mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                },
            ]);
        });

        it('still matches the raw violation name so people who know the backend names can type them', () => {
            // Given the user types the start of the raw name rather than the translated label
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: 'missingCat'},
                ranges: [],
            });

            // When autocomplete runs
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, translate, autocompleteQueryValue: 'violation:missingCat'}));

            // Then the matching violation is still offered under its translated label
            expect(result.current.map((item) => item.text)).toEqual(['Category absent']);
        });

        it('excludes a violation that is already in the query', () => {
            // Given "Category absent" is already selected and the user starts the next value
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: 'absent'},
                ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, length: 15, start: 10, value: 'Category absent'}],
            });

            // When autocomplete runs
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, translate, autocompleteQueryValue: 'violation:"Category absent",absent'}));

            // Then only the violation that is not selected yet is offered
            expect(result.current.map((item) => item.text)).toEqual(['Tag absent']);
        });

        it('excludes a violation that was typed by its raw name', () => {
            // Given the user typed the raw name missingCategory instead of picking the translated label, then started the next value
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: 'absent'},
                ranges: [{key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, length: 15, start: 10, value: CONST.VIOLATIONS.MISSING_CATEGORY}],
            });

            // When autocomplete runs
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, translate, autocompleteQueryValue: 'violation:missingCategory,absent'}));

            // Then the same violation is not offered again under its label, which would put it in the query twice
            expect(result.current.map((item) => item.text)).toEqual(['Tag absent']);
        });

        it('suggests nothing when the user has no accessible group workspace', () => {
            // Given no accessible group workspace, so the advanced filters hide the violation row too
            getHasOptionAvailability.mockReturnValueOnce({shouldShowTag: true, shouldShowCategory: true, shouldShowViolations: false});
            parseForAutocomplete.mockReturnValue({
                autocomplete: {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: ''},
                ranges: [],
            });

            // When autocomplete runs
            const {result} = renderHook(() => useAutocompleteSuggestions({...defaultParams, translate, autocompleteQueryValue: 'violation:'}));

            // Then no violation names are suggested
            expect(result.current).toEqual([]);
        });
    });
});
