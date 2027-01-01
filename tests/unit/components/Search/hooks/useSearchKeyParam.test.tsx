import {renderHook} from '@testing-library/react-native';

import useSearchKeyParam from '@components/Search/hooks/useSearchKeyParam';

import {EXPENSE_REPORT_TODO_SEARCH_KEYS, FLAT_NAV_ONLY_SEARCH_KEYS, savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildQueryStringFromFilterFormValues, buildQueryStringWithResetFilters, buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches, omitSuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type * as ReactNavigation from '@react-navigation/native';

const SAVED_SEARCH_ID = '100';
const OTHER_SAVED_SEARCH_ID = '200';

// The default query string of the "Reconciliation" suggested search, without its `withdrawn` default filter.
const RECONCILIATION_QUERY_WITHOUT_WITHDRAWN =
    `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} ` +
    `${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY}:${CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN} ` +
    `${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER}:${CONST.SEARCH.SORT_ORDER.DESC} ` +
    `${CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW}:${CONST.SEARCH.VIEW.TABLE} ` +
    `${CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY}:${CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID} ` +
    `${CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE}:${CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT}`;

// The default query string of the "Reconciliation" suggested search.
const RECONCILIATION_QUERY = `${RECONCILIATION_QUERY_WITHOUT_WITHDRAWN} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN}:${CONST.SEARCH.DATE_PRESETS.LAST_MONTH}`;

type FocusedScreen = {name: string; params: {searchKey?: string}};

let mockFocusedScreen: FocusedScreen | undefined;
let mockAccountID = 1;
let mockCanSendInvoice = true;
let mockHasBills = true;
const mockUseOnyx = jest.fn<[unknown], [key: string]>();
const mockUseBillSearchVisibility = jest.fn((shouldWatch = true, shouldStayIdleWhileNotWatching = false) => {
    const hasBills = shouldStayIdleWhileNotWatching && !shouldWatch ? false : mockHasBills;
    return {hasBills, hasBillReports: hasBills, hasBillAwaitingApproval: false, hasStandaloneInvoice: false};
});

// Mirrors `CommonActions.setParams`, which merges into the focused route's params, so that a param the hook
// writes is read back by the next render the way it would be in the app.
const mockSetParams = jest.fn<void, [params: {searchKey?: string}]>((params) => {
    if (!mockFocusedScreen) {
        return;
    }
    mockFocusedScreen = {...mockFocusedScreen, params: {...mockFocusedScreen.params, ...params}};
});

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {setParams: (params: {searchKey?: string}) => mockSetParams(params)},
    getDeepestFocusedScreen: () => mockFocusedScreen,
}));

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {...actual, useNavigation: () => ({getState: () => undefined})};
});

jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: (selector: (state: unknown) => unknown) => selector(undefined),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => mockUseOnyx(key),
}));

jest.mock('@hooks/useCanSendInvoice', () => ({
    __esModule: true,
    default: () => mockCanSendInvoice,
}));

jest.mock('@hooks/useBillSearchVisibility', () => ({
    __esModule: true,
    default: (shouldWatch?: boolean, shouldStayIdleWhileNotWatching?: boolean) => mockUseBillSearchVisibility(shouldWatch, shouldStayIdleWhileNotWatching),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: mockAccountID}),
}));

function mockSearchScreenFocused({searchKey}: {searchKey?: string} = {}) {
    mockFocusedScreen = {name: SCREENS.SEARCH.ROOT, params: {searchKey}};
}

function mockNavigationBlurred() {
    mockFocusedScreen = {name: SCREENS.SEARCH.ADVANCED_FILTERS_RHP, params: {}};
}

function getRouteSearchKey() {
    return mockFocusedScreen?.params.searchKey;
}

function mockOnyx(data: Record<string, unknown> = {}) {
    mockUseOnyx.mockImplementation((key: string) => [data[key]]);
}

function mockSearchFilter(query: string) {
    return {query, timestamp: '2026-08-21 00:00:00.000'};
}

/**
 * Renders the hook for `query` on a focused search screen carrying `searchKey`. `rerender` takes the next query,
 * the way a `setParams({q})` reaches the hook through its caller, and leaves the route param as it is.
 */
function renderSearchKeyParam(
    query: string,
    {searchKey, isFlatNavBetaEnabled = true, canSendInvoice = true, hasBills = true}: {searchKey?: string; isFlatNavBetaEnabled?: boolean; canSendInvoice?: boolean; hasBills?: boolean} = {},
) {
    mockSearchScreenFocused({searchKey});
    mockCanSendInvoice = canSendInvoice;
    mockHasBills = hasBills;
    // Without the beta the provider hands the hook the suggested searches without the flatNav only ones
    const getAvailableSuggestedSearches = () => (isFlatNavBetaEnabled ? getSuggestedSearches() : omitSuggestedSearches(getSuggestedSearches(), FLAT_NAV_ONLY_SEARCH_KEYS));
    return renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), getAvailableSuggestedSearches()), {initialProps: query});
}

describe('useSearchKeyParam', () => {
    beforeEach(() => {
        mockFocusedScreen = undefined;
        mockAccountID = 1;
        mockCanSendInvoice = true;
        mockHasBills = true;
        mockUseOnyx.mockReset();
        // `mockClear`, not `mockReset`: the latter would strip the merge implementation.
        mockSetParams.mockClear();
        mockUseBillSearchVisibility.mockClear();
        mockOnyx();
    });

    describe('initial currentSearchKey', () => {
        it('matches a suggested search by its default query', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('resolves an existing Violations by submitter query to its search key', () => {
            // Given Violations by submitter is no longer a Spend menu entry, but the suggested search is still defined
            const violationsQuery = getSuggestedSearches()[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER].searchQuery;

            // When that query is the current search
            const {result} = renderSearchKeyParam(violationsQuery);

            // Then it keeps the Violations by submitter key instead of falling back to Expenses
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);
        });

        it('matches a suggested search by its last (SEARCH_FILTERS) query', () => {
            mockOnyx({[ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.SUBMIT]: mockSearchFilter(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Zulu`)}});

            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Zulu`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        });

        it('ignores a last query that is stored in the legacy string format', () => {
            mockOnyx({[ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.SUBMIT]: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Zulu`}});

            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Zulu`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('matches a suggested search by its default query even when the last query exists', () => {
            mockOnyx({
                [ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]: mockSearchFilter(`${RECONCILIATION_QUERY} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM}:123`)},
            });

            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('matches a saved search by its default query', () => {
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}}});

            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('matches a saved search by its last (SEARCH_FILTERS) query', () => {
            const savedSearchKey = savedSearchIDToSearchKey(SAVED_SEARCH_ID);
            mockOnyx({
                [ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}},
                [ONYXKEYS.SEARCH_FILTERS]: {[savedSearchKey]: mockSearchFilter(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Starbucks`)},
            });

            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Starbucks`);

            expect(result.current.currentSearchKey).toBe(savedSearchKey);
        });

        it('matches a saved search by its default query even when the last query exists', () => {
            const savedSearchKey = savedSearchIDToSearchKey(SAVED_SEARCH_ID);
            mockOnyx({
                [ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}},
                [ONYXKEYS.SEARCH_FILTERS]: {[savedSearchKey]: mockSearchFilter(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Starbucks`)},
            });

            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(savedSearchKey);
        });

        it('falls back to the generic expenses key when the type is expense and nothing matches', () => {
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('falls back to the generic reports key when the type is expense report and nothing matches', () => {
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('resolves reports from the user to My reports and reports from anyone else to Reports', () => {
            // Given a user with the flatNav beta, who has the My reports search
            const suggestedSearches = getSuggestedSearches(42);
            mockSearchScreenFocused();

            // When the current search lists reports from the user, then reports from someone else
            const {result, rerender} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:42`,
            });
            const keyForUser = result.current.currentSearchKey;
            const defaultQueryHashForUser = result.current.currentDefaultSearchQueryJSON?.hash;
            rerender(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:7`);

            // Then only the user's own reports carry the My reports name, since the similar-search hash ignores the submitter
            expect(keyForUser).toBe(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
            expect(defaultQueryHashForUser).toBe(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS].hash);
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('resolves reports from the user to My reports when the last Reports query has a submitter filter', () => {
            // Given a user with the flatNav beta who last filtered Reports by another submitter, which makes the last Reports query similar to any query with a from: filter
            mockOnyx({[ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.REPORTS]: mockSearchFilter(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:7`)}});
            const suggestedSearches = getSuggestedSearches(42);
            mockSearchScreenFocused();

            // When the current search lists reports from the user, then reports from a third submitter
            const {result, rerender} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:42`,
            });
            const keyForUser = result.current.currentSearchKey;
            rerender(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:9`);

            // Then the user's own reports are My reports, because it is matched ahead of Reports, and the other submitter's reports stay Reports
            expect(keyForUser).toBe(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('resolves reports from the user to Reports without the flatNav beta', () => {
            // Given a user without the flatNav beta, whom the provider hands no My reports search
            const suggestedSearches = omitSuggestedSearches(getSuggestedSearches(42), FLAT_NAV_ONLY_SEARCH_KEYS);
            mockSearchScreenFocused();

            // When the current search lists reports from the user
            const {result} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:42`,
            });

            // Then it is a filtered Reports search, so the Reports tab stays selected and the query differs from its default and can be saved
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REPORTS]?.hash);
        });

        it('replaces a My reports key in the route without the flatNav beta', () => {
            // Given a link to My reports opened by a user without the flatNav beta, whom the provider hands no My reports search
            const suggestedSearches = omitSuggestedSearches(getSuggestedSearches(42), FLAT_NAV_ONLY_SEARCH_KEYS);
            mockSearchScreenFocused({searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

            // When the hook resolves the key of the search
            const {result} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:42`,
            });

            // Then the key of a search the user doesn't have is dropped for Reports, in the hook and in the route
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('keeps a My reports key in the route while the user has the search', () => {
            // Given a link to My reports, with the search handed in by the provider, as it is while the betas load and after they enable flatNav
            const suggestedSearches = getSuggestedSearches(42);
            mockSearchScreenFocused({searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

            // When the hook resolves the key of the search
            const {result} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} from:42`,
            });

            // Then the search stays My reports and Reports is never written to the route, because Reports is valid for any
            // expense report query and would stay there for good
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
            expect(mockSetParams).not.toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS});
        });

        it('is undefined when the type has no generic key and nothing matches', () => {
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.CHAT}`);

            expect(result.current.currentSearchKey).toBeUndefined();
        });

        it('falls back to the Invoices key for an invoice search with the flatNav beta', () => {
            // Given a user with the flatNav beta, who has the Invoices search
            // When an invoice search that matches no other search is opened
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.INVOICE} merchant:Amazon`);

            // Then it is the Invoices search, so the flat nav highlights the Invoices row
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.INVOICES);
        });

        it('stays keyless for an invoice search with the flatNav beta when the user cannot send invoices', () => {
            // Given a user with the flatNav beta who cannot send invoices, so the Invoices section is hidden
            // When an invoice search is opened, e.g. from the Type filter for an invoice they received
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.INVOICE}`, {canSendInvoice: false});

            // Then it has no search key, so the tab bar doesn't highlight More for a section the More menu doesn't list
            expect(result.current.currentSearchKey).toBeUndefined();
        });

        it('ignores an Invoices route param with the flatNav beta when the user cannot send invoices', () => {
            // Given a user with the flatNav beta who cannot send invoices, sent to an invoice search with the Invoices key by a link
            // When the search is opened
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.INVOICE}`, {searchKey: CONST.SEARCH.SEARCH_KEYS.INVOICES, canSendInvoice: false});

            // Then the key is dropped from the search and the route, since the user does not see the Invoices section
            expect(result.current.currentSearchKey).toBeUndefined();
            expect(getRouteSearchKey()).toBeUndefined();
        });

        it.each([
            ['the default Invoices query', `type:${CONST.SEARCH.DATA_TYPES.INVOICE}`],
            ['an invoice query with other filters', `type:${CONST.SEARCH.DATA_TYPES.INVOICE} merchant:Amazon`],
        ])('stays keyless for %s without the flatNav beta', (_description, query) => {
            // Given a user without the flatNav beta, who does not have the Invoices search
            // When an invoice search is opened
            const {result} = renderSearchKeyParam(query, {isFlatNavBetaEnabled: false});

            // Then it has no search key, as before the Invoices search existed, so its last query and column widths are not
            // stored under a search the user does not have
            expect(result.current.currentSearchKey).toBeUndefined();
        });

        it('ignores an Invoices route param without the flatNav beta', () => {
            // Given a user without the flatNav beta, sent to an invoice search with the Invoices key, as after creating an invoice
            // When the search is opened
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.INVOICE}`, {searchKey: CONST.SEARCH.SEARCH_KEYS.INVOICES, isFlatNavBetaEnabled: false});

            // Then the key is dropped from the search and the route, since the user does not have that search
            expect(result.current.currentSearchKey).toBeUndefined();
            expect(getRouteSearchKey()).toBeUndefined();
        });
    });

    describe('currentDefaultSearchQueryJSON', () => {
        it('exposes the default query of the current suggested search', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(RECONCILIATION_QUERY)?.hash);
        });

        it('exposes the query a saved search was saved with', () => {
            // Given a saved search the user is on
            const savedSearchQuery = `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`;
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: savedSearchQuery, name: 'My search'}}});

            // When the hook resolves the search key of an edited version of that query
            const {result} = renderSearchKeyParam(`${savedSearchQuery} category:Food`, {searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});

            // Then the saved query is the default to compare against, so the edit reads as a change and can be reset
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(savedSearchQuery)?.hash);
        });
    });

    describe('searchKey route param', () => {
        const savedSearches = {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}};

        it.each([...EXPENSE_REPORT_TODO_SEARCH_KEYS])('keeps %s and its Reset defaults when other default filters are cleared', (searchKey) => {
            // Given an explicitly selected to-do tab with its original default query
            const defaultQuery = getSuggestedSearches()[searchKey].searchQuery;
            const {result, rerender} = renderSearchKeyParam(defaultQuery, {searchKey});
            mockSetParams.mockClear();

            // When advanced filters remove the user restriction and add other refinements
            const editedQuery = `type:expense-report action:${searchKey} status:approved policyID:456`;
            rerender(editedQuery);

            // Then the tab and its original Reset defaults survive without writing a Reports key
            expect(result.current.currentSearchKey).toBe(searchKey);
            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(defaultQuery)?.hash);
            expect(mockSetParams).not.toHaveBeenCalled();

            const editedQueryJSON = buildSearchQueryJSON(editedQuery);
            const defaultQueryJSON = result.current.currentDefaultSearchQueryJSON;
            if (!editedQueryJSON) {
                throw new Error('Expected a valid edited query');
            }
            const resetQuery = buildQueryStringWithResetFilters(editedQueryJSON, defaultQueryJSON);
            rerender(resetQuery);
            expect(result.current.currentSearchKey).toBe(searchKey);
            expect(buildSearchQueryJSON(resetQuery)?.hash).toBe(buildSearchQueryJSON(defaultQuery)?.hash);
        });

        it('keeps Approve when a query without To is opened directly', () => {
            // Given a restored Approve query with To cleared
            const query = 'type:expense-report action:approve status:approved';

            // When the route explicitly identifies the Approve tab
            const {result} = renderSearchKeyParam(query, {searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE});

            // Then the hook does not infer Reports from the missing default key
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('keeps Approve and Reset defaults for an expected-empty query after removing To', () => {
            // Given Approve with its original recipient restriction
            const searchKey = CONST.SEARCH.SEARCH_KEYS.APPROVE;
            const defaultQuery = getSuggestedSearches()[searchKey].searchQuery;
            const {result, rerender} = renderSearchKeyParam(defaultQuery, {searchKey});
            mockSetParams.mockClear();

            // When removing To and selecting approved reports that need approval in an unrelated workspace
            // The hook does not consume results; this pins query identity, not the rendered empty state.
            rerender('type:expense-report action:approve status:approved policyID:456');

            // Then an expected-empty query must not fall back to Reports or replace the Reset defaults
            expect(result.current.currentSearchKey).toBe(searchKey);
            expect(getRouteSearchKey()).toBe(searchKey);
            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(defaultQuery)?.hash);
            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('drops Bills keys and stays keyless when the user cannot see the Bills section', () => {
            // Given a user without the newDotBillPay beta or without bills who opens a type:bill link carrying a Bills search key
            // When the search is opened
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.BILL}`, {searchKey: CONST.SEARCH.SEARCH_KEYS.BILLS, hasBills: false});

            // Then the key is dropped so More is not highlighted with no active entry and column widths are not stored under a hidden section
            expect(result.current.currentSearchKey).toBeUndefined();
            expect(getRouteSearchKey()).toBeUndefined();
        });

        it.each([[CONST.SEARCH.SEARCH_KEYS.BILLS], [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE], [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]])(
            'resolves %s while unfocused when a bill report overlay mounts over a bill search',
            (expectedSearchKey) => {
                // Given a user with bills opening a bill report in a new tab so an overlay is focused on top of a bill search
                const suggestedSearches = getSuggestedSearches(123);
                const billQuery = suggestedSearches[expectedSearchKey].searchQuery;
                mockFocusedScreen = {name: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT, params: {}};

                // When the hook mounts while Search is unfocused
                const {result, rerender} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                    initialProps: billQuery,
                });

                // Then bill visibility runs once without staying idle so the background header resolves the Bills key instead of Spend
                expect(mockUseBillSearchVisibility).toHaveBeenLastCalledWith(false, false);
                expect(result.current.currentSearchKey).toBe(expectedSearchKey);
                expect(mockSetParams).not.toHaveBeenCalled();

                // When the bill report closes and Search gains focus
                mockSearchScreenFocused({searchKey: expectedSearchKey});
                rerender(billQuery);

                // Then the search key remains the same without jumping from Spend to Bills
                expect(mockUseBillSearchVisibility).toHaveBeenLastCalledWith(true, false);
                expect(result.current.currentSearchKey).toBe(expectedSearchKey);
            },
        );

        it('keeps an unfocused bill search keyless when the user has no bills', () => {
            // Given a user without bills or without the newDotBillPay beta opening a bill overlay over a type:bill search
            mockHasBills = false;
            mockFocusedScreen = {name: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT, params: {}};

            // When the hook mounts while Search is unfocused
            const {result} = renderHook(() => useSearchKeyParam(buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.BILL}`), getSuggestedSearches()));

            // Then the query stays keyless because bill visibility still evaluates to false
            expect(mockUseBillSearchVisibility).toHaveBeenLastCalledWith(false, false);
            expect(result.current.currentSearchKey).toBeUndefined();
        });

        it('keeps bill visibility idle while unfocused for searches that are not bill searches', () => {
            // Given an expense search mounted behind a focused overlay
            mockNavigationBlurred();

            // When the hook mounts while Search is unfocused
            renderHook(() => useSearchKeyParam(buildSearchQueryJSON(RECONCILIATION_QUERY), getSuggestedSearches()));

            // Then bill visibility stays idle so unrelated tabs do not scan the report collection on mount
            expect(mockUseBillSearchVisibility).toHaveBeenLastCalledWith(false, true);
        });

        it.each([
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:999'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:999'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay'],
        ])('falls back from %s to Bills when to: or payer: changes to %s', (searchKey, editedQuery) => {
            // Given a bill to-do tab whose to: or payer: filter matches the current user (123)
            const suggestedSearches = getSuggestedSearches(123);
            const defaultQuery = suggestedSearches[searchKey].searchQuery;
            mockSearchScreenFocused({searchKey});
            const {result, rerender} = renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches), {
                initialProps: defaultQuery,
            });
            expect(result.current.currentSearchKey).toBe(searchKey);
            mockSetParams.mockClear();

            // When the query updates to another approver or payer, or clears that filter
            rerender(editedQuery);

            // Then the hook does not keep the bill to-do tab selected or re-match it by similarSearchHash, falling back to Bills
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.BILLS);
        });

        it.each(['type:expense-report', 'type:expense-report -action:approve', 'type:expense-report action:pay', 'type:expense action:approve'])(
            'does not retain a stale Approve key for %s',
            (query) => {
                // Given an Approve route whose query no longer has the defining action and type
                // When the hook validates the explicit key
                const {result} = renderSearchKeyParam(query, {searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE});

                // Then it derives the destination rather than trusting the stale Approve key
                expect(result.current.currentSearchKey).not.toBe(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            },
        );

        it('wins over the key derived from the query', () => {
            // The query is the "Reconciliation" default query, so it would otherwise resolve to that key.
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('survives a query change that keeps the default filters and type', () => {
            const {result, rerender} = renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // Tweaking a filter changes `q` but not `searchKey`, and the query still has all the default
            // filters + type, so the key is preserved even though the query no longer matches the search.
            rerender(`${RECONCILIATION_QUERY} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('is ignored when the query drops one of the default filters', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY_WITHOUT_WITHDRAWN, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('is ignored when the query type differs from the default query type', () => {
            const query = RECONCILIATION_QUERY.replace(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE}`, `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}`);

            const {result} = renderSearchKeyParam(query, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('is ignored when it holds something that is not a search key', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: 'notASearchKey'});

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('keeps a saved search key whatever the query is, since a saved search is named by its ID', () => {
            // Given a saved search the user is on
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: savedSearches});

            // When the query drops every filter the search was saved with, and even changes type
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} category:Food`, {searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});

            // Then the key survives: unlike a suggested search, a saved search isn't identified by its filters, so
            // the user stays on it while editing and can still reset or save the edits
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('falls back to the key derived from the query when the param is absent', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('exposes the default query of the search key it resolved to', () => {
            const {result} = renderSearchKeyParam(`${RECONCILIATION_QUERY} merchant:Amazon`, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(result.current.currentDefaultSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(RECONCILIATION_QUERY)?.hash);
        });

        it('keeps the last value while another screen is focused on top of search', () => {
            const query = `${RECONCILIATION_QUERY} merchant:Amazon`;
            const {result, rerender} = renderSearchKeyParam(query, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // An RHP opening over search must not make the key fall back to the derived one, the same way it
            // doesn't drop the query.
            mockNavigationBlurred();
            rerender(query);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('does not retain an unchanged saved search key under a new account', () => {
            // Given a saved search key that ordinary validation would accept in either account
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: savedSearches});
            const query = `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} category:Food`;
            const {result, rerender} = renderSearchKeyParam(query, {searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));

            // When the account changes before navigation removes the old search screen
            mockAccountID = 2;
            rerender(query);
            mockNavigationBlurred();
            rerender(query);

            // Then the previous account's saved key cannot override the key derived from the current query
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('derives the generic key after a filter tweak when the route carries no param', () => {
            // With nothing on the route, the tweaked query no longer matches the search it came from, so the key
            // falls back to the generic one - this is why navigation sites pass `searchKey` explicitly.
            const {result} = renderSearchKeyParam(`${RECONCILIATION_QUERY} merchant:Amazon`);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('distinguishes a search screen without the param from a screen that is not search', () => {
            const {result, rerender} = renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // Navigating to a search that carries no key must drop the previous one rather than keep it.
            mockSearchScreenFocused();
            rerender(RECONCILIATION_QUERY_WITHOUT_WITHDRAWN);

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });
    });

    describe('searchKey route param sync', () => {
        const savedSearches = {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}};

        it('writes the resolved key back when the route carries no param', () => {
            renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(mockSetParams).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});
        });

        it('writes a saved search key back when the route carries no param', () => {
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: savedSearches});

            renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(mockSetParams).toHaveBeenCalledWith({searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});
        });

        it('replaces a param that holds something that is not a search key', () => {
            renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: 'notASearchKey'});

            expect(mockSetParams).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});
        });

        it('replaces a key the query has outgrown', () => {
            // Dropping `withdrawn`, one of the "Reconciliation" default filters, makes it a plain expense search.
            renderSearchKeyParam(RECONCILIATION_QUERY_WITHOUT_WITHDRAWN, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(mockSetParams).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});
        });

        it('clears the param when the query resolves to no key at all', () => {
            renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.CHAT}`, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(mockSetParams).toHaveBeenCalledWith({searchKey: undefined});
        });

        it('leaves a valid param alone', () => {
            renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('leaves a param alone when the query only adds a filter on top of the default ones', () => {
            renderSearchKeyParam(`${RECONCILIATION_QUERY} merchant:Amazon`, {searchKey: CONST.SEARCH.SEARCH_KEYS.RECONCILIATION});

            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('leaves a valid saved search param alone, whatever the query is', () => {
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: savedSearches});

            renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} category:Food`, {searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});

            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('writes the key once and stops, rather than re-dispatching on every render', () => {
            const {result, rerender} = renderSearchKeyParam(RECONCILIATION_QUERY);
            expect(mockSetParams).toHaveBeenCalledTimes(1);

            // The key it wrote lands on the route, and validates against the query, so nothing is written again.
            rerender(RECONCILIATION_QUERY);

            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(mockSetParams).toHaveBeenCalledTimes(1);
        });

        it('does not write the key onto a screen that is not search', () => {
            mockNavigationBlurred();

            renderHook(() => useSearchKeyParam(buildSearchQueryJSON(RECONCILIATION_QUERY), getSuggestedSearches()));

            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('stops writing once another screen is focused on top of search', () => {
            // Mount without a param, so the effect does write once and the blur has something to stop.
            const {rerender} = renderSearchKeyParam(RECONCILIATION_QUERY);
            expect(mockSetParams).toHaveBeenCalledTimes(1);

            mockNavigationBlurred();
            rerender(RECONCILIATION_QUERY);

            expect(mockSetParams).toHaveBeenCalledTimes(1);
        });

        it('never takes back a generic key once it is on the route, because it validates against any expense query', () => {
            // The `expenses` default query carries no filters at all, so `doesQueryMatchDefaultFilterKeysAndType`
            // accepts it for every expense query - including one that is an exact "Reconciliation" match. The write
            // is therefore one-way: whatever key the effect commits can never be revised to a more specific one.
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY, {searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('does not re-dispatch for a query that keeps resolving to no key', () => {
            const query = `type:${CONST.SEARCH.DATA_TYPES.CHAT}`;
            const {rerender} = renderSearchKeyParam(query);
            expect(mockSetParams).toHaveBeenCalledTimes(1);
            expect(mockSetParams).toHaveBeenCalledWith({searchKey: undefined});

            // Clearing the param leaves it absent, so the effect must not read that as a new key to write.
            rerender(query);

            expect(mockSetParams).toHaveBeenCalledTimes(1);
        });

        it('re-writes the key when the query changes while the route still carries no key', () => {
            // A query that resolves to no key leaves the route keyless, which is the one state the effect settles
            // in without the param ever becoming valid. A later query change still has to be written back.
            const {rerender} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.CHAT}`);
            expect(mockSetParams).toHaveBeenLastCalledWith({searchKey: undefined});

            rerender(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(mockSetParams).toHaveBeenLastCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });
    });

    describe('getSearchKeyForQuery', () => {
        it('resolves the key of a query other than the current one', () => {
            const {result} = renderSearchKeyParam(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);

            expect(result.current.getSearchKeyForQuery(buildSearchQueryJSON(RECONCILIATION_QUERY))).toBe(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(result.current.getSearchKeyForQuery(buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Amazon`))).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('resolves a saved search by its query', () => {
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`, name: 'My search'}}});

            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.getSearchKeyForQuery(buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`))).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('is undefined when the query type has no generic key and nothing matches', () => {
            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.getSearchKeyForQuery(buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.CHAT}`))).toBeUndefined();
        });

        it('resolves a query that two saved searches share to the first of them', () => {
            // Nothing stops two saved searches from holding the same query, and a query carries no ID, so it can't
            // say which one the user came from. The first matching ID wins - the key is a property of the query.
            const query = `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`;
            mockOnyx({
                [ONYXKEYS.SAVED_SEARCHES]: {
                    [SAVED_SEARCH_ID]: {query, name: 'My search'},
                    [OTHER_SAVED_SEARCH_ID]: {query, name: 'The same search, saved twice'},
                },
            });

            const {result} = renderSearchKeyParam(RECONCILIATION_QUERY);

            expect(result.current.getSearchKeyForQuery(buildSearchQueryJSON(query))).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });
    });
    describe('My expenses', () => {
        const ACCOUNT_ID = 7;
        const OTHER_ACCOUNT_ID = 8;
        const MY_EXPENSES_KEY = CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES;
        const myExpensesQuery = getSuggestedSearches(ACCOUNT_ID)[MY_EXPENSES_KEY].searchQuery;
        const otherPersonQuery = buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE, from: [`${OTHER_ACCOUNT_ID}`]});

        function renderWithSuggestedSearches(
            query: string,
            {
                isMyExpensesAvailable = true,
                searchKey,
                shouldResolveOwnSearchesFromQuery,
            }: {isMyExpensesAvailable?: boolean; searchKey?: string; shouldResolveOwnSearchesFromQuery?: boolean} = {},
        ) {
            const allSuggestedSearches = getSuggestedSearches(ACCOUNT_ID);
            const suggestedSearches = isMyExpensesAvailable ? allSuggestedSearches : omitSuggestedSearches(allSuggestedSearches, FLAT_NAV_ONLY_SEARCH_KEYS);
            mockSearchScreenFocused({searchKey});
            return renderHook((currentQuery: string) => useSearchKeyParam(buildSearchQueryJSON(currentQuery), suggestedSearches, {shouldResolveOwnSearchesFromQuery}), {initialProps: query});
        }

        it('resolves the query of the user to My expenses when the user has it', () => {
            // Given a user who has My expenses
            // When their own expenses query is opened without a search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery);

            // Then it resolves to My expenses
            expect(result.current.currentSearchKey).toBe(MY_EXPENSES_KEY);
        });

        it('does not resolve the expenses of another person to My expenses', () => {
            // Given a user who has My expenses
            // When the expenses of another person are opened without a search key, as a pasted router query would
            const {result} = renderWithSuggestedSearches(otherPersonQuery);

            // Then it is plain Expenses, because the From filter holds a different person and the search would show someone else's expenses
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('resolves the query of the user to My expenses even when Expenses last held a From filter', () => {
            // Given the last query of Expenses has a From filter, so it has the same similar search hash as My expenses
            mockOnyx({[ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: mockSearchFilter(otherPersonQuery)}});

            // When the user's own expenses query is opened without a search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery);

            // Then My expenses is tested before Expenses and wins
            expect(result.current.currentSearchKey).toBe(MY_EXPENSES_KEY);
        });

        it('leaves a saved search with more filters than My expenses to the saved search', () => {
            // Given a saved search of the user's expenses with one more filter
            const savedQuery = `${myExpensesQuery} category:Travel`;
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: savedQuery, name: 'Travel expenses'}}});

            // When that query is opened without a search key
            const {result} = renderWithSuggestedSearches(savedQuery);

            // Then it still resolves to the saved search, because the extra filter changes the similar search hash
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('resolves the seeded saved search to its own key when the user does not have My expenses', () => {
            // Given a user without the beta or the dual role, who still has the seeded saved search
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: myExpensesQuery, name: 'My expenses'}}});

            // When its query is opened without a search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {isMyExpensesAvailable: false});

            // Then the saved search is the one that is active
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('ignores a My expenses search key when the user does not have it', () => {
            // Given a shared link that carries the key of My expenses, opened by a user who does not have it
            // When the link is opened
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {isMyExpensesAvailable: false, searchKey: MY_EXPENSES_KEY});

            // Then the key is dropped and the one the query resolves to takes its place
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('drops the My expenses key once the From filter names another person', () => {
            // Given the user is on My expenses
            // When the From filter is changed to another person
            const {result} = renderWithSuggestedSearches(otherPersonQuery, {searchKey: MY_EXPENSES_KEY});

            // Then the search no longer belongs to My expenses
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('keeps the My expenses key while other filters are added on top of it', () => {
            // Given the user is on My expenses
            // When another filter is added to the query
            const {result} = renderWithSuggestedSearches(`${myExpensesQuery} category:Travel`, {searchKey: MY_EXPENSES_KEY});

            // Then they are still on My expenses, as with any search whose default filters stay
            expect(result.current.currentSearchKey).toBe(MY_EXPENSES_KEY);
        });

        it('keeps Expenses when its query holds the user in the From filter', () => {
            // Given the user opens All expenses, whose last query holds the user in the From filter, so it is the query of My expenses
            // When the query reaches the hook with the Expenses key
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

            // Then the user stays on All expenses, because they picked it, and their next query is saved for All expenses again rather than for My expenses
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('keeps a saved search with the query of My expenses on its own key', () => {
            // Given the user saved a search with the same query as My expenses and opened it
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: myExpensesQuery, name: 'Mine'}}});

            // When the user also has My expenses
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {searchKey: savedSearchIDToSearchKey(SAVED_SEARCH_ID)});

            // Then the saved search they opened stays active, because the user picked it
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });

        it('does not resolve the query of the user to My expenses when the caller does not trust the role', () => {
            // Given My expenses is still offered, but the role of the user may be stale, so the caller turns the derivation off
            // When the user's own expenses query is opened without a search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {shouldResolveOwnSearchesFromQuery: false});

            // Then it is plain Expenses, so a user who may not have My expenses gets no route param, stored query or tab for it
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('does not resolve the query of the user to My reports when the caller does not trust the role', () => {
            // Given My reports is still offered, but the role of the user may be stale, so the caller turns the derivation off
            const myReportsQuery = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS].searchQuery;

            // When the user's own reports query is opened without a search key
            const {result} = renderWithSuggestedSearches(myReportsQuery, {shouldResolveOwnSearchesFromQuery: false});

            // Then it is plain Reports, as My reports is offered to the same users as My expenses and has the same risk of a stale role
            expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
            expect(getRouteSearchKey()).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
        });

        it('keeps an existing My expenses search key when the caller does not trust the role', () => {
            // Given a My expenses link opened while the role may be stale, so the caller turns the derivation off
            // When the link arrives with its search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {searchKey: MY_EXPENSES_KEY, shouldResolveOwnSearchesFromQuery: false});

            // Then the key stays, because it is still offered and replacing it with Expenses would never be taken back
            expect(result.current.currentSearchKey).toBe(MY_EXPENSES_KEY);
            expect(mockSetParams).not.toHaveBeenCalled();
            expect(getRouteSearchKey()).toBe(MY_EXPENSES_KEY);
        });

        it('does not return My expenses from getSearchKeyForQuery when the caller does not trust the role', () => {
            // Given My expenses is still offered, but the derivation is turned off
            const {result} = renderWithSuggestedSearches(otherPersonQuery, {shouldResolveOwnSearchesFromQuery: false});

            // When the key of the user's own expenses query is asked for
            const searchKey = result.current.getSearchKeyForQuery(buildSearchQueryJSON(myExpensesQuery));

            // Then it is plain Expenses, because the same rule applies to callers of the returned function
            expect(searchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
        });

        it('resolves the seeded saved search to its own key when the caller does not trust the role', () => {
            // Given the seeded saved search holds the query of My expenses, and the derivation is turned off
            mockOnyx({[ONYXKEYS.SAVED_SEARCHES]: {[SAVED_SEARCH_ID]: {query: myExpensesQuery, name: 'My expenses'}}});

            // When its query is opened without a search key
            const {result} = renderWithSuggestedSearches(myExpensesQuery, {shouldResolveOwnSearchesFromQuery: false});

            // Then the saved search is the one that is active, as for a user without My expenses
            expect(result.current.currentSearchKey).toBe(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
        });
    });
});
