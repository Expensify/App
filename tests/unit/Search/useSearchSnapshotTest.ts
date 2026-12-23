import {renderHook} from '@testing-library/react-native';

import useSearchSnapshot from '@components/Search/hooks/useSearchSnapshot';
import type {SearchQueryJSON, SelectedTransactionInfo} from '@components/Search/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';

import createMock from '../../utils/createMock';

const onyxData: Record<string, unknown> = {};

// Aux Onyx reads (cards, bank accounts, etc.) are irrelevant here because getSections is mocked.
const mockUseOnyx = jest.fn((key: string) => [onyxData[key]]);
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => mockUseOnyx(key),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));
// Stable object so the returned helpers keep their identity across renders, mirroring the real
// useLocalize. The referential-stability test below relies on these not being a memo dependency churn.
const mockLocalizeValue = {
    localeCompare: (a: string, b: string) => a.localeCompare(b),
    formatPhoneNumber: (phone: string) => phone,
    translate: (key: string) => key,
};
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => mockLocalizeValue,
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'test@test.com'}),
}));
const mockCurrencyListActions = {convertToDisplayString: () => ''};
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => mockCurrencyListActions,
}));
const mockActionLoadingSet = new Set<string>();
jest.mock('@hooks/useActionLoadingReportIDs', () => ({
    __esModule: true,
    default: () => mockActionLoadingSet,
}));
jest.mock('@hooks/useReportNames', () => ({
    ...jest.requireActual<Record<string, unknown>>('@hooks/useReportNames'),
    useAllReportNames: () => undefined,
}));
jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({
        policyForMovingExpensesID: undefined,
        policyForMovingExpenses: undefined,
    }),
}));
let mockGroupSnapshots: Record<string, unknown> = {};
let mockShouldReturnTripRooms = false;
jest.mock('@hooks/useShouldReturnTripRooms', () => ({
    __esModule: true,
    default: () => mockShouldReturnTripRooms,
}));
jest.mock('@hooks/useMultipleSnapshots', () => ({
    __esModule: true,
    default: () => mockGroupSnapshots,
}));

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchKey: undefined}),
    useSearchResultsContext: () => ({shouldUseLiveData: false}),
}));
jest.mock('@libs/TransactionUtils', () => ({
    shouldShowAttendees: () => false,
}));
const mockGetValidGroupBy = jest.fn();
jest.mock('@libs/SearchQueryUtils', () => ({
    isDefaultExpensesQuery: () => false,
    queryHasViolationFilter: () => false,
    getEffectiveSortBy: (queryJSON: {sortBy?: string} | undefined) => queryJSON?.sortBy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- the jest.fn() mock is untyped, so it returns any
    getValidGroupBy: (...args: unknown[]) => mockGetValidGroupBy(...args),
}));
jest.mock('@libs/ReportUtils', () => ({
    selectFilteredReportActions: (value: unknown) => value,
    selectFilteredReportActionsForReports: (value: unknown) => value,
}));
// Stands in for live Onyx: the scoped read only returns actions of the requested reports that exist live, like the real selector
const mockLiveReportActions: Record<string, unknown[]> = {};
// Equal requests get the same object back, like useOnyx does when the selected value is unchanged
const mockLiveReportActionsByRequest = new Map<string, Record<string, unknown[]>>();
const mockUseLiveFilteredReportActions = jest.fn((reportIDs: Set<string> = new Set<string>()) => {
    const requestKey = [...reportIDs].join(',');
    const cachedLiveReportActions = mockLiveReportActionsByRequest.get(requestKey);
    if (cachedLiveReportActions) {
        return cachedLiveReportActions;
    }
    const liveReportActions: Record<string, unknown[]> = {};
    for (const reportID of reportIDs) {
        const reportActionsKey = `reportActions_${reportID}`;
        if (mockLiveReportActions[reportActionsKey]) {
            liveReportActions[reportActionsKey] = mockLiveReportActions[reportActionsKey];
        }
    }
    mockLiveReportActionsByRequest.set(requestKey, liveReportActions);
    return liveReportActions;
});
jest.mock('@components/Search/hooks/useLiveFilteredReportActions', () => ({
    __esModule: true,
    default: (reportIDs?: Set<string>) => mockUseLiveFilteredReportActions(reportIDs),
}));
jest.mock('@src/selectors/AdvancedSearchFiltersForm', () => ({
    columnsSelector: (value: unknown) => value,
}));

const mockGetSections = jest.fn();
const mockGetSortedSections = jest.fn();
const mockGetColumnsToShow = jest.fn();
const mockIsSearchDataLoaded = jest.fn();
jest.mock('@libs/SearchUIUtils', () => ({
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    getSections: (...args: unknown[]) => mockGetSections(...args),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    getSortedSections: (...args: unknown[]) => mockGetSortedSections(...args),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    getColumnsToShow: (...args: unknown[]) => mockGetColumnsToShow(...args),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    isSearchDataLoaded: (...args: unknown[]) => mockIsSearchDataLoaded(...args),
    isTransactionGroupListItemType: (item: Record<string, unknown>) => 'transactions' in item,
    getSortedTransactionData: (transactions: unknown) => transactions,
    isTransactionEntry: (key: string) => key.startsWith('transactions_'),
    isReportSearchType: (type: string) => type === 'expense-report' || type === 'bill',
}));

// The optimistic-tracking hooks are mocked so this suite exercises the hook's WIRING (correct inputs in,
// their outputs forwarded). Their own logic is covered by their dedicated hook tests + getSections tests.
const mockUseOptimisticSearchTracking = jest.fn();
const mockUseStableOptimisticSortedData = jest.fn();
jest.mock('@components/Search/hooks/useOptimisticSearchTracking', () => ({
    __esModule: true,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    default: (...args: unknown[]) => mockUseOptimisticSearchTracking(...args),
}));
jest.mock('@components/Search/hooks/useStableOptimisticSortedData', () => ({
    __esModule: true,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    default: (...args: unknown[]) => mockUseStableOptimisticSortedData(...args),
}));

const HASH = 123;

function makeQueryJSON(overrides: Partial<SearchQueryJSON> = {}): SearchQueryJSON {
    const base = {
        hash: HASH,
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        ...overrides,
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return base as SearchQueryJSON;
}

function makeSearchResults(overrides: Partial<SearchResults['search']> = {}): SearchResults {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        data: {transactions: {}},
        search: {
            isLoading: false,
            hasMoreResults: false,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            ...overrides,
        },
    } as unknown as SearchResults;
}

// Default optimistic-tracking return: no pending write, snapshot data passed through unchanged.
function trackingReturn(searchDataWithOptimisticTransaction: unknown, optimisticWatchKey?: string, shouldDeferHeavySearchWork = false) {
    return {
        searchDataWithOptimisticTransaction,
        trackingState: {optimisticWatchKey},
        showPendingExpensePlaceholder: false,
        shouldDeferHeavySearchWork,
        setShouldDeferHeavySearchWork: jest.fn(),
        hasPendingWriteOnMountRef: {current: {hasPendingWriteOnMount: false}},
        skipDeferralOnFocusRef: {current: false},
        rearmTracking: jest.fn(),
    };
}

describe('useSearchSnapshot', () => {
    beforeEach(() => {
        mockIsOffline = false;
        mockGroupSnapshots = {};
        mockShouldReturnTripRooms = false;
        for (const key of Object.keys(onyxData)) {
            delete onyxData[key];
        }
        mockUseOnyx.mockClear();
        mockLiveReportActionsByRequest.clear();
        for (const key of Object.keys(mockLiveReportActions)) {
            delete mockLiveReportActions[key];
        }
        mockGetSections.mockReset().mockReturnValue([[], 0, false]);
        mockGetSortedSections.mockReset().mockReturnValue([]);
        mockGetColumnsToShow.mockReset().mockReturnValue([]);
        mockGetValidGroupBy.mockReset().mockImplementation((groupBy: unknown) => groupBy);
        mockIsSearchDataLoaded.mockReset().mockReturnValue(true);
        mockUseOptimisticSearchTracking.mockReset().mockReturnValue(trackingReturn(undefined));
        mockUseStableOptimisticSortedData.mockReset().mockImplementation((sortedData: unknown) => ({
            stableSortedData: sortedData,
            hasCachedOptimisticItem: false,
        }));
    });

    it('projects sorted data + columns + meta from the snapshot', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const sorted = [{transactionID: '1', keyForList: '1'}];
        mockGetSections.mockReturnValue([[{transactionID: '1'}], 1, false]);
        mockGetSortedSections.mockReturnValue(sorted);
        mockGetColumnsToShow.mockReturnValue(['merchant']);

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).toHaveBeenCalledWith(expect.objectContaining({data: searchResults.data}));
        expect(mockGetSortedSections).toHaveBeenCalled();
        expect(result.current.chartData).toHaveLength(1);
        expect(result.current.chartData.at(0)?.keyForList).toBe('1');
        // data is the stabilized passthrough of the (highlight-stamped) chartData in this mock setup.
        expect(result.current.data).toBe(result.current.chartData);
        expect(result.current.columns).toEqual(['merchant']);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasMore).toBe(false);
        expect(result.current.hasLoadedAllTransactions).toBe(true);
        expect(result.current.allDataLength).toBe(1);
        expect(result.current.hasDeletedTransaction).toBe(false);
    });

    it('returns empty data and skips getSections when there is no augmented snapshot', () => {
        // searchDataWithOptimisticTransaction undefined (no snapshot / deep-link before search ran).
        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults: undefined,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).not.toHaveBeenCalled();
        expect(result.current.data).toEqual([]);
        expect(result.current.filteredDataLength).toBe(0);
    });

    it('skips getSections while heavy work is deferred (defer gating)', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data, undefined, true));

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).not.toHaveBeenCalled();
        expect(result.current.data).toEqual([]);
        expect(result.current.shouldDeferHeavySearchWork).toBe(true);
    });

    it('skips getSections until the snapshot is data-loaded (race guard)', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        mockIsSearchDataLoaded.mockReturnValue(false);

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).not.toHaveBeenCalled();
        expect(result.current.data).toEqual([]);
    });

    it('skips getSections for the invalid group-by-on-chat combo', () => {
        const searchResults = makeSearchResults({
            type: CONST.SEARCH.DATA_TYPES.CHAT,
        });
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON({
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    groupBy: CONST.SEARCH.GROUP_BY.FROM,
                }),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).not.toHaveBeenCalled();
        expect(result.current.data).toEqual([]);
    });

    it('derives meta from the snapshot search block', () => {
        const searchResults = makeSearchResults({
            isLoading: true,
            hasMoreResults: true,
        });
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(result.current.isLoading).toBe(true);
        expect(result.current.hasMore).toBe(true);
        // Flat (no group-by) is always considered fully loaded.
        expect(result.current.hasLoadedAllTransactions).toBe(true);
    });

    it('feeds the optimistic-augmented data and watch key into getSections', () => {
        const augmented = {
            transactions: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}999`]: {transactionID: '999'},
            },
        };
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(augmented, `${ONYXKEYS.COLLECTION.TRANSACTION}999`));

        renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(mockGetSections).toHaveBeenCalledWith(
            expect.objectContaining({
                data: augmented,
                optimisticTransactionID: '999',
            }),
        );
    });

    it('returns the stabilized data, not the raw sorted data', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        mockGetSortedSections.mockReturnValue([{keyForList: 'sorted'}]);
        const stabilized = [{keyForList: 'sorted'}, {keyForList: 'optimistic-extra'}];
        mockUseStableOptimisticSortedData.mockReturnValue({
            stableSortedData: stabilized,
            hasCachedOptimisticItem: true,
        });

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        expect(result.current.data).toBe(stabilized);
        expect(result.current.hasCachedOptimisticItem).toBe(true);
    });

    it('passes the query type through to getSortedSections for each variant shape', () => {
        const variants = [
            CONST.SEARCH.DATA_TYPES.CHAT,
            CONST.SEARCH.DATA_TYPES.TASK,
            CONST.SEARCH.DATA_TYPES.EXPENSE,
            CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            CONST.SEARCH.DATA_TYPES.INVOICE,
        ];
        for (const type of variants) {
            const searchResults = makeSearchResults({type});
            mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
            mockGetSortedSections.mockClear();

            renderHook(() =>
                useSearchSnapshot({
                    queryJSON: makeQueryJSON({type}),
                    searchResults,
                    transactions: undefined,
                    reportActions: undefined,
                }),
            );

            expect(mockGetSortedSections).toHaveBeenCalled();
            // First positional arg to getSortedSections is the search data type for the variant.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
            expect(mockGetSortedSections.mock.calls.at(-1)?.[0]).toBe(type);
        }
    });

    it('tells getSortedSections when a trip search returns trip rooms', () => {
        // Given a trip search with the TravelApproval beta, whose rows are trip rooms with their own sort keys
        mockShouldReturnTripRooms = true;
        const searchResults = makeSearchResults({type: CONST.SEARCH.DATA_TYPES.TRIP});
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));

        // When the snapshot is projected
        renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON({type: CONST.SEARCH.DATA_TYPES.TRIP}),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        // Then the trip rooms flag reaches the sort, or trip rows keep the server order whatever column is sorted
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        expect(mockGetSortedSections.mock.calls.at(-1)?.[7]).toEqual(expect.objectContaining({shouldReturnTripRooms: true}));
    });

    it('keeps the projected data referentially stable across re-renders with unchanged inputs', () => {
        // Given stable inputs and projections that allocate new rows whenever they are evaluated.
        // Their compiler-managed references must stay stable for the optimistic-state effect.
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        mockGetSections.mockImplementation(() => [[{transactionID: '1'}], 1, false]);
        mockGetSortedSections.mockImplementation(() => [{transactionID: '1', keyForList: '1'}]);

        // Stable props captured from closure so the re-render below passes identical inputs.
        const props = {
            queryJSON: makeQueryJSON(),
            searchResults,
            transactions: undefined,
            reportActions: undefined,
        };

        const {result, rerender} = renderHook(() => useSearchSnapshot(props));

        const firstChartData = result.current.chartData;
        const firstData = result.current.data;

        // When the compiled hook renders again without any input changes.
        rerender({});

        // Then both projection stages and their output references are reused.
        expect(result.current.chartData).toBe(firstChartData);
        expect(result.current.data).toBe(firstData);
        expect(mockGetSections).toHaveBeenCalledTimes(1);
        expect(mockGetSortedSections).toHaveBeenCalledTimes(1);
    });

    it('caps data at visibleRowLimit while leaving chartData and the row count untouched', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const rows = Array.from({length: 5}, (_value, index) => ({transactionID: `${index}`, keyForList: `${index}`}));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        mockGetSortedSections.mockReturnValue(rows);

        const {result, rerender} = renderHook((visibleRowLimit?: number) =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit,
            }),
        );

        expect(result.current.data).toHaveLength(5);

        rerender(2);

        expect(result.current.data.map((item) => item.keyForList)).toEqual(['0', '1']);
        expect(result.current.chartData).toHaveLength(5);
        expect(result.current.filteredDataLength).toBe(5);

        rerender(10);

        // a fresh array here re-renders the list on every pass
        expect(result.current.data).toBe(result.current.chartData);
    });

    it('caps filteredData to the rendered rows so bulk actions cannot reach unrendered ones', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        // live to-do rows, the only ones capped, are report groups
        const rows = Array.from({length: 5}, (_value, index) => ({reportID: `${index}`, keyForList: `${index}`, transactions: []}));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        // sorted order reverses the section order, so slicing `filteredData` on its own would select the wrong rows
        mockGetSortedSections.mockReturnValue([...rows].reverse());

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
            }),
        );

        expect(result.current.data.map((item) => item.keyForList)).toEqual(['4', '3']);
        expect(result.current.filteredData).toEqual(result.current.data);
        // uncapped, or the offline reveal would never know there are more cached rows
        expect(result.current.filteredDataLength).toBe(5);
    });

    it('leaves filteredData as the unsorted sections when the limit exactly matches the row count', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const rows = Array.from({length: 3}, (_value, index) => ({transactionID: `${index}`, keyForList: `${index}`}));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        mockGetSortedSections.mockReturnValue([...rows].reverse());

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 3,
            }),
        );

        // cap only engages above the limit, so filteredData stays the pre-sort sections
        expect(result.current.data.map((item) => item.keyForList)).toEqual(['2', '1', '0']);
        expect(result.current.filteredData).toBe(rows);
    });

    it('keeps the capped data reference across a rerender at the same limit', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const rows = Array.from({length: 5}, (_value, index) => ({transactionID: `${index}`, keyForList: `${index}`}));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        mockGetSortedSections.mockReturnValue(rows);

        const {result, rerender} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
            }),
        );

        const firstData = result.current.data;

        rerender({});

        // slice is a fresh array per call, so losing the memo re-renders the whole list every pass
        expect(result.current.data).toBe(firstData);
    });

    it('caps grouped rows by group, keeping unrendered groups out of selection', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const groups = Array.from({length: 3}, (_value, index) => ({
            groupID: `group${index}`,
            keyForList: `group${index}`,
            transactions: [{transactionID: `${index}-a`}, {transactionID: `${index}-b`}],
        }));
        mockGetSections.mockReturnValue([groups, groups.length, false]);
        mockGetSortedSections.mockReturnValue(groups);

        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON({groupBy: CONST.SEARCH.GROUP_BY.FROM}),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
            }),
        );

        expect(result.current.data.map((item) => item.keyForList)).toEqual(['group0', 'group1']);
        // cap slices whole groups, so group2's transactions must be unreachable for bulk actions
        expect(result.current.filteredData).toEqual(groups.slice(0, 2).map((group) => expect.objectContaining({keyForList: group.keyForList, transactions: group.transactions})));
    });

    it('records on each group what its own search returned that the list no longer shows, whether it has more to load, and where it last read from', () => {
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const draftsGroupHash = 11;
        const unchangedGroupHash = 22;
        const draftsGroupData = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}a`]: {transactionID: 'a'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}b`]: {transactionID: 'b'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}submitted`]: {transactionID: 'submitted'},
            [`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1'},
        };
        const unchangedGroupData = {[`${ONYXKEYS.COLLECTION.TRANSACTION}c`]: {transactionID: 'c'}};
        const groups = [
            {keyForList: 'group0', transactions: [], transactionsQueryJSON: {hash: draftsGroupHash}},
            {keyForList: 'group1', transactions: [], transactionsQueryJSON: {hash: unchangedGroupHash}},
            {keyForList: 'group2', transactions: [], transactionsQueryJSON: {hash: 33}},
        ];
        mockGroupSnapshots = {
            [String(draftsGroupHash)]: {data: draftsGroupData, search: {hasMoreResults: true, offset: 50}},
            [String(unchangedGroupHash)]: {data: unchangedGroupData, search: {hasMoreResults: false, offset: 0}},
        };
        mockGetSections.mockImplementation(({data}: {data: unknown}) => {
            if (data === draftsGroupData) {
                return [[{transactionID: 'a'}, {transactionID: 'b'}], 2, false];
            }
            if (data === unchangedGroupData) {
                return [[{transactionID: 'c'}], 1, false];
            }
            return [groups, groups.length, false];
        });

        // Given a group after a Show more holding a submitted expense the list hides, one with every row loaded, and one never opened
        // When the grouped search is projected
        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON({groupBy: CONST.SEARCH.GROUP_BY.FROM}),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
            }),
        );

        // Then each opened group carries what its own search said, and the unopened group carries none
        const [draftsGroup, unchangedGroup, unopenedGroup] = result.current.filteredData;
        expect(draftsGroup).toEqual(
            expect.objectContaining({
                keyForList: 'group0',
                transactions: [{transactionID: 'a'}, {transactionID: 'b'}],
                hiddenTransactionIDs: ['submitted'],
                hasMoreTransactions: true,
                transactionsOffset: 50,
            }),
        );
        expect(unchangedGroup).toEqual(
            expect.objectContaining({keyForList: 'group1', transactions: [{transactionID: 'c'}], hiddenTransactionIDs: [], hasMoreTransactions: false, transactionsOffset: 0}),
        );
        expect(unopenedGroup).not.toHaveProperty('hasMoreTransactions');
        expect(unopenedGroup).not.toHaveProperty('transactionsOffset');
    });

    it('does not spend visibleRowLimit on rows being deleted online', () => {
        // Given a live list capped at two rows, whose first two rows are being deleted while online
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const rows = Array.from({length: 5}, (_value, index) => ({
            transactionID: `${index}`,
            keyForList: `${index}`,
            pendingAction: index < 2 ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        }));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        mockGetSortedSections.mockReturnValue(rows);

        // When the snapshot is projected under the cap
        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
            }),
        );

        // Then two rows the user can see still render, because online the deleted rows are hidden and would leave the page short
        const shownRows = result.current.data.filter((item) => item.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(shownRows.map((item) => item.keyForList)).toEqual(['2', '3']);
    });

    it('keeps a group past visibleRowLimit on screen while one of its expenses is ticked', () => {
        // Given a live list capped at two groups, where an expense inside the last group is ticked
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const groups = Array.from({length: 5}, (_value, index) => ({
            groupID: `group${index}`,
            keyForList: `group${index}`,
            transactions: [{transactionID: `${index}`, keyForList: `transaction${index}`}],
        }));
        mockGetSections.mockReturnValue([groups, groups.length, false]);
        mockGetSortedSections.mockReturnValue(groups);

        // When the snapshot is projected with that selection
        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON({groupBy: CONST.SEARCH.GROUP_BY.FROM}),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
                selectedTransactions: {transaction4: createMock<SelectedTransactionInfo>({isSelected: true})},
            }),
        );

        // Then the list renders down to that group, because the selection sync drops any tick it cannot see
        expect(result.current.data.map((item) => item.keyForList)).toEqual(['group0', 'group1', 'group2', 'group3', 'group4']);
    });

    it('counts rows being deleted against visibleRowLimit while offline, where they show struck through', () => {
        // Given an offline live list capped at two rows, whose first two rows are being deleted
        mockIsOffline = true;
        const searchResults = makeSearchResults();
        mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
        const rows = Array.from({length: 5}, (_value, index) => ({
            transactionID: `${index}`,
            keyForList: `${index}`,
            pendingAction: index < 2 ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        }));
        mockGetSections.mockReturnValue([rows, rows.length, false]);
        mockGetSortedSections.mockReturnValue(rows);

        // When the snapshot is projected under the cap
        const {result} = renderHook(() =>
            useSearchSnapshot({
                queryJSON: makeQueryJSON(),
                searchResults,
                transactions: undefined,
                reportActions: undefined,
                visibleRowLimit: 2,
            }),
        );

        // Then the two deleted rows fill the page, because offline the user sees them
        expect(result.current.data.map((item) => item.keyForList)).toEqual(['0', '1']);
    });

    describe('live report actions read only for the reports shown', () => {
        it('reads live actions for the report of an optimistic transaction the snapshot does not have yet', () => {
            // Given an expense created offline, so its report exists only in the optimistic data and not in the snapshot
            const searchResults = makeSearchResults();
            const optimisticReportActions = [{reportActionID: 'optimistic'}];
            mockLiveReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}optimisticReport`] = optimisticReportActions;
            const dataWithOptimisticTransaction = {...searchResults.data, [`${ONYXKEYS.COLLECTION.TRANSACTION}optimistic`]: {transactionID: 'optimistic', reportID: 'optimisticReport'}};
            mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(dataWithOptimisticTransaction));

            // When the search is projected
            renderHook(() => useSearchSnapshot({queryJSON: makeQueryJSON(), searchResults, transactions: undefined, reportActions: undefined}));

            // Then the sections get that report's live actions, so its export and workflow state match the whole-collection read
            expect(mockGetSections).toHaveBeenCalledWith(expect.objectContaining({reportActions: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}optimisticReport`]: optimisticReportActions}}));
        });

        it('reads live actions for the transactions of each loaded group', () => {
            // Given a grouped search whose group search returned an expense on a report the top level snapshot does not list
            const searchResults = makeSearchResults();
            mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(searchResults.data));
            const groupReportActions = [{reportActionID: 'group'}];
            mockLiveReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}groupReport`] = groupReportActions;
            const groupHash = 44;
            const groupData = {[`${ONYXKEYS.COLLECTION.TRANSACTION}g`]: {transactionID: 'g', reportID: 'groupReport'}};
            const groups = [{keyForList: 'group0', transactions: [], transactionsQueryJSON: {hash: groupHash}}];
            mockGroupSnapshots = {[String(groupHash)]: {data: groupData, search: {hasMoreResults: false}}};
            mockGetSections.mockImplementation(({data}: {data: unknown}) => (data === groupData ? [[{transactionID: 'g'}], 1, false] : [groups, groups.length, false]));

            // When the grouped search is projected
            renderHook(() => useSearchSnapshot({queryJSON: makeQueryJSON({groupBy: CONST.SEARCH.GROUP_BY.FROM}), searchResults, transactions: undefined, reportActions: undefined}));

            // Then the group's sections get the live actions of that expense's report
            expect(mockGetSections).toHaveBeenCalledWith(
                expect.objectContaining({data: groupData, reportActions: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}groupReport`]: groupReportActions}}),
            );
        });

        it('leaves out a shown report with no live actions so the sections fall back to the snapshot actions', () => {
            // Given a shown report whose actions only the snapshot holds, because the user never opened it
            const searchResults = makeSearchResults();
            const dataWithReport = {...searchResults.data, [`${ONYXKEYS.COLLECTION.REPORT}snapshotOnly`]: {reportID: 'snapshotOnly'}};
            mockUseOptimisticSearchTracking.mockReturnValue(trackingReturn(dataWithReport));

            // When the search is projected
            renderHook(() => useSearchSnapshot({queryJSON: makeQueryJSON(), searchResults, transactions: undefined, reportActions: undefined}));

            // Then the scoped read asks for that report but hands no entry for it, so the sections use the snapshot actions as before
            expect(mockUseLiveFilteredReportActions).toHaveBeenCalledWith(new Set(['snapshotOnly']));
            expect(mockGetSections).toHaveBeenCalledWith(expect.objectContaining({data: dataWithReport, reportActions: {}}));
        });
    });
});
