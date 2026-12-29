import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryActionsContext, SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import SearchQueryProvider from '@components/Search/SearchQueryProvider';

import {setFlatNavSectionLastSearchKey} from '@libs/actions/FlatNav';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {useContext} from 'react';

import createRandomPolicy from '../../../utils/collections/policies';

let mockAccountID = 1;
let mockEmail = '';
// `undefined` stands for betas that are not loaded yet
let mockIsFlatNavEnabled: boolean | undefined = false;
let mockIsAccountingWorkflowsEnabled = false;
let mockIsBillPayEnabled: boolean | undefined = false;
let mockPolicies: OnyxCollection<Policy>;
// The policies not read from storage yet, when the real hook returns undefined without running the selector
let mockArePoliciesLoading = false;
// Whether OpenSearchPage has returned in this session
let mockHasFreshSearchPageData = false;
let mockRootState: unknown;
let mockFocusedScreen: {name: string; params: {q: string; rawQuery?: string; searchKey?: string}} | undefined;
const mockNavigationListeners = new Set<() => void>();

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: () => true,
        getRootState: () => mockRootState,
        addListener: (_event: string, listener: () => void) => {
            mockNavigationListeners.add(listener);
            return () => mockNavigationListeners.delete(listener);
        },
    },
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => ({getState: () => mockRootState}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {setParams: jest.fn()},
    getDeepestFocusedScreen: () => mockFocusedScreen,
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: mockAccountID, email: mockEmail}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) => {
        const isPolicyKey = key === jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS').default.COLLECTION.POLICY;
        if (isPolicyKey && mockArePoliciesLoading) {
            return [undefined];
        }
        if (key === jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS').default.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA) {
            return [mockHasFreshSearchPageData];
        }
        const value = isPolicyKey ? mockPolicies : undefined;
        return [options?.selector ? options.selector(value) : value];
    },
}));
// One object for every render, as the real hook returns, so an unrelated render does not look like a permission change
const mockPermissions = {
    isBetaEnabled: (beta: string) =>
        (!!mockIsFlatNavEnabled && beta === CONST.BETAS.FLAT_NAV) ||
        (mockIsAccountingWorkflowsEnabled && beta === CONST.BETAS.ACCOUNTING_WORKFLOWS) ||
        (!!mockIsBillPayEnabled && beta === CONST.BETAS.NEW_DOT_BILL_PAY),
    isBetaEnabledOrUnknown: (beta: string) => {
        if (beta === CONST.BETAS.NEW_DOT_BILL_PAY) {
            return mockIsBillPayEnabled;
        }
        return mockIsFlatNavEnabled === undefined
            ? undefined
            : (mockIsFlatNavEnabled && beta === CONST.BETAS.FLAT_NAV) || (mockIsAccountingWorkflowsEnabled && beta === CONST.BETAS.ACCOUNTING_WORKFLOWS);
    },
};
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => mockPermissions,
}));
jest.mock('@hooks/useCardFeedsForDisplay', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLoadSearchCategoryData', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useShouldReturnTripRooms', () => ({__esModule: true, default: () => false}));
jest.mock('@libs/actions/FlatNav', () => ({setFlatNavSectionLastSearchKey: jest.fn()}));

function setSearchRoute(q?: string, rawQuery?: string, searchKey?: string) {
    mockFocusedScreen = q === undefined ? undefined : {name: SCREENS.SEARCH.ROOT, params: {q, rawQuery, searchKey}};
    mockRootState = {
        index: 0,
        routes: [
            {
                key: 'tab',
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    index: 0,
                    routes:
                        q === undefined
                            ? [{name: SCREENS.SETTINGS.ROOT}]
                            : [
                                  {
                                      name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                      state: {index: 0, routes: [{name: SCREENS.SEARCH.ROOT, params: {q, rawQuery, searchKey}}]},
                                  },
                              ],
                },
            },
        ],
    };
    act(() => {
        for (const listener of mockNavigationListeners) {
            listener();
        }
    });
}

function buildPolicies(policy: Partial<Policy>): OnyxCollection<Policy> {
    return {
        [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            areExpensifyCardsEnabled: false,
            ...policy,
        },
    };
}

function renderSuggestedSearches() {
    setSearchRoute(buildSearchQueryString());
    const {result} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
    return result.current.suggestedSearches;
}

describe('SearchQueryProvider policy updates', () => {
    beforeEach(() => {
        mockAccountID = 1;
        mockEmail = '';
        mockIsFlatNavEnabled = false;
        mockNavigationListeners.clear();
        mockRootState = undefined;
    });

    it('keeps the same context value when a policy changes without changing the Expensify Card flag', () => {
        // Given the provider has built its value from the current policies
        mockPolicies = buildPolicies({name: 'Workspace'});
        setSearchRoute(buildSearchQueryString());
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        const firstValue = result.current;

        // When a policy field the suggested searches don't read changes, as any policy update does
        mockPolicies = buildPolicies({name: 'Renamed workspace'});
        rerender({});

        // Then the value is the same object, so the Search page and every other consumer don't render again
        expect(result.current).toBe(firstValue);
    });

    it('rebuilds the suggested searches when a policy enables the Expensify Card', () => {
        // Given an admin of a paid workspace without the Expensify Card
        mockPolicies = buildPolicies({areExpensifyCardsEnabled: false});
        setSearchRoute(buildSearchQueryString());
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        const firstSuggestedSearches = result.current.suggestedSearches;

        // When the workspace enables the Expensify Card
        mockPolicies = buildPolicies({areExpensifyCardsEnabled: true});
        rerender({});

        // Then the reconciliation search switches to Expensify Card withdrawals
        const reconciliationKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
        expect(result.current.suggestedSearches).not.toBe(firstSuggestedSearches);
        expect(result.current.suggestedSearches[reconciliationKey]?.searchQuery).toBe(getSuggestedSearches(mockAccountID, undefined, true)[reconciliationKey].searchQuery);
    });
});

describe('SearchQueryProvider actions', () => {
    beforeEach(() => {
        mockAccountID = 1;
        mockEmail = '';
        mockIsFlatNavEnabled = false;
        mockPolicies = undefined;
        mockNavigationListeners.clear();
        mockRootState = undefined;
    });

    it('keeps the same actions value when the user switches to another search, and reads the new search key from it', () => {
        // Given the user is on the Expenses tab of Spend
        const suggestedSearches = getSuggestedSearches(mockAccountID);
        const {EXPENSES, REPORTS} = CONST.SEARCH.SEARCH_KEYS;
        setSearchRoute(suggestedSearches[EXPENSES].searchQuery, undefined, EXPENSES);
        const {result} = renderHook(() => ({actions: useContext(SearchQueryActionsContext), query: useContext(SearchQueryContext)}), {wrapper: SearchQueryProvider});
        const firstActions = result.current.actions;
        expect(firstActions.getCurrentSearchKey()).toBe(EXPENSES);

        // When they switch to the Reports tab
        setSearchRoute(suggestedSearches[REPORTS].searchQuery, undefined, REPORTS);
        expect(result.current.query.currentSearchKey).toBe(REPORTS);

        // Then the actions are the same object, so the charts mounted on hidden tabs don't render again, and the getter they already hold returns the new key
        expect(result.current.actions).toBe(firstActions);
        expect(firstActions.getCurrentSearchKey()).toBe(REPORTS);
    });
});

describe('Search query actions without a provider', () => {
    it('reports no search key, so a component rendered outside the provider can still call the actions', () => {
        // Given a component that reads the actions outside SearchQueryProvider, where only the context default is available
        const {result} = renderHook(() => useContext(SearchQueryActionsContext));

        // When it asks for a search key and resets the query, as a chart press or a filter change does
        const currentSearchKey = result.current.getCurrentSearchKey();
        const searchKeyForQuery = result.current.getSearchKeyForQuery(buildSearchQueryJSON(buildSearchQueryString()));

        // Then there is no key to add to a link, and nothing throws, because no search is current outside the provider
        expect(currentSearchKey).toBeUndefined();
        expect(searchKeyForQuery).toBeUndefined();
        expect(() => result.current.setShouldResetSearchQuery(true)).not.toThrow();
    });
});

describe('SearchQueryProvider account-scoped retention', () => {
    beforeEach(() => {
        mockAccountID = 1;
        mockPolicies = undefined;
        mockNavigationListeners.clear();
        mockRootState = undefined;
    });

    it('retains the query and raw filters when navigation drops Search within the same account', () => {
        // Given a real provider and navigation subscription have observed a query with raw filters
        const query = 'type:expense merchant:Amazon';
        const rawQuery = 'type:expense merchant:Amazon';
        setSearchRoute(query, rawQuery);
        const {result} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        const originalQuery = result.current.currentSearchQueryJSON;
        expect(originalQuery?.hash).toBe(buildSearchQueryJSON(query, rawQuery)?.hash);

        // When Search is removed from the root state without changing the account
        setSearchRoute();

        // Then the whole query, including its raw filter list, remains available
        expect(result.current.currentSearchQueryJSON).toEqual(originalQuery);
    });

    it.each([
        [1, 2],
        [2, 1],
    ])('drops the old query after switching from account %s to %s without remounting the provider', (previousAccountID, accountID) => {
        // Given the provider has recorded the previous account's Drafts query
        mockAccountID = previousAccountID;
        const oldQuery = `type:expense-report action:submit from:${previousAccountID}`;
        setSearchRoute(oldQuery, oldQuery);
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        expect(result.current.currentSearchQueryJSON?.hash).toBe(buildSearchQueryJSON(oldQuery)?.hash);

        // When the account changes while the navigation subscription still holds the old value,
        // followed by the reset to a non-Search screen before Spend is reopened
        mockAccountID = accountID;
        rerender({});
        setSearchRoute();
        rerender({});

        // Then the old query and raw filters cannot be used as a fallback even after loading has finished
        expect(result.current.currentSearchQueryJSON).toEqual(buildSearchQueryJSON(buildSearchQueryString()));

        // When the new account opens Drafts and later leaves Search
        const newQuery = `type:expense-report action:submit from:${accountID}`;
        setSearchRoute(newQuery, newQuery);
        setSearchRoute();

        // Then only that account's newly observed query is retained
        expect(result.current.currentSearchQueryJSON).toEqual(buildSearchQueryJSON(newQuery, newQuery));
    });
});

describe('SearchQueryProvider flat nav sections', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockAccountID = 1;
        mockIsFlatNavEnabled = true;
        mockPolicies = undefined;
        mockNavigationListeners.clear();
        mockRootState = undefined;
    });

    it('should record each search the user opens for the flat nav, and keep it after Search is left for another tab', () => {
        // Given the user opened Needs approval, then Export
        const suggestedSearches = getSuggestedSearches(mockAccountID);
        const {APPROVE, EXPORT} = CONST.SEARCH.SEARCH_KEYS;
        setSearchRoute(suggestedSearches[APPROVE].searchQuery, undefined, APPROVE);
        const {rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        setSearchRoute(suggestedSearches[EXPORT].searchQuery, undefined, EXPORT);
        rerender({});

        // When they leave Search for another tab
        setSearchRoute();
        rerender({});

        // Then both searches were recorded once and leaving Search records nothing, so Reports and Accounting each keep theirs
        expect(jest.mocked(setFlatNavSectionLastSearchKey).mock.calls).toEqual([[APPROVE], [EXPORT]]);
    });

    it('should not record a search key guessed from the query', () => {
        // Given a Search route without a search key, e.g. one typed in the search router, before its key is written back
        const query = 'type:expense-report merchant:Amazon';
        setSearchRoute(query, query);

        // When the provider renders it
        renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});

        // Then the key derived from the data type is not recorded, so it cannot overwrite the search Reports remembers
        expect(setFlatNavSectionLastSearchKey).not.toHaveBeenCalled();
    });
});

describe('My expenses', () => {
    const APPROVER_EMAIL = 'approver@test.com';

    beforeEach(() => {
        mockEmail = '';
        mockIsFlatNavEnabled = false;
        mockArePoliciesLoading = false;
        mockHasFreshSearchPageData = false;
    });

    const dualRolePolicies = () => buildPolicies({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: APPROVER_EMAIL});
    const submitOnlyPolicies = () => buildPolicies({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, approver: undefined});

    it('offers My expenses to a user who both submits and approves when flat nav is on', () => {
        // Given the flatNav beta and a user who is the approver of a workspace with an approval flow
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = dualRolePolicies();

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses is one of them, so a query of the user's own expenses can resolve to it
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
    });

    it('does not offer My expenses without the flatNav beta', () => {
        // Given a user who both submits and approves, with the beta off
        mockEmail = APPROVER_EMAIL;
        mockPolicies = dualRolePolicies();

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses is left out, so the seeded saved search keeps resolving to itself, and so are My reports and Invoices, the other flatNav only searches
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.INVOICES]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REPORTS]).toBeDefined();
    });

    it('does not offer My expenses or My reports to a user who only submits', () => {
        // Given the beta, a user in a workspace without an approval flow, and this session's Search page data, so the role is final
        mockIsFlatNavEnabled = true;
        mockHasFreshSearchPageData = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = submitOnlyPolicies();

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses is left out, as the saved search was never seeded for them, and so is My reports, which follows the same rule
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]).toBeUndefined();
    });

    it('offers My expenses to a user who only submits until the Search page data arrives', () => {
        // Given the beta and cached policies that show no approval flow, while this session's Search page data has not arrived yet
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = submitOnlyPolicies();

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses stays, as the cached policies may predate the user becoming an approver and the server may say otherwise
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
    });

    it('offers My expenses on a fresh sign-in until the Search page data arrives', () => {
        // Given the beta and no policies at all, as on a fresh sign-in, so the role reads as false while OpenSearchPage has not returned
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = undefined;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses stays, so a My expenses link opened by then keeps its key instead of being moved to Expenses for good
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
    });

    it('removes My expenses once the Search page data arrives and the user still lacks the dual role', () => {
        // Given the beta and submit-only policies, while this session's Search page data has not arrived yet
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = submitOnlyPolicies();
        setSearchRoute(buildSearchQueryString());
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();

        // When OpenSearchPage returns and the role is still not dual
        mockHasFreshSearchPageData = true;
        rerender({});

        // Then My expenses is removed, as the server has now confirmed the user never had the role
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeUndefined();
    });

    it('offers My expenses while a workspace with an approval flow lacks its members, also after they arrive', () => {
        // Given the beta, no Search page data yet, and a workspace as OpenApp sends it right after sign-in: an approval flow, but no members or approver
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = buildPolicies({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: undefined, employeeList: {}});
        setSearchRoute(buildSearchQueryString());
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});

        // Then My expenses stays, so a My expenses link opened on sign-in keeps its key instead of moving to another search for good
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();

        // When the members arrive and show the user as the approver
        mockPolicies = buildPolicies({
            type: CONST.POLICY.TYPE.TEAM,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_EMAIL,
            employeeList: {[APPROVER_EMAIL]: {email: APPROVER_EMAIL, submitsTo: APPROVER_EMAIL}},
        });
        rerender({});

        // Then My expenses is still offered, as the user does have the dual role
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
    });

    it('removes My expenses once the Search page data arrives even if a workspace still does not list the user', () => {
        // Given the beta and a workspace with an approval flow that does not list the user, with no Search page data yet
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = buildPolicies({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: undefined, employeeList: {}});
        setSearchRoute(buildSearchQueryString());
        const {result, rerender} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();

        // When OpenSearchPage returns, which holds every workspace of the user with its members
        mockHasFreshSearchPageData = true;
        rerender({});

        // Then the missing role is final, so a workspace that never lists the user can't keep My expenses offered for good
        expect(result.current.suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeUndefined();
    });

    it('does not resolve the query of the user to My expenses while a workspace still lacks its members', () => {
        // Given the beta, no Search page data yet, and a workspace with an approval flow that does not list its members, so My expenses is still offered
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = buildPolicies({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: undefined, employeeList: {}});
        const myExpensesQuery = getSuggestedSearches(mockAccountID)[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES].searchQuery;
        setSearchRoute(myExpensesQuery);

        // When the user's own expenses query is the current search, without a search key param
        const {result} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});

        // Then it is not given My expenses, as the user may turn out not to have the search and it would store their query and show its tab
        expect(result.current.currentSearchKey).not.toBe(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
    });

    it('offers My expenses while the betas are still loading', () => {
        // Given a user who both submits and approves, and betas that are not loaded yet, so it isn't known whether flat nav is on
        mockIsFlatNavEnabled = undefined;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = dualRolePolicies();

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses and My reports stay, so a link to either opened by then keeps its key instead of being moved to Expenses or Reports for good
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]).toBeDefined();
    });

    it('offers My expenses while the role of the user is still loading', () => {
        // Given the flatNav beta and policies that are not loaded yet, so it isn't known whether the user both submits and approves
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockArePoliciesLoading = true;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then My expenses stays, so the user's own query opened by then resolves to it instead of being kept on Expenses
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeDefined();
    });

    it('does not resolve the query of the user to My expenses while a missing role may be stale', () => {
        // Given the beta, submit-only policies and no Search page data, so My expenses is offered but the role may be out of date
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = submitOnlyPolicies();
        const myExpensesQuery = getSuggestedSearches(mockAccountID)[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES].searchQuery;
        setSearchRoute(myExpensesQuery);

        // When the user's own expenses query is the current search, without a search key param
        const {result} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});

        // Then it is not given My expenses, as the user may not have the search and it would store their query and show its tab
        expect(result.current.currentSearchKey).not.toBe(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
    });

    it('resolves the query of the user to My expenses for a user who both submits and approves', () => {
        // Given the beta and a user who is the approver of a workspace with an approval flow
        mockIsFlatNavEnabled = true;
        mockEmail = APPROVER_EMAIL;
        mockPolicies = dualRolePolicies();
        const myExpensesQuery = getSuggestedSearches(mockAccountID)[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES].searchQuery;
        setSearchRoute(myExpensesQuery);

        // When the user's own expenses query is the current search, without a search key param
        const {result} = renderHook(() => useContext(SearchQueryContext), {wrapper: SearchQueryProvider});

        // Then it resolves to My expenses, because the role is confirmed
        expect(result.current.currentSearchKey).toBe(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
    });
});

describe('Missing receipt, Missing coding and Out of policy', () => {
    beforeEach(() => {
        mockEmail = '';
        mockIsFlatNavEnabled = false;
        mockIsAccountingWorkflowsEnabled = false;
        mockArePoliciesLoading = false;
        mockHasFreshSearchPageData = false;
        mockPolicies = buildPolicies({});
    });

    it('offers Missing receipt, Missing coding and Out of policy with the flatNav and accountingWorkflows betas', () => {
        // Given both betas
        mockIsFlatNavEnabled = true;
        mockIsAccountingWorkflowsEnabled = true;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then all three are among them, so their queries resolve to their keys and open Exceptions and Audit
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]).toBeDefined();
    });

    it.each([
        ['flatNav', true, false],
        ['accountingWorkflows', false, true],
    ])('does not offer Missing receipt or Out of policy with only the %s beta', (_, isFlatNavEnabled, isAccountingWorkflowsEnabled) => {
        // Given only one of the two betas these searches need
        mockIsFlatNavEnabled = isFlatNavEnabled;
        mockIsAccountingWorkflowsEnabled = isAccountingWorkflowsEnabled;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then all three are left out, so their queries stay keyless instead of being stored under a search the user doesn't have
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES]).toBeDefined();
    });

    it('offers Missing receipt, Missing coding and Out of policy while the betas are still loading', () => {
        // Given betas that are not loaded yet
        mockIsFlatNavEnabled = undefined;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then all three stay, so a link opened by then keeps its key instead of losing it for good
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]).toBeDefined();
    });
});

describe('Bills', () => {
    beforeEach(() => {
        mockEmail = '';
        mockIsFlatNavEnabled = false;
        mockIsAccountingWorkflowsEnabled = false;
        mockIsBillPayEnabled = false;
        mockArePoliciesLoading = false;
        mockHasFreshSearchPageData = false;
        mockPolicies = buildPolicies({});
    });

    it('offers Bills, Needs approval, and Ready to pay with the newDotBillPay beta', () => {
        // Given a user with the newDotBillPay beta
        mockIsBillPayEnabled = true;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then all three bill searches are present so their queries resolve to their search keys
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]).toBeDefined();
    });

    it('omits bill searches when the newDotBillPay beta is off', () => {
        // Given a user without the newDotBillPay beta
        mockIsBillPayEnabled = false;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then bill searches are omitted so type:bill stays keyless for users without the beta
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]).toBeUndefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES]).toBeDefined();
    });

    it('keeps bill searches while betas are still loading', () => {
        // Given betas that are not loaded yet
        mockIsBillPayEnabled = undefined;

        // When the provider builds the suggested searches
        const suggestedSearches = renderSuggestedSearches();

        // Then bill searches stay so a bill search link opened before betas arrive keeps its key
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBeDefined();
        expect(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]).toBeDefined();
    });
});
