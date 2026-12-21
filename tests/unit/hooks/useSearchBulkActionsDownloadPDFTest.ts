import {act, renderHook, waitFor} from '@testing-library/react-native';

import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import useSearchBulkActions from '@hooks/useSearchBulkActions';
import type {SearchHeaderOptionValue} from '@hooks/useSearchBulkActions';

import {getExpensifyCardStatementPDF} from '@libs/actions/CompanyCards';
import {exportReportsToPDF} from '@libs/actions/Export';
import {exportReportToPDF} from '@libs/actions/Report';
import type * as SearchActions from '@libs/actions/Search';
import {getExpensifyCardStatementSelection} from '@libs/ExpensifyCardStatementUtils';
import type {ExpensifyCardStatementParams} from '@libs/ExpensifyCardStatementUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';
import type {SearchWithdrawalIDGroup} from '@src/types/onyx/SearchResults';

import Onyx from 'react-native-onyx';

import type * as MockUsePaymentContextUtil from '../../utils/mockUsePaymentContext';

import {makeSearchData, makeSelectedTransaction, makeSettlementGroup} from '../../utils/ExpensifyCardStatementTestUtils';

jest.mock('@libs/actions/Export', () => ({
    exportReportsToPDF: jest.fn(() => 'mock-export-id'),
}));
jest.mock('@libs/actions/PaymentMethods', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/PaymentMethods'),
    openPaymentMethods: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    exportReportToPDF: jest.fn(),
}));

jest.mock('@libs/actions/CompanyCards', () => ({
    getExpensifyCardStatementPDF: jest.fn(() => Promise.resolve({statementKey: 'statement-key'})),
}));

// Mirrors the global modal stack for a fixed id: a show call while the modal is open updates it in place and
// returns the same promise, and the promise resolves once the modal closes (after it has finished hiding).
let mockStatementModalPromise: Promise<{action: string}> | undefined;
let mockResolveStatementModal: () => void = () => {};
const mockShowExpensifyCardStatementPDFDownloadModal = jest.fn<Promise<{action: string}>, [{statementParams: ExpensifyCardStatementParams}]>(() => {
    if (!mockStatementModalPromise) {
        mockStatementModalPromise = new Promise((resolve) => {
            mockResolveStatementModal = () => {
                mockStatementModalPromise = undefined;
                resolve({action: 'CLOSE'});
            };
        });
    }
    return mockStatementModalPromise;
});
const mockCloseExpensifyCardStatementPDFDownloadModal = jest.fn(() => mockResolveStatementModal());
jest.mock('@hooks/useExpensifyCardStatementPDFDownloadModal', () => ({
    __esModule: true,
    default: () => ({
        showExpensifyCardStatementPDFDownloadModal: mockShowExpensifyCardStatementPDFDownloadModal,
        closeExpensifyCardStatementPDFDownloadModal: mockCloseExpensifyCardStatementPDFDownloadModal,
    }),
}));

// The report PDF hook owns its own Onyx subscriptions and modal lifecycle (covered by useReportPDFDownloadModalTest),
// so only its show call is observed here.
const mockShowReportPDFDownloadModal = jest.fn<Promise<{action: string}>, [{reportID: string}]>(() => Promise.resolve({action: 'CLOSE'}));
jest.mock('@hooks/useReportPDFDownloadModal', () => ({
    __esModule: true,
    default: () => ({showReportPDFDownloadModal: mockShowReportPDFDownloadModal}),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

const mockShowDecisionModal = jest.fn();
jest.mock('@hooks/useDecisionModal', () => ({
    __esModule: true,
    default: () => ({showDecisionModal: mockShowDecisionModal}),
}));

jest.mock('@hooks/useEnvironment', () => ({
    __esModule: true,
    default: () => ({isProduction: false, isDevelopment: true, environment: 'development'}),
}));

jest.mock('@libs/actions/Search', () => ({
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportActionsFromSearchSnapshot,
    openSearchCardFiltersPage: jest.fn(),
    getExportTemplates: jest.fn(() => ({customTemplates: [], defaultTemplates: []})),
    exportSearchItemsToCSV: jest.fn(),
    queueExportSearchItemsToCSV: jest.fn(),
    queueExportSearchWithTemplate: jest.fn(),
    approveMoneyRequestOnSearch: jest.fn(),
    getLastPolicyBankAccountID: jest.fn(),
    getLastPolicyPaymentMethod: jest.fn(),
    getPayMoneyOnSearchInvoiceParams: jest.fn(),
    getPayOption: jest.fn(() => ({shouldEnableBulkPayOption: false, isFirstTimePayment: false})),
    getReportFromSearchSnapshot: jest.fn(
        (reportID: string, searchData: Record<string, unknown> | undefined, allReports: Record<string, unknown> | undefined) =>
            searchData?.[`report_${reportID}`] ?? allReports?.[`report_${reportID}`],
    ),
    getPolicyFromSearchSnapshot: jest.fn(
        (policyID: string, searchData: Record<string, unknown> | undefined, policies: Record<string, unknown> | undefined) =>
            searchData?.[`policy_${policyID}`] ?? policies?.[`policy_${policyID}`],
    ),
    getReportType: jest.fn(),
    getTotalFormattedAmount: jest.fn(() => ''),
    isCurrencySupportWalletBulkPay: jest.fn(() => false),
    payMoneyRequestOnSearch: jest.fn(),
    submitMoneyRequestOnSearch: jest.fn(),
    unholdMoneyRequestOnSearch: jest.fn(),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        // Echo the plural count so tests can assert which form a label asks for.
        translate: (key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key}:${params.count}`),
        localeCompare: (first: string, second: string) => first.localeCompare(second),
        formatPhoneNumber: (phone: string) => phone,
    }),
}));

const mockClearSelectedTransactions = jest.fn();
let mockSelectedTransactions: SelectedTransactions = {};
let mockExcludedTransactions: SelectedTransactions = {};
let mockSelectedReports: SelectedReports[] = [];
let mockCurrentSearchResults: SearchResults | undefined;
let mockAreAllMatchingItemsSelected = false;
let mockCurrentSearchKey: string | undefined;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({
        selectedTransactions: mockSelectedTransactions,
        excludedTransactions: mockExcludedTransactions,
        selectedReports: mockSelectedReports,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected,
    }),
    useSearchResultsContext: () => ({
        currentSearchResults: mockCurrentSearchResults,
    }),
    useSearchQueryContext: () => ({
        currentSearchKey: mockCurrentSearchKey,
    }),
    useSearchSelectionActions: () => ({
        clearSelectedTransactions: mockClearSelectedTransactions,
        selectAllMatchingItems: jest.fn(),
    }),
}));

const CURRENT_USER_ACCOUNT_ID = 1;

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        login: 'test@example.com',
        accountID: CURRENT_USER_ACCOUNT_ID,
        email: 'test@example.com',
    })),
}));

jest.mock('@hooks/usePaymentContext', () => {
    const {default: mockUsePaymentContext} = jest.requireActual<typeof MockUsePaymentContextUtil>('../../utils/mockUsePaymentContext');
    return mockUsePaymentContext;
});

jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({policyForMovingExpensesID: 'policy1'}),
}));

// ---- helpers ----

const expenseReportQueryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense-report status:all',
    hash: 12345,
    recentSearchHash: 12345,
    similarSearchHash: 12345,
    flatFilters: [],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense-report'},
};

function makeSelectedReport(overrides: Partial<SelectedReports> = {}): SelectedReports {
    return {
        reportID: '1',
        policyID: 'policy1',
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        total: 100,
        currency: 'USD',
        chatReportID: undefined,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ...overrides,
    };
}

function getDownloadPDFOption(options: Array<DropdownOption<SearchHeaderOptionValue>>): DropdownOption<SearchHeaderOptionValue> | undefined {
    return options.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_PDF);
}

const expensifyCardStatementQueryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense policyID:policy1 withdrawal-type:expensify-card withdrawn>=2026-05-01 withdrawn<=2026-05-31 groupBy:withdrawal-id',
    hash: 67890,
    recentSearchHash: 67890,
    similarSearchHash: 67890,
    // A single policyID: filter scopes the statement to that workspace, so the action receives policyID 'policy1'.
    flatFilters: [
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD}],
        },
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'policy1'}],
        },
    ],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense'},
};

// Default statement view with no workspace filter, so the statement is the whole (unscoped) settlement.
const unscopedExpensifyCardStatementQueryJSON: SearchQueryJSON = {
    ...expensifyCardStatementQueryJSON,
    inputQuery: 'type:expense withdrawal-type:expensify-card withdrawn>=2026-05-01 withdrawn<=2026-05-31 groupBy:withdrawal-id',
    flatFilters: [
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD}],
        },
    ],
};

function makeCurrentSearchResults(groups: Record<string, SearchWithdrawalIDGroup>): SearchResults {
    return {
        data: makeSearchData(groups),
        search: {
            offset: 0,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            hash: 67890,
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        },
    };
}

function getDownloadStatementPDFOption(options: Array<DropdownOption<SearchHeaderOptionValue>>) {
    return options.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_STATEMENT_PDF);
}

// ---- tests ----

const renderHookWithProvider: typeof renderHook = (callback, options) => renderHook(callback, {...options, wrapper: OnyxListItemProvider});

describe('useSearchBulkActions - Download report', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockStatementModalPromise = undefined;
        mockResolveStatementModal = () => {};
        mockIsOffline = false;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockAreAllMatchingItemsSelected = false;
        mockCurrentSearchKey = undefined;

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {
            reportID: '1',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Report 1',
        });
        // The settlements are on policy1; provide the policy so the bulk-action hook can resolve it.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            id: 'policy1',
            role: CONST.POLICY.ROLE.ADMIN,
        });
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('should show the Download report option when a single expense report is selected', async () => {
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '1',
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
            // A second expense on the same report keeps the report count at one while the expense count is two.
            tx2: makeSelectedTransaction({reportID: '1', amount: 200, displayAmount: 200}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            const pdfOption = getDownloadPDFOption(result.current.headerButtonsOptions);
            expect(pdfOption).toBeDefined();
        });

        // One report is selected, so the label must ask for the singular "Download report" (and not count the two expenses).
        expect(getDownloadPDFOption(result.current.headerButtonsOptions)?.text).toBe('common.downloadReport:1');
    });

    it('should call exportReportToPDF exactly once when triggered', async () => {
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '1',
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const pdfOption = getDownloadPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await pdfOption?.onSelected?.();
        });

        expect(exportReportToPDF).toHaveBeenCalledTimes(1);
        expect(exportReportToPDF).toHaveBeenCalledWith({reportID: '1'});
        expect(mockShowReportPDFDownloadModal).toHaveBeenCalledTimes(1);
        expect(mockShowReportPDFDownloadModal).toHaveBeenCalledWith({reportID: '1'});
    });

    it('should not call exportReportToPDF when offline', async () => {
        mockIsOffline = true;
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '1',
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const pdfOption = getDownloadPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await pdfOption?.onSelected?.();
        });

        expect(exportReportToPDF).not.toHaveBeenCalled();
    });

    it('should show Download reports when multiple reports are selected', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {
            reportID: '2',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Report 2',
        });

        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: '2'})];
        mockSelectedTransactions = {
            tx1: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '1',
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
            tx2: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '2',
                policyID: 'policy1',
                amount: 200,
                displayAmount: 200,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // Two reports are selected, so the label must ask for the plural "Download reports".
        expect(getDownloadPDFOption(result.current.headerButtonsOptions)?.text).toBe('common.downloadReport:2');
    });

    it('should call exportReportsToPDF for multi-select and set activeExportID', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {
            reportID: '2',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Report 2',
        });

        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: '2'})];
        mockSelectedTransactions = {
            tx1: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '1',
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
            tx2: {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: '2',
                policyID: 'policy1',
                amount: 200,
                displayAmount: 200,
                currency: 'USD',
                isFromOneTransactionReport: false,
            },
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const pdfOption = getDownloadPDFOption(result.current.headerButtonsOptions);
        act(() => {
            pdfOption?.onSelected?.();
        });

        expect(exportReportsToPDF).toHaveBeenCalledTimes(1);
        expect(exportReportsToPDF).toHaveBeenCalledWith(expect.arrayContaining(['1', '2']));
        expect(exportReportToPDF).not.toHaveBeenCalled();
    });

    it('should send the current search key in the query when all matching reports are selected', async () => {
        // Given a keyed report view (e.g. Reports) where "Select all" has been used, so the matching reports
        // aren't enumerated on the client and the backend must resolve them from the serialized query
        mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.REPORTS;
        mockAreAllMatchingItemsSelected = true;
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: '1'}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the Download PDF bulk action is triggered
        const pdfOption = getDownloadPDFOption(result.current.headerButtonsOptions);
        act(() => {
            pdfOption?.onSelected?.();
        });

        // Then the query sent to the backend includes the search key, because it changes which records the
        // search matches and omitting it could export a different report set than the one shown as selected
        expect(exportReportsToPDF).toHaveBeenCalledTimes(1);
        const [reportIDs, serializedQuery] = jest.mocked(exportReportsToPDF).mock.calls.at(0) ?? [];
        expect(reportIDs).toEqual([]);
        expect(JSON.parse(serializedQuery ?? '{}')).toEqual(expect.objectContaining({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}));
        expect(exportReportToPDF).not.toHaveBeenCalled();
    });

    it('should exclude unchecked reports from an all-matching PDF export', async () => {
        // Given all matching reports are selected and two reports have been explicitly unchecked
        mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.REPORTS;
        mockAreAllMatchingItemsSelected = true;
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: '1'}),
        };
        mockExcludedTransactions = {
            excludedTx1: makeSelectedTransaction({reportID: 'excluded-report-1'}),
            excludedTx2: makeSelectedTransaction({reportID: 'excluded-report-2'}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the Download reports action is triggered
        act(() => {
            getDownloadPDFOption(result.current.headerButtonsOptions)?.onSelected?.();
        });

        // Then the backend query excludes every unchecked report while retaining the current search key
        expect(exportReportsToPDF).toHaveBeenCalledTimes(1);
        const [reportIDs, serializedQuery] = jest.mocked(exportReportsToPDF).mock.calls.at(0) ?? [];
        expect(reportIDs).toEqual([]);
        expect(JSON.parse(serializedQuery ?? '{}')).toEqual(
            expect.objectContaining({
                searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
                flatFilters: expect.arrayContaining([
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
                        filters: [
                            {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'excluded-report-1'},
                            {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'excluded-report-2'},
                        ],
                    },
                ]),
            }),
        );
    });

    it('should stop an all-matching PDF export when an exclusion has no report ID', async () => {
        // Given malformed exclusion state that cannot be represented by a report filter
        mockAreAllMatchingItemsSelected = true;
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: '1'}),
        };
        mockExcludedTransactions = {
            excludedTx: makeSelectedTransaction({reportID: undefined}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(getDownloadPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the Download reports action is triggered
        act(() => {
            getDownloadPDFOption(result.current.headerButtonsOptions)?.onSelected?.();
        });

        // Then no incomplete export is started and the existing download error is shown
        expect(exportReportsToPDF).not.toHaveBeenCalled();
        expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
    });

    it('should show Export as PDF for selected Expensify Card settlement groups', async () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
            txn1: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup({count: 2}),
        });

        // The settlement is backend-marked exportable (makeSettlementGroup defaults canExportStatement), so the action shows.
        expect(getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, mockSelectedTransactions, {}, mockCurrentSearchResults?.data)).toBeDefined();

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });
    });

    it('should not offer Export as PDF once an expense is unchecked from a settlement checked from its header while it still loads', async () => {
        // Given a settlement of three with two expenses loaded, checked from its header, then one of them unchecked, so the header check stands for the rest
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn1: makeSelectedTransaction({groupKey, reportID: undefined, isSelectedViaGroup: true, claimedGroupCount: 3}),
        };
        mockExcludedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup({count: 3}),
        });

        // When the bulk actions are built
        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        // Then Export as PDF is not offered, since the statement covers the whole settlement and would include the unchecked expense
        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });
        expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeUndefined();
    });

    it('should request an Expensify Card statement PDF when Export as PDF is triggered', async () => {
        // Given one selected Expensify Card settlement
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
            txn1: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup({count: 2}),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When Export as PDF is triggered
        const exportAsPDFOption = getDownloadStatementPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await exportAsPDFOption?.onSelected?.();
        });

        // Then the statement is requested and the global modal opens before the server returns the statementKey
        expect(getExpensifyCardStatementPDF).toHaveBeenCalledTimes(1);
        expect(getExpensifyCardStatementPDF).toHaveBeenCalledWith('policy1', 'US', [123]);
        expect(mockShowExpensifyCardStatementPDFDownloadModal).toHaveBeenCalledTimes(2);
        expect(mockShowExpensifyCardStatementPDFDownloadModal.mock.calls.at(0)?.[0].statementParams).toEqual(expect.objectContaining({entryIDs: [123]}));
        expect(mockShowExpensifyCardStatementPDFDownloadModal.mock.calls.at(0)?.[0].statementParams.statementKey).toBeUndefined();

        // And the open modal is then updated with the statementKey so it can download the generated file
        expect(mockShowExpensifyCardStatementPDFDownloadModal.mock.calls.at(1)?.[0].statementParams).toEqual(expect.objectContaining({entryIDs: [123], statementKey: 'statement-key'}));

        // And the selection is kept while the modal is open
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();

        // When the modal finishes hiding
        await act(async () => {
            mockResolveStatementModal();
            await Promise.resolve();
        });

        // Then the selection is cleared
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('should surface the error modal when the statement PDF request fails', async () => {
        // Given a statement request that fails
        jest.mocked(getExpensifyCardStatementPDF).mockRejectedValueOnce(new Error('request failed'));
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup(),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When Export as PDF is triggered
        const exportAsPDFOption = getDownloadStatementPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await exportAsPDFOption?.onSelected?.();
        });

        // Then the loading modal is closed and the download-error modal is shown instead of hanging on "waiting"
        await waitFor(() => {
            expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
        });
        expect(mockCloseExpensifyCardStatementPDFDownloadModal).toHaveBeenCalledTimes(1);

        // When the closed modal finishes hiding
        await act(async () => {
            mockResolveStatementModal();
            await Promise.resolve();
        });

        // Then the selection is cleared, since the error modal lives on the global stack and no longer needs the bar mounted
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('should not let a stale failed request close the modal for a newer export', async () => {
        // Given two settlements, and a first export that rejects only after a second export has started
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        mockCurrentSearchResults = makeCurrentSearchResults({
            [firstGroupKey]: makeSettlementGroup({entryID: 123}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, accountNumber: '5678', debitPosted: '2026-05-30'}),
        });

        let rejectFirstRequest: (error: Error) => void = () => {};
        jest.mocked(getExpensifyCardStatementPDF)
            .mockReturnValueOnce(
                new Promise((_resolve, reject) => {
                    rejectFirstRequest = reject;
                }),
            )
            .mockReturnValueOnce(Promise.resolve({statementKey: 'statement-key-456'}));

        mockSelectedTransactions = {firstTxn: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined})};
        const {result, rerender} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));
        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the first export starts, the user closes its modal, switches the selection and starts the second
        await act(async () => {
            await getDownloadStatementPDFOption(result.current.headerButtonsOptions)?.onSelected?.();
        });
        await act(async () => {
            mockResolveStatementModal();
            await Promise.resolve();
        });
        mockSelectedTransactions = {secondTxn: makeSelectedTransaction({groupKey: secondGroupKey, reportID: undefined})};
        rerender({});
        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });
        await act(async () => {
            await getDownloadStatementPDFOption(result.current.headerButtonsOptions)?.onSelected?.();
        });
        mockCloseExpensifyCardStatementPDFDownloadModal.mockClear();

        // And the now-stale first request fails
        await act(async () => {
            rejectFirstRequest(new Error('request failed'));
            await Promise.resolve();
        });

        // Then it neither closes the second export's modal nor shows an error
        expect(mockShowDecisionModal).not.toHaveBeenCalled();
        expect(mockCloseExpensifyCardStatementPDFDownloadModal).not.toHaveBeenCalled();
        expect(mockShowExpensifyCardStatementPDFDownloadModal.mock.calls.at(-1)?.[0].statementParams).toEqual(expect.objectContaining({entryIDs: [456], statementKey: 'statement-key-456'}));
    });

    it('should not reopen the modal when the statementKey arrives after the user closed it', async () => {
        // Given a statement request that is still in flight
        let resolveRequest: (response: {statementKey: string}) => void = () => {};
        jest.mocked(getExpensifyCardStatementPDF).mockReturnValueOnce(
            new Promise((resolve) => {
                resolveRequest = resolve;
            }),
        );
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup(),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));
        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });
        await act(async () => {
            await getDownloadStatementPDFOption(result.current.headerButtonsOptions)?.onSelected?.();
        });
        expect(mockShowExpensifyCardStatementPDFDownloadModal).toHaveBeenCalledTimes(1);

        // When the user closes the modal and the response lands afterwards
        await act(async () => {
            mockResolveStatementModal();
            await Promise.resolve();
        });
        await act(async () => {
            resolveRequest({statementKey: 'statement-key'});
            await Promise.resolve();
        });

        // Then the modal is not shown again, because a show call with the same id after close would open a new one
        expect(mockShowExpensifyCardStatementPDFDownloadModal).toHaveBeenCalledTimes(1);
        expect(mockShowDecisionModal).not.toHaveBeenCalled();
    });

    it('should open the multi-feed alert instead of requesting a statement PDF', async () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        mockSelectedTransactions = {
            firstTxn: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined}),
            secondTxn: makeSelectedTransaction({groupKey: secondGroupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            // Two different feeds (different fundID) can't share one statement, even under the same program.
            [firstGroupKey]: makeSettlementGroup({entryID: 123, total: 100, feedCountry: 'US', fundID: 1}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, total: 200, accountNumber: '5678', debitPosted: '2026-05-30', feedCountry: 'US', fundID: 2}),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const exportAsPDFOption = getDownloadStatementPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await exportAsPDFOption?.onSelected?.();
        });

        expect(getExpensifyCardStatementPDF).not.toHaveBeenCalled();
        expect(mockShowDecisionModal).toHaveBeenCalledWith(
            expect.objectContaining({title: 'search.expensifyCardStatementPDF.title', prompt: 'search.expensifyCardStatementPDF.oneFeedAtATime'}),
        );
    });

    it('should export a cross-workspace settlement as the whole settlement (no policyID)', async () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            firstTxn: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            // A cross-workspace settlement has no single policyID; it is still exportable as the whole settlement. The
            // backend marks it exportable (makeSettlementGroup defaults canExportStatement) for an admin of its feed.
            [groupKey]: makeSettlementGroup({total: 100, policyID: undefined}),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: unscopedExpensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const exportAsPDFOption = getDownloadStatementPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await exportAsPDFOption?.onSelected?.();
        });

        // No policyID is sent, so the backend returns the whole settlement.
        expect(getExpensifyCardStatementPDF).toHaveBeenCalledWith(undefined, 'US', [123]);
    });

    it('should not offer Export as PDF when all matching items are selected', async () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            firstTxn: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup(),
        });
        // Select-all-matching only loads the visible rows, so the statement would be incomplete.
        mockAreAllMatchingItemsSelected = true;

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });
        expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeUndefined();
        expect(getExpensifyCardStatementPDF).not.toHaveBeenCalled();
    });

    it('should use the latest settlement selection when Export as PDF is triggered again', async () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        mockSelectedTransactions = {
            firstTxn0: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined}),
            firstTxn1: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [firstGroupKey]: makeSettlementGroup({entryID: 123, count: 2}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, count: 2, total: 2000, accountNumber: '5678', debitPosted: '2026-05-30'}),
        });

        const {result, rerender} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        // Capture the handler now and reuse it after the selection changes. PopoverMenu snapshots the
        // submenu item and fires it detached from the current render, so a stale handler must still
        // request the latest selection.
        const snapshottedOnSelected = getDownloadStatementPDFOption(result.current.headerButtonsOptions)?.onSelected;
        await act(async () => {
            await snapshottedOnSelected?.();
        });

        expect(getExpensifyCardStatementPDF).toHaveBeenCalledWith('policy1', 'US', [123]);
        jest.mocked(getExpensifyCardStatementPDF).mockClear();

        mockSelectedTransactions = {
            firstTxn0: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined}),
            firstTxn1: makeSelectedTransaction({groupKey: firstGroupKey, reportID: undefined}),
            secondTxn0: makeSelectedTransaction({groupKey: secondGroupKey, reportID: undefined}),
            secondTxn1: makeSelectedTransaction({groupKey: secondGroupKey, reportID: undefined}),
        };

        // Close the first modal and re-render so the hook picks up the new selection.
        await act(async () => {
            mockResolveStatementModal();
            await Promise.resolve();
        });
        rerender({});

        await act(async () => {
            await snapshottedOnSelected?.();
        });

        expect(getExpensifyCardStatementPDF).toHaveBeenCalledWith('policy1', 'US', [123, 456]);
    });

    it('should not request an Expensify Card statement PDF when offline', async () => {
        mockIsOffline = true;
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        mockSelectedTransactions = {
            txn0: makeSelectedTransaction({groupKey, reportID: undefined}),
            txn1: makeSelectedTransaction({groupKey, reportID: undefined}),
        };
        mockCurrentSearchResults = makeCurrentSearchResults({
            [groupKey]: makeSettlementGroup({count: 2}),
        });

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expensifyCardStatementQueryJSON}));

        await waitFor(() => {
            expect(getDownloadStatementPDFOption(result.current.headerButtonsOptions)).toBeDefined();
        });

        const exportAsPDFOption = getDownloadStatementPDFOption(result.current.headerButtonsOptions);
        await act(async () => {
            await exportAsPDFOption?.onSelected?.();
        });

        expect(getExpensifyCardStatementPDF).not.toHaveBeenCalled();
        // Offline is a validation-style bail-out, so the selection is kept (matches the other bulk actions).
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
    });
});
