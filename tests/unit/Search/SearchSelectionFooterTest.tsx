import {act, render} from '@testing-library/react-native';

import SearchSelectionFooter, {resetAnsweredFooterTotalsForTesting} from '@components/Search/SearchSelectionFooter';
import type {SearchFooterCount, SearchFooterTotal, SearchQueryJSON, SelectedReports, SelectedTransactionInfo, SelectedTransactions} from '@components/Search/types';

import {getFooterConvertedAmounts} from '@libs/actions/Search';
import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {buildTransactionRow} from '../../utils/collections/searchListItems';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import {makeSettlementGroup} from '../../utils/ExpensifyCardStatementTestUtils';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockIsOffline = {current: false};
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline.current}));

jest.mock('@hooks/useSearchShouldCalculateTotals', () => jest.fn(() => true));

const mockSearch = jest.fn<Promise<void> | undefined, unknown[]>();
jest.mock('@libs/actions/Search', () => ({
    openSearchCardFiltersPage: jest.fn(),
    getFooterConvertedAmounts: jest.fn(),
    search: (...args: unknown[]) => mockSearch(...args),
}));

const mockSetParams = jest.fn<void, [{q?: string; rawQuery?: string}]>();
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    // Called through a wrapper: the factory runs before the mock above is initialized.
    default: {setParams: (params: {q?: string; rawQuery?: string}) => mockSetParams(params)},
}));

// The real one waits for the popover to close first. The callback is all these tests care about.
jest.mock('@libs/actions/Modal', () => ({
    close: (onModalClose: () => void) => onModalClose(),
}));

type MockSearchQueryContext = {
    currentSearchHash: number;
    currentSearchKey: undefined;
    currentSearchQueryJSON: Readonly<SearchQueryJSON> | undefined;
};

const mockSearchQueryContext: {current: MockSearchQueryContext} = {
    current: {currentSearchHash: 1, currentSearchKey: undefined, currentSearchQueryJSON: buildSearchQueryJSON('type:expense')},
};

// The footer reads its selections out of the query's filters, so tests drive it with real parsed queries. The hash is
// kept separate from the query's own: the snapshot the footer displays is stamped with hash 1 throughout, and a
// mismatch between the two is what tells the footer a re-run is in flight.
function setSearchQuery(query: string, currentSearchHash = 1) {
    mockSearchQueryContext.current = {currentSearchHash, currentSearchKey: undefined, currentSearchQueryJSON: buildSearchQueryJSON(query)};
}
const mockSelectedTransactions: {current: SelectedTransactions} = {current: {}};
const mockExcludedTransactions: {current: SelectedTransactions} = {current: {}};
const mockSelectedReports: {current: SelectedReports[]} = {current: []};
const mockAreAllMatchingItemsSelected = {current: false};
// The loaded rows of each report, which is what tells a report excluded down to its last row from a part-excluded one.
const mockTransactionsByReportID: {current: Map<string, Array<{transactionID: string}>>} = {current: new Map()};
const mockShouldUseLiveData = {current: false};
const mockCurrentSearchResults: {current: {data: Record<string, unknown>} | undefined} = {current: undefined};
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => mockSearchQueryContext.current,
    useSearchResultsContext: () => ({
        currentSearchResults: mockCurrentSearchResults.current,
        currentSearchTransactionsByReportID: mockTransactionsByReportID.current,
        shouldUseLiveData: mockShouldUseLiveData.current,
    }),
    useSearchSelectionContext: () => ({
        selectedTransactions: mockSelectedTransactions.current,
        excludedTransactions: mockExcludedTransactions.current,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected.current,
        selectedReports: mockSelectedReports.current,
    }),
}));

type CapturedFooterProps = {
    count?: number;
    countType?: SearchFooterCount;
    defaultCountType?: SearchFooterCount;
    total?: number;
    totalType?: SearchFooterTotal;
    isTotalLoading?: boolean;
    selectedGroupCount?: number;
    shouldShowTotalSelector?: boolean;
    defaultCurrency?: string;
    currency?: string;
    onCurrencyChange?: (currency: string) => void;
    onCountChange?: (countType: SearchFooterCount) => void;
    onTotalChange?: (totalType: SearchFooterTotal) => void;
};
const mockCapturedFooterProps: {current: CapturedFooterProps | undefined} = {current: undefined};
jest.mock('@components/Search/SearchPageFooter', () => ({
    __esModule: true,
    default: (props: CapturedFooterProps) => {
        mockCapturedFooterProps.current = props;
        return null;
    },
}));

// The currency of the selected expense — deliberately different from every other currency in this test so a leak
// from any wrong fallback source is easy to spot.
const SELECTED_EXPENSE_CURRENCY = 'JPY';

// The Preferences > Payment currency setting, stored as the personal policy's output currency. Deliberately not USD
// so the test can tell the real fallback apart from the USD last resort.
const PAYMENT_CURRENCY = CONST.CURRENCY.GBP;

const ACCOUNT_ID = 1;
const PERSONAL_POLICY_ID = 'personalPolicy1';
const WORKSPACE_POLICY_ID = 'workspacePolicy1';

function buildSearchResults(
    currency: string | undefined,
    count = 1,
    total = -100,
    type: SearchResults['search']['type'] = CONST.SEARCH.DATA_TYPES.EXPENSE,
    reportCount: number | undefined = undefined,
    hasMoreResults = false,
): SearchResults {
    return {
        search: {
            count,
            reportCount,
            currency,
            total,
            offset: 0,
            isLoading: false,
            hash: 1,
            type,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            hasMoreResults,
            hasResults: true,
        },
        data: {},
    };
}

// An expense of `amount`, carrying the flags the total aggregates classify on. Expenses display as a negative amount,
// and the footer totals the displayed amounts, so a selection of expenses sums to a negative figure.
function buildFlaggedTransaction(amount: number, flags: {reimbursable?: boolean; billable?: boolean}): SelectedTransactionInfo {
    return {
        ...buildSelectedTransaction(CONST.CURRENCY.USD),
        amount,
        displayAmount: -amount,
        // The aggregates classify on the row's own transaction, which is what the search list attaches to a selection.
        transaction: {...createRandomTransaction(amount), reimbursable: flags.reimbursable, billable: flags.billable},
    };
}

function buildSelectedTransaction(currency: string, groupCurrency?: string, groupAmount?: number, reportID?: string): SelectedTransactionInfo {
    return {
        isSelected: true,
        canReject: false,
        canHold: false,
        canSplit: false,
        hasBeenSplit: false,
        isHeld: false,
        canUnhold: false,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        policyID: undefined,
        reportID,
        amount: 100,
        displayAmount: 100,
        currency,
        groupCurrency,
        groupAmount,
        isFromOneTransactionReport: false,
    };
}

/** A collapsed group entry as the server answers it now, carrying one total per breakdown. */
function buildSelectedGroup(groupAmount: number, totalsByBreakdown: Partial<Record<SearchFooterTotal, number>>): SelectedTransactionInfo {
    return {...buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, groupAmount), groupTotalsByBreakdown: totalsByBreakdown};
}

function buildSelectedReport(reportID: string, total: number): SelectedReports {
    return {
        reportID,
        policyID: undefined,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        total,
        chatReportID: undefined,
    };
}

describe('SearchSelectionFooter', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockShouldUseLiveData.current = false;
        mockIsOffline.current = false;
        resetAnsweredFooterTotalsForTesting();
        setSearchQuery('type:expense');
        mockSelectedTransactions.current = {transaction1: buildSelectedTransaction(SELECTED_EXPENSE_CURRENCY)};
        mockExcludedTransactions.current = {};
        mockSelectedReports.current = [];
        mockAreAllMatchingItemsSelected.current = false;
        mockTransactionsByReportID.current = new Map();
        mockCurrentSearchResults.current = undefined;
        mockCapturedFooterProps.current = undefined;
        // Clear here rather than in afterEach: Onyx.clear() there re-renders the previous test's still-mounted
        // component (testing-library only unmounts it afterwards), and those renders can record mock calls.
        jest.clearAllMocks();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        // Accounts without a workspace have their personal policy as the active policy.
        await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, PERSONAL_POLICY_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${PERSONAL_POLICY_ID}`, {id: PERSONAL_POLICY_ID, outputCurrency: PAYMENT_CURRENCY});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('subtracts excluded expenses from the server count and total', async () => {
        mockSelectedTransactions.current = {};
        mockExcludedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD)};
        mockAreAllMatchingItemsSelected.current = true;

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 172, 36000)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 171, total: 35900, currency: CONST.CURRENCY.USD}));
    });

    it("subtracts an excluded report's expenses and total from the all-matching footer", async () => {
        setSearchQuery('type:expense-report footer-count:expenses');
        mockSelectedTransactions.current = {transaction3: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report2')};
        mockExcludedTransactions.current = {
            transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
            transaction2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
        };
        mockSelectedReports.current = [buildSelectedReport('report2', -100)];
        mockAreAllMatchingItemsSelected.current = true;

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 8, total: 35800, currency: CONST.CURRENCY.USD}));
    });

    it('takes a report the user unchecked off the report count of a select-all', async () => {
        // Given a select-all over more reports than are loaded, which is the only way the footer is on the server's count
        setSearchQuery('type:expense-report footer-count:reports');
        mockSelectedTransactions.current = {};
        mockTransactionsByReportID.current = new Map([
            ['report1', [{transactionID: 'transaction1'}, {transactionID: 'transaction2'}]],
            ['report2', [{transactionID: 'transaction3'}]],
        ]);
        mockAreAllMatchingItemsSelected.current = true;

        // When one report is unchecked, which excludes every expense it holds
        mockExcludedTransactions.current = {
            transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
            transaction2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
        };

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
        await waitForBatchedUpdates();

        // Then it comes off the server's whole-search report count
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 86}));
    });

    it('takes an empty report the user unchecked off the report count of a select-all', async () => {
        // Given a select-all over more reports than are loaded, with an empty draft report among them
        setSearchQuery('type:expense-report footer-count:reports');
        mockSelectedTransactions.current = {};
        mockTransactionsByReportID.current = new Map([['report1', [{transactionID: 'transaction1'}]]]);
        mockAreAllMatchingItemsSelected.current = true;

        // When the empty report is unchecked, which excludes it under its own report key since it holds no expense
        mockExcludedTransactions.current = {report2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, 0, 'report2')};

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
        await waitForBatchedUpdates();

        // Then it comes off the server's whole-search report count like any other report
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 86}));
    });

    it('keeps a part-unchecked report in the report count, since the selection still covers it', async () => {
        // Given the same select-all, with only one of a report's two expenses unchecked
        setSearchQuery('type:expense-report footer-count:reports');
        mockSelectedTransactions.current = {};
        mockTransactionsByReportID.current = new Map([['report1', [{transactionID: 'transaction1'}, {transactionID: 'transaction2'}]]]);
        mockAreAllMatchingItemsSelected.current = true;
        mockExcludedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1')};

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
        await waitForBatchedUpdates();

        // Then the report still counts, because the selection still holds its other expense
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 87}));
    });

    it('shows the authoritative expense count and total before every report page is loaded', async () => {
        setSearchQuery('type:expense-report');
        mockSelectedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1')};
        mockSelectedReports.current = [buildSelectedReport('report1', -100)];
        mockAreAllMatchingItemsSelected.current = true;

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, undefined, true)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 10, total: 36000, currency: CONST.CURRENCY.USD}));
    });

    it('counts manually selected reports, and their expenses once the count selector says so', async () => {
        // Two expenses of one report: one report, two expenses. A Reports search counts reports unless told otherwise.
        setSearchQuery('type:expense-report');
        mockSelectedTransactions.current = {
            transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
            transaction2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
        };
        mockSelectedReports.current = [buildSelectedReport('report1', -200)];

        const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 1, total: 200, currency: CONST.CURRENCY.USD}));

        setSearchQuery('type:expense-report footer-count:expenses');
        rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, count: 2, total: 200, currency: CONST.CURRENCY.USD}));
    });

    it('counts and totals the rows of a group checked through its header as the whole group, including the rows not loaded', async () => {
        // Given a 692-expense group checked through its header with two rows loaded, next to an expense of another group
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockCurrentSearchResults.current = {data: {[groupKey]: {count: 692, total: 12990, currency: CONST.CURRENCY.USD}}};
        mockSelectedTransactions.current = {
            transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey, isSelectedViaGroup: true},
            transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey, isSelectedViaGroup: true},
            transaction3: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey: `${CONST.SEARCH.GROUP_PREFIX}2026_10_03`},
        };

        // When the footer shows that selection, which is short of the 694 matching expenses
        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 694, 13020)} />);
        await waitForBatchedUpdates();

        // Then it counts and totals the whole group plus the other expense, as an export covers them
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 693, total: 13090, currency: CONST.CURRENCY.USD}));
    });

    it('subtracts one expense for a row excluded from Select all after its group was checked through the header', async () => {
        // Given Select all with one row unchecked, which still carries the claim of the header that checked it
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockCurrentSearchResults.current = {data: {[groupKey]: {count: 692, total: 12990, currency: CONST.CURRENCY.USD}}};
        mockSelectedTransactions.current = {};
        mockExcludedTransactions.current = {transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey, isSelectedViaGroup: true}};
        mockAreAllMatchingItemsSelected.current = true;

        // When the footer shows the selection
        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 694, 13020)} />);
        await waitForBatchedUpdates();

        // Then only that row leaves the count and the total, since the rest of its group stays selected
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 693, total: 12920, currency: CONST.CURRENCY.USD}));
    });

    describe('a row checked again inside a group excluded whole from Select all', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        const searchHash = mockSearchQueryContext.current.currentSearchHash;

        beforeEach(() => {
            // Select all over ten expenses, a five-expense group excluded whole, and one of its rows checked again
            mockCurrentSearchResults.current = {data: {[groupKey]: {count: 5, total: 500, currency: CONST.CURRENCY.USD}}};
            mockExcludedTransactions.current = {[groupKey]: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: 500}};
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey, transaction: {...createRandomTransaction(1), transactionID: 'transaction1'}},
            };
            mockAreAllMatchingItemsSelected.current = true;
        });

        async function chooseFooterCurrency(currency: string) {
            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(currency);
                await waitForBatchedUpdates();
            });
        }

        it('counts and totals the row alongside the expenses still selected', async () => {
            // Given the selection above

            // When the footer shows it
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 1000)} />);
            await waitForBatchedUpdates();

            // Then the row is back in the count and the total, as its checkbox shows
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 6, total: 600, currency: CONST.CURRENCY.USD}));
        });

        it('adds the row back to a total converted to another currency', async () => {
            // Given converted figures for the search, the excluded group and the row, each matching its source
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 10, total: 2000}}},
                groups: {[groupKey]: {[CONST.CURRENCY.EUR]: -1000}},
                transactions: {transaction1: {[CONST.CURRENCY.EUR]: -200}},
                sources: {
                    searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 1000}},
                    groups: {[groupKey]: {[CONST.CURRENCY.EUR]: -500}},
                    transactions: {transaction1: {[CONST.CURRENCY.EUR]: -100}},
                },
            });
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 1000)} />);
            await waitForBatchedUpdates();

            // When the footer is switched to that currency
            await chooseFooterCurrency(CONST.CURRENCY.EUR);

            // Then the row's converted amount comes back into the converted total
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 6, total: 1200, currency: CONST.CURRENCY.EUR}));
        });

        it('converts the row as well before showing a converted total', async () => {
            // Given converted figures for the whole search and the excluded group, but none yet for the row
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 10, total: 2000}}},
                groups: {[groupKey]: {[CONST.CURRENCY.EUR]: -1000}},
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 1000}}, groups: {[groupKey]: {[CONST.CURRENCY.EUR]: -500}}},
            });
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 1000)} />);
            await waitForBatchedUpdates();

            // When the footer is switched to that currency
            await chooseFooterCurrency(CONST.CURRENCY.EUR);

            // Then the row's conversion is requested, and the footer stays on the default currency until it arrives
            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: CONST.CURRENCY.EUR, transactionIDList: 'transaction1'}));
            expect(mockCapturedFooterProps.current?.currency).toBe(CONST.CURRENCY.USD);
        });
    });

    describe('violation groups that share an expense', () => {
        const missingCategoryKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.MISSING_CATEGORY}`;
        const receiptRequiredKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.RECEIPT_REQUIRED}`;

        beforeEach(() => {
            // Each group holds the same one expense, which has both violations
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
        });

        /** The union request the footer sent, which the server answers under that query's own hash. */
        function getUnionRequest() {
            // A footer in another currency also converts the groups and rows one by one, so the union is the request that tracks its query's own total
            const request = jest
                .mocked(getFooterConvertedAmounts)
                .mock.calls.map(([params]) => params)
                .findLast((params) => !!params.shouldTrackQueryTotal);
            if (!request) {
                throw new Error('Expected the footer to ask for the union of the selected groups');
            }
            return request;
        }

        /** Fails the union request the way the read command's failure data does, under the request's own query hash. */
        async function failUnionRequest() {
            const {queryJSON, targetCurrency} = getUnionRequest();
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {failedSearchTotals: {[queryJSON.hash]: {[targetCurrency]: true}}});
            await waitForBatchedUpdates();
        }

        /** Answers the union request the way the read command does, under the request's own query hash. */
        async function answerUnionRequest(count: number, total: number) {
            const {queryJSON, targetCurrency} = getUnionRequest();
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {searchTotals: {[queryJSON.hash]: {[targetCurrency]: {count, total}}}});
            await waitForBatchedUpdates();
        }

        it('counts the shared expense once when both groups are checked while collapsed', async () => {
            // Given both groups checked through their headers before either was expanded
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();

            // Then it asks for every expense in either group, which counts the shared one once, rather than adding up the groups
            const {queryJSON, targetCurrency} = getUnionRequest();
            expect(queryJSON.groupBy).toBeUndefined();
            expect(queryJSON.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                filters: [
                    {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.MISSING_CATEGORY},
                    {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.RECEIPT_REQUIRED},
                ],
            });
            expect(targetCurrency).toBe(CONST.CURRENCY.USD);
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(true);

            // When the server answers
            await answerUnionRequest(1, 300);

            // Then the footer shows the one expense and its amount
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, total: 300, currency: CONST.CURRENCY.USD, isTotalLoading: false}));
        });

        it('leaves out an expense unchecked out of a group checked while collapsed', async () => {
            // Given Missing category, holding three expenses worth 500, checked while collapsed, and Y, worth 100, then unchecked out of it under another group
            mockCurrentSearchResults.current = {
                data: {[missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 3, total: 500, currency: CONST.CURRENCY.USD}},
            };
            mockSelectedTransactions.current = {
                [missingCategoryKey]: {
                    ...buildSelectedGroup(-500, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 500}),
                    uncheckedRows: {Y: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionY'})}},
                },
            };

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 500)} />);
            await waitForBatchedUpdates();

            // Then the group's own figures lose Y, which the group's entry no longer stands for
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 400, currency: CONST.CURRENCY.USD}));
        });

        it('takes an expense two excluded groups share off Select all matching once', async () => {
            // Given three matching expenses worth 700: Missing category holds X and Y worth 400, Receipt required holds X worth 300, and both groups are excluded
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 400, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            mockAreAllMatchingItemsSelected.current = true;
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {
                [missingCategoryKey]: buildSelectedGroup(-400, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 400}),
                [receiptRequiredKey]: buildSelectedGroup(-300, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 300}),
            };

            // When the footer shows the selection, it asks what the excluded groups hold between them
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 700)} />);
            await waitForBatchedUpdates();
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(true);
            await answerUnionRequest(2, 400);

            // Then X and Y come off once each, leaving one expense worth 300
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, total: 300, isTotalLoading: false}));
        });

        it('takes excluded groups off a converted total as their union, and one by one once the union request fails', async () => {
            // Given the same two excluded groups in a footer showing EUR, with the whole search and each group converted
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 400, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footerCurrency:${CONST.CURRENCY.EUR}`);
            mockAreAllMatchingItemsSelected.current = true;
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {
                [missingCategoryKey]: buildSelectedGroup(-400, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 400}),
                [receiptRequiredKey]: buildSelectedGroup(-300, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 300}),
            };
            const searchHash = mockSearchQueryContext.current.currentSearchHash;
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 3, total: 1400}}},
                groups: {[missingCategoryKey]: {[CONST.CURRENCY.EUR]: -800}, [receiptRequiredKey]: {[CONST.CURRENCY.EUR]: -600}},
                sources: {
                    searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 700}},
                    groups: {[missingCategoryKey]: {[CONST.CURRENCY.EUR]: -400}, [receiptRequiredKey]: {[CONST.CURRENCY.EUR]: -300}},
                },
            });
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 700)} />);
            await waitForBatchedUpdates();
            // When the server answers for the union in EUR
            await answerUnionRequest(2, 800);

            // Then the union comes off the converted search total
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, total: 600, currency: CONST.CURRENCY.EUR}));

            // When the union has no answer because its request failed
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {searchTotals: {[getUnionRequest().queryJSON.hash]: null}});
            await failUnionRequest();

            // Then the footer takes the groups off one by one, as it can't know what they share
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 0, total: 0, isTotalLoading: false}));
        });

        it('keeps the default currency while a re-checked expense has no converted amount', async () => {
            // Given a footer showing EUR offline, two excluded groups with their union cached, and an expense checked again that has no EUR amount
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 400, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footerCurrency:${CONST.CURRENCY.EUR}`);
            mockAreAllMatchingItemsSelected.current = true;
            mockSelectedTransactions.current = {
                X: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    groupKey: receiptRequiredKey,
                    transaction: buildTransactionRow(3, 'X', {violationNames: [CONST.VIOLATIONS.MISSING_CATEGORY]}),
                },
            };
            mockExcludedTransactions.current = {
                [missingCategoryKey]: buildSelectedGroup(-400, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 400}),
                [receiptRequiredKey]: buildSelectedGroup(-300, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 300}),
            };
            const searchHash = mockSearchQueryContext.current.currentSearchHash;
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 3, total: 1400}}},
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 700}}},
            });
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 700)} />);
            await waitForBatchedUpdates();
            await answerUnionRequest(2, 800);
            mockIsOffline.current = true;

            // When the footer is drawn again
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 700}}}});
            await answerUnionRequest(2, 802);

            // Then no USD amount is added into a EUR total
            expect(mockCapturedFooterProps.current?.currency).toBe(CONST.CURRENCY.USD);
        });

        it('adds back an expense checked under another group after a group holding it was excluded', async () => {
            // Given Missing category, holding X and Y, excluded from three matching expenses, then X checked again under Receipt required
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 400, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {[missingCategoryKey]: buildSelectedGroup(-400, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 400})};
            mockSelectedTransactions.current = {
                X: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    amount: 300,
                    displayAmount: 300,
                    groupKey: receiptRequiredKey,
                    transaction: buildTransactionRow(3, 'X', {violationNames: [CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.RECEIPT_REQUIRED]}),
                },
            };

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 700)} />);
            await waitForBatchedUpdates();

            // Then only Y is taken off
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 600}));
        });

        it('takes an expense unchecked out of a group checked while collapsed off the union of the groups', async () => {
            // Given both groups checked while collapsed, Missing category holding X and Y and Receipt required holding X, and Y, worth 100, then unchecked
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 400, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            mockSelectedTransactions.current = {
                [missingCategoryKey]: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    uncheckedRows: {Y: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionY'})}},
                },
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 2, 400)} />);
            await waitForBatchedUpdates();

            // When the server answers for the union, which still holds Y, since the groups' query can't leave it out
            await answerUnionRequest(2, 400);

            // Then the footer takes Y off the union's figures, leaving X
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, total: 300, currency: CONST.CURRENCY.USD, isTotalLoading: false}));
        });

        it('asks for the union again when a group gains an expense, even while the groups total stays the same', async () => {
            // Given both groups checked and their union asked for
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();
            expect(getFooterConvertedAmounts).toHaveBeenCalledTimes(1);

            // When a refresh brings Receipt required a second expense with no amount
            mockCurrentSearchResults.current = {
                data: {
                    [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 1, total: 300, currency: CONST.CURRENCY.USD},
                    [receiptRequiredKey]: {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 2, total: 300, currency: CONST.CURRENCY.USD},
                },
            };
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 2, 300)} />);
            await waitForBatchedUpdates();

            // Then the footer asks again, since the union holds a new expense the groups' summed total can't show
            expect(getFooterConvertedAmounts).toHaveBeenCalledTimes(2);
        });

        it('counts the shared expense once when both groups are expanded, and adds an expense checked on its own', async () => {
            // Given the shared expense stored under Missing category and checked through both headers, next to an expense
            // of another group checked on its own
            mockSelectedTransactions.current = {
                transaction1: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    groupKey: missingCategoryKey,
                    isSelectedViaGroup: true,
                    claimedGroupCount: 1,
                    otherGroupChecks: {[receiptRequiredKey]: {claimedGroupCount: 1}},
                },
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey: `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.OVER_LIMIT}`},
            };

            // When the footer shows the selection and the server answers the union of the two groups
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 500)} />);
            await waitForBatchedUpdates();
            await answerUnionRequest(1, 300);

            // Then the shared expense is counted once, and the expense checked on its own is added to it
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 400, currency: CONST.CURRENCY.USD}));
        });

        it('asks the union for the breakdown on display', async () => {
            // Given a query on the reimbursable breakdown and both groups checked
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };

            // When the footer asks for the union of both groups and the server answers it
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();
            const footerTotalFilter = getUnionRequest().queryJSON.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL);
            await answerUnionRequest(1, 120);

            // Then the request keeps the breakdown, so the server returns the reimbursable figure, which the footer names
            expect(footerTotalFilter?.filters.at(0)?.value).toBe(CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE);
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 120, totalType: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}));
        });

        it('shows a single group from its own figures without asking for a union', async () => {
            // Given one group checked through its header, which can't count an expense twice
            mockSelectedTransactions.current = {[missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD)};

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();

            // Then it shows the group's figures right away, offline as well as online, with no round trip
            expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, isTotalLoading: false}));
            expect(mockCapturedFooterProps.current?.total).toBeDefined();
        });

        it('adds an expense checked on its own to a converted union only once that expense is converted too', async () => {
            // Given both groups checked in a footer showing EUR, next to an expense of another group checked on its own
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footerCurrency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                transaction3: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    groupKey: `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.OVER_LIMIT}`,
                    transaction: createMock<Transaction>({transactionID: 'transaction3'}),
                },
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 500)} />);
            await waitForBatchedUpdates();
            await answerUnionRequest(1, 300);

            // When the union has answered but the expense's own conversion hasn't
            // Then the footer waits rather than adding a USD amount to a EUR union
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: true, total: undefined}));

            // When the expense's conversion is cached
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                transactions: {transaction3: {[CONST.CURRENCY.EUR]: -200}},
                sources: {transactions: {transaction3: {[CONST.CURRENCY.EUR]: -100}}},
            });
            await waitForBatchedUpdates();

            // Then the union and the expense are shown together in EUR
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 500, currency: CONST.CURRENCY.EUR, isTotalLoading: false}));
        });

        it('says how many groups are selected once the conversion of an expense checked on its own fails', async () => {
            // Given both groups checked in a footer showing EUR, next to an expense of another group checked on its own, and the union answered
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footerCurrency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                transaction3: {
                    ...buildSelectedTransaction(CONST.CURRENCY.USD),
                    groupKey: `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.OVER_LIMIT}`,
                    transaction: createMock<Transaction>({transactionID: 'transaction3'}),
                },
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 500)} />);
            await waitForBatchedUpdates();
            await answerUnionRequest(1, 300);
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(true);

            // When the expense's EUR conversion fails, so it can't be added to the EUR union
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {failedTransactions: {transaction3: {[CONST.CURRENCY.EUR]: true}}});
            await waitForBatchedUpdates();

            // Then the footer stops loading and says how many groups are selected, since the figure it waits on isn't coming
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2, isTotalLoading: false}));

            // When the union is asked for again, which clears the union's own failure but not the expense's
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {failedSearchTotals: {[getUnionRequest().queryJSON.hash]: {[CONST.CURRENCY.EUR]: null}}});
            await waitForBatchedUpdates();

            // Then the footer still says how many groups are selected rather than waiting on a conversion that isn't sent again
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2, isTotalLoading: false}));
        });

        it('says how many groups are selected offline, and asks for the union once back online', async () => {
            // Given both groups checked while offline, with no union answer cached
            mockIsOffline.current = true;
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };

            // When the footer shows the selection
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();

            // Then it says how many groups are selected and shows no total, rather than a figure that could count the shared expense twice
            expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2, total: undefined, isTotalLoading: false}));

            // When the device reconnects
            mockIsOffline.current = false;
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();
            await answerUnionRequest(1, 300);

            // Then it asks for the union and shows its figures
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: undefined, count: 1, total: 300}));
        });

        it('says how many groups are selected once the union request has failed', async () => {
            // Given both groups checked and their union asked for
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();

            // When the request fails
            await failUnionRequest();

            // Then the footer stops loading and says how many groups are selected, since no answer is coming
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2, isTotalLoading: false}));
        });

        it('keeps saying how many groups are selected after a failed union when another request in the currency starts', async () => {
            // Given EUR picked in the footer, both groups checked, and their union request failed
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} footerCurrency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {
                [missingCategoryKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
                [receiptRequiredKey]: buildSelectedTransaction(CONST.CURRENCY.USD),
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1, 300)} />);
            await waitForBatchedUpdates();
            await failUnionRequest();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2}));

            // When the EUR conversion of an expense checked on its own starts, which clears that expense's failure
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {failedTransactions: {transaction3: {[CONST.CURRENCY.EUR]: null}}});
            await waitForBatchedUpdates();

            // Then the footer still says how many groups are selected, since the union's own failure stands until the union is asked again
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({selectedGroupCount: 2, isTotalLoading: false}));
        });
    });

    it('does not request the same report conversion twice before the optimistic source stamp is observed', async () => {
        setSearchQuery('type:expense-report');
        mockSelectedTransactions.current = {transaction2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report2')};
        mockExcludedTransactions.current = {
            transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1'),
        };
        mockSelectedReports.current = [buildSelectedReport('report2', -100)];
        mockAreAllMatchingItemsSelected.current = true;
        const searchResults = buildSearchResults(CONST.CURRENCY.USD, 2, 200, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);
        const {rerender} = render(<SearchSelectionFooter searchResults={searchResults} />);
        await waitForBatchedUpdates();

        await act(async () => {
            mockCapturedFooterProps.current?.onCurrencyChange?.(CONST.CURRENCY.EUR);
            await waitForBatchedUpdates();
        });

        // Reconciliation can provide an equivalent selectedReports array before Onyx publishes the optimistic source
        // stamp. That render must not issue the same report conversion again.
        mockSelectedReports.current = [...mockSelectedReports.current];
        rerender(<SearchSelectionFooter searchResults={searchResults} />);
        await waitForBatchedUpdates();

        const reportConversionCalls = jest.mocked(getFooterConvertedAmounts).mock.calls.filter(([params]) => params.reportIDList === 'report1');
        expect(reportConversionCalls).toHaveLength(1);
        expect(reportConversionCalls.at(0)?.at(0)).toEqual(
            expect.objectContaining({
                targetCurrency: CONST.CURRENCY.EUR,
                sources: {reports: {report1: {[CONST.CURRENCY.EUR]: -100}}},
            }),
        );
    });

    it('subtracts only the matching part of a report excluded under a breakdown in another currency', async () => {
        // Given a select-all on the Reports search, on the reimbursable breakdown in EUR, with its converted total fresh
        setSearchQuery(`type:expense-report footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE} footer-currency:${CONST.CURRENCY.EUR}`);
        mockSelectedTransactions.current = {};
        mockAreAllMatchingItemsSelected.current = true;

        // When a report holding $60 reimbursable and $40 non-reimbursable is unchecked, with its whole EUR total cached
        mockExcludedTransactions.current = {
            transaction1: {...buildFlaggedTransaction(-6000, {reimbursable: true}), reportID: 'report1'},
            transaction2: {...buildFlaggedTransaction(-4000, {reimbursable: false}), reportID: 'report1'},
        };
        const searchHash = mockSearchQueryContext.current.currentSearchHash;
        await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
            searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 10, total: 30000}}},
            reports: {report1: {[CONST.CURRENCY.EUR]: -9000}},
            sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 36000}}, reports: {report1: {[CONST.CURRENCY.EUR]: -10000}}},
        });

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
        await waitForBatchedUpdates();

        // Then only its reimbursable $60 comes off, in the default currency, since the report's EUR total has no breakdown
        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 30000, currency: CONST.CURRENCY.USD, isTotalLoading: false}));
    });

    describe('a collapsed group unchecked under a select-all', () => {
        const GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}travel` as const;

        const renderWithExcludedGroup = async (query: string) => {
            // Given a select-all on a grouped search, with a collapsed group of three expenses unchecked as one entry
            setSearchQuery(query);
            mockSelectedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {[GROUP_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -50000)};
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 172, 80000, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, true);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();
        };

        it('shows no total under a breakdown, since none of the group can be told apart by it', async () => {
            // When the footer describes the reimbursable breakdown
            await renderWithExcludedGroup(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);

            // Then the group still comes off the count, but no figure is shown that would still include it
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 169, total: undefined}));
        });

        it('adds a row checked again inside the group back onto the count under a breakdown', async () => {
            // Given Select all with the collapsed group unchecked and one of its expenses checked again, on the reimbursable breakdown
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {[GROUP_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -50000)};
            mockSelectedTransactions.current = {transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), groupKey: GROUP_KEY}};
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 172, 80000, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, true);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then the row comes back onto the count, while no figure is shown
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 170, total: undefined}));
        });

        it('adds back only a re-checked row that belongs to the breakdown', async () => {
            // Given Select all on the reimbursable breakdown, with a group carrying its own reimbursable figure
            // unchecked, and two of its expenses checked again: one reimbursable, one not
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {
                [GROUP_KEY]: buildSelectedGroup(-50000, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 50000, [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: 20000}),
            };
            mockSelectedTransactions.current = {
                transaction1: {...buildFlaggedTransaction(-3000, {reimbursable: true}), groupKey: GROUP_KEY},
                transaction2: {...buildFlaggedTransaction(-4000, {reimbursable: false}), groupKey: GROUP_KEY},
            };
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 172, 80000, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, true);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then the group's reimbursable share comes off and only the reimbursable row goes back on: 80000 - 20000 + 3000.
            // The non-reimbursable row was never part of the figure, so it adds nothing, while both still count.
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 171, total: 63000}));
        });

        it('keeps the converted whole-search total when the groups are selected rather than excluded', async () => {
            // Given every expense selected through its group, on the reimbursable breakdown in EUR, so the figure is
            // the server's whole-search total and no group conversion takes part in it
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE} footer-currency:${CONST.CURRENCY.EUR}`);
            mockExcludedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = false;
            mockSelectedTransactions.current = {
                [GROUP_KEY]: buildSelectedGroup(-50000, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 50000, [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: 20000}),
            };
            const searchHash = mockSearchQueryContext.current.currentSearchHash;
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 3, total: 18000}}},
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 20000}}},
            });
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 3, 20000, CONST.SEARCH.DATA_TYPES.EXPENSE);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then it stays on the converted figure: a selected group is never converted on its own here, so there is
            // nothing a plain-total conversion could spoil
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 18000, currency: CONST.CURRENCY.EUR}));
        });

        it('clears the whole-search total it re-stamps until its request answers', async () => {
            // Given nothing selected and the footer on EUR, so it shows the search's own total converted
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = false;
            const searchHash = mockSearchQueryContext.current.currentSearchHash;

            // When the footer asks for the converted total
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 20000, CONST.SEARCH.DATA_TYPES.EXPENSE)} />);
            await waitForBatchedUpdates();

            // Then the request tracks its own total, so an answer from before an inline edit is cleared rather than shown under the new stamp
            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(
                expect.objectContaining({
                    targetCurrency: CONST.CURRENCY.EUR,
                    sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 20000}}},
                    shouldTrackQueryTotal: true,
                }),
            );
        });

        it('stops waiting on a failed whole-search total after a request for another figure clears the currency failure', async () => {
            // Given nothing selected, the footer on EUR, and the whole-search conversion failed
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = false;
            const searchHash = mockSearchQueryContext.current.currentSearchHash;
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 20000}}},
                failedSearchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: true}},
            });

            // When the footer shows the search after an expense's EUR conversion cleared the currency's failure
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 3, 20000, CONST.SEARCH.DATA_TYPES.EXPENSE)} />);
            await waitForBatchedUpdates();

            // Then it shows the search's own total instead of a skeleton, since the whole-search total's own failure still stands
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, currency: CONST.CURRENCY.USD}));
        });

        it('keeps an excluded group in the default currency when the conversion carries no figure for the breakdown', async () => {
            // Given a select-all on the reimbursable breakdown in EUR, with the search's own converted total fresh
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE} footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {
                [GROUP_KEY]: buildSelectedGroup(-50000, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 50000, [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: 20000}),
            };
            const searchHash = mockSearchQueryContext.current.currentSearchHash;

            // When the group's cached EUR figure is a conversion of its plain total, as every group conversion is
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 172, total: 70000}}},
                groups: {[GROUP_KEY]: {[CONST.CURRENCY.EUR]: -45000}},
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 80000}}, groups: {[GROUP_KEY]: {[CONST.CURRENCY.EUR]: -50000}}},
            });
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 172, 80000, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, true);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then the footer stays on the default currency and takes the group's reimbursable share off there, instead
            // of taking its whole converted amount off a total that only covers the breakdown
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 60000, currency: CONST.CURRENCY.USD}));
        });

        it("shows a selected group's converted figure for the breakdown on display", async () => {
            // Given a group selected on the reimbursable breakdown in EUR, with the command's converted figure for each
            // breakdown cached against the group's own source
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE} footer-currency:${CONST.CURRENCY.EUR}`);
            mockExcludedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = false;
            mockSelectedTransactions.current = {
                [GROUP_KEY]: buildSelectedGroup(-14000, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 14000, [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: 10000}),
            };
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                groups: {[GROUP_KEY]: {[CONST.CURRENCY.EUR]: -12762}},
                groupTotals: {[GROUP_KEY]: {[CONST.CURRENCY.EUR]: {total: -12762, reimbursableTotal: -9116}}},
                sources: {groups: {[GROUP_KEY]: {[CONST.CURRENCY.EUR]: -14000}}},
            });
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 0, 0, CONST.SEARCH.DATA_TYPES.EXPENSE);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 2, total: 14000})}};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then it shows the group's reimbursable figure in EUR, instead of dropping back to the default currency
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 9116, currency: CONST.CURRENCY.EUR}));
        });

        it('keeps the total selector under a breakdown, so the plain total can still be picked', async () => {
            // When the footer describes the reimbursable breakdown, which leaves it no figure to show
            await renderWithExcludedGroup(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);

            // Then the selector stays, instead of leaving the footer on a breakdown it cannot switch away from
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE, shouldShowTotalSelector: true}));
        });

        it('offers the total selector for the excluded group on the plain total', async () => {
            // When the footer describes the plain total
            await renderWithExcludedGroup('type:expense group-by:category');

            // Then the selector is offered: a group carries a figure for every breakdown, so there is one to switch to
            expect(mockCapturedFooterProps.current?.shouldShowTotalSelector).toBe(true);
        });

        it('takes a group off the breakdown it is excluded from, using the figure the server returned for it', async () => {
            // Given a select-all on the reimbursable breakdown with a collapsed group unchecked, the group carrying its
            // own reimbursable figure
            setSearchQuery(`type:expense group-by:category footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);
            mockSelectedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {
                [GROUP_KEY]: buildSelectedGroup(-50000, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 50000, [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: 20000}),
            };
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 172, 80000, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, true);
            mockCurrentSearchResults.current = {...searchResults, data: {[GROUP_KEY]: makeSettlementGroup({count: 3, total: 50000})}};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then only the group's reimbursable share comes off the search's reimbursable total
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 169, total: 60000}));
        });

        it('still takes the group off the plain total', async () => {
            // When the footer describes the plain total
            await renderWithExcludedGroup('type:expense group-by:category');

            // Then the group's whole amount comes off, as before
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 169, total: 30000}));
        });
    });

    it('nets a selected credit against a selected expense instead of summing their magnitudes', async () => {
        mockSelectedTransactions.current = {
            transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: 10000},
            transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: -10000},
        };

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 5)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 0}));
    });

    it('nets a selected credit against a selected expense when the amounts differ', async () => {
        mockSelectedTransactions.current = {
            transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: 10000},
            transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: -4000},
        };

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 5)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 2, total: 6000}));
    });

    it('adds back an excluded credit rather than subtracting it from the server total', async () => {
        // The server total already counts the credit as -$100, so dropping it from the selection raises the total.
        mockSelectedTransactions.current = {};
        mockExcludedTransactions.current = {transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), displayAmount: -10000}};
        mockAreAllMatchingItemsSelected.current = true;

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 172, 36000)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 171, total: 46000, currency: CONST.CURRENCY.USD}));
    });

    it("offers the user's live payment currency as the Reset target when there is no active workspace", async () => {
        // A fresh no-workspace account: the active policy is the personal policy, and the only selected expense
        // happens to be in a different currency (JPY) from the live payment currency (GBP).
        render(<SearchSelectionFooter searchResults={buildSearchResults(undefined)} />);
        await waitForBatchedUpdates();

        // The footer's Reset/default currency follows the live payment currency (the personal policy's output
        // currency), not the selected expense's own (stale) currency.
        expect(mockCapturedFooterProps.current?.defaultCurrency).toBe(PAYMENT_CURRENCY);
    });

    it("offers the active workspace's currency as the Reset target when one is set", async () => {
        // The server converts search figures to the active policy's currency, so with an active workspace the Reset
        // target is the workspace currency, not the personal payment currency.
        await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, WORKSPACE_POLICY_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE_POLICY_ID}`, {id: WORKSPACE_POLICY_ID, outputCurrency: CONST.CURRENCY.EUR});
        await waitForBatchedUpdates();

        render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.EUR)} />);
        await waitForBatchedUpdates();

        expect(mockCapturedFooterProps.current?.defaultCurrency).toBe(CONST.CURRENCY.EUR);
    });

    it('converts the figures when Reset selects a default the figures are not denominated in', async () => {
        // The payment currency changed after the snapshot loaded: the selected group's server-converted figure is
        // still denominated in the old payment currency (INR), while the live default is now GBP.
        mockSelectedTransactions.current = {[`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedTransaction(SELECTED_EXPENSE_CURRENCY, 'INR', -100)};

        // A partial selection (1 of 2), so the footer uses the client-side selected total.
        render(<SearchSelectionFooter searchResults={buildSearchResults(undefined, 2)} />);
        await waitForBatchedUpdates();

        // No picker choice yet, so nothing converts.
        expect(getFooterConvertedAmounts).not.toHaveBeenCalled();

        // Reset passes the default through onCurrencyChange as an explicit selection.
        await act(async () => {
            mockCapturedFooterProps.current?.onCurrencyChange?.(PAYMENT_CURRENCY);
            await waitForBatchedUpdates();
        });

        // The chosen default differs from the figures' denomination, so a conversion to it is requested.
        expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: PAYMENT_CURRENCY}));
    });

    it('does not convert when Reset selects the currency the figures are already denominated in', async () => {
        mockSelectedTransactions.current = {[`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedTransaction(SELECTED_EXPENSE_CURRENCY, PAYMENT_CURRENCY, -100)};

        render(<SearchSelectionFooter searchResults={buildSearchResults(undefined, 2)} />);
        await waitForBatchedUpdates();

        await act(async () => {
            mockCapturedFooterProps.current?.onCurrencyChange?.(PAYMENT_CURRENCY);
            await waitForBatchedUpdates();
        });

        // The figures are already in the chosen currency, so no request is made and the snapshot data is used as-is.
        expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
        expect(mockCapturedFooterProps.current?.currency).toBe(PAYMENT_CURRENCY);
    });

    describe('total selector', () => {
        it('defaults to the plain total spend and reads the aggregate the query selects', async () => {
            mockSelectedTransactions.current = {};

            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: 36000}));

            setSearchQuery('type:expense footer-total:reimbursable');
            // The backend swaps the aggregate into `total` itself, so the footer just displays the total it was sent.
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 10, 12000);

            rerender(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE, total: 12000}));
        });

        it('falls back to the plain total when the backend answers with the aggregate in `total` instead of its own field', async () => {
            setSearchQuery('type:expense footer-total:billable');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 4200)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.total).toBe(4200);
        });

        it('hides a total offline once the breakdown has moved on from the one it was answered for', async () => {
            // Given a billable total answered online
            setSearchQuery('type:expense footer-total:billable');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, total: 229}));

            // When offline, the query moves to the plain total
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // Then the billable figure is not shown as "Total spend"
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: undefined}));
        });

        it('shows the plain total offline from when it was last answered, instead of hiding it', async () => {
            // Given the plain total answered online, then the billable one, on the same search
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();
            setSearchQuery('type:expense footer-total:billable');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // When offline, back to the plain total, on a snapshot still holding 229
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // Then the earlier plain total is shown
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: 342}));
        });

        it('never shows another account its recorded totals', async () => {
            // Given the plain total and then the billable one answered online for this account
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const first = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();
            setSearchQuery('type:expense footer-total:billable');
            first.rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();
            first.unmount();

            // When another account signs in and, offline, opens the plain total on the same query, whose snapshot is
            // stamped for billable
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID + 1});
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            const billableSnapshot = buildSearchResults(CONST.CURRENCY.USD, 10, 229);
            billableSnapshot.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.BILLABLE;
            render(<SearchSelectionFooter searchResults={billableSnapshot} />);
            await waitForBatchedUpdates();

            // Then the first account's plain total is not shown to it
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: undefined}));
        });

        it('keeps showing it after another tab remounts the footer', async () => {
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const first = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();
            setSearchQuery('type:expense footer-total:billable');
            first.rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // When remounted offline on the plain query
            first.unmount();
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // Then both answers survived the remount
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: 342}));
        });

        it('keeps both answers when a search response sets the snapshot between them', async () => {
            // Given the plain total, then a Billable response that replaces the snapshot
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();
            setSearchQuery('type:expense footer-total:billable');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // When offline, back to the plain total
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // Then the plain answer survived, since it is not stored on the snapshot
            expect(mockCapturedFooterProps.current?.total).toBe(342);
        });

        it('shows the total again once back online, where the query change refreshes it', async () => {
            // Given the stale state above
            setSearchQuery('type:expense footer-total:billable');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            // When the network returns and the refreshed plain total lands
            mockIsOffline.current = false;
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();

            // Then it is shown again
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: 342}));
        });

        it('asks nothing of the backend for a breakdown switched to offline, leaving the recorded figure in place', async () => {
            // Given the plain total answered online
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();

            // When billable is picked offline
            mockIsOffline.current = true;
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 342)} />);
            await waitForBatchedUpdates();
            await act(async () => {
                mockCapturedFooterProps.current?.onTotalChange?.(CONST.SEARCH.FOOTER_TOTAL.BILLABLE);
                await waitForBatchedUpdates();
            });

            // Then no request is sent, since none could be answered, so the footer is not left waiting on one
            expect(mockSearch).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(false);
        });

        it('hides a total offline after a reload when the snapshot is stamped for another breakdown', async () => {
            // Given a reload offline, which empties the recorded answers, over a snapshot whose total answers billable
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const billableResults = buildSearchResults(CONST.CURRENCY.USD, 10, 229);
            billableResults.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.BILLABLE;

            render(<SearchSelectionFooter searchResults={billableResults} />);
            await waitForBatchedUpdates();

            // Then the billable figure is not shown as "Total spend"
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: undefined}));
        });

        it('shows a total offline after a reload when the snapshot is stamped for the breakdown on display', async () => {
            // Given a reload offline over a snapshot whose total answers the plain total
            mockIsOffline.current = true;
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const plainResults = buildSearchResults(CONST.CURRENCY.USD, 10, 342);
            plainResults.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.TOTAL;

            render(<SearchSelectionFooter searchResults={plainResults} />);
            await waitForBatchedUpdates();

            // Then its figure is shown
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: 342}));
        });

        it('keeps a total offline when the breakdown is the one it was answered for', async () => {
            setSearchQuery('type:expense footer-total:billable');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            mockIsOffline.current = true;
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 229)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, total: 229}));
        });

        it('offers no total selector on a search type that keeps no footer selection', async () => {
            // Given an invoice search with totals, where footer selections are not kept
            setSearchQuery('type:invoice');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.INVOICE)} />);
            await waitForBatchedUpdates();

            // Then the footer keeps the plain total with no selector
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({shouldShowTotalSelector: false, totalType: undefined}));
        });

        it('offers no total selector on an empty result set', async () => {
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 0, 0)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.totalType).toBeUndefined();
        });

        it('asks the backend for the new aggregate itself, against the search the list is already reading', async () => {
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const beforeHash = mockSearchQueryContext.current.currentSearchQueryJSON?.hash;

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            await act(async () => {
                mockCapturedFooterProps.current?.onTotalChange?.(CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE);
                await waitForBatchedUpdates();
            });

            // The choice goes into the query, which saves it for the next visit...
            const nextQuery = mockSetParams.mock.calls.at(0)?.at(0)?.q ?? '';
            expect(nextQuery).toContain('footerTotal:reimbursable');
            // ...and the hash holds, so the list keeps its rows, its pages and its selection.
            expect(buildSearchQueryJSON(nextQuery)?.hash).toBe(beforeHash);

            // Nothing re-runs the search on a hash that did not move, so the footer asks for the aggregate itself.
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({shouldCalculateTotals: true, queryJSON: expect.objectContaining({hash: beforeHash})}));
        });

        it('skeletons the total while the aggregate it asked for is on its way, leaving the count alone', async () => {
            // Given the footer describing the whole search
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            let resolveSearch: () => void = () => {};
            mockSearch.mockImplementation(
                () =>
                    new Promise<void>((resolve) => {
                        resolveSearch = resolve;
                    }),
            );

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 4)} />);
            await waitForBatchedUpdates();

            // Then nothing is waited on until the footer asks for something
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(false);

            // When a different total is applied, which the footer asks the backend for
            await act(async () => {
                mockCapturedFooterProps.current?.onTotalChange?.(CONST.SEARCH.FOOTER_TOTAL.BILLABLE);
                await waitForBatchedUpdates();
            });

            // Then the skeleton stands in for the figure it cannot describe yet, and the count holds its value
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(true);
            expect(mockCapturedFooterProps.current?.count).toBe(10);

            // When the request answers
            await act(async () => {
                resolveSearch();
                await waitForBatchedUpdates();
            });

            // Then the skeleton gives way to the figure
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(false);
        });

        it('asks again for a breakdown the snapshot total does not answer, holding the skeleton until it does', async () => {
            // Given the footer on non-billable, over a snapshot whose total last answered billable, as when the
            // non-billable request was dropped or overtaken by the billable one
            const nonBillableQuery = `type:expense footer-total:${CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE}`;
            setSearchQuery(nonBillableQuery);
            mockSelectedTransactions.current = {};
            const billableResults = buildSearchResults(CONST.CURRENCY.USD, 10, 36000);
            billableResults.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.BILLABLE;

            const {rerender} = render(<SearchSelectionFooter searchResults={billableResults} />);
            await waitForBatchedUpdates();

            // Then the billable figure is never shown under the non-billable label, and the footer asks for non-billable
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(true);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({shouldCalculateTotals: true, queryJSON: expect.objectContaining({inputQuery: nonBillableQuery})}));

            // When the non-billable answer lands
            const nonBillableResults = buildSearchResults(CONST.CURRENCY.USD, 10, 12000);
            nonBillableResults.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE;
            rerender(<SearchSelectionFooter searchResults={nonBillableResults} />);
            await waitForBatchedUpdates();

            // Then its figure is shown
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, total: 12000}));
        });

        it('shows a snapshot total that answers the breakdown on display without asking again', async () => {
            // Given the footer on billable, over a snapshot whose total answers billable
            setSearchQuery(`type:expense footer-total:${CONST.SEARCH.FOOTER_TOTAL.BILLABLE}`);
            mockSelectedTransactions.current = {};
            const billableResults = buildSearchResults(CONST.CURRENCY.USD, 10, 36000);
            billableResults.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.BILLABLE;

            render(<SearchSelectionFooter searchResults={billableResults} />);
            await waitForBatchedUpdates();

            // Then the figure is shown and nothing is asked for
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, total: 36000}));
            expect(mockSearch).not.toHaveBeenCalled();
        });

        it('never waits on a search for a to-do search, whose totals are summed from live data', async () => {
            // Given a to-do search (e.g. Drafts), whose results are built from live Onyx data and carry no snapshot
            // hash a wait could ever end on
            mockShouldUseLiveData.current = true;
            setSearchQuery('type:expense', 2);
            mockSelectedTransactions.current = {};

            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 4)} />);
            await waitForBatchedUpdates();

            // When a different total is applied and the query moves onto its own hash
            await act(async () => {
                mockCapturedFooterProps.current?.onTotalChange?.(CONST.SEARCH.FOOTER_TOTAL.BILLABLE);
                await waitForBatchedUpdates();
            });
            const nextQuery = mockSetParams.mock.calls.at(0)?.at(0)?.q ?? '';
            const nextHash = buildSearchQueryJSON(nextQuery)?.hash ?? 0;
            setSearchQuery(nextQuery, nextHash);
            // Live results keep the hash they were stamped with, so it never catches up to the query's
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 4)} />);
            await waitForBatchedUpdates();

            // Then the figure is shown straight away instead of a skeleton that could never resolve
            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(false);
            expect(nextQuery).toContain('footerTotal:billable');
        });

        it('leaves the total alone while a search the footer did not ask for runs, so it does not flicker', async () => {
            // A select-all re-requests the same totals it is already displaying, and a sort keeps the previous figures.
            setSearchQuery('type:expense', 2);
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 4)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.isTotalLoading).toBe(false);
        });
    });

    describe('total selector over a selection', () => {
        beforeEach(() => {
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {
                reimbursable1: buildFlaggedTransaction(100, {reimbursable: true, billable: true}),
                reimbursable2: buildFlaggedTransaction(200, {reimbursable: true, billable: false}),
                nonReimbursable1: buildFlaggedTransaction(300, {reimbursable: false, billable: false}),
            };
        });

        async function renderWithTotal(totalType: SearchFooterTotal) {
            setSearchQuery(`type:expense footer-total:${totalType}`);
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000)} />);
            await waitForBatchedUpdates();
            return mockCapturedFooterProps.current;
        }

        it('sums every selected expense for the plain total', async () => {
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.TOTAL)).toEqual(expect.objectContaining({total: -600}));
        });

        it('sums only the reimbursable selected expenses', async () => {
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE)).toEqual(expect.objectContaining({total: -300}));
        });

        it('sums only the non-reimbursable selected expenses', async () => {
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE)).toEqual(expect.objectContaining({total: -300}));
        });

        it('sums only the billable selected expenses', async () => {
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.BILLABLE)).toEqual(expect.objectContaining({total: -100}));
        });

        it('sums only the non-billable selected expenses', async () => {
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE)).toEqual(expect.objectContaining({total: -500}));
        });

        it('labels a breakdown of selected reports in the default currency, since a Reports search converts by report', async () => {
            setSearchQuery(`type:expense-report footer-total:${CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE}`);
            mockSelectedTransactions.current = {reimbursable1: buildFlaggedTransaction(100, {reimbursable: true})};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)} />);
            await waitForBatchedUpdates();

            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(CONST.CURRENCY.EUR);
                await waitForBatchedUpdates();
            });

            // A per-report converted total has no breakdown inside it, and the reports' expenses are not converted
            // individually, so the figure stays in the currency it is actually denominated in.
            expect(mockCapturedFooterProps.current?.currency).not.toBe(CONST.CURRENCY.EUR);
        });

        it('stores a total applied over a selection in the query, which is what the sum then follows', async () => {
            // Given a hand-picked selection of three expenses, one of them billable
            setSearchQuery('type:expense');
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000)} />);
            await waitForBatchedUpdates();

            // When Billable is applied
            await act(async () => {
                mockCapturedFooterProps.current?.onTotalChange?.(CONST.SEARCH.FOOTER_TOTAL.BILLABLE);
                await waitForBatchedUpdates();
            });

            // Then the choice goes into the query like any other, so it survives a reload and a saved search, without
            // asking the backend for anything: the sum is the client's own
            const nextQuery = mockSetParams.mock.calls.at(0)?.at(0)?.q ?? '';
            expect(nextQuery).toContain('footerTotal:billable');
            expect(mockSearch).not.toHaveBeenCalled();

            // And once the app is on that query, the selection is summed by it: one of the three is billable
            setSearchQuery(nextQuery);
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000)} />);
            await waitForBatchedUpdates();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, total: -100}));
        });

        it('counts a row with no reimbursable flag as reimbursable, the same as its own column renders it', async () => {
            mockSelectedTransactions.current = {
                flagless: buildFlaggedTransaction(100, {}),
                nonReimbursable: buildFlaggedTransaction(200, {reimbursable: false}),
            };

            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE)).toEqual(expect.objectContaining({total: -100}));
            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE)).toEqual(expect.objectContaining({total: -200}));
        });

        it('shows zero when no selected expense matches the total, rather than hiding the option', async () => {
            mockSelectedTransactions.current = {
                nonBillable1: buildFlaggedTransaction(100, {reimbursable: true, billable: false}),
                nonBillable2: buildFlaggedTransaction(200, {reimbursable: true, billable: false}),
            };

            expect(await renderWithTotal(CONST.SEARCH.FOOTER_TOTAL.BILLABLE)).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, total: 0}));
        });
    });

    describe('currency selector', () => {
        it('converts through GetTransactionsConvertedAmount and carries the choice in the query, without re-running the search', async () => {
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(CONST.CURRENCY.EUR);
                await waitForBatchedUpdates();
            });

            // Search ignores footerCurrency, so the conversion is requested separately...
            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: CONST.CURRENCY.EUR}));
            // ...while the query carries the choice so it survives a reload, with no results reload of its own.
            expect(mockSetParams.mock.calls.at(0)?.at(0)?.q).toContain('footerCurrency:EUR');
        });

        /** Whether the footer asked for any conversion of the given transaction, which would clear the transaction's own failure. */
        const wasTransactionRequested = (transactionID: string) =>
            jest.mocked(getFooterConvertedAmounts).mock.calls.some(([params]) => !!params.transactionIDList?.split(',').includes(transactionID));

        it('stops waiting on an expense whose conversion failed while another expense in the currency is asked for', async () => {
            // Given the footer on EUR with two expenses checked, Z already asked for at its current amount and failed, and Y not asked for yet
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {
                transactionZ: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionZ'})},
                transactionY: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionY'})},
            };
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                failedTransactions: {transactionZ: {[CONST.CURRENCY.EUR]: true}},
                sources: {transactions: {transactionZ: {[CONST.CURRENCY.EUR]: -100}}},
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();

            // When the footer shows the selection, which asks for Y
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then Z, already asked for at its current amount, isn't sent again, and the footer shows the default-currency total instead of a skeleton,
            // since Z's own failure still stands
            expect(wasTransactionRequested('transactionY')).toBe(true);
            expect(wasTransactionRequested('transactionZ')).toBe(false);
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, currency: CONST.CURRENCY.USD}));
        });

        it('stops waiting on an expense unchecked from Select all whose conversion failed', async () => {
            // Given the footer on EUR with every result selected and Z unchecked, Z already asked for at its current amount and failed
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            mockAreAllMatchingItemsSelected.current = true;
            mockExcludedTransactions.current = {
                transactionZ: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionZ'})},
            };
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                failedTransactions: {transactionZ: {[CONST.CURRENCY.EUR]: true}},
                sources: {transactions: {transactionZ: {[CONST.CURRENCY.EUR]: -100}}},
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();

            // When the footer shows the search total
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then Z isn't sent again, and the footer shows the default-currency total instead of a skeleton, since Z's conversion is what the total takes off
            expect(wasTransactionRequested('transactionZ')).toBe(false);
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, currency: CONST.CURRENCY.USD}));
        });

        it('stops waiting on a whole group whose conversion failed', async () => {
            // Given the footer on EUR with a collapsed group checked, the group already asked for at its current total and failed
            setSearchQuery(`type:expense group-by:category footer-currency:${CONST.CURRENCY.EUR}`);
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}travel`;
            mockSelectedTransactions.current = {[groupKey]: buildSelectedGroup(-500, {[CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 500})};
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                failedGroups: {[groupKey]: {[CONST.CURRENCY.EUR]: true}},
                sources: {groups: {[groupKey]: {[CONST.CURRENCY.EUR]: -500}}},
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then the group isn't sent again, and the footer shows the default-currency total instead of a skeleton, since the group's own failure still stands
            expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, currency: CONST.CURRENCY.USD}));
        });

        it('stops waiting on a report whose conversion failed', async () => {
            // Given the footer of a Reports search on EUR with a report checked, the report already asked for at its current total and failed
            setSearchQuery(`type:expense-report footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -100, 'report1')};
            mockSelectedReports.current = [buildSelectedReport('report1', -100)];
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                failedReports: {report1: {[CONST.CURRENCY.EUR]: true}},
                sources: {reports: {report1: {[CONST.CURRENCY.EUR]: -100}}},
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();

            // When the footer shows the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)} />);
            await waitForBatchedUpdates();

            // Then the report isn't sent again, and the footer shows the default-currency total instead of a skeleton, since the report's own failure still stands
            expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, currency: CONST.CURRENCY.USD}));
        });

        it('shows the converted total of the checked expenses once an expense whose conversion failed is unchecked', async () => {
            // Given the footer on EUR, B already converted at its current amount, and A's conversion failed
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                transactions: {transactionB: {[CONST.CURRENCY.EUR]: -200}},
                failedTransactions: {transactionA: {[CONST.CURRENCY.EUR]: true}},
                sources: {transactions: {transactionA: {[CONST.CURRENCY.EUR]: -100}, transactionB: {[CONST.CURRENCY.EUR]: -100}}},
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();

            // When only B is left checked, after A is unchecked
            mockSelectedTransactions.current = {
                transactionB: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionB'})},
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then nothing is sent, and B shows in EUR from its cached figure, since A's failure no longer touches the total
            expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({total: 200, currency: CONST.CURRENCY.EUR, isTotalLoading: false}));
        });

        it('shows the converted whole-search total once every result is checked, even after a checked expense failed to convert', async () => {
            // Given the footer on EUR, Z's own EUR conversion failed, and the whole search's EUR total converted afterwards
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            const searchHash = mockSearchQueryContext.current.currentSearchHash;
            await Onyx.merge(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
                failedTransactions: {transactionZ: {[CONST.CURRENCY.EUR]: true}},
                searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: {count: 2, total: 180}}},
                sources: {searchTotals: {[searchHash]: {[CONST.CURRENCY.EUR]: 200}}},
            });

            // When both of the search's expenses are checked, so the footer shows the whole-search total rather than a sum of the rows
            mockSelectedTransactions.current = {
                transactionZ: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionZ'})},
                transactionY: {...buildSelectedTransaction(CONST.CURRENCY.USD), transaction: createMock<Transaction>({transactionID: 'transactionY'})},
            };
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 2, 200)} />);
            await waitForBatchedUpdates();

            // Then the converted total is shown, since Z's failure belongs to a sum of the rows, which this total doesn't use
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({isTotalLoading: false, total: 180, currency: CONST.CURRENCY.EUR}));
        });

        it('leaves the default currency out of the query, so a Reset no longer offers to save the search', async () => {
            // Given a search whose footer was switched to EUR
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();
            const defaultCurrency = mockCapturedFooterProps.current?.defaultCurrency ?? '';

            // When the currency is reset, which picks the default currency explicitly
            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(defaultCurrency);
                await waitForBatchedUpdates();
            });

            // Then the query carries no currency, so it matches the default search and the Save button goes away
            const nextQuery = mockSetParams.mock.calls.at(-1)?.at(0)?.q ?? '';
            expect(nextQuery).not.toContain('footerCurrency');
            expect(isSearchQuerySavable(buildSearchQueryJSON(nextQuery), buildSearchQueryJSON('type:expense'))).toBe(false);
        });

        it('keeps converting to the reset currency once the query lands without one', async () => {
            // Given a search on EUR whose snapshot is still in another currency than the default it resets to
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.EUR}`);
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();
            const defaultCurrency = mockCapturedFooterProps.current?.defaultCurrency ?? '';
            expect(defaultCurrency).not.toBe(CONST.CURRENCY.USD);

            // When the currency is reset and the query, now carrying no currency, lands
            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(defaultCurrency);
                await waitForBatchedUpdates();
            });
            jest.mocked(getFooterConvertedAmounts).mockClear();
            setSearchQuery(mockSetParams.mock.calls.at(-1)?.at(0)?.q ?? '');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then the footer still converts to the reset currency instead of falling back to the snapshot's
            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: defaultCurrency}));
        });

        it('still writes a currency other than the default into the query', async () => {
            // Given a search with no footer currency
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // When a currency other than the default is picked
            const otherCurrency = mockCapturedFooterProps.current?.defaultCurrency === CONST.CURRENCY.EUR ? CONST.CURRENCY.GBP : CONST.CURRENCY.EUR;
            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(otherCurrency);
                await waitForBatchedUpdates();
            });

            // Then it is kept in the query, so it survives a reload and a saved search
            expect(mockSetParams.mock.calls.at(-1)?.at(0)?.q).toContain(`footerCurrency:${otherCurrency}`);
        });

        it('lets the query currency take over once it moves off the one the pick was made on', async () => {
            // Given EUR picked on a query that carried no currency
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};
            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();
            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(CONST.CURRENCY.EUR);
                await waitForBatchedUpdates();
            });

            // When a saved search on the same hash opens with GBP, which no footer change made
            jest.mocked(getFooterConvertedAmounts).mockClear();
            setSearchQuery(`type:expense footer-currency:${CONST.CURRENCY.GBP}`);
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            // Then the footer converts to the query's GBP rather than holding on to the earlier pick
            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: CONST.CURRENCY.GBP}));
            expect(getFooterConvertedAmounts).not.toHaveBeenCalledWith(expect.objectContaining({targetCurrency: CONST.CURRENCY.EUR}));
        });

        it('starts from the currency the query carries, so a saved search reopens on it', async () => {
            setSearchQuery('type:expense footer-currency:EUR');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 10, 36000)} />);
            await waitForBatchedUpdates();

            expect(getFooterConvertedAmounts).toHaveBeenCalledWith(expect.objectContaining({targetCurrency: CONST.CURRENCY.EUR}));
        });
    });

    describe('count selector', () => {
        it('defaults an expense-report search to the report count', async () => {
            setSearchQuery('type:expense-report');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(
                expect.objectContaining({count: 87, countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, defaultCountType: CONST.SEARCH.FOOTER_COUNT.REPORTS}),
            );
        });

        it('defaults a bill search to the report count', async () => {
            // Given a bill search whose metadata carries both an expense count and a report count
            setSearchQuery('type:bill');
            mockSelectedTransactions.current = {};

            // When the footer renders for the whole search
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 5, 8500, CONST.SEARCH.DATA_TYPES.BILL, 2)} />);
            await waitForBatchedUpdates();

            // Then it defaults to the report count instead of the expense count
            expect(mockCapturedFooterProps.current).toEqual(
                expect.objectContaining({count: 2, countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, defaultCountType: CONST.SEARCH.FOOTER_COUNT.REPORTS}),
            );
        });

        it('counts selected bill reports rather than their expenses', async () => {
            // Given one selected bill report that holds two line items
            setSearchQuery('type:bill');
            mockSelectedTransactions.current = {
                transaction1: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -4000, 'bill1'),
                transaction2: buildSelectedTransaction(CONST.CURRENCY.USD, undefined, -3400, 'bill1'),
            };
            mockSelectedReports.current = [{...buildSelectedReport('bill1', -7400), type: CONST.REPORT.TYPE.BILL}];

            // When the footer counts the selection
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 5, 8500, CONST.SEARCH.DATA_TYPES.BILL, 2)} />);
            await waitForBatchedUpdates();

            // Then it reports one selected report instead of two expenses
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1, countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, total: 7400, currency: CONST.CURRENCY.USD}));
        });

        it('defaults an expense search to the expense count', async () => {
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(
                expect.objectContaining({count: 1204, countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, defaultCountType: CONST.SEARCH.FOOTER_COUNT.EXPENSES}),
            );
        });

        it('shows the expense count on an expense-report search once the query selects it, without a new search', async () => {
            setSearchQuery('type:expense-report footer-count:expenses');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 1204, countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES}));
        });

        it('offers the count selector once every matching item is selected, since the footer is back on the whole search', async () => {
            setSearchQuery('type:expense-report');
            // Select-all keeps the loaded rows selected while the footer shows the server's whole-search figures.
            mockSelectedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD)};
            mockAreAllMatchingItemsSelected.current = true;

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 87, countType: CONST.SEARCH.FOOTER_COUNT.REPORTS}));
        });

        it('keeps the count selector on a hand-picked selection, counting the reports those rows sit on', async () => {
            setSearchQuery('type:expense footer-count:reports');
            // Two expenses from one report, one from another: three expenses, two reports.
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction3: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report2'},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // The server's 87 describes the whole search, so the selection reports its own two.
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 2}));
        });

        it('counts no report for a selected expense on an IOU report, which the server count leaves out too', async () => {
            // Given one expense on an expense report and one on an IOU report, both in the loaded data
            setSearchQuery('type:expense footer-count:reports');
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'expenseReport'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'iouReport'},
            };
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87);
            mockCurrentSearchResults.current = createMock<SearchResults>({
                ...searchResults,
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT}expenseReport` as const]: {reportID: 'expenseReport', type: CONST.REPORT.TYPE.EXPENSE},
                    [`${ONYXKEYS.COLLECTION.REPORT}iouReport` as const]: {reportID: 'iouReport', type: CONST.REPORT.TYPE.IOU},
                },
            });

            // When the footer counts the reports the selection covers
            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            // Then only the expense report counts, so the figure holds once the server's count takes over
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 1}));
        });

        it('counts no selected IOU report on a Reports search either', async () => {
            // Given a selected expense report and a selected IOU report on a Reports search
            setSearchQuery('type:expense-report footer-count:reports');
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'expenseReport'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'iouReport'},
            };
            mockSelectedReports.current = [
                {...buildSelectedReport('expenseReport', -100), type: CONST.REPORT.TYPE.EXPENSE},
                {...buildSelectedReport('iouReport', -100), type: CONST.REPORT.TYPE.IOU},
            ];

            // When the footer counts the selected reports
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
            await waitForBatchedUpdates();

            // Then the IOU report is left out
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 1}));
        });

        it('counts no report for a selected unreported expense, which sits on none', async () => {
            setSearchQuery('type:expense footer-count:reports');
            // Two expenses from one report, one unreported: three expenses, one report.
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction3: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 1}));
        });

        it('counts the selected expenses when the count selector is on expenses', async () => {
            setSearchQuery('type:expense footer-count:expenses');
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, count: 2}));
        });

        it('offers the total selector but not the count on a grouped search with nothing selected', async () => {
            setSearchQuery('type:expense groupBy:category');
            mockSelectedTransactions.current = {};

            // A grouped search counts expenses only, so the server sends no report count to switch to.
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.countType).toBeUndefined();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, count: 1204, total: 36000}));
        });

        it('offers both selectors on a grouped search once individual expenses are selected', async () => {
            setSearchQuery('type:expense groupBy:category footer-total:reimbursable');
            // Expanded rows are stored as transactions, not as the group, so their own flags are available.
            mockSelectedTransactions.current = {
                reimbursable1: buildFlaggedTransaction(100, {reimbursable: true}),
                nonReimbursable1: buildFlaggedTransaction(300, {reimbursable: false}),
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(
                expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, totalType: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE, count: 2, total: -100}),
            );
        });

        it('keeps both selectors on the Reports tab, where a selected report row is the search unit', async () => {
            setSearchQuery('type:expense-report');
            // Selecting a report stores its expenses, flagged as selected via the row, which is the same flag a grouped
            // search uses for a group. On a Reports search those expenses are exactly what the footer should describe.
            mockSelectedTransactions.current = {
                transaction1: {...buildFlaggedTransaction(100, {reimbursable: true}), groupKey: 'report1', isSelectedViaGroup: true},
                transaction2: {...buildFlaggedTransaction(300, {reimbursable: false}), groupKey: 'report1', isSelectedViaGroup: true},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, total: -400}));
        });

        it('offers the total but no count while a group with no loaded expenses is selected', async () => {
            // Given a collapsed group selected on its own, so the client holds no rows of it
            setSearchQuery('type:expense groupBy:category');
            mockSelectedTransactions.current = {[`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -100)};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // Then the count stays out, since the server never says how many reports a group's expenses sit on, while
            // the total is offered: the group carries a figure for every breakdown
            expect(mockCapturedFooterProps.current?.countType).toBeUndefined();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, shouldShowTotalSelector: true}));
        });

        it('sums a selected group at the breakdown the footer is showing', async () => {
            // Given a collapsed group selected under the billable breakdown, with the server's figure for each one
            setSearchQuery('type:expense groupBy:category footer-total:billable');
            mockSelectedTransactions.current = {
                [`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedGroup(-50000, {
                    [CONST.SEARCH.FOOTER_TOTAL.TOTAL]: 50000,
                    [CONST.SEARCH.FOOTER_TOTAL.BILLABLE]: 12000,
                }),
            };

            // When the footer renders
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // Then the billable figure is what the group contributes, not the plain total it also carries
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, shouldShowTotalSelector: true, total: 12000}));
        });

        it('names the breakdown the figure is, keeping the selector so an excluded group can lead back to the plain total', async () => {
            // Given a select-all on a billable total, with one group taken off it
            setSearchQuery('type:expense groupBy:category footer-total:billable');
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {[`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -100)};
            mockAreAllMatchingItemsSelected.current = true;

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // Then the label names the billable breakdown, and the selector stays: a whole group has no breakdown of its own
            // yet, so the figure is hidden and the plain total is the way back to one.
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, shouldShowTotalSelector: true, countType: undefined}));
        });

        it('shows no figure for a selected group answered before the server returned its breakdowns', async () => {
            // Given a group selected under the billable breakdown, carrying only the plain total an older answer had
            setSearchQuery('type:expense groupBy:category footer-total:billable');
            mockSelectedTransactions.current = {[`${CONST.SEARCH.GROUP_PREFIX}category1`]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -100)};

            // When the footer renders
            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // Then no figure is shown rather than the plain total, which still counts rows the breakdown leaves out,
            // and the selector stays so the plain total can be picked back
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.BILLABLE, shouldShowTotalSelector: true, total: undefined}));
        });

        it('offers the total but no count while a group row is selected through its header, which stores its expenses', async () => {
            setSearchQuery('type:expense groupBy:category');
            // Ticking a group whose expenses are loaded stores them individually, each flagged as selected via the group.
            mockSelectedTransactions.current = {
                transaction1: {...buildFlaggedTransaction(100, {reimbursable: true}), groupKey: `${CONST.SEARCH.GROUP_PREFIX}category1`, isSelectedViaGroup: true},
                transaction2: {...buildFlaggedTransaction(300, {reimbursable: false}), groupKey: `${CONST.SEARCH.GROUP_PREFIX}category1`, isSelectedViaGroup: true},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.countType).toBeUndefined();
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL, shouldShowTotalSelector: true}));
        });

        it('brings both selectors back once a group is part-deselected, which clears the group flag', async () => {
            setSearchQuery('type:expense groupBy:category');
            mockSelectedTransactions.current = {
                transaction1: {...buildFlaggedTransaction(100, {reimbursable: true}), groupKey: `${CONST.SEARCH.GROUP_PREFIX}category1`, isSelectedViaGroup: false},
            };

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, totalType: CONST.SEARCH.FOOTER_TOTAL.TOTAL}));
        });

        it('keeps the server report count on a select-all with exclusions, which the selection cannot recount', async () => {
            setSearchQuery('type:expense footer-count:reports');
            mockSelectedTransactions.current = {};
            mockExcludedTransactions.current = {transaction1: buildSelectedTransaction(CONST.CURRENCY.USD)};
            mockAreAllMatchingItemsSelected.current = true;

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 172, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            // A select-all covers rows that were never loaded, so only the server can say how many reports they span.
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 87}));
        });

        it('writes a count change into the query even over a selection, since it changes no hash and has to stick', async () => {
            setSearchQuery('type:expense');
            // Three expenses across two reports, so the two counts can't be confused for each other.
            mockSelectedTransactions.current = {
                transaction1: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction2: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report1'},
                transaction3: {...buildSelectedTransaction(CONST.CURRENCY.USD), reportID: 'report2'},
            };

            const {rerender} = render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.EXPENSES, count: 3}));

            await act(async () => {
                mockCapturedFooterProps.current?.onCountChange?.(CONST.SEARCH.FOOTER_COUNT.REPORTS);
                await waitForBatchedUpdates();
            });

            // The query carries the choice, which is what makes it survive leaving and returning to the tab...
            const nextQuery = mockSetParams.mock.calls.at(0)?.at(0)?.q;
            expect(nextQuery).toContain('footerCount:reports');

            // Replaying the query the app would now be on: the footer counts the two reports those expenses sit on.
            setSearchQuery(nextQuery ?? '');
            rerender(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({countType: CONST.SEARCH.FOOTER_COUNT.REPORTS, count: 2}));
        });

        it('applies a count change by writing it into the query, which leaves the search hash alone', async () => {
            // A real parsed query, since applying the change rebuilds the query string from it.
            setSearchQuery('type:expense');
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE, 87)} />);
            await waitForBatchedUpdates();

            await act(async () => {
                mockCapturedFooterProps.current?.onCountChange?.(CONST.SEARCH.FOOTER_COUNT.REPORTS);
                await waitForBatchedUpdates();
            });

            expect(mockSetParams).toHaveBeenCalledTimes(1);
            expect(mockSetParams.mock.calls.at(0)?.at(0)?.q).toContain('footerCount:reports');
        });

        it('offers no count selector when the search returned no report count', async () => {
            mockSelectedTransactions.current = {};

            render(<SearchSelectionFooter searchResults={buildSearchResults(CONST.CURRENCY.USD, 1204, 36000, CONST.SEARCH.DATA_TYPES.EXPENSE)} />);
            await waitForBatchedUpdates();

            expect(mockCapturedFooterProps.current?.countType).toBeUndefined();
            expect(mockCapturedFooterProps.current?.count).toBe(1204);
        });
    });

    describe('totals of a grouped search with a cash back row', () => {
        const SETTLEMENT_A_KEY = `${CONST.SEARCH.GROUP_PREFIX}settlementA` as const;
        const SETTLEMENT_B_KEY = `${CONST.SEARCH.GROUP_PREFIX}settlementB` as const;
        const CASH_BACK_KEY = `${CONST.SEARCH.GROUP_PREFIX}cashBack` as const;

        const renderWithSelection = async (selectedTransactions: SelectedTransactions, {serverTotal = 47500, hasMoreResults = false} = {}) => {
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}`);
            // The server count only sums expenses (5) while its total nets the credit: 300 + 200 - 25.
            const searchResults = buildSearchResults(CONST.CURRENCY.USD, 5, serverTotal, CONST.SEARCH.DATA_TYPES.EXPENSE, undefined, hasMoreResults);
            mockCurrentSearchResults.current = {
                ...searchResults,
                data: {
                    [SETTLEMENT_A_KEY]: makeSettlementGroup({entryID: 1, count: 3, total: 30000}),
                    [SETTLEMENT_B_KEY]: makeSettlementGroup({entryID: 2, count: 2, total: 20000}),
                    [CASH_BACK_KEY]: makeSettlementGroup({entryID: 3, count: 0, total: -2500, isCashBack: true}),
                },
            };
            mockSelectedTransactions.current = selectedTransactions;

            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();
        };

        it('shows the selected settlements total instead of the grand total when the cash back row is left out', async () => {
            // Given every settlement is selected but the cash back row is not
            // When the footer renders
            await renderWithSelection({
                [SETTLEMENT_A_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -30000),
                [SETTLEMENT_B_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -20000),
            });

            // Then the selection matches the server's expense count, but the server total also nets the unselected
            // credit, so the footer must sum the selection rather than fall back to the grand total
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 5, total: 50000}));
        });

        it('shows the selected settlements total while another page could still hold a cash back row', async () => {
            // Given every loaded row is selected and more pages remain to be loaded
            // When the footer renders
            await renderWithSelection(
                {
                    [SETTLEMENT_A_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -30000),
                    [SETTLEMENT_B_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -20000),
                    [CASH_BACK_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, 2500),
                },
                // The server total also nets a $10 credit on a page that has not loaded yet
                {serverTotal: 46500, hasMoreResults: true},
            );

            // Then the expense counts match, but the footer sums the loaded selection rather than the server total,
            // which includes the unloaded credit
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 5, total: 47500}));
        });

        it('still shows the grand total when the cash back row is selected along with every settlement', async () => {
            // Given every row on the page is selected, including the cash back row
            // When the footer renders
            await renderWithSelection({
                [SETTLEMENT_A_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -30000),
                [SETTLEMENT_B_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, -20000),
                [CASH_BACK_KEY]: buildSelectedTransaction(CONST.CURRENCY.USD, CONST.CURRENCY.USD, 2500),
            });

            // Then the selection is the whole search, so the server's netted total is the right one to show
            expect(mockCapturedFooterProps.current).toEqual(expect.objectContaining({count: 5, total: 47500}));
        });
    });

    describe('stamping the loaded groups of a grouped search', () => {
        const CASH_BACK_KEY = `${CONST.SEARCH.GROUP_PREFIX}cashBack` as const;
        const SETTLEMENT_KEY = `${CONST.SEARCH.GROUP_PREFIX}settlement` as const;

        const renderGroupedSearch = async () => {
            setSearchQuery(`type:expense group-by:${CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}`);
            const searchResults = buildSearchResults(undefined, 2);
            mockCurrentSearchResults.current = {
                ...searchResults,
                data: {
                    [CASH_BACK_KEY]: makeSettlementGroup({total: -2500, isCashBack: true}),
                    [SETTLEMENT_KEY]: makeSettlementGroup({total: 40000}),
                },
            };
            // Only the settlement is selected, so the cash back row is stamped by the bulk path rather than from its entry.
            mockSelectedTransactions.current = {[SETTLEMENT_KEY]: buildSelectedTransaction(SELECTED_EXPENSE_CURRENCY, 'INR', -40000)};

            render(<SearchSelectionFooter searchResults={searchResults} />);
            await waitForBatchedUpdates();

            await act(async () => {
                mockCapturedFooterProps.current?.onCurrencyChange?.(PAYMENT_CURRENCY);
                await waitForBatchedUpdates();
            });

            return jest
                .mocked(getFooterConvertedAmounts)
                .mock.calls.map(([args]) => args)
                .find((args) => !!args.sources?.groups)?.sources?.groups;
        };

        it('stamps an unselected cash back group with the positive figure its own entry would produce', async () => {
            // Given a grouped search where only the settlement is selected and the cash back group is not
            // When the footer requests converted amounts for every loaded group
            const groups = await renderGroupedSearch();

            // Then the credit's negative total is negated into a positive stamp, matching what its own entry would produce
            expect(groups?.[CASH_BACK_KEY]).toEqual({[PAYMENT_CURRENCY]: 2500});
        });

        it('keeps stamping an unselected settlement group expense-negative', async () => {
            // Given the same grouped search
            // When the footer requests converted amounts for every loaded group
            const groups = await renderGroupedSearch();

            // Then the settlement keeps its usual expense-negative stamp
            expect(groups?.[SETTLEMENT_KEY]).toEqual({[PAYMENT_CURRENCY]: -40000});
        });
    });
});
