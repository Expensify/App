import {renderHook, waitFor} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {getTemplateGroupExportQuery} from '@components/Search/selectionBuilders';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import useSearchBulkActions from '@hooks/useSearchBulkActions';

import {markAsManuallyExported} from '@libs/actions/Report';
import {
    exportSearchItemsToCSV,
    exportToIntegrationOnSearch,
    getExportTemplates,
    queueBulkMarkAsExported,
    queueExportSearchItemsToCSV,
    queueExportSearchWithTemplate,
} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import type * as ReportSecondaryActionUtilsModule from '@libs/ReportSecondaryActionUtils';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import {getSelectedGroupFilterEntry} from '@libs/SearchUIUtils';
import type * as SearchUIUtilsModule from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type CONSTType from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions, SearchResults} from '@src/types/onyx';
import type {SearchWithdrawalIDGroup} from '@src/types/onyx/SearchResults';

import Onyx from 'react-native-onyx';

import type * as MockUsePaymentContextUtil from '../../utils/mockUsePaymentContext';

import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

jest.mock('@libs/actions/PaymentMethods', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/PaymentMethods'),
    openPaymentMethods: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    deleteAppReport: jest.fn(),
    moveIOUReportToPolicy: jest.fn(),
    moveIOUReportToPolicyAndInviteSubmitter: jest.fn(),
    exportReportToPDF: jest.fn(),
    markAsManuallyExported: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    unholdRequest: jest.fn(),
}));

jest.mock('@libs/actions/IOU/PayMoneyRequest', () => ({
    payInvoice: jest.fn(),
    payMoneyRequest: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses.ts', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/actions/Search', () => ({
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportActionsFromSearchSnapshot,
    openSearchCardFiltersPage: jest.fn(),
    getExportTemplates: jest.fn(() => ({
        customTemplates: [{name: 'Custom template', templateName: 'customTemplate', type: 'in-app', policyID: undefined, description: ''}],
        defaultTemplates: [
            {name: 'export.expenseLevelExport', templateName: 'detailed_export', type: 'integrations', policyID: undefined, description: ''},
            {name: 'export.reportLevelExport', templateName: 'report_level_export', type: 'integrations', policyID: undefined, description: ''},
        ],
    })),
    exportSearchItemsToCSV: jest.fn(),
    exportToIntegrationOnSearch: jest.fn(),
    queueBulkMarkAsExported: jest.fn(),
    queueExportSearchItemsToCSV: jest.fn(),
    queueExportSearchWithTemplate: jest.fn(),
    getSearchApproveOnyxData: jest.fn(() => ({})),
    getLastPolicyBankAccountID: jest.fn(),
    getLastPolicyPaymentMethod: jest.fn(),
    getPayMoneyOnSearchInvoiceParams: jest.fn(),
    getPayOption: jest.fn(() => ({shouldEnableBulkPayOption: false, isFirstTimePayment: false})),
    getPolicyFromSearchSnapshot: jest.fn(),
    // Faithful mock of the real helper: prefer the search snapshot, fall back to live Onyx.
    // This is exactly the resolution the fix relies on so the export gate works on a fresh load.
    getReportFromSearchSnapshot: jest.fn((reportID?: string, searchData?: Record<string, unknown>, allReports?: Record<string, unknown>) =>
        reportID ? (searchData?.[`report_${reportID}`] ?? allReports?.[`report_${reportID}`]) : undefined,
    ),
    getReportType: jest.fn(),
    getSearchPayOnyxData: jest.fn(() => ({})),
    getTotalFormattedAmount: jest.fn(() => ''),
    isCurrencySupportWalletBulkPay: jest.fn(() => false),
    resolveSearchPayPaymentMethod: jest.fn(),
    submitMoneyRequestOnSearch: jest.fn(),
}));

// Control which export actions a report supports without depending on the full
// integration/permission chain in getReportAccountingExportActions. The key behavior under
// test is that the snapshot-resolved report (truthy) reaches this function; without the fix
// the report is undefined and canReportBeExported bails before ever calling it.
const mockGetSecondaryExportReportActions = jest.fn((...args: Parameters<typeof ReportSecondaryActionUtilsModule.getReportAccountingExportActions>) => {
    const report = args[2];
    if (!report) {
        return [];
    }
    // A submitted (not yet approved) report is not eligible to export, so it drops out of the eligible subset.
    if (report.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED) {
        return [];
    }
    return [CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION, CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED];
});
jest.mock('@libs/ReportSecondaryActionUtils', () => ({
    ...jest.requireActual<typeof ReportSecondaryActionUtilsModule>('@libs/ReportSecondaryActionUtils'),
    getReportAccountingExportActions: (...args: Parameters<typeof ReportSecondaryActionUtilsModule.getReportAccountingExportActions>) => mockGetSecondaryExportReportActions(...args),
}));

jest.mock('@libs/actions/MergeTransaction', () => ({
    setupMergeTransactionDataAndNavigate: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => '/test'),
}));

jest.mock('@hooks/useLocalize', () => {
    const actualCONST = jest.requireActual<{default: typeof CONSTType}>('@src/CONST').default;
    return {
        __esModule: true,
        default: () => ({
            translate: (key: string, name?: string) => {
                if (key === 'workspace.accounting.qbo') {
                    return actualCONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline;
                }
                if (key === 'workspace.accounting.intuitEnterpriseSuite') {
                    return actualCONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
                }
                if (key === 'workspace.companyCards.feedName') {
                    return `Cards: ${name}`;
                }
                return key;
            },
            localeCompare: (a: string, b: string) => a && b,
            formatPhoneNumber: (phone: string) => phone,
        }),
    };
});

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({colorMuted: {}, fontWeightNormal: {}, textWrap: {}, integrationIcon: {}}),
}));

jest.mock('@hooks/useTheme', () => ({
    __esModule: true,
    default: () => ({icon: ''}),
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
    default: () => ({isProduction: true, isDevelopment: false, environment: 'production'}),
}));

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false}),
}));

jest.mock('@hooks/useSelfDMReport', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useBulkPayOptions', () => ({
    __esModule: true,
    default: () => ({bulkPayButtonOptions: [], latestBankItems: []}),
}));

jest.mock('@hooks/useDefaultExpensePolicy', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: (icons: string[]) => Object.fromEntries(icons.map((icon) => [icon, icon])),
}));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({
        getCurrencyDecimals: jest.fn(() => 2),
        convertToDisplayString: jest.fn((amount: number) => `$${amount}`),
    }),
}));

jest.mock('@hooks/useUndeleteTransactions', () => ({
    __esModule: true,
    default: () => jest.fn(),
}));

jest.mock('@libs/SearchUIUtils', () => {
    const {
        canChangeWorkspaceOfSearchReport,
        canPolicyAdminChangeApprover,
        getAllMatchingExpenseActionQuery,
        getAllMatchingExportQueryAndExclusions,
        getColumnsToShow,
        getExportCurrencyColumn,
        getGroupTotalsByBreakdown,
        getTransactionsByReportID,
        replaceIncludedFilterValues,
    } = jest.requireActual<typeof SearchUIUtilsModule>('@libs/SearchUIUtils');
    const actualCONSTForSearchUIUtils = jest.requireActual<{default: typeof CONSTType}>('@src/CONST').default;
    return {
        getAllMatchingExpenseActionQuery,
        getAllMatchingExportQueryAndExclusions,
        shouldShowDeleteOption: () => false,
        canDeleteAnyLoadedItem: () => false,
        getSelectedGroupFilterEntry: jest.fn(),
        isGroupEntry: (key: string) => key.startsWith(actualCONSTForSearchUIUtils.SEARCH.GROUP_PREFIX),
        navigateToSearchRHP: jest.fn(),
        getSearchColumnTranslationKey: jest.fn((column: string) => column),
        getExportCurrencyColumn,
        canChangeWorkspaceOfSearchReport,
        canPolicyAdminChangeApprover,
        getColumnsToShow,
        // A group checked through its header while its rows are still loading is merged into one entry carrying the group's totals
        getGroupTotalsByBreakdown,
        replaceIncludedFilterValues,
        // The bulk pay check reads each report's expenses from the search snapshot, so keep the real lookup
        getTransactionsByReportID,
        insertColumnBeforeTotalAmount: (columns: string[], columnId: string) => {
            if (columns.includes(columnId)) {
                return;
            }
            const totalAmountIndex = columns.findIndex((column) => column === 'amount');
            if (totalAmountIndex === -1) {
                columns.push(columnId);
                return;
            }
            columns.splice(totalAmountIndex, 0, columnId);
        },
    };
});

jest.mock('@hooks/useDuplicateTransactionsAndViolations', () => ({
    __esModule: true,
    default: () => ({duplicateTransactions: {}, duplicateTransactionViolations: {}}),
}));

// ---------------------------------------------------------------------------
// Mutable context state
// ---------------------------------------------------------------------------

const mockClearSelectedTransactions = jest.fn();
const mockSelectAllMatchingItems = jest.fn();
let mockSelectedTransactions: SelectedTransactions = {};
let mockSelectedReports: SelectedReports[] = [];
let mockCurrentSearchResults: SearchResults | undefined;
let mockAreAllMatchingItemsSelected = false;
let mockExcludedTransactions: SelectedTransactions = {};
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
        currentSearchHash: 12345,
        currentSearchQueryJSON: undefined,
        suggestedSearches: undefined,
    }),
    useSearchSelectionActions: () => ({
        clearSelectedTransactions: mockClearSelectedTransactions,
        selectAllMatchingItems: mockSelectAllMatchingItems,
    }),
}));

const mockGetExportTemplates = jest.mocked(getExportTemplates);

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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const REPORT_ID = 'report1';
const POLICY_ID = 'policy1';
const REPORT_ID_2 = 'report2';
const POLICY_ID_2 = 'policy2';
const NETSUITE_FRIENDLY_NAME = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
const QBO_FRIENDLY_NAME = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[CONST.POLICY.CONNECTIONS.NAME.QBO];
const IES_FRIENDLY_NAME = CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
const DIGITS_FRIENDLY_NAME = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[CONST.POLICY.CONNECTIONS.NAME.DIGITS];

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

const groupedExpenseQueryJSON: SearchQueryJSON = {
    ...expenseReportQueryJSON,
    inputQuery: 'type:expense groupBy:category',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
};

/** The shape of the Card statements and Card accruals suggested searches: an expense search grouped by card. */
const cardGroupedExpenseQueryJSON: SearchQueryJSON = {
    ...groupedExpenseQueryJSON,
    inputQuery: `type:expense groupBy:${CONST.SEARCH.GROUP_BY.CARD}`,
    groupBy: CONST.SEARCH.GROUP_BY.CARD,
};

const ungroupedExpenseQueryJSON: SearchQueryJSON = {
    ...expenseReportQueryJSON,
    inputQuery: 'type:expense status:all',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
};

const groupedWithdrawalQueryJSON: SearchQueryJSON = {
    ...groupedExpenseQueryJSON,
    inputQuery: `type:expense groupBy:${CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}`,
    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
};

const groupedSubmittedViolationQueryJSON: SearchQueryJSON = {
    ...groupedExpenseQueryJSON,
    inputQuery: `type:expense groupBy:${CONST.SEARCH.GROUP_BY.FROM} has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`,
    groupBy: CONST.SEARCH.GROUP_BY.FROM,
    flatFilters: [
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
            filters: [
                {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    value: CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION,
                },
            ],
        },
    ],
};

function makeSelectedReport(overrides: Partial<SelectedReports> = {}): SelectedReports {
    return {
        reportID: REPORT_ID,
        policyID: POLICY_ID,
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

function makeSelectedTransaction(overrides: Partial<SelectedTransactions[string]> = {}): SelectedTransactions[string] {
    return {
        isSelected: true,
        canReject: false,
        canHold: false,
        canSplit: false,
        hasBeenSplit: false,
        isHeld: false,
        canUnhold: false,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        reportID: REPORT_ID,
        policyID: POLICY_ID,
        amount: 100,
        displayAmount: 100,
        currency: 'USD',
        isFromOneTransactionReport: false,
        ...overrides,
    };
}

/** A complete report as it arrives from the search API (lives in the snapshot, not live Onyx on a fresh load). */
function makeSnapshotReport(reportID: string = REPORT_ID, policyID: string = POLICY_ID): Report {
    return {
        ...createRandomReport(CURRENT_USER_ACCOUNT_ID, undefined),
        reportID,
        policyID,
        reportName: 'Approved report',
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    };
}

/** A complete snapshot report that has already been exported (backend sets `isExportedToIntegration`). */
function makeExportedSnapshotReport(reportID: string = REPORT_ID, policyID: string = POLICY_ID): Report {
    return {
        ...makeSnapshotReport(reportID, policyID),
        isExportedToIntegration: true,
    };
}

/** A submitted (not yet approved) report — ineligible to export, so it is filtered out of the eligible subset. */
function makeSubmittedReport(reportID: string = REPORT_ID, policyID: string = POLICY_ID): Report {
    return {
        ...makeSnapshotReport(reportID, policyID),
        reportName: 'Submitted report',
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    };
}

/** Build a minimal expense-report search snapshot containing the given reports (and optional report actions) keyed by their collection key. */
function makeSearchResults(reports: Report[], reportActionsByReportID: Record<string, ReportActions> = {}): SearchResults {
    const data: SearchResults['data'] = {};
    for (const report of reports) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
    }
    for (const [reportID, reportActions] of Object.entries(reportActionsByReportID)) {
        data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = reportActions;
    }
    return {
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            hash: 0,
            offset: 0,
            sortBy: 'date',
            sortOrder: 'desc',
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            count: 1,
            total: 100,
            currency: 'USD',
        },
        data,
    };
}

/** A Bank reconciliation snapshot holding a single settlement group. */
function makeWithdrawalGroupSearchResults(group: Partial<SearchWithdrawalIDGroup> = {}): SearchResults {
    const data: SearchResults['data'] = {};
    data[`${CONST.SEARCH.GROUP_PREFIX}1`] = {
        entryID: 1,
        accountNumber: '1234',
        bankName: CONST.BANK_NAMES.CHASE,
        debitPosted: '2026-01-01',
        state: 8,
        count: 1,
        total: 100,
        currency: 'USD',
        ...group,
    };

    return {
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            hash: 0,
            offset: 0,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            hasMoreResults: false,
            hasResults: true,
            isLoading: false,
            count: 1,
            total: 100,
            currency: 'USD',
        },
        data,
    };
}

/**
 * The export options take one of two shapes: normally they sit inside the Export entry's `subMenuItems`, but when
 * Export is the only bulk action available the dropdown opens straight onto them, so they sit at the top level of
 * `headerButtonsOptions` with the EXPORT value on each one.
 */
function getExportMenuItems(headerButtonsOptions: ReturnType<typeof useSearchBulkActions>['headerButtonsOptions']) {
    const exportOptions = headerButtonsOptions.filter((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT);
    return exportOptions.at(0)?.subMenuItems ?? exportOptions;
}

function getExportOptionTexts(headerButtonsOptions: ReturnType<typeof useSearchBulkActions>['headerButtonsOptions']) {
    return getExportMenuItems(headerButtonsOptions).map((item) => item.text);
}

function getExportOptionByText(headerButtonsOptions: ReturnType<typeof useSearchBulkActions>['headerButtonsOptions'], text: string) {
    return getExportMenuItems(headerButtonsOptions).find((item) => item.text === text);
}

/** The Export entry's nested submenu items. Only valid for selections where Export is not the only bulk action. */
function getExportSubMenuItems(headerButtonsOptions: ReturnType<typeof useSearchBulkActions>['headerButtonsOptions']) {
    return headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)?.subMenuItems;
}

/** The parameters the last plain-CSV export sent to the backend, with the serialized query parsed back. */
function getLastCSVExportParameters() {
    const [parameters] = jest.mocked(exportSearchItemsToCSV).mock.calls.at(-1) ?? [];
    if (!parameters) {
        throw new Error('exportSearchItemsToCSV was not called');
    }
    const query: unknown = JSON.parse(parameters.jsonQuery);
    const columnLabels: unknown = JSON.parse(parameters.exportColumnLabels);
    return {...parameters, query, columnLabels};
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('useSearchBulkActions - export options', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        // Both confirmation modals (partial-export and export-again) resolve to CONFIRM by default; individual
        // tests override with mockResolvedValueOnce to exercise the cancel path.
        mockShowConfirmModal.mockResolvedValue({action: 'CONFIRM'});
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        mockCurrentSearchKey = undefined;
        mockIsOffline = false;

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        // A policy connected to NetSuite so the integration export branch is reachable.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {}},
        });
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it.each([
        {selectAll: false, exportAction: exportSearchItemsToCSV},
        {selectAll: true, exportAction: queueExportSearchItemsToCSV},
    ])('sends feed label translations for Current view (select all: $selectAll)', async ({selectAll, exportAction}) => {
        // Given an Expenses selection with Feed visible.
        const queryJSON = buildSearchQueryJSON('type:expense');
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {columns: [CONST.SEARCH.TABLE_COLUMNS.FEED]});
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockAreAllMatchingItemsSelected = selectAll;
        const {result} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});

        // When the user exports Current view.
        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        // Then the direct and queued exports both send the label format used by the table.
        const mockExportAction = jest.mocked(exportAction);
        await waitFor(() => expect(mockExportAction).toHaveBeenCalled());
        const query: unknown = JSON.parse(mockExportAction.mock.calls.at(-1)?.[0]?.jsonQuery ?? '{}');
        expect(query).toHaveProperty('columns', expect.arrayContaining([CONST.SEARCH.TABLE_COLUMNS.FEED]));
        expect(query).toHaveProperty('feedLabelTranslations.default', 'Cards: {feedName}');
    });

    it('offers the integration export options when the report is only in the search snapshot (fresh load)', async () => {
        /**
         * Given: a selected, exportable report that exists ONLY in the search snapshot and is
         *        absent from the live Onyx REPORT collection.
         *
         * This is the fresh-load bug condition: SearchBulkActionsButton renders outside
         * SearchScopeProvider, so the bulk-export gate reading live Onyx finds no report and
         * canReportBeExported bails at `if (!completeReport) return false` — hiding the options
         * until the user opens a report first.
         *
         * When: the export bulk-action menu is built.
         *
         * Then: the snapshot report is resolved via getReportFromSearchSnapshot and the
         *       integration export ("Export to NetSuite") and "Mark as Exported" options appear
         *       without opening any report.
         */
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);

        // NOTE: deliberately NOT writing the live Onyx report_<id> — that is the bug condition.

        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions);
            expect(subMenuItems?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions);
        expect(subMenuItems?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);

        // The export gate received the snapshot report even though live Onyx had none.
        expect(mockGetSecondaryExportReportActions).toHaveBeenCalledWith(
            CURRENT_USER_ACCOUNT_ID,
            'test@example.com',
            expect.objectContaining({reportID: REPORT_ID}),
            undefined,
            expect.objectContaining({id: 'policy1'}),
        );
    });

    it('does NOT offer the integration export options when the report is absent from both snapshot and live Onyx', async () => {
        /**
         * Given: a selected report that exists in neither the search snapshot nor live Onyx.
         *
         * When: the export bulk-action menu is built.
         *
         * Then: getReportFromSearchSnapshot returns undefined, canReportBeExported bails, and the
         *       integration export / "Mark as Exported" options are not offered. This guards against
         *       regressing the gate into showing options for reports we cannot resolve.
         */
        mockCurrentSearchResults = makeSearchResults([]);

        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBeDefined();
        });

        const exportMenuItems = getExportMenuItems(result.current.headerButtonsOptions);
        expect(exportMenuItems.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(false);
        expect(exportMenuItems.some((item) => item.text === 'workspace.common.markAsExported')).toBe(false);
    });

    it('offers per-integration export options when reports span workspaces connected to different integrations', async () => {
        /**
         * Given: two selected reports on two workspaces connected to different integrations
         *        (report1 → NetSuite, report2 → QuickBooks Online).
         *
         * When: the export bulk-action menu is built.
         *
         * Then: instead of hiding all integration options (the previous behavior, which only showed
         *       them when every selected report shared a single workspace), the menu surfaces one
         *       "Export to <integration>" option and one "Mark as exported" option per integration,
         *       and each action is scoped to the reports for that integration.
         */
        // A second workspace connected to QBO.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);

        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions);
            expect(subMenuItems?.some((item) => item.text === QBO_FRIENDLY_NAME)).toBe(true);
        });

        const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions) ?? [];

        // Both integrations' export options are present...
        expect(subMenuItems.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        expect(subMenuItems.some((item) => item.text === QBO_FRIENDLY_NAME)).toBe(true);
        // ...along with one "Mark as exported" option per integration.
        expect(subMenuItems.filter((item) => item.text === 'workspace.common.markAsExported')).toHaveLength(2);

        // Each integration's actions are grouped together: its "Export to <integration>" option is
        // immediately followed by its own "Mark as exported" option, before the next integration.
        const integrationOptionTexts = subMenuItems
            .map((item) => item.text)
            .filter((text) => text === NETSUITE_FRIENDLY_NAME || text === QBO_FRIENDLY_NAME || text === 'workspace.common.markAsExported');
        expect(integrationOptionTexts).toEqual([NETSUITE_FRIENDLY_NAME, 'workspace.common.markAsExported', QBO_FRIENDLY_NAME, 'workspace.common.markAsExported']);

        expect(markAsManuallyExported).not.toHaveBeenCalled();
    });

    it('offers distinct QBO and IES export options and marks reports with their respective workspace product when both are selected', async () => {
        /**
         * Given: two selected reports across two workspaces:
         *        - Workspace 1 connected to QuickBooks Online (QBO)
         *        - Workspace 2 connected to Intuit Enterprise Suite (IES)
         *
         * When: the export bulk-action menu is built.
         *
         * Then: both "QuickBooks Online" and "Intuit Enterprise Suite" export options are present,
         *       each followed by its own "Mark as exported" option scoped to that workspace.
         */
        const policy1 = {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        };
        const policy2 = {
            id: POLICY_ID_2,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {credentials: {scope: 'app-foundations.custom-dimensions.read'}},
                },
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, policy2);

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions);
            expect(subMenuItems?.some((item) => item.text === IES_FRIENDLY_NAME)).toBe(true);
        });

        const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions) ?? [];

        // Both QBO and IES export options are present with their respective icons
        const exportQBOOption = subMenuItems.find((item) => item.text === QBO_FRIENDLY_NAME);
        const exportIESOption = subMenuItems.find((item) => item.text === IES_FRIENDLY_NAME);
        expect(exportQBOOption).toBeDefined();
        expect(exportIESOption).toBeDefined();
        expect(exportQBOOption?.icon).toBe('QBOSquare');
        expect(exportIESOption?.icon).toBe('IntuitSquare');
        expect(subMenuItems.filter((item) => item.text === 'workspace.common.markAsExported')).toHaveLength(2);

        const integrationOptionTexts = subMenuItems
            .map((item) => item.text)
            .filter((text) => text === QBO_FRIENDLY_NAME || text === IES_FRIENDLY_NAME || text === 'workspace.common.markAsExported');
        expect(integrationOptionTexts).toEqual([QBO_FRIENDLY_NAME, 'workspace.common.markAsExported', IES_FRIENDLY_NAME, 'workspace.common.markAsExported']);

        // Selecting "Mark as exported" for IES calls markAsManuallyExported with the IES policy
        const markAsExportedIESOption = subMenuItems.find(
            (item) => item.text === 'workspace.common.markAsExported' && item.accessibilityLabel === `workspace.common.markAsExported, ${IES_FRIENDLY_NAME}`,
        );
        expect(markAsExportedIESOption).toBeDefined();

        markAsExportedIESOption?.onSelected?.();

        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith(
                [expect.objectContaining({reportID: REPORT_ID_2})],
                CONST.POLICY.CONNECTIONS.NAME.QBO,
                expect.objectContaining({id: POLICY_ID_2}),
            );
        });
    });

    it('offers the Digits export option with the Digits icon and marks reports as exported to Digits', async () => {
        // Given a selected report on a workspace connected to Digits
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {}},
        });
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2})};

        // When the export bulk-action menu is built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions);
            expect(subMenuItems?.some((item) => item.text === DIGITS_FRIENDLY_NAME)).toBe(true);
        });

        // Then the Digits option shows the Digits icon like the other integrations, which needs the icon loaded by the hook
        const subMenuItems = getExportSubMenuItems(result.current.headerButtonsOptions) ?? [];
        expect(subMenuItems.find((item) => item.text === DIGITS_FRIENDLY_NAME)?.icon).toBe('DigitsSquare');

        // When the admin picks the Digits "Mark as exported" option
        const markAsExportedDigitsOption = subMenuItems.find(
            (item) => item.text === 'workspace.common.markAsExported' && item.accessibilityLabel === `workspace.common.markAsExported, ${DIGITS_FRIENDLY_NAME}`,
        );
        markAsExportedDigitsOption?.onSelected?.();

        // Then the report is marked as exported to Digits
        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith(
                [expect.objectContaining({reportID: REPORT_ID_2})],
                CONST.POLICY.CONNECTIONS.NAME.DIGITS,
                expect.objectContaining({id: POLICY_ID_2}),
            );
        });
    });

    it('blocks the export and shows the different-companies modal when the selection spans one integration on different companyIDs', async () => {
        /**
         * Given: two approved reports on two workspaces both connected to NetSuite, but to DIFFERENT
         *        external companies (distinct accountIDs). A single export lands in one accounting
         *        company, so reports from different companies can't be exported together.
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: the different-companies modal is shown and nothing is exported (the flow exits before
         *       the partial-export / export-again modals).
         */
        // Give each NetSuite workspace a distinct external companyID (accountID).
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-A'}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-B'}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        await waitFor(() => {
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: 'workspace.exportDifferentCompaniesModal.title',
                    prompt: 'workspace.exportDifferentCompaniesModal.description',
                    confirmText: 'workspace.exportDifferentCompaniesModal.confirmText',
                }),
            );
        });

        // The mismatch blocks the flow: nothing is exported and only the one blocking modal is shown.
        expect(exportToIntegrationOnSearch).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('does NOT show the different-companies modal and exports together when the workspaces share the same companyID', async () => {
        /**
         * Given: two approved reports on two DIFFERENT workspaces, both connected to NetSuite and to the
         *        SAME external company (identical accountID). A single export lands in one accounting
         *        company, and here every report already resolves to that one company.
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: the different-companies block is NOT triggered — no modal is shown (the export is neither
         *       partial nor a re-export), and both reports are exported together in a single call.
         */
        // Both NetSuite workspaces point at the same external companyID (accountID).
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-A'}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-A'}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        // The shared companyID clears the different-companies block: no modal, both reports exported together.
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID, REPORT_ID_2], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
    });

    it('does NOT show the different-companies modal for "Mark as exported" and marks reports across different companies together', async () => {
        /**
         * Given: two approved reports on two workspaces both connected to NetSuite, but to DIFFERENT
         *        external companies (distinct accountIDs) — the same selection that blocks a real export.
         *
         * When: the user clicks NetSuite's "Mark as exported".
         *
         * Then: the different-companies guard does NOT apply to manual marking (MarkAsExported logs a
         *       per-report exported action independently and never pushes into an external company), so
         *       no blocking modal is shown and both reports are marked together in a single call.
         */
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-A'}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-B'}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // No blocking modal, and both reports (from different companies) are marked together in one call.
        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith(
                [expect.objectContaining({reportID: REPORT_ID}), expect.objectContaining({reportID: REPORT_ID_2})],
                CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                expect.anything(),
            );
        });
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(exportToIntegrationOnSearch).not.toHaveBeenCalled();
    });

    it('passes each report\'s live export state to "Mark as exported", so a failed request rolls back to it', async () => {
        // Given two approved NetSuite reports: one never exported in live Onyx while its stale snapshot says it was,
        // and one that exists only in the search snapshot
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: 'company-A'}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...makeSnapshotReport(), isExportedToIntegration: false});
        mockCurrentSearchResults = makeSearchResults([{...makeSnapshotReport(), isExportedToIntegration: true}, makeSnapshotReport(REPORT_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When the user picks "Mark as exported"
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then each report carries its live export state, never the snapshot's, so a failed request restores what is really stored
        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith(
                [
                    {reportID: REPORT_ID, isExportedToIntegration: false},
                    {reportID: REPORT_ID_2, isExportedToIntegration: undefined},
                ],
                CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                expect.anything(),
            );
        });
    });

    it('shows the partial-export modal for a multi-integration selection, then exports only the chosen integration subset', async () => {
        /**
         * Given: two reports on workspaces connected to different integrations (report1 → NetSuite,
         *        report2 → QBO), so exporting to one integration only covers a subset of the selection.
         *
         * When: the user clicks "Export to NetSuite" and confirms.
         *
         * Then: the partial-export confirmation modal is shown first (never the export-again modal, since
         *       nothing was exported yet), and after confirming, only report1 is exported to NetSuite.
         */
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        await waitFor(() => {
            expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
        });

        // Only the partial-export modal is shown (there is nothing already-exported to warn about). Its
        // descriptive text lives in the fixed subtitle, and the scrollable prompt lists the report names.
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workspace.exportPartialModal.title',
                subtitle: 'workspace.exportPartialModal.description',
                prompt: `${CONST.DOT_SEPARATOR} Approved report`,
                shouldEnablePromptScroll: true,
            }),
        );
    });

    it('shows the export option for a mixed eligible/ineligible selection on one workspace and exports only the eligible report', async () => {
        /**
         * Given: two reports on the SAME NetSuite workspace — one approved (eligible to export) and one
         *        submitted (not yet eligible).
         *
         * When: the export bulk-action menu is built and the user clicks "Export to NetSuite" and confirms.
         *
         * Then: the option still appears (at least one report is eligible), the partial-export modal is shown
         *       for the eligible subset, and only the approved report is exported.
         */
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSubmittedReport(REPORT_ID_2, POLICY_ID)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // The option shows even though only one of the two selected reports is eligible.
        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        // Only the approved report (report1) is exported; the submitted report is skipped.
        await waitFor(() => {
            expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
        });

        // The partial-export modal is shown for the eligible subset (1 of 2 selected reports).
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workspace.exportPartialModal.title',
                subtitle: 'workspace.exportPartialModal.description',
                prompt: `${CONST.DOT_SEPARATOR} Approved report`,
                shouldEnablePromptScroll: true,
            }),
        );
    });

    it('aborts the export when the partial-export modal is cancelled', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });

        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };
        // Cancel the partial-export modal.
        mockShowConfirmModal.mockResolvedValueOnce({action: 'CLOSE'});

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        // Flush the (cancelled) modal promise chain, then confirm nothing was exported.
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
        expect(exportToIntegrationOnSearch).not.toHaveBeenCalled();
    });

    it('shows the partial-export modal first and then the export-again modal when the chosen subset was already exported', async () => {
        /**
         * Given: a multi-integration selection (report1 → NetSuite, report2 → QBO) where the NetSuite
         *        report has already been exported (detected from its report actions).
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: the two confirmations are presented in sequence — the partial-export modal first, then the
         *       existing export-again modal — and only after confirming both is report1 exported.
         */
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });

        // report1 is already exported (backend set `isExportedToIntegration`), report2 is not.
        mockCurrentSearchResults = makeSearchResults([makeExportedSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        await waitFor(() => {
            expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
        });

        // Both modals were shown, in order: partial-export first, export-again second. Each splits its
        // descriptive text into the fixed subtitle and its report list into the scrollable prompt.
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
        expect(mockShowConfirmModal).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({title: 'workspace.exportPartialModal.title', subtitle: 'workspace.exportPartialModal.description', shouldEnablePromptScroll: true}),
        );
        expect(mockShowConfirmModal).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                title: 'workspace.exportAgainModal.title',
                subtitle: 'workspace.exportAgainModal.description',
                prompt: `${CONST.DOT_SEPARATOR} Approved report`,
                shouldEnablePromptScroll: true,
            }),
        );
    });

    it('shows only the export-again modal (no partial modal) for a single-integration already-exported selection', async () => {
        /**
         * Given: a single-workspace selection where every selected report belongs to NetSuite and has
         *        already been exported.
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: only the export-again modal is shown (the export is not partial), and after confirming the
         *       report is exported.
         */
        mockCurrentSearchResults = makeSearchResults([makeExportedSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        await waitFor(() => {
            expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
        });

        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workspace.exportAgainModal.title',
                subtitle: 'workspace.exportAgainModal.description',
                prompt: `${CONST.DOT_SEPARATOR} Approved report`,
                shouldEnablePromptScroll: true,
            }),
        );
    });

    it('detects an already-exported report from a pending export field on the report', async () => {
        /**
         * Given: a report the backend reports as mid-export via `pendingFields.export` (rather than
         *        `isExportedToIntegration`). Detection is aligned with the backend response, which sets these
         *        fields on the report itself.
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: the export-again modal is shown, proving detection reads the report's export fields.
         */
        mockCurrentSearchResults = makeSearchResults([{...makeSnapshotReport(), isExportedToIntegration: false, pendingFields: {export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        await waitFor(() => {
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'workspace.exportAgainModal.title'}));
        });
    });

    it('shows no confirmation modal when every selected report belongs to the chosen integration and none were exported', async () => {
        /**
         * Given: two reports that both belong to NetSuite and were never exported.
         *
         * When: the user clicks "Export to NetSuite".
         *
         * Then: no modal is shown (the export is neither partial nor a re-export) and both reports are
         *       exported straight away.
         */
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === NETSUITE_FRIENDLY_NAME)).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === NETSUITE_FRIENDLY_NAME)
            ?.onSelected?.();

        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(expect.anything(), [REPORT_ID, REPORT_ID_2], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything(), undefined);
    });

    it('routes "Mark as exported" through the partial modal only, skipping export-again, then marks the subset', async () => {
        /**
         * Given: a multi-integration selection (report1 → NetSuite already exported, report2 → QBO).
         *
         * When: the user clicks NetSuite's "Mark as exported".
         *
         * Then: only the partial-export modal is shown — the export-again modal is skipped because marking
         *       never (re-)exports to the integration — and only report1 is marked as exported to NetSuite.
         */
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {
            id: POLICY_ID_2,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });

        mockCurrentSearchResults = makeSearchResults([makeExportedSnapshotReport(), makeSnapshotReport(REPORT_ID_2, POLICY_ID_2)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // The first "Mark as exported" option belongs to NetSuite (its group is listed first).
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith([expect.objectContaining({reportID: REPORT_ID})], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything());
        });

        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'workspace.exportPartialModal.title'}));
        expect(mockShowConfirmModal).not.toHaveBeenCalledWith(expect.objectContaining({title: 'workspace.exportAgainModal.title'}));
        expect(exportToIntegrationOnSearch).not.toHaveBeenCalled();
    });

    it('marks already-exported reports without showing the export-again modal', async () => {
        /**
         * Given: a single-integration selection where every selected report has already been exported
         *        (the backend set `isExportedToIntegration`).
         *
         * When: the user clicks "Mark as exported".
         *
         * Then: the reports are marked straight away with no confirmation at all. The export-again copy warns
         *       that reports are about to be exported again to the integration, which never happens here:
         *       MarkAsExported only logs a per-report exported action.
         */
        mockCurrentSearchResults = makeSearchResults([makeExportedSnapshotReport(), makeExportedSnapshotReport(REPORT_ID_2, POLICY_ID)]);
        mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: REPORT_ID_2})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction(),
            tx2: makeSelectedTransaction({reportID: REPORT_ID_2}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith(
                [expect.objectContaining({reportID: REPORT_ID}), expect.objectContaining({reportID: REPORT_ID_2})],
                CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                expect.anything(),
            );
        });

        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(exportToIntegrationOnSearch).not.toHaveBeenCalled();
    });

    it('marks reports the backend flagged with a pending export field without showing the export-again modal', async () => {
        /**
         * Given: a selection whose already-exported state is represented by `pendingFields.export` rather than
         *        `isExportedToIntegration` — the other shape the backend uses.
         *
         * When: the user clicks "Mark as exported".
         *
         * Then: the reports are still marked straight away with no export-again warning.
         */
        mockCurrentSearchResults = makeSearchResults([{...makeSnapshotReport(), isExportedToIntegration: false, pendingFields: {export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith([expect.objectContaining({reportID: REPORT_ID})], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything());
        });

        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('queues a server-side bulk mark-as-exported instead of marking specific report IDs when all matching items are selected', async () => {
        // Given: "Select all" is checked, so the selection can span more reports than are loaded on the current page.
        mockAreAllMatchingItemsSelected = true;
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When: the user clicks "Mark as exported".
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then: the connection and search query are handed to the backend, which resolves every matching report
        // itself, instead of looping markAsManuallyExported over the loaded report IDs.
        await waitFor(() => {
            expect(queueBulkMarkAsExported).toHaveBeenCalledWith(expect.any(String), CONST.POLICY.CONNECTIONS.NAME.NETSUITE, undefined);
        });
        expect(markAsManuallyExported).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('leaves the reports of unchecked expenses out of an all-matching mark-as-exported in the Reports view', async () => {
        // Given every matching report selected in the Reports view, then one expense unchecked
        mockAreAllMatchingItemsSelected = true;
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report-with-unchecked-expense'})};
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When "Mark as exported" is selected
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then the query sent leaves that report out, rather than marking it with the rest
        await waitFor(() => {
            expect(queueBulkMarkAsExported).toHaveBeenCalledWith(expect.stringContaining('-reportID:report-with-unchecked-expense'), CONST.POLICY.CONNECTIONS.NAME.NETSUITE, undefined);
        });
    });

    it('passes qboIntegrationAlias so the backend can tell an IES connection apart from a regular QBO connection sharing the same connectionName', async () => {
        // Given: "Select all" is checked on a workspace connected to QBO with the Intuit Enterprise Suite scope.
        mockAreAllMatchingItemsSelected = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {credentials: {scope: CONST.POLICY.CONNECTIONS.INTUIT_ENTERPRISE_SUITE_SCOPE}}}},
        });
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When: the user clicks "Mark as exported".
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then: qboIntegrationAlias is sent as the IES alias, since connectionName alone can't distinguish IES
        // from a regular QBO connection.
        await waitFor(() => {
            expect(queueBulkMarkAsExported).toHaveBeenCalledWith(
                expect.any(String),
                CONST.POLICY.CONNECTIONS.NAME.QBO,
                CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE,
            );
        });
    });

    it('omits qboIntegrationAlias for a regular QBO connection', async () => {
        // Given: "Select all" is checked on a workspace connected to regular QBO (no IES scope).
        mockAreAllMatchingItemsSelected = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}},
        });
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When: the user clicks "Mark as exported".
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then: qboIntegrationAlias is left undefined, since there is nothing to disambiguate.
        await waitFor(() => {
            expect(queueBulkMarkAsExported).toHaveBeenCalledWith(expect.any(String), CONST.POLICY.CONNECTIONS.NAME.QBO, undefined);
        });
    });

    it('opens the offline modal instead of queuing when all matching items are selected and offline', async () => {
        // Given: "Select all" is checked and the user is offline.
        mockAreAllMatchingItemsSelected = true;
        mockIsOffline = true;
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When: the user clicks "Mark as exported".
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then: the offline modal opens and nothing is queued, matching bulk pay's offline behavior.
        await waitFor(() => {
            expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.youAppearToBeOffline', prompt: 'common.offlinePrompt'}));
        });
        expect(queueBulkMarkAsExported).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
    });

    it('shows the empty-report download error with the empty report count when every selected report has no expenses', async () => {
        // Given a selected report that the search snapshot says has no expenses, so there is nothing to export
        mockCurrentSearchResults = makeSearchResults([{...makeSnapshotReport(), transactionCount: 0}]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        // When the user runs the Current view CSV export
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        // Then the download error explains the reports are empty, because the prompt is passed when the modal is shown rather than read from shared state
        await waitFor(() => {
            expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedEmptyReportDescription'}));
        });
        expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
    });

    it('marks the specific selected report IDs, not the search query, for a limited (non-select-all) selection', async () => {
        // Given: a finite selection of specific reports ("Select all" is NOT checked).
        mockAreAllMatchingItemsSelected = false;
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportSubMenuItems(result.current.headerButtonsOptions)?.some((item) => item.text === 'workspace.common.markAsExported')).toBe(true);
        });

        // When: the user clicks "Mark as exported".
        getExportSubMenuItems(result.current.headerButtonsOptions)
            ?.find((item) => item.text === 'workspace.common.markAsExported')
            ?.onSelected?.();

        // Then: the existing per-report flow runs (markAsManuallyExported with the loaded report IDs), and the
        // select-all backend command is never called.
        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith([expect.objectContaining({reportID: REPORT_ID})], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, expect.anything());
        });
        expect(queueBulkMarkAsExported).not.toHaveBeenCalled();
    });

    it('shows templates when reports are selected through their report groups', async () => {
        mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
        mockSelectedReports = [makeSelectedReport()];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({
                groupKey: `${CONST.SEARCH.GROUP_PREFIX}${REPORT_ID}`,
                isSelectedViaGroup: true,
            }),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(expect.arrayContaining(['Custom template', 'export.expenseLevelExport', 'export.reportLevelExport']));
        });
    });

    it('shows templates when a full group is selected in an explicitly grouped search', async () => {
        // Regression test for https://github.com/Expensify/App/issues/100074: selecting a group row used to leave
        // "Current view" as the only export option, so the templates were only reachable by ticking every line item
        // in the group one by one. A group selection exports through a query filter, so the templates apply to it too.
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({
                groupKey: `${CONST.SEARCH.GROUP_PREFIX}category`,
                isSelectedViaGroup: true,
            }),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(
                expect.arrayContaining(['export.currentView', 'Custom template', 'export.expenseLevelExport', 'export.reportLevelExport']),
            );
        });

        // The basic export stays hidden on a grouped search because it carries fewer columns than "Current view".
        expect(getExportOptionTexts(result.current.headerButtonsOptions)).not.toContain('export.basicExport');
    });

    it('shows templates when a collapsed group is selected before its children have loaded', async () => {
        // The other selection shape for the same user action: a group selected while collapsed is stored under a
        // single `group_` stub instead of one entry per child, and it must offer the same templates.
        mockSelectedTransactions = {
            [`${CONST.SEARCH.GROUP_PREFIX}category`]: makeSelectedTransaction(),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(
                expect.arrayContaining(['export.currentView', 'Custom template', 'export.expenseLevelExport', 'export.reportLevelExport']),
            );
        });
    });

    it('keeps only the exports that can leave expenses out when a collapsed group has expenses unchecked out of it', async () => {
        // Given a group checked while collapsed with one expense unchecked out of it, which a template export has no way to leave out
        mockSelectedTransactions = {
            [`${CONST.SEARCH.GROUP_PREFIX}category`]: makeSelectedTransaction({
                uncheckedRows: {X: makeSelectedTransaction({transaction: createRandomTransaction(1)})},
            }),
        };

        // When the export options are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the templates are hidden, as they are under Select all with unchecked expenses, so no export includes the unchecked expense
        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toContain('export.currentView');
        });
        expect(getExportOptionTexts(result.current.headerButtonsOptions)).not.toEqual(expect.arrayContaining(['Custom template']));
        expect(getExportOptionTexts(result.current.headerButtonsOptions)).not.toEqual(expect.arrayContaining(['export.expenseLevelExport']));
    });

    it('exports an expanded group through the group query when a template is picked', async () => {
        // Given an expanded group selected through its header, stored as one entry per loaded child rather than a `group_` stub
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({
                groupKey: `${CONST.SEARCH.GROUP_PREFIX}category`,
                isSelectedViaGroup: true,
            }),
        };

        // Given the group row as it arrives in the search snapshot, which the group's filter entry is derived from
        const searchResults = makeSearchResults([]);
        Object.assign(searchResults.data, {[`${CONST.SEARCH.GROUP_PREFIX}category`]: {category: 'Travel'}});
        mockCurrentSearchResults = searchResults;
        jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'Travel'});

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'Custom template')).toBeDefined();
        });

        // When a template is picked
        getExportOptionByText(result.current.headerButtonsOptions, 'Custom template')?.onSelected?.();

        // Then it exports through a query filtered to the group instead of the loaded IDs, so children that `limit:` left unloaded are not dropped
        expect(queueExportSearchWithTemplate).toHaveBeenCalledTimes(1);
        const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(0) ?? [];
        expect(parameters?.transactionIDList).toEqual([]);
        expect(parameters?.reportIDList).toEqual([]);
        const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

        // Then the query is ungrouped, because the template export has no group mode and would otherwise return one row per group
        expect(query).not.toHaveProperty('groupBy');
        expect(JSON.stringify(query)).toContain('Travel');
    });

    it('shows templates when a group selection is mixed with individually picked expenses', async () => {
        // Given a group selected through its header alongside an expense picked on its own from another group
        mockSelectedTransactions = {
            [`${CONST.SEARCH.GROUP_PREFIX}category`]: makeSelectedTransaction(),
            tx2: makeSelectedTransaction(),
        };

        // When the export options are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the templates are offered, because a template export sends the group as a query filter and the picked expense as an ID, so neither side is dropped
        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(
                expect.arrayContaining(['export.currentView', 'Custom template', 'export.expenseLevelExport', 'export.reportLevelExport']),
            );
        });
    });

    it('keeps only current-view exports for a group selection on a time-based grouping', async () => {
        // Given a group selected on a search grouped by month, whose groups are scoped only through the `filters` AST, which a template export would drop
        mockSelectedTransactions = {
            [`${CONST.SEARCH.GROUP_PREFIX}2026-10`]: makeSelectedTransaction(),
        };
        const monthGroupedExpenseQueryJSON: SearchQueryJSON = {
            ...groupedExpenseQueryJSON,
            inputQuery: `type:expense groupBy:${CONST.SEARCH.GROUP_BY.MONTH}`,
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
        };

        // When the export options are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: monthGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then no template is offered, because the template export could not scope the group and would only show the download error
        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(['export.currentView', 'export.currentViewGroupsOnly']);
        });
    });

    it('exports the selected group when the search is already filtered to that group', async () => {
        // Given a search filtered to Food and grouped by category, built from a normalized query like the filter bar does,
        // so adding the group's filter rebuilds the same string and the query cache returns the same object
        const queryJSON = buildSearchQueryJSON(buildSearchQueryString(buildSearchQueryJSON('type:expense category:Food groupBy:category')));
        if (!queryJSON) {
            throw new Error('Expected the category query to parse');
        }

        // Given the Food group ticked through its header
        const FOOD_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}Food`;
        mockSelectedTransactions = {[FOOD_GROUP_KEY]: makeSelectedTransaction()};
        const searchResults = makeSearchResults([]);
        Object.assign(searchResults.data, {[FOOD_GROUP_KEY]: {category: 'Food'}});
        mockCurrentSearchResults = searchResults;
        jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'Food'});

        const {result} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        // When the user exports the current view
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        // Then the Food group is exported instead of showing the download error, because the query is already scoped to it
        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });
        const {isGroupExport, transactionIDList, query} = getLastCSVExportParameters();
        expect(isGroupExport).toBe(true);
        expect(transactionIDList).toEqual([]);
        expect(JSON.stringify(query)).toContain('Food');
        expect(mockShowDecisionModal).not.toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle'}));
    });

    describe('a group checked through its header with one row unchecked while the rest are still loading', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}category`;

        beforeEach(() => {
            // A five-expense group checked through its header, then one of its loaded rows unchecked, which takes that row out of the check
            mockSelectedTransactions = {tx1: makeSelectedTransaction({groupKey, isSelectedViaGroup: true})};
            mockExcludedTransactions = {tx2: makeSelectedTransaction({groupKey, isSelectedViaGroup: true})};
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {[groupKey]: {category: 'Travel', count: 5, total: 500, currency: 'USD'}});
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'Travel'});
        });

        // jest.clearAllMocks() only clears recorded calls, so the group filter installed above has to be undone by hand.
        afterEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockReset();
        });

        it('exports the current view as the group less that row', async () => {
            // Given the selection above
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // When the user exports the current view
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

            // Then the group goes out as a filter with the row excluded, and without the group flag, which the server refuses alongside an exclusion
            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            const {isGroupExport, transactionIDList, excludedTransactionIDList, query} = getLastCSVExportParameters();
            expect(isGroupExport).toBe(false);
            expect(transactionIDList).toEqual([]);
            expect(excludedTransactionIDList).toEqual(['tx2']);
            expect(JSON.stringify(query)).toContain('Travel');
        });

        it('explains why nothing downloads rather than leaving the row in when an expense of another group is checked as well', async () => {
            // Given an expense of another group checked on its own as well, which no current-view export can send next to an exclusion
            mockSelectedTransactions = {...mockSelectedTransactions, tx3: makeSelectedTransaction()};
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // When the user exports the current view
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

            // Then nothing is exported, and the message says the two can't go in one file rather than asking for a retry that would fail the same way
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(
                    expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedMixedGroupSelectionDescription'}),
                );
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
        });

        it('sends the row as an exclusion of a template export', async () => {
            // Given the selection above
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'Custom template')).toBeDefined();
            });

            // When a template is picked
            getExportOptionByText(result.current.headerButtonsOptions, 'Custom template')?.onSelected?.();

            // Then the group's query goes out with the row excluded from it
            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(0) ?? [];
            expect(parameters?.excludedTransactionIDList).toEqual(['tx2']);
            expect(parameters?.transactionIDList).toEqual([]);
            expect(parameters?.jsonQuery).toContain('Travel');
        });
    });

    describe('a group checked through its header with one unchecked row that left it, which the group-by count no longer holds', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}category`;
        const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}meals`;

        beforeEach(() => {
            // A five-expense group checked through its header, then one of its loaded rows unchecked and submitted under a drafts filter, which hid it,
            // and the group-by count caught up with one expense fewer
            mockSelectedTransactions = {tx1: makeSelectedTransaction({groupKey, isSelectedViaGroup: true})};
            mockExcludedTransactions = {tx2: makeSelectedTransaction({groupKey, isSelectedViaGroup: true, leftAtGroupCount: 5, isDroppedFromGroupCount: true})};
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [groupKey]: {category: 'Travel', count: 4, total: 400, currency: 'USD'},
                [otherGroupKey]: {category: 'Meals', count: 3, total: 300, currency: 'USD'},
            });
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: 'Travel'});
        });

        // jest.clearAllMocks() only clears recorded calls, so the group filter installed above has to be undone by hand.
        afterEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockReset();
        });

        async function exportCurrentView() {
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();
            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            return getLastCSVExportParameters();
        }

        it('still leaves the row out of an export of the group alone', async () => {
            // Given the selection above
            // When the user exports the current view
            const {transactionIDList, excludedTransactionIDList} = await exportCurrentView();

            // Then the row stays out, since the fall in the count may have been another expense's while the row's own change is still on its way to the server
            expect(transactionIDList).toEqual([]);
            expect(excludedTransactionIDList).toEqual(['tx2']);
        });

        it('still leaves the row out with another group checked through its header', async () => {
            // Given another group checked through its header as well
            mockSelectedTransactions = {...mockSelectedTransactions, tx3: makeSelectedTransaction({groupKey: otherGroupKey, isSelectedViaGroup: true})};

            // When the user exports the current view
            const {excludedTransactionIDList} = await exportCurrentView();

            // Then the row stays out, since its submit can still be on its way to the server, or be undone while the row is off the loaded page
            expect(excludedTransactionIDList).toEqual(['tx2']);
        });

        it('still leaves the row out once the rows the group loaded hold its check for every expense it has', async () => {
            // Given the group's loaded rows covering every expense it now holds, so no entry stands for the group in their place
            mockSelectedTransactions = {tx1: makeSelectedTransaction({groupKey, isSelectedViaGroup: true, isEntireGroupSelected: true, coveredGroupCount: 4})};

            // When the user exports the current view
            const {transactionIDList, excludedTransactionIDList} = await exportCurrentView();

            // Then the export, still filtered by the group, leaves the row out, since a failed submit would bring it back into that filter
            expect(transactionIDList).toEqual([]);
            expect(excludedTransactionIDList).toEqual(['tx2']);
        });

        it('explains why nothing downloads when an expense is checked on its own as well, rather than taking the row in', async () => {
            // Given an expense of another group checked on its own as well, which no current-view export can send next to an exclusion
            mockSelectedTransactions = {...mockSelectedTransactions, tx4: makeSelectedTransaction()};
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // When the user exports the current view
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

            // Then nothing is exported and the message says why, since dropping the exclusion could export the row the user unchecked
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(
                    expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedMixedGroupSelectionDescription'}),
                );
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
        });
    });

    // Regression tests for https://github.com/Expensify/App/issues/104843: a selected date group added no filter to the
    // Current view export while its row IDs were dropped, so the export fell back to the whole search and included unselected groups.
    describe('Current view on a time-based grouping', () => {
        const AUGUST_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}2026_8`;
        const SEPTEMBER_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}2026_9`;
        const OCTOBER_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}2026_10`;

        const monthGroupedExpenseQueryJSON: SearchQueryJSON = {
            ...groupedExpenseQueryJSON,
            inputQuery: `type:expense groupBy:${CONST.SEARCH.GROUP_BY.MONTH}`,
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
        };

        /** The month group rows as they arrive in the search snapshot, which the selected groups' date ranges are derived from. */
        function mockMonthGroupsInSnapshot() {
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [AUGUST_GROUP_KEY]: {year: 2026, month: 8},
                [SEPTEMBER_GROUP_KEY]: {year: 2026, month: 9},
                [OCTOBER_GROUP_KEY]: {year: 2026, month: 10},
            });
            mockCurrentSearchResults = searchResults;
        }

        function getDateRangeNode(start: string, end: string) {
            return {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, right: start},
                right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, right: end},
            };
        }

        function getOutsideDateRangeNode(start: string, end: string) {
            return {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.OR,
                left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, right: start},
                right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, right: end},
            };
        }

        async function runCurrentViewExport() {
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: monthGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();
        }

        beforeEach(() => {
            // The real filter entry, so the group-to-date-range mapping is exercised rather than stubbed
            jest.mocked(getSelectedGroupFilterEntry).mockImplementation(jest.requireActual<typeof SearchUIUtilsModule>('@libs/SearchUIUtils').getSelectedGroupFilterEntry);
        });

        afterEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockReset();
        });

        it('exports only the selected month instead of every month in the search', async () => {
            // Given September ticked on a search grouped by month, with August and October left unselected
            mockMonthGroupsInSnapshot();
            mockSelectedTransactions = {[SEPTEMBER_GROUP_KEY]: makeSelectedTransaction()};

            // When the user exports the current view
            await runCurrentViewExport();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            const {isGroupExport, transactionIDList, query} = getLastCSVExportParameters();

            // Then the group is scoped by September's dates ANDed with the search's own filters, because no row IDs are sent
            // for it and an unscoped query would export every month
            expect(isGroupExport).toBe(true);
            expect(transactionIDList).toEqual([]);
            expect(query).toHaveProperty('filters', {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: monthGroupedExpenseQueryJSON.filters,
                right: getDateRangeNode('2026-09-01', '2026-09-30'),
            });
        });

        it('exports two months with an unselected month between them, which the query text cannot express', async () => {
            // Given August and October ticked with September between them left unselected, so no single date range covers the selection
            mockMonthGroupsInSnapshot();
            mockSelectedTransactions = {
                [AUGUST_GROUP_KEY]: makeSelectedTransaction(),
                [OCTOBER_GROUP_KEY]: makeSelectedTransaction(),
            };

            // When the user exports the current view
            await runCurrentViewExport();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            const {query} = getLastCSVExportParameters();

            // Then the two months are ORed in the filters AST, because the query text can only AND date bounds and the
            // export backend filters on the AST, so September stays out of the export
            expect(query).toHaveProperty('filters', {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: monthGroupedExpenseQueryJSON.filters,
                right: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.OR,
                    left: getDateRangeNode('2026-08-01', '2026-08-31'),
                    right: getDateRangeNode('2026-10-01', '2026-10-31'),
                },
            });
        });

        it('shows the download error instead of exporting every month when the selected month is missing from the snapshot', async () => {
            // Given September ticked while the snapshot has no row for it, so no date range can be built for the group
            mockCurrentSearchResults = makeSearchResults([]);
            mockSelectedTransactions = {[SEPTEMBER_GROUP_KEY]: makeSelectedTransaction()};

            // When the user exports the current view
            await runCurrentViewExport();

            // Then nothing is exported, because the unscoped query would export every month in the search
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
        });

        it('shows the download error instead of dropping a selected month that is missing from the snapshot', async () => {
            // Given August and September ticked while the snapshot only has a row for August
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {[AUGUST_GROUP_KEY]: {year: 2026, month: 8}});
            mockCurrentSearchResults = searchResults;
            mockSelectedTransactions = {
                [AUGUST_GROUP_KEY]: makeSelectedTransaction(),
                [SEPTEMBER_GROUP_KEY]: makeSelectedTransaction(),
            };

            // When the user exports the current view
            await runCurrentViewExport();

            // Then nothing is exported, because exporting only August would leave September out without telling the user
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
        });

        it('leaves a deselected month out when all matching items are selected', async () => {
            // Given every matching item selected with September deselected afterwards, so September is an excluded group
            mockMonthGroupsInSnapshot();
            mockAreAllMatchingItemsSelected = true;
            mockSelectedTransactions = {
                [AUGUST_GROUP_KEY]: makeSelectedTransaction(),
                [OCTOBER_GROUP_KEY]: makeSelectedTransaction(),
            };
            mockExcludedTransactions = {[SEPTEMBER_GROUP_KEY]: makeSelectedTransaction()};

            // When the user exports the current view
            await runCurrentViewExport();

            // Then the queued query keeps only dates outside September, ANDed in the filters AST because flatFilters can't express the OR
            await waitFor(() => {
                expect(queueExportSearchItemsToCSV).toHaveBeenCalled();
            });
            const query: unknown = JSON.parse(jest.mocked(queueExportSearchItemsToCSV).mock.calls.at(-1)?.at(0)?.jsonQuery ?? '{}');
            expect(query).toHaveProperty('filters', {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: monthGroupedExpenseQueryJSON.filters,
                right: getOutsideDateRangeNode('2026-09-01', '2026-09-30'),
            });
        });

        it('leaves every deselected month out when all matching items are selected', async () => {
            // Given every matching item selected with August and October deselected afterwards
            mockMonthGroupsInSnapshot();
            mockAreAllMatchingItemsSelected = true;
            mockSelectedTransactions = {[SEPTEMBER_GROUP_KEY]: makeSelectedTransaction()};
            mockExcludedTransactions = {
                [AUGUST_GROUP_KEY]: makeSelectedTransaction(),
                [OCTOBER_GROUP_KEY]: makeSelectedTransaction(),
            };

            // When the user exports the current view
            await runCurrentViewExport();

            // Then each deselected month adds its own exclusion, so an expense has to be outside both to be exported
            await waitFor(() => {
                expect(queueExportSearchItemsToCSV).toHaveBeenCalled();
            });
            const query: unknown = JSON.parse(jest.mocked(queueExportSearchItemsToCSV).mock.calls.at(-1)?.at(0)?.jsonQuery ?? '{}');
            expect(query).toHaveProperty('filters', {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: monthGroupedExpenseQueryJSON.filters,
                    right: getOutsideDateRangeNode('2026-08-01', '2026-08-31'),
                },
                right: getOutsideDateRangeNode('2026-10-01', '2026-10-31'),
            });
        });

        it('builds no template export query for a selected month, so the template export cannot widen to every month', () => {
            // Given September ticked on a search grouped by month, with its row in the snapshot so a date range can be built for it
            mockMonthGroupsInSnapshot();
            const selectedTransactions = {[SEPTEMBER_GROUP_KEY]: makeSelectedTransaction()};

            // When the template export query is built, bypassing the menu check that hides templates for time-based groupings
            const templateQuery = getTemplateGroupExportQuery(monthGroupedExpenseQueryJSON, selectedTransactions, mockCurrentSearchResults?.data);

            // Then there is no query, so the export shows the download error, because the template export rebuilds the query
            // from its text and would drop September's date scope
            expect(templateQuery).toBeUndefined();
        });
    });

    describe('Template export on a violation grouping', () => {
        beforeEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockImplementation(jest.requireActual<typeof SearchUIUtilsModule>('@libs/SearchUIUtils').getSelectedGroupFilterEntry);
        });

        afterEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockReset();
        });

        it('scopes the selected violation groups with one violation filter on the ungrouped query', () => {
            // Given two violation groups ticked on a search grouped by violation. One expense can be in both, so the
            // export has to ask for the union rather than add up the groups
            const queryJSON = buildSearchQueryJSON(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);
            if (!queryJSON) {
                throw new Error('Failed to parse violation grouped search query');
            }
            const missingCategoryKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.MISSING_CATEGORY}`;
            const overLimitKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.OVER_LIMIT}`;
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [missingCategoryKey]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 1, currency: 'USD', total: 100},
                [overLimitKey]: {violation: CONST.VIOLATIONS.OVER_LIMIT, count: 1, currency: 'USD', total: 100},
            });
            const selectedTransactions = {[missingCategoryKey]: makeSelectedTransaction(), [overLimitKey]: makeSelectedTransaction()};

            // When the template export query is built
            const templateQuery = getTemplateGroupExportQuery(queryJSON, selectedTransactions, searchResults.data);

            // Then the export is ungrouped and filtered to both violations, so the server returns each expense once
            expect(templateQuery?.groupBy).toBeUndefined();
            expect(templateQuery?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                filters: [
                    {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.MISSING_CATEGORY},
                    {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.OVER_LIMIT},
                ],
            });
        });

        it('keeps a violation exclusion from the parent query', () => {
            // Given a violation grouping that hides Missing category, with the Over limit group ticked. An expense can
            // have both violations, so the exclusion still matters inside the Over limit group
            const queryJSON = buildSearchQueryJSON(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} -violation:${CONST.VIOLATIONS.MISSING_CATEGORY}`);
            if (!queryJSON) {
                throw new Error('Failed to parse violation grouped search query');
            }
            const overLimitKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.OVER_LIMIT}`;
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [overLimitKey]: {violation: CONST.VIOLATIONS.OVER_LIMIT, count: 1, currency: 'USD', total: 100},
            });

            // When the template export query is built
            const templateQuery = getTemplateGroupExportQuery(queryJSON, {[overLimitKey]: makeSelectedTransaction()}, searchResults.data);

            // Then the export asks for Over limit and still leaves out expenses with Missing category
            expect(templateQuery?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: CONST.VIOLATIONS.MISSING_CATEGORY}],
            });
            expect(templateQuery?.flatFilters).toContainEqual({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.OVER_LIMIT}],
            });
        });
    });

    describe('Current view on a violation grouping', () => {
        const MISSING_CATEGORY_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.MISSING_CATEGORY}`;

        beforeEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockImplementation(jest.requireActual<typeof SearchUIUtilsModule>('@libs/SearchUIUtils').getSelectedGroupFilterEntry);
        });

        afterEach(() => {
            jest.mocked(getSelectedGroupFilterEntry).mockReset();
        });

        async function runCurrentViewExport(inputQuery: string) {
            const queryJSON = buildSearchQueryJSON(inputQuery);
            if (!queryJSON) {
                throw new Error('Failed to parse violation grouped search query');
            }
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [MISSING_CATEGORY_GROUP_KEY]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 1, currency: 'USD', total: 100},
            });
            mockCurrentSearchResults = searchResults;
            mockSelectedTransactions = {[MISSING_CATEGORY_GROUP_KEY]: makeSelectedTransaction(), tx2: makeSelectedTransaction()};
            const {result} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            return getLastCSVExportParameters();
        }

        it("sends the search's violation names alongside the selected group's filter", async () => {
            // Given the Missing category group and an expense from another group ticked on a search limited to two violations

            // When the user exports the current view
            const {searchViolationNameList, transactionIDList, query} = await runCurrentViewExport(
                `type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION} violation:${CONST.VIOLATIONS.OVER_LIMIT},${CONST.VIOLATIONS.MISSING_CATEGORY}`,
            );

            // Then the query only names the selected group, so the search's two violations are sent on their own and the
            // expense ticked on its own is exported only under the violations the search shows
            expect(transactionIDList).toEqual(['tx2']);
            expect(query).toMatchObject({
                flatFilters: expect.arrayContaining([
                    {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.VIOLATIONS.MISSING_CATEGORY}]},
                ]),
            });
            expect(searchViolationNameList).toEqual([CONST.VIOLATIONS.OVER_LIMIT, CONST.VIOLATIONS.MISSING_CATEGORY]);
        });

        it('leaves out by ID the expenses unchecked out of a group checked while collapsed', async () => {
            // Given Missing category checked while collapsed, with X then unchecked out of it under another group
            const queryJSON = buildSearchQueryJSON(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);
            if (!queryJSON) {
                throw new Error('Failed to parse violation grouped search query');
            }
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {
                [MISSING_CATEGORY_GROUP_KEY]: {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 3, currency: 'USD', total: 300},
            });
            mockCurrentSearchResults = searchResults;
            const uncheckedTransaction = {...createRandomTransaction(1), transactionID: 'X'};
            mockSelectedTransactions = {
                [MISSING_CATEGORY_GROUP_KEY]: makeSelectedTransaction({uncheckedRows: {X: makeSelectedTransaction({transaction: uncheckedTransaction})}}),
            };
            const {result} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // When the user exports the current view
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();
            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            // Then the group's filter is sent with X left out, since the filter still matches X
            expect(getLastCSVExportParameters()).toEqual(expect.objectContaining({isGroupExport: true, excludedTransactionIDList: ['X']}));
        });

        it('sends no violation names when the search has no violation filter', async () => {
            // Given the Missing category group and an expense from another group ticked on a search with every violation

            // When the user exports the current view
            const {searchViolationNameList} = await runCurrentViewExport(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);

            // Then no names are sent, so the expense ticked on its own is exported under every violation it has, as Search shows it
            expect(searchViolationNameList).toEqual([]);
        });
    });

    describe('Reconciliation - All Expenses on a card group selection', () => {
        const CARD_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}1234`;

        // jest.clearAllMocks() only clears recorded calls, so the template list each test installs has to be undone by hand.
        const defaultExportTemplates = mockGetExportTemplates.getMockImplementation();

        afterEach(() => {
            mockGetExportTemplates.mockImplementation(defaultExportTemplates);
        });

        /** Offer the Reconciliation template alongside the other templates. */
        function mockTemplatesIncludingReconciliation() {
            mockGetExportTemplates.mockReturnValue({
                customTemplates: [{name: 'Custom template', templateName: 'customTemplate', type: 'in-app', policyID: undefined, description: ''}],
                defaultTemplates: [
                    {name: 'export.expenseLevelExport', templateName: CONST.REPORT.EXPORT_OPTIONS.EXPENSE_LEVEL_EXPORT, type: 'integrations', policyID: undefined, description: ''},
                    {
                        name: 'export.reconciliationAllExpenses',
                        templateName: CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES,
                        type: 'integrations',
                        policyID: undefined,
                        description: '',
                    },
                ],
            });
        }

        /**
         * A selection made by ticking a populated card group's checkbox. `SearchWriteActionsProvider` stores the
         * group's loaded children stamped with `groupKey`/`isSelectedViaGroup` and does NOT store the group key
         * itself. It only stores that when the group had no children loaded (see `selectEmptyCardGroup`).
         */
        function selectCardGroup() {
            mockSelectedTransactions = {
                tx1: makeSelectedTransaction({groupKey: CARD_GROUP_KEY, isSelectedViaGroup: true}),
            };
        }

        /** Ticking a card group row whose children were never loaded: the group key is stored on its own. */
        function selectEmptyCardGroup() {
            mockSelectedTransactions = {
                [CARD_GROUP_KEY]: makeSelectedTransaction(),
            };
        }

        it('offers every template, including Reconciliation, for a card group selection', async () => {
            // Given a user who qualifies for the Reconciliation template, offered alongside the other templates
            mockTemplatesIncludingReconciliation();

            // Given a ticked card group row, because selecting the card group rather than the individual expenses is how an admin reconciles a statement
            selectCardGroup();

            // When the export menu is built for a search grouped by card
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then every template is offered, because the selected card groups become a `cardID:` filter on an ungrouped query that any template can export
            await waitFor(() => {
                expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual([
                    'export.currentView',
                    'export.currentViewGroupsOnly',
                    'Custom template',
                    'export.expenseLevelExport',
                    'export.reconciliationAllExpenses',
                ]);
            });
        });

        it('offers the Reconciliation template for a card group whose children were never loaded', async () => {
            // Given a user who qualifies for the Reconciliation template
            mockTemplatesIncludingReconciliation();

            // Given a card group ticked before any of its children were loaded, so the selection holds the group key on its own instead of stamped children
            selectEmptyCardGroup();

            // When the export menu is built for a search grouped by card
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then the templates are offered just the same, because both shapes a card group selection can take have to be treated alike or the options would come and go with how far the list happened to be scrolled
            await waitFor(() => {
                expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual([
                    'export.currentView',
                    'export.currentViewGroupsOnly',
                    'Custom template',
                    'export.expenseLevelExport',
                    'export.reconciliationAllExpenses',
                ]);
            });
        });

        it('hides the Reconciliation template for a card group selection when the user is not a card-enabled admin', async () => {
            // Given a user who does not qualify for the template, so getExportTemplates leaves it out entirely

            // Given a ticked card group row
            selectCardGroup();

            // When the export menu is built for a search grouped by card
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Reconciliation is not offered, because a card group selection only shows the templates the user was already entitled to and must never hand out one they were not
            await waitFor(() => {
                expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual([
                    'export.currentView',
                    'export.currentViewGroupsOnly',
                    'Custom template',
                    'export.expenseLevelExport',
                    'export.reportLevelExport',
                ]);
            });
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).not.toContain('export.reconciliationAllExpenses');
        });

        // Regression test for detecting the group export from the child metadata: with only `isSelectedViaGroup`
        // children selected, looking for the group prefix alone misses the group and exports the loaded IDs instead
        // of the `cardID:` filter, so a group with paginated children would export incompletely.
        it('scopes the Reconciliation export to the selected card groups instead of a transaction ID list', async () => {
            // Given a user who qualifies for the Reconciliation template
            mockTemplatesIncludingReconciliation();

            // Given a ticked card group
            selectCardGroup();

            // Given one expense ticked on its own alongside it, because that expense belongs to another card and so is not covered by the group's filter
            mockSelectedTransactions.tx2 = makeSelectedTransaction();
            const searchResults = makeSearchResults([]);

            // Given the card group row as it arrives in the search snapshot, which the group's filter entry is derived from
            Object.assign(searchResults.data, {[CARD_GROUP_KEY]: {cardID: 1234}});
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, value: 1234});

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            // When the user runs the Reconciliation export on that selection
            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];

            // Then the chosen template is the one that runs
            expect(parameters?.templateName).toBe(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);

            // Then the card groups travel as a `cardID:` filter on the query rather than as IDs, so the export covers
            // every expense on the card and not only the rows that happened to be loaded, while the expense ticked on
            // its own is still sent as an ID so it is not dropped, matching what "Current view" does.
            expect(parameters?.reportIDList).toEqual([]);
            expect(parameters?.transactionIDList).toEqual(['tx2']);
            expect(parameters?.jsonQuery).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID);
        });

        // Regression test for https://github.com/Expensify/App/issues/102103: the template export has no isGroupExport
        // flag, so a query that still carried groupBy exported one row per selected card instead of the card's expenses.
        it('sends the Reconciliation export an ungrouped query scoped to the selected card groups', async () => {
            // Given a user who qualifies for the Reconciliation template
            mockTemplatesIncludingReconciliation();

            // Given a ticked card group on the Reconciliation search, because searchKey changes which expenses the backend matches
            selectCardGroup();
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {[CARD_GROUP_KEY]: {cardID: 1234}});
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, value: 1234});

            // Given a limit on the grouped search, because it caps the number of card groups and would cap the exported expenses once groupBy is gone
            const limitedCardGroupedQueryJSON: SearchQueryJSON = {...cardGroupedExpenseQueryJSON, inputQuery: `${cardGroupedExpenseQueryJSON.inputQuery} limit:1`, limit: 1};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: limitedCardGroupedQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            // When the user runs the Reconciliation export on that selection
            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];
            const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

            // Then the query lists the card's expenses rather than the card group, and no group limit caps them
            expect(query).not.toHaveProperty('groupBy');
            expect(query).not.toHaveProperty('limit');

            // Then the export is still scoped to the selected card
            expect(JSON.stringify(query)).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID);

            // Then searchKey is sent, so the exported set matches the viewed set
            expect(query).toHaveProperty('searchKey', CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        // Regression test for the select-all path: it sends the search's own query instead of the selected groups, so it
        // has to drop groupBy the same way or the export lists one row per card again, as in https://github.com/Expensify/App/issues/102103.
        it('sends the Reconciliation export an ungrouped query when all matching items are selected', async () => {
            // Given a user who qualifies for the Reconciliation template
            mockTemplatesIncludingReconciliation();

            // Given every matching item selected on the Reconciliation search, because searchKey changes which expenses the backend matches
            selectCardGroup();
            mockAreAllMatchingItemsSelected = true;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;

            // Given a limit on the grouped search, because it caps the number of card groups and would cap the exported expenses once groupBy is gone
            const limitedCardGroupedQueryJSON: SearchQueryJSON = {...cardGroupedExpenseQueryJSON, inputQuery: `${cardGroupedExpenseQueryJSON.inputQuery} limit:1`, limit: 1};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: limitedCardGroupedQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            // When the user runs the Reconciliation export on that selection
            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];
            const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

            // Then the query lists every matching expense rather than one row per card, and no group limit caps them
            expect(query).not.toHaveProperty('groupBy');
            expect(query).not.toHaveProperty('limit');

            // Then searchKey is sent, so the exported set matches the viewed set
            expect(query).toHaveProperty('searchKey', CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // Then the whole search is exported through the query, not through IDs
            expect(parameters?.reportIDList).toEqual([]);
            expect(parameters?.transactionIDList).toEqual([]);
        });

        it('shows the download error instead of exporting the whole search when the card group cannot be scoped', async () => {
            // Given a user who qualifies for the Reconciliation template
            mockTemplatesIncludingReconciliation();

            // Given a ticked card group whose row is missing from the snapshot, so no cardID filter can be built for it
            selectCardGroup();
            mockCurrentSearchResults = makeSearchResults([]);

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            // When the user runs the Reconciliation export on that selection
            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            // Then nothing is exported, because dropping groupBy without a cardID filter would export every card in the search
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
            });
            expect(queueExportSearchWithTemplate).not.toHaveBeenCalled();
        });

        // The template export and Current view both scope a group selection through `getGroupExportScope`. Pinning
        // Current view to the same expectation is what stops the two paths drifting apart again: the gate that shows
        // the Reconciliation option and the gate that scopes it have to agree, or a card group exports incompletely.
        it('scopes the Current view export of a card group the same way as the Reconciliation template', async () => {
            // Given the same selection the Reconciliation export was checked against, so the two paths are compared on identical input
            mockTemplatesIncludingReconciliation();
            selectCardGroup();

            // Given one expense ticked on its own alongside the group, because that expense belongs to another card and so is not covered by the group's filter
            mockSelectedTransactions.tx2 = makeSelectedTransaction();
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {[CARD_GROUP_KEY]: {cardID: 1234}});
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, value: 1234});

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // When the user runs the Current view export instead of the template
            getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            const {isGroupExport, reportIDList, transactionIDList, query} = getLastCSVExportParameters();

            // Then it covers exactly the same rows, because an admin who exports the same selection twice must get the
            // same scope back, and the two paths drifting apart is what made a card group export incompletely.
            expect(isGroupExport).toBe(true);
            expect(reportIDList).toEqual([]);
            expect(transactionIDList).toEqual(['tx2']);

            // Then the selected card groups reach the backend as a `cardID:` filter on the query rather than as IDs
            expect(JSON.stringify(query)).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID);
        });

        // Without the flag the backend drops reported rows whose policy record is missing, so a card group exports incompletely.
        it('attaches isCardGroupedExport:true to the Reconciliation query for a scoped card-group export', async () => {
            // Given a ticked card group whose row is in the snapshot so a cardID filter can be built for it.
            mockTemplatesIncludingReconciliation();
            selectCardGroup();
            const searchResults = makeSearchResults([]);
            Object.assign(searchResults.data, {[CARD_GROUP_KEY]: {cardID: 1234}});
            mockCurrentSearchResults = searchResults;
            jest.mocked(getSelectedGroupFilterEntry).mockReturnValue({kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, value: 1234});

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            // When the Reconciliation export runs on that selection.
            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];
            const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

            // Then the flag is attached and the query stays ungrouped and card-scoped.
            expect(query).toHaveProperty('isCardGroupedExport', true);
            expect(query).not.toHaveProperty('groupBy');
            expect(JSON.stringify(query)).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID);
        });

        // Select-all on a card-grouped search must carry the flag too, otherwise the whole-search export loses the same rows.
        it('attaches isCardGroupedExport:true to the Reconciliation query for a select-all export on a card-grouped search', async () => {
            // Given every matching item selected on the Reconciliation search.
            mockTemplatesIncludingReconciliation();
            selectCardGroup();
            mockAreAllMatchingItemsSelected = true;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];
            const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

            // Then the flag is attached and groupBy has been removed.
            expect(query).toHaveProperty('isCardGroupedExport', true);
            expect(query).not.toHaveProperty('groupBy');
        });

        // The flag is specific to card-group eligibility and must not leak to other groupings.
        it('does not attach isCardGroupedExport for a non-card grouped export (e.g. groupBy:category)', async () => {
            // Given select-all on a category-grouped search.
            mockTemplatesIncludingReconciliation();
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};
            mockAreAllMatchingItemsSelected = true;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')).toBeDefined();
            });

            getExportOptionByText(result.current.headerButtonsOptions, 'export.reconciliationAllExpenses')?.onSelected?.();

            await waitFor(() => {
                expect(queueExportSearchWithTemplate).toHaveBeenCalled();
            });

            const [parameters] = jest.mocked(queueExportSearchWithTemplate).mock.calls.at(-1) ?? [];
            const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');

            // Then the flag is absent.
            expect(query).not.toHaveProperty('isCardGroupedExport');
            expect(query).not.toHaveProperty('groupBy');
        });
    });

    it('offers both current-view CSV options on a grouped search', async () => {
        // Given a selected expense in a grouped search.
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        // When the groups-only option is selected.
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')?.onSelected?.();

        // Then it exports group summaries using the current-view metadata.
        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });
        expect(getLastCSVExportParameters()).toEqual(expect.objectContaining({isGroupsOnly: true, isBasicExport: false, exportName: 'export.currentViewGroupsOnly'}));
        expect(getExportOptionTexts(result.current.headerButtonsOptions)).not.toContain('export.basicExport');

        // When the existing current-view option is selected.
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        // Then the full export remains the default.
        expect(getLastCSVExportParameters().isGroupsOnly).toBe(false);
    });

    it('does not offer a groups-only export on an ungrouped search', async () => {
        // Given a selected expense in an ungrouped search.
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: ungroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the export menu becomes available.
        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        // Then only grouped searches offer the summary-only mode.
        expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')).toBeUndefined();
    });

    it('queues a groups-only export for all matching items', async () => {
        // Given all matching expenses selected in a grouped search.
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')).toBeDefined();
        });

        // When the groups-only option is selected.
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')?.onSelected?.();

        // Then the queued export retains the summary-only flag and grouping.
        await waitFor(() => {
            expect(queueExportSearchItemsToCSV).toHaveBeenCalledWith(expect.objectContaining({isGroupsOnly: true, isBasicExport: false}));
        });
        const parameters = jest.mocked(queueExportSearchItemsToCSV).mock.calls.at(-1)?.at(0);
        expect(JSON.parse(parameters?.jsonQuery ?? '{}')).toHaveProperty('groupBy', CONST.SEARCH.GROUP_BY.CATEGORY);
    });

    it('sends feed label translations when only card groups show Feed', async () => {
        // Given a card group selection with Feed visible only on the group rows.
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED, CONST.SEARCH.TABLE_COLUMNS.MERCHANT]});
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: cardGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')).toBeDefined();
        });

        // When the user exports just the group summaries.
        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentViewGroupsOnly')?.onSelected?.();

        // Then Auth gets the label format even without an expense Feed column.
        await waitFor(() => {
            expect(queueExportSearchItemsToCSV).toHaveBeenCalledWith(expect.objectContaining({isGroupsOnly: true}));
        });
        const parameters = jest.mocked(queueExportSearchItemsToCSV).mock.calls.at(-1)?.at(0);
        const query: unknown = JSON.parse(parameters?.jsonQuery ?? '{}');
        expect(query).toHaveProperty('groupColumns', expect.arrayContaining([CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED]));
        expect(query).not.toHaveProperty('columns', expect.arrayContaining([CONST.SEARCH.TABLE_COLUMNS.FEED]));
        expect(query).toHaveProperty('feedLabelTranslations.default', 'Cards: {feedName}');
    });

    it('keeps the Export entry as a submenu for grouped exports alongside other actions', async () => {
        // Given deleted expenses in a grouped search, where Undelete sits alongside Export.
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: CONST.REPORT.TRASH_REPORT_ID}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionTexts(result.current.headerButtonsOptions)).toEqual(['export.currentView', 'export.currentViewGroupsOnly']);
        });

        const exportOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT);
        expect(exportOption?.subMenuItems).toHaveLength(2);
        expect(exportOption?.text).toBe('common.export');
        // The Export row itself labels the submenu here, so the dropdown must not also carry an "Export" header.
        expect(result.current.bulkActionsMenuHeaderText).toBeUndefined();
    });

    it('opens directly onto grouped export options when Export is the only bulk action', async () => {
        // Export is the only bulk action offered under select all, so the dropdown has no main menu to go back to.
        // The export options are surfaced directly instead of behind an "Export" row whose submenu would render a
        // back arrow leading nowhere, with "Export" kept as a plain dropdown header so the options still have context.
        // This only applies to the dropdown: the bar renders each action as its own button, so `headerButtonsOptions`
        // keeps the nested shape regardless.
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: CONST.REPORT.TRASH_REPORT_ID}),
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.dropdownButtonsOptions.map((option) => option.text)).toEqual(['export.currentView', 'export.currentViewGroupsOnly']);
        });

        const soleOption = result.current.dropdownButtonsOptions.at(0);
        expect(soleOption?.value).toBe(CONST.SEARCH.BULK_ACTION_TYPES.EXPORT);
        expect(soleOption?.subMenuItems).toBeUndefined();
        expect(soleOption?.backButtonText).toBeUndefined();
        expect(result.current.bulkActionsMenuHeaderText).toBe('common.export');
    });

    it('opens directly onto every export option when Export is the only bulk action', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.dropdownButtonsOptions.length).toBeGreaterThan(1);
        });

        // Every entry is an export option itself — there is no "Export" row wrapping them and so no back arrow.
        expect(result.current.dropdownButtonsOptions.every((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBe(true);
        expect(result.current.dropdownButtonsOptions.some((option) => option.text === 'common.export')).toBe(false);
        expect(result.current.dropdownButtonsOptions.some((option) => !!option.subMenuItems)).toBe(false);
        // "Export" moves to the dropdown header instead, so the options are still labeled without a back caret.
        expect(result.current.bulkActionsMenuHeaderText).toBe('common.export');
    });

    it('exports the current view of a grouped search with the default expense columns', async () => {
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        const expectedColumns: string[] = [CONST.SEARCH.TABLE_COLUMNS.TYPE, ...Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE)];
        const expectedGroupColumns: string[] = CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CATEGORY;
        const {isBasicExport, query, columnLabels} = getLastCSVExportParameters();
        expect(isBasicExport).toBe(false);
        expect(expectedColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.FROM);
        expect(query).toEqual(expect.objectContaining({columns: expectedColumns, groupColumns: expectedGroupColumns}));

        // translate and the column translation key are both mocked as the identity here, so every column
        // carries a label of its own name - what matters is that a label is sent for each one. The amount and the
        // group total are exported as plain numbers, so the currency columns that follow them get labels too.
        expect(columnLabels).toEqual({
            ...Object.fromEntries([...expectedColumns, ...expectedGroupColumns].map((column) => [column, column])),
            [CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.CURRENCY]: 'common.currency',
            [CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.GROUP_CURRENCY]: 'common.groupCurrency',
        });
    });

    it('exports Violations on a grouped search that filters by submitted-violation even without saved columns', async () => {
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedSubmittedViolationQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        const expectedColumns: string[] = [CONST.SEARCH.TABLE_COLUMNS.TYPE, ...Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE)];
        const violationsIndex = expectedColumns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
        expectedColumns.splice(violationsIndex, 0, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);

        const expectedGroupColumns: string[] = CONST.SEARCH.GROUP_DEFAULT_COLUMNS.FROM.filter((column) => column !== CONST.SEARCH.TABLE_COLUMNS.AVATAR);
        const {isBasicExport, query, columnLabels} = getLastCSVExportParameters();
        expect(isBasicExport).toBe(false);
        expect(query).toEqual(expect.objectContaining({columns: expectedColumns, groupColumns: expectedGroupColumns}));
        expect(columnLabels).toEqual({
            ...Object.fromEntries([...expectedColumns, ...expectedGroupColumns].map((column) => [column, column])),
            [CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.CURRENCY]: 'common.currency',
            [CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.GROUP_CURRENCY]: 'common.groupCurrency',
        });
    });

    it('exports Violations on a grouped submitted-violation search even when saved columns omit it', async () => {
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {
            columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, CONST.SEARCH.TABLE_COLUMNS.TAG, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.FROM],
        });
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedSubmittedViolationQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        const {isBasicExport, query} = getLastCSVExportParameters();
        expect(isBasicExport).toBe(false);
        expect(query).toEqual(
            expect.objectContaining({
                columns: [
                    CONST.SEARCH.TABLE_COLUMNS.TYPE,
                    CONST.SEARCH.TABLE_COLUMNS.TAG,
                    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                    CONST.SEARCH.TABLE_COLUMNS.FROM,
                    CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
                ],
            }),
        );
    });

    it('exports the group columns configured in the view, leaving out the ones it hides', async () => {
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {
            columns: [CONST.SEARCH.TABLE_COLUMNS.AVATAR, CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.MERCHANT],
        });
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // The group total is left out of the view, so it is left out of the export too, and the avatar is an icon
        // with no CSV value.
        const {query} = getLastCSVExportParameters();
        expect(query).toEqual(
            expect.objectContaining({
                groupColumns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES],
            }),
        );
    });

    it('exports the column the search is grouped by even when the saved columns were configured elsewhere', async () => {
        // Given saved columns from another grouped view: both belong to the category view too, but neither is its category column
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {
            columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
        });
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        // When the category-grouped view is exported
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // Then the category column leads the group row, the same way the view prepends it
        const {query} = getLastCSVExportParameters();
        expect(query).toEqual(
            expect.objectContaining({
                groupColumns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
            }),
        );
    });

    it('leaves the conversion amounts out of a Bank reconciliation export when no settlement converted currencies', async () => {
        // Given a Bank reconciliation search whose only settlement holds no converted amounts, so the view hides those columns
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockCurrentSearchResults = makeWithdrawalGroupSearchResults();

        // When the grouped view is exported
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedWithdrawalQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // Then the CSV skips them too, instead of shipping two columns that are empty on every row
        const {query} = getLastCSVExportParameters();
        expect(query).toEqual(
            expect.objectContaining({
                groupColumns: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WITHDRAWAL_ID.filter(
                    (column) =>
                        column !== CONST.SEARCH.TABLE_COLUMNS.AVATAR &&
                        column !== CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED &&
                        column !== CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                ),
            }),
        );
    });

    it('exports the conversion amount a Bank reconciliation settlement reports', async () => {
        // Given a settlement that converted currencies when the company was debited
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockCurrentSearchResults = makeWithdrawalGroupSearchResults({debitedAmount: 9000, debitedCurrency: 'EUR'});

        // When the grouped view is exported
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedWithdrawalQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // Then the debited column comes along, and only the column no settlement reports is left out
        const {query} = getLastCSVExportParameters();
        expect(query).toEqual(
            expect.objectContaining({
                groupColumns: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WITHDRAWAL_ID.filter(
                    (column) => column !== CONST.SEARCH.TABLE_COLUMNS.AVATAR && column !== CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                ),
            }),
        );
    });

    it('leaves out a conversion amount column that the view only keeps to hold the sort', async () => {
        // Given a Bank reconciliation search sorted by Amount debited, where no settlement converted currencies:
        // the view keeps that column so the sort can still be changed, even though every cell in it is empty
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockCurrentSearchResults = makeWithdrawalGroupSearchResults();

        // When the grouped view is exported
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: {...groupedWithdrawalQueryJSON, sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED}}), {
            wrapper: OnyxListItemProvider,
        });

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // Then the CSV leaves it out, because a spreadsheet has no sort to keep
        const {query} = getLastCSVExportParameters();
        expect(query).toEqual(
            expect.objectContaining({
                groupColumns: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WITHDRAWAL_ID.filter(
                    (column) =>
                        column !== CONST.SEARCH.TABLE_COLUMNS.AVATAR &&
                        column !== CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED &&
                        column !== CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                ),
            }),
        );
    });

    it('sends no group columns for an ungrouped export, and no columns a CSV cannot show', async () => {
        // Given an ungrouped search, which has no group rows at all
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        // When it is exported
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: ungroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        // Then the payload carries no group columns, and the avatar the view shows is left out as it has no CSV value
        const {query} = getLastCSVExportParameters();
        expect(query).not.toHaveProperty('groupColumns');
        expect(query).toEqual(
            expect.objectContaining({
                columns: [
                    CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
                    CONST.SEARCH.TABLE_COLUMNS.TYPE,
                    CONST.SEARCH.TABLE_COLUMNS.DATE,
                    CONST.SEARCH.TABLE_COLUMNS.STATUS,
                    CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
                ],
            }),
        );
    });

    it('exports the current view of a grouped search with the configured expense columns in order', async () => {
        await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {
            columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, CONST.SEARCH.TABLE_COLUMNS.TAG, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.FROM],
        });
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
        });

        getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')?.onSelected?.();

        await waitFor(() => {
            expect(exportSearchItemsToCSV).toHaveBeenCalled();
        });

        const {isBasicExport, query} = getLastCSVExportParameters();
        expect(isBasicExport).toBe(false);
        expect(query).toEqual(
            expect.objectContaining({
                columns: [CONST.SEARCH.TABLE_COLUMNS.TYPE, CONST.SEARCH.TABLE_COLUMNS.TAG, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.FROM],
            }),
        );
    });
    describe('Canadian Multiple Tax Export eligibility', () => {
        const SECOND_POLICY_ID = 'policy2';
        const SECOND_REPORT_ID = 'report2';

        /** The includeMultipleTaxExport argument getExportTemplates was last called with */
        function getIncludeMultipleTaxExportArgument() {
            return mockGetExportTemplates.mock.calls.at(-1)?.at(7);
        }

        beforeEach(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {outputCurrency: CONST.CURRENCY.CAD});
        });

        it('offers the template when every selected workspace outputs in CAD, even across several workspaces', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {id: SECOND_POLICY_ID, outputCurrency: CONST.CURRENCY.CAD});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport(), makeSelectedReport({reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID})];
            mockSelectedTransactions = {
                tx1: makeSelectedTransaction(),
                tx2: makeSelectedTransaction({reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID}),
            };

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getIncludeMultipleTaxExportArgument()).toBe(true);
            });
        });

        it('hides the template when a transaction from a non-CAD workspace is selected alongside a CAD report', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {id: SECOND_POLICY_ID, outputCurrency: CONST.CURRENCY.USD});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            // Only the CAD report is fully selected, but an extra transaction from a USD workspace is part of the same export request
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {
                tx1: makeSelectedTransaction(),
                tx2: makeSelectedTransaction({reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID}),
            };

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeMultipleTaxExportArgument()).toBe(false);
        });

        it('hides the template when a self DM expense is selected alongside a CAD workspace expense', async () => {
            const expenseQueryJSON: SearchQueryJSON = {
                ...expenseReportQueryJSON,
                inputQuery: 'type:expense status:all',
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            };

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [];
            mockSelectedTransactions = {
                // A self DM expense sits outside any workspace, so its selection entry carries no policyID
                selfDMTx: makeSelectedTransaction({reportID: SECOND_REPORT_ID, policyID: undefined, currency: 'USD'}),
                workspaceTx: makeSelectedTransaction(),
            };

            renderHook(() => useSearchBulkActions({queryJSON: expenseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeMultipleTaxExportArgument()).toBe(false);
        });

        /** A query scoped to the given workspaces, as "Select all matching" would export it. */
        function policyScopedQueryJSON(policyIDs: string[]): SearchQueryJSON {
            return {
                ...expenseReportQueryJSON,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: policyIDs.map((policyID) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: policyID})),
                    },
                ],
            } as SearchQueryJSON;
        }

        it('offers the template under select all when the query is scoped to CAD workspaces only', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {id: SECOND_POLICY_ID, outputCurrency: CONST.CURRENCY.CAD});
            mockAreAllMatchingItemsSelected = true;

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: policyScopedQueryJSON([POLICY_ID, SECOND_POLICY_ID])}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getIncludeMultipleTaxExportArgument()).toBe(true);
            });
        });

        it('hides the template under select all when a workspace in the query scope is not CAD', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {id: SECOND_POLICY_ID, outputCurrency: CONST.CURRENCY.USD});
            mockAreAllMatchingItemsSelected = true;

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            // The loaded rows are all CAD, but the query also matches a USD workspace that hasn't been loaded yet
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: policyScopedQueryJSON([POLICY_ID, SECOND_POLICY_ID])}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeMultipleTaxExportArgument()).toBe(false);
        });

        it('hides the template under select all when the query is not scoped to any workspace', async () => {
            mockAreAllMatchingItemsSelected = true;

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            // Every loaded row is CAD, but an unscoped query can still match a non-CAD workspace further down the results
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeMultipleTaxExportArgument()).toBe(false);
        });
    });

    describe('Reconciliation - All Expenses eligibility', () => {
        /** The includeReconciliationAllExpenses argument getExportTemplates was last called with */
        function getIncludeReconciliationAllExpensesArgument() {
            return mockGetExportTemplates.mock.calls.at(-1)?.at(8);
        }

        it('offers the template when the user is a workspace admin of the selected workspace and it has company cards enabled', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: true});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getIncludeReconciliationAllExpensesArgument()).toBe(true);
            });
        });

        it('offers the template when the user is a card admin of the selected workspace and it has the Expensify Card enabled', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.CARD_ADMIN, areExpensifyCardsEnabled: true});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getIncludeReconciliationAllExpensesArgument()).toBe(true);
            });
        });

        it('hides the template when the user is a member, not admin, of every workspace', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.USER, areCompanyCardsEnabled: true});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeReconciliationAllExpensesArgument()).toBe(false);
        });

        it('hides the template when the admin workspaces have no card product enabled', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: false, areExpensifyCardsEnabled: false});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport()];
            mockSelectedTransactions = {tx1: makeSelectedTransaction()};

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(mockGetExportTemplates).toHaveBeenCalled();
            });
            expect(getIncludeReconciliationAllExpensesArgument()).toBe(false);
        });

        it('offers the template when the user is a card-enabled workspace admin of any workspace, even if the selected rows belong to a workspace they are only a member of', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID_2}`, {id: POLICY_ID_2, role: CONST.POLICY.ROLE.USER, areCompanyCardsEnabled: true});

            mockCurrentSearchResults = makeSearchResults([makeSnapshotReport()]);
            mockSelectedReports = [makeSelectedReport({reportID: REPORT_ID_2, policyID: POLICY_ID_2})];
            mockSelectedTransactions = {
                tx2: makeSelectedTransaction({reportID: REPORT_ID_2, policyID: POLICY_ID_2}),
            };

            renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getIncludeReconciliationAllExpensesArgument()).toBe(true);
            });
        });
    });

    describe('Expensify Card Settlements CSV export', () => {
        const SETTLEMENT_GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}1`;

        // A Bank reconciliation search narrowed to Expensify Card withdrawals, the only surface that offers the settlement CSV.
        const expensifyCardSettlementsQueryJSON: SearchQueryJSON = {
            ...groupedWithdrawalQueryJSON,
            inputQuery: `type:expense withdrawal-type:expensify-card groupBy:${CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}`,
            flatFilters: [
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
                    filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD}],
                },
            ],
        };

        /** A settlement grouped search result the backend marks as exportable, so the whole selection is a single eligible feed. */
        function makeExportableSettlementResults(group: Partial<SearchWithdrawalIDGroup> = {}): SearchResults {
            return makeWithdrawalGroupSearchResults({entryID: 1, fundID: 1, feedCountry: 'US', canExportStatement: true, ...group});
        }

        function getLastSettlementCSVParameters() {
            return jest.mocked(exportSearchItemsToCSV).mock.calls.at(-1)?.[0];
        }

        it('forwards the entry IDs and feed scope for an explicit, eligible selection', async () => {
            // Given a settlement selected directly by its row on a Bank reconciliation search.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            // Then the strict settlement lookup is requested with the explicit entry IDs and whole-settlement scope.
            expect(getLastSettlementCSVParameters()).toEqual(
                expect.objectContaining({
                    exportMode: CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS,
                    entryIDs: [1],
                    feedCountry: 'US',
                    policyID: undefined,
                }),
            );
        });

        it('scopes the settlement export to the workspace when a single policyID filter is applied', async () => {
            // Given the search is filtered to one workspace.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};
            const scopedQueryJSON: SearchQueryJSON = {
                ...expensifyCardSettlementsQueryJSON,
                flatFilters: [
                    ...expensifyCardSettlementsQueryJSON.flatFilters,
                    {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: POLICY_ID}]},
                ],
            };

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: scopedQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            // Then the workspace scope is forwarded so the backend scopes the settlement to it.
            expect(getLastSettlementCSVParameters()).toEqual(expect.objectContaining({entryIDs: [1], feedCountry: 'US', policyID: POLICY_ID}));
        });

        it('exports a cash back only selection with the credit entry ID', async () => {
            // Given only a cash back credit is selected.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults({count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 1});
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            // Then the credit exports even though it has no expense children.
            expect(getLastSettlementCSVParameters()).toEqual(expect.objectContaining({exportMode: CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS, entryIDs: [1]}));
        });

        it('builds the settlement export independently of the visible columns', async () => {
            // Given custom visible columns are configured.
            await Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {columns: [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TAG]});
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });

            // Then no column labels are generated and the settlement entry IDs do not depend on the visible columns.
            const parameters = getLastSettlementCSVParameters();
            expect(parameters?.exportColumnLabels).toBe('{}');
            expect(parameters?.entryIDs).toEqual([1]);
        });

        it('does not offer the settlement CSV under "select all matching"', async () => {
            // Given everything matching is selected, which only loads the visible settlements.
            mockAreAllMatchingItemsSelected = true;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            // When the export menu is built
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // Then the strict whole-settlement export is hidden, since an all-matching selection has no explicit entry IDs.
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeUndefined();
        });

        it('does not offer the settlement CSV when a settlement is only partially selected', async () => {
            // Given one settlement of two line items has a single transaction selected.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults({count: 2});
            mockSelectedTransactions = {[`${SETTLEMENT_GROUP_KEY}_txn0`]: makeSelectedTransaction({groupKey: SETTLEMENT_GROUP_KEY, reportID: undefined})};

            // When the export menu is built
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.currentView')).toBeDefined();
            });

            // Then the whole-settlement export is hidden rather than exporting more than what is selected.
            expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeUndefined();
        });

        it('reads the latest selection when the menu item runs after the selection changed', async () => {
            // Given an eligible settlement selection that builds the menu item.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result, rerender} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            const staleOnSelected = getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected;

            // The selection is cleared before the snapshotted menu item runs.
            mockSelectedTransactions = {};
            rerender({queryJSON: expensifyCardSettlementsQueryJSON});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeUndefined();
            });

            // When the snapshotted menu item runs after the selection was cleared
            staleOnSelected?.();

            // Then nothing is exported, because the handler re-reads the latest (now empty) selection.
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
        });

        it('does not export the settlement CSV when offline', async () => {
            // Given an eligible settlement selection while the user is offline.
            mockIsOffline = true;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            // Then the offline modal opens, nothing is exported, and the selection is kept.
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.youAppearToBeOffline', prompt: 'common.offlinePrompt'}));
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
            expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        });

        it('warns instead of exporting when the selection spans multiple feeds', async () => {
            // Given two selected settlements from different Expensify Card feeds, which cannot share one export.
            const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}2`;
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            const twoFeedResults = makeExportableSettlementResults();
            const secondFeedGroup: SearchWithdrawalIDGroup = {
                entryID: 2,
                accountNumber: '5678',
                bankName: CONST.BANK_NAMES.CHASE,
                debitPosted: '2026-02-01',
                state: 8,
                count: 1,
                total: 200,
                currency: 'USD',
                fundID: 2,
                feedCountry: 'US',
                canExportStatement: true,
            };
            const twoFeedData: SearchResults['data'] = {...twoFeedResults.data, [secondGroupKey]: secondFeedGroup};
            twoFeedResults.data = twoFeedData;
            mockCurrentSearchResults = twoFeedResults;
            mockSelectedTransactions = {
                [SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined}),
                [secondGroupKey]: makeSelectedTransaction({reportID: undefined}),
            };

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            // Then the multi-feed alert opens with the settlement title (not the PDF statement title) and nothing is exported.
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(
                    expect.objectContaining({title: 'export.expensifyCardSettlements', prompt: 'search.expensifyCardStatementPDF.oneFeedAtATime'}),
                );
            });
            expect(exportSearchItemsToCSV).not.toHaveBeenCalled();
            expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        });

        it('clears the selection after a successful settlement CSV export', async () => {
            // Given an eligible settlement selection and a CSV export that succeeds.
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            // Then the export runs and the selection is cleared once it finishes without failing.
            await waitFor(() => {
                expect(exportSearchItemsToCSV).toHaveBeenCalled();
            });
            await waitFor(() => {
                expect(mockClearSelectedTransactions).toHaveBeenCalled();
            });
            expect(mockShowDecisionModal).not.toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle'}));
        });

        it('shows the download error and keeps the selection when the settlement CSV export fails', async () => {
            // Given a settlement CSV export that invokes its failure callback.
            jest.mocked(exportSearchItemsToCSV).mockImplementationOnce((_parameters, onDownloadFailed) => {
                onDownloadFailed();
                return Promise.resolve();
            });
            mockCurrentSearchKey = CONST.SEARCH.SEARCH_KEYS.RECONCILIATION;
            mockCurrentSearchResults = makeExportableSettlementResults();
            mockSelectedTransactions = {[SETTLEMENT_GROUP_KEY]: makeSelectedTransaction({reportID: undefined})};

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expensifyCardSettlementsQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')).toBeDefined();
            });

            // When the settlement CSV export option is selected
            getExportOptionByText(result.current.headerButtonsOptions, 'export.expensifyCardSettlements')?.onSelected?.();

            // Then the download error modal opens and the selection is kept so the user can retry.
            await waitFor(() => {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.downloadFailedTitle', prompt: 'common.downloadFailedDescription'}));
            });
            expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        });
    });
});
