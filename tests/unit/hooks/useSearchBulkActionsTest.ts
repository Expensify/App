import {act, renderHook, waitFor} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import useSearchBulkActions from '@hooks/useSearchBulkActions';

import {unholdRequest} from '@libs/actions/IOU/Hold';
import {approveMoneyRequest} from '@libs/actions/IOU/ReportWorkflow';
import {
    exportSearchItemsToCSV,
    getExportTemplates,
    queueBulkApproveReports,
    queueBulkDeleteExpenses,
    queueBulkDeleteReports,
    queueBulkSubmitReports,
    queueBulkExpenseAction,
    queueExportSearchItemsToCSV,
    queueExportSearchWithTemplate,
    submitMoneyRequestOnSearch,
} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import initSplitExpense from '@libs/actions/SplitExpenses';
import Navigation from '@libs/Navigation/Navigation';
import type * as NetworkState from '@libs/NetworkState';
import {buildOptimisticExportIntegrationAction} from '@libs/ReportUtils';
import type * as SearchUIUtils from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Card, Report, ReportAction, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockQueueExportSearchItemsToCSV = jest.mocked(queueExportSearchItemsToCSV);
const mockQueueExportSearchWithTemplate = jest.mocked(queueExportSearchWithTemplate);
const mockExportSearchItemsToCSV = jest.mocked(exportSearchItemsToCSV);
const mockGetExportTemplates = jest.mocked(getExportTemplates);
const mockUnholdRequest = jest.mocked(unholdRequest);

jest.mock('@libs/actions/Export', () => ({
    clearExportDownload: jest.fn(),
}));

jest.mock('@libs/actions/Search', () => ({
    // The hook and shouldShowDeleteOption resolve report actions through this helper, so the real implementation has to stay available
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportActionsFromSearchSnapshot,
    getReportFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportFromSearchSnapshot,
    getPolicyFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getPolicyFromSearchSnapshot,
    getExportTemplates: jest.fn(() => ({customTemplates: [], defaultTemplates: []})),
    exportSearchItemsToCSV: jest.fn(),
    queueExportSearchItemsToCSV: jest.fn(() => 'mock-export-id'),
    queueExportSearchWithTemplate: jest.fn(() => 'mock-template-export-id'),
    queueBulkApproveReports: jest.fn(),
    queueBulkSubmitReports: jest.fn(),
    queueBulkExpenseAction: jest.fn(),
    queueBulkDeleteExpenses: jest.fn(),
    queueBulkDeleteReports: jest.fn(),
    getSearchApproveOnyxData: jest.fn(() => ({})),
    getSearchPayOnyxData: jest.fn(() => ({})),
    bulkDeleteReports: jest.fn(),
    getLastPolicyBankAccountID: jest.fn(),
    getLastPolicyPaymentMethod: jest.fn(),
    getPayMoneyOnSearchInvoiceParams: jest.fn(),
    getPayOption: jest.fn(() => ({shouldEnableBulkPayOption: false, isFirstTimePayment: false})),
    getReportType: jest.fn(),
    getTotalFormattedAmount: jest.fn(() => ''),
    isCurrencySupportWalletBulkPay: jest.fn(() => false),
    openSearchCardFiltersPage: jest.fn(),
    payMoneyRequestOnSearch: jest.fn(),
    submitMoneyRequestOnSearch: jest.fn(),
    unholdMoneyRequestOnSearch: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    unholdRequest: jest.fn(),
}));

jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({
    approveMoneyRequest: jest.fn(),
}));

jest.mock('@libs/actions/MergeTransaction', () => ({
    setupMergeTransactionDataAndNavigate: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses.ts', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    openReport: jest.fn(),
    deleteAppReport: jest.fn(),
    exportReportToPDF: jest.fn(),
    markAsManuallyExported: jest.fn(),
    moveIOUReportToPolicy: jest.fn(),
    moveIOUReportToPolicyAndInviteSubmitter: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@libs/actions/PaymentMethods', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/PaymentMethods'),
    openPaymentMethods: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => '/test'),
    navigationRef: {getCurrentRoute: jest.fn(() => undefined)},
}));

const mockTranslate = jest.fn((key: string) => key);
const mockLocaleCompare = jest.fn((a: string, b: string) => a && b);
const mockFormatPhoneNumber = jest.fn((phone: string) => phone);

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: mockTranslate,
        localeCompare: mockLocaleCompare,
        formatPhoneNumber: mockFormatPhoneNumber,
    }),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({colorMuted: {}, fontWeightNormal: {}, textWrap: {}}),
}));

jest.mock('@hooks/useTheme', () => ({
    __esModule: true,
    default: () => ({icon: ''}),
}));

let mockAreStrictPolicyRulesEnabled = false;
jest.mock('@hooks/useStrictPolicyRules', () => ({
    __esModule: true,
    default: () => ({areStrictPolicyRulesEnabled: mockAreStrictPolicyRulesEnabled}),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

let mockIsNetworkOffline = false;
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkState>('@libs/NetworkState'),
    getIsOffline: () => mockIsNetworkOffline,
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

let mockIsDelegateAccessRestricted = false;
const mockShowDelegateNoAccessModal = jest.fn();
let mockIsAccountLocked = false;
const mockShowLockedAccountModal = jest.fn();

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: mockIsDelegateAccessRestricted}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));

let mockCanDeleteAnyLoadedItem = true;
jest.mock('@libs/SearchUIUtils', () => ({
    ...jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils'),
    canDeleteAnyLoadedItem: () => mockCanDeleteAnyLoadedItem,
}));

jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: mockIsAccountLocked}),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({
    __esModule: true,
    default: (showConfirmModal: (options: unknown) => Promise<unknown>, options: unknown) => showConfirmModal(options),
}));

let mockEnabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta), isBetaEnabledOrUnknown: (beta: string) => mockEnabledBetas.includes(beta)}),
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

jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({policyForMovingExpensesID: undefined}),
}));

jest.mock('@hooks/usePaymentContext', () => ({
    __esModule: true,
    default: () => ({
        activePolicyID: undefined,
        activePolicy: undefined,
        defaultWorkspaceName: undefined,
    }),
    PaymentContextProvider: ({children}: {children: unknown}) => children,
    useReportPaymentContext: () => ({}),
}));

const mockClearSelectedTransactions = jest.fn();
const mockSelectAllMatchingItems = jest.fn();
let mockSelectedTransactions: SelectedTransactions = {};
let mockExcludedTransactions: SelectedTransactions = {};
let mockSelectedReports: SelectedReports[] = [];
let mockAreAllMatchingItemsSelected = false;
let mockCurrentSearchResults: {search?: {type: string}; data?: Record<string, unknown>} | undefined;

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
        currentSearchKey: undefined,
    }),
    useSearchSelectionActions: () => ({
        clearSelectedTransactions: mockClearSelectedTransactions,
        selectAllMatchingItems: mockSelectAllMatchingItems,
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

const baseQueryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense status:all',
    hash: 12345,
    recentSearchHash: 12345,
    similarSearchHash: 12345,
    flatFilters: [],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense'},
};

const expenseReportQueryJSON: SearchQueryJSON = {
    ...baseQueryJSON,
    inputQuery: 'type:expense-report status:all',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense-report'},
};

const invoiceQueryJSON: SearchQueryJSON = {
    ...baseQueryJSON,
    inputQuery: 'type:invoice status:all',
    type: CONST.SEARCH.DATA_TYPES.INVOICE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'invoice'},
};

const groupedExpenseQueryJSON: SearchQueryJSON = {
    ...baseQueryJSON,
    inputQuery: 'type:expense sortBy:groupMerchant sortOrder:asc groupBy:merchant',
    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
    sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
};

function makeSelectedTransaction(overrides: Partial<SelectedTransactions[string]> = {}): SelectedTransactions[string] {
    return {
        isSelected: true,
        canReject: false,
        canHold: false,
        canSplit: false,
        isHeld: false,
        canUnhold: false,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        reportID: 'report1',
        policyID: 'policy1',
        amount: 100,
        displayAmount: 100,
        currency: 'USD',
        isFromOneTransactionReport: false,
        ...overrides,
    };
}

function makeSelectedReport(overrides: Partial<SelectedReports> = {}): SelectedReports {
    return {
        reportID: 'report1',
        policyID: 'policy1',
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        total: 100,
        chatReportID: undefined,
        ...overrides,
    };
}

function hasSearchFlatFilters(value: unknown): value is {flatFilters: SearchQueryJSON['flatFilters']} {
    return typeof value === 'object' && value !== null && 'flatFilters' in value && Array.isArray(value.flatFilters);
}

function expectQueryToExcludeReport(jsonQuery: string | undefined, reportID: string) {
    const queryJSON: unknown = JSON.parse(jsonQuery ?? '{}');
    if (!hasSearchFlatFilters(queryJSON)) {
        throw new Error('Expected the queued query to contain flat filters');
    }
    expect(queryJSON.flatFilters).toContainEqual({
        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: reportID}],
    });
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

describe('useSearchBulkActions - CSV export flow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreStrictPolicyRulesEnabled = false;
        mockAreAllMatchingItemsSelected = false;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    describe('split actions', () => {
        const originalTransaction: Transaction = {
            transactionID: 'original',
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            amount: -300,
            currency: CONST.CURRENCY.USD,
            created: '2026-12-01',
            merchant: 'Per diem',
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
        };
        const childTransactions: Transaction[] = [1, 2, 3].map((id) => ({
            ...originalTransaction,
            transactionID: `child${id}`,
            reportID: 'report1',
            amount: -100,
            comment: {originalTransactionID: originalTransaction.transactionID, source: CONST.IOU.TYPE.SPLIT},
        }));

        beforeEach(() => {
            mockSelectedTransactions = {child1: makeSelectedTransaction({canSplit: true})};
            mockCurrentSearchResults = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: originalTransaction,
                    ...Object.fromEntries(childTransactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
                },
            };
        });

        it('offers Edit splits and reuses the initializer without exposing Delete', async () => {
            // Given one selected child of a three-way per diem split, with its children loaded in Onyx and its report only in search results.
            const snapshotReport = {reportID: 'report1', type: CONST.REPORT.TYPE.EXPENSE};
            mockCurrentSearchResults = {
                data: {
                    ...mockCurrentSearchResults?.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: snapshotReport,
                },
            };
            await Promise.all(childTransactions.map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)));

            // When the bulk menu is built and Edit splits is selected.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.editSplits');
            });
            act(() => result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.onSelected?.());

            // Then the existing split initializer receives the selected child, merged transactions, and merged reports, and Delete stays hidden.
            expect(initSplitExpense).toHaveBeenCalledWith(childTransactions.at(0), snapshotReport, undefined, undefined, undefined, undefined, expect.any(Function), expect.any(Function), {
                transactions: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: originalTransaction,
                }),
                reports: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: snapshotReport,
                }),
            });
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(false);
        });

        it.each([0, 1])('offers Edit splits with only %s children in Onyx and a complete search snapshot', async (cachedChildCount) => {
            // Given all three children in search, with an empty or partially populated live collection.
            await Promise.all(childTransactions.slice(0, cachedChildCount).map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)));

            // When the menu is built from the search selection.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then search-only siblings are available for editing rather than hiding the action.
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.editSplits');
        });

        it('updates Edit splits availability as live children complete the set and one is pending deletion', async () => {
            // Given a selected split whose siblings are filtered out of the search results, so only part of the split is known.
            mockCurrentSearchResults = {
                data: {[`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: originalTransaction, [`${ONYXKEYS.COLLECTION.TRANSACTION}child1`]: childTransactions.at(0)},
            };
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            const getSplitOptionText = () => result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text;
            expect(getSplitOptionText()).toBeUndefined();

            // When the remaining live children load, without changing the search snapshot.
            await act(async () => {
                await Promise.all(childTransactions.slice(1).map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)));
            });

            // Then Edit splits appears, and disappears again while a sibling is pending deletion because the known set no longer adds up.
            await waitFor(() => {
                expect(getSplitOptionText()).toBe('iou.editSplits');
            });
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}child2`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            });
            await waitFor(() => {
                expect(getSplitOptionText()).toBeUndefined();
            });
        });

        it.each([1, 2])('hides the split action when only %s of the 3 children are known', async (knownChildCount) => {
            // Given a filtered or paginated Spend result that holds the original but only part of its children.
            mockCurrentSearchResults = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: originalTransaction,
                    ...Object.fromEntries(childTransactions.slice(0, knownChildCount).map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
                },
            };

            // When the bulk action menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then neither Split nor Edit splits is offered, as either would open the wrong flow or leave a sibling out.
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)).toBe(false);
        });

        it('hides the split action when the original is unavailable to verify the children against', async () => {
            // Given all three children but no original transaction in Onyx or in the search results.
            mockCurrentSearchResults = {data: Object.fromEntries(childTransactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]))};

            // When the bulk action menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then the action stays hidden, because the children cannot be shown to be the whole split.
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)).toBe(false);
        });

        it('applies the billing restriction using a policy that only exists in the search results', async () => {
            // Given an unsplit expense on a workspace owned by the user, which is past its billing grace period but only known to the search snapshot.
            mockSelectedTransactions = {original: makeSelectedTransaction({canSplit: true})};
            mockCurrentSearchResults = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: {...originalTransaction, reportID: 'report1'},
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {reportID: 'report1', policyID: 'snapshotPolicy'},
                    [`${ONYXKEYS.COLLECTION.POLICY}snapshotPolicy`]: {id: 'snapshotPolicy', ownerAccountID: CURRENT_USER_ACCOUNT_ID},
                },
            };
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: 1,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 100,
            });

            // When Split is selected.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            act(() => result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.onSelected?.());

            // Then the initializer is told to redirect to the restricted action page for that policy.
            expect(initSplitExpense).toHaveBeenCalledWith(
                expect.anything(),
                expect.anything(),
                expect.anything(),
                undefined,
                'snapshotPolicy',
                undefined,
                expect.any(Function),
                expect.any(Function),
                expect.anything(),
            );
        });

        it.each(['no split permission', 'multiple selections'])('does not enable splitting for %s', async (scenario) => {
            // Given cached children but a selection outside the eligible single per diem split case.
            await Promise.all(childTransactions.map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)));
            if (scenario === 'no split permission') {
                mockSelectedTransactions = {child1: makeSelectedTransaction({canSplit: false})};
            } else if (scenario === 'multiple selections') {
                mockSelectedTransactions.child2 = makeSelectedTransaction({canSplit: true});
            }

            // When the bulk action menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then the new Edit splits path does not bypass existing selection and split restrictions.
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)).toBe(false);
        });

        it.each([CONST.IOU.REQUEST_TYPE.MANUAL, CONST.IOU.REQUEST_TYPE.DISTANCE])('offers Edit splits for a %s expense split', async (iouRequestType) => {
            // Given an eligible split whose original and siblings exist only in search.
            mockCurrentSearchResults = {
                data: Object.fromEntries(
                    [originalTransaction, ...childTransactions].map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {...transaction, iouRequestType}]),
                ),
            };

            // When Spend builds the single-selection menu.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then editing existing splits is not restricted to per diem expenses.
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.editSplits');
        });

        it('uses live original classification rather than a stale search original', async () => {
            // Given a search expense split whose live original identifies a bill split.
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}original`, {...originalTransaction, comment: {splits: []}});

            // When the menu resolves the original transaction.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then the label matches the initializer's live classification rather than promising Edit splits.
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.split');
        });

        it('keeps Split for an eligible unsplit expense', () => {
            // Given an ordinary unsplit expense with permission to split.
            mockSelectedTransactions = {original: makeSelectedTransaction({canSplit: true})};
            mockCurrentSearchResults = {data: {[`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: {...originalTransaction, reportID: 'report1'}}};

            // When the menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then the existing create-split action retains its label.
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.split');
        });

        it('offers Edit splits for a complete mixed-sign split', () => {
            // Given an original of -100 completely split into -150 and +50 (signed sum equals -100).
            const mixedOriginal: Transaction = {...originalTransaction, amount: -100};
            const mixedChild1: Transaction = {...childTransactions[0], transactionID: 'child1', amount: -150};
            const mixedChild2: Transaction = {...childTransactions[1], transactionID: 'child2', amount: 50};
            mockSelectedTransactions = {child1: makeSelectedTransaction({canSplit: true})};
            mockCurrentSearchResults = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: mixedOriginal,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}child1`]: mixedChild1,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}child2`]: mixedChild2,
                },
            };

            // When the menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Edit splits is offered instead of treating the absolute sum (200) as incomplete.
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)?.text).toBe('iou.editSplits');
        });

        it('hides Edit splits for an incomplete mixed-sign split whose absolute amounts match the original', () => {
            // Given an original of -300 with only -200 and +100 loaded (signed sum -100, missing another -200 child).
            const mixedChild1: Transaction = {...childTransactions[0], transactionID: 'child1', amount: -200};
            const mixedChild2: Transaction = {...childTransactions[1], transactionID: 'child2', amount: 100};
            mockSelectedTransactions = {child1: makeSelectedTransaction({canSplit: true})};
            mockCurrentSearchResults = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}original`]: originalTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}child1`]: mixedChild1,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}child2`]: mixedChild2,
                },
            };

            // When the menu is built.
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Edit splits stays hidden instead of accepting the matching absolute sum (300).
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SPLIT)).toBeUndefined();
        });
    });

    it.each([
        [false, CURRENT_USER_ACCOUNT_ID, false, CONST.REPORT.STATUS_NUM.SUBMITTED, true],
        [true, CURRENT_USER_ACCOUNT_ID, false, CONST.REPORT.STATUS_NUM.SUBMITTED, false],
        [false, 2, false, CONST.REPORT.STATUS_NUM.SUBMITTED, false],
        [true, 2, true, CONST.REPORT.STATUS_NUM.SUBMITTED, true],
        [false, CURRENT_USER_ACCOUNT_ID, false, CONST.REPORT.STATUS_NUM.APPROVED, false],
    ])('change approver visibility: enforcement=%s, manager=%s, admin=%s, status=%s', (enforcement, managerID, canChangeApprover, statusNum, expected) => {
        // Given a selected report on a workspace where the user may or may not be an admin.
        mockAreStrictPolicyRulesEnabled = enforcement;
        mockSelectedTransactions = {transaction1: makeSelectedTransaction()};
        mockSelectedReports = [
            {
                reportID: 'report1',
                policyID: 'policy1',
                chatReportID: 'chat1',
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover,
                canReject: false,
                managerID,
                total: 100,
            },
        ];
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {
                    reportID: 'report1',
                    policyID: 'policy1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum,
                    managerID,
                },
                [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {
                    id: 'policy1',
                    role: canChangeApprover ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                },
            },
        };

        // When the bulk action menu is rendered from search snapshot data.
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the menu respects assignment and enforcement while preserving admin capabilities.
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_APPROVER)).toBe(expected);
    });

    it('hides change approver from a current approver on a dynamic external workflow', () => {
        // Given a member who is the current approver of a report on a dynamic external workflow, without the admin capability
        mockSelectedTransactions = {transaction1: makeSelectedTransaction()};
        mockSelectedReports = [
            {
                reportID: 'report1',
                policyID: 'policy1',
                chatReportID: 'chat1',
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                canReject: false,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: 100,
            },
        ];
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {
                    reportID: 'report1',
                    policyID: 'policy1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                },
                [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {
                    id: 'policy1',
                    approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                },
            },
        };

        // When the bulk action menu is rendered from search snapshot data
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the action is hidden, because the workflow picks the next approver and a member's only change is a reassignment
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_APPROVER)).toBe(false);
    });

    it.each([
        {isFirstPolicyDEW: true, secondHasAdminCapability: false, expected: false},
        {isFirstPolicyDEW: false, secondHasAdminCapability: false, expected: true},
        {isFirstPolicyDEW: true, secondHasAdminCapability: true, expected: true},
    ])('requires a shared action with DEW=$isFirstPolicyDEW and second admin capability=$secondHasAdminCapability', ({isFirstPolicyDEW, secondHasAdminCapability, expected}) => {
        // Given an admin's report and a report whose only action may be member reassignment
        mockSelectedTransactions = {transaction1: makeSelectedTransaction(), transaction2: makeSelectedTransaction({reportID: 'report2', policyID: 'policy2'})};
        mockSelectedReports = [makeSelectedReport({canChangeApprover: true}), makeSelectedReport({reportID: 'report2', policyID: 'policy2', canChangeApprover: secondHasAdminCapability})];
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {
                    reportID: 'report1',
                    policyID: 'policy1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                },
                [`${ONYXKEYS.COLLECTION.REPORT}report2`]: {
                    reportID: 'report2',
                    policyID: 'policy2',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                },
                [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {
                    id: 'policy1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    approvalMode: isFirstPolicyDEW ? CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL : CONST.POLICY.APPROVAL_MODE.BASIC,
                },
                [`${ONYXKEYS.COLLECTION.POLICY}policy2`]: {
                    id: 'policy2',
                    role: secondHasAdminCapability ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                },
            },
        };

        // When the bulk menu computes the actions available to the selection
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then bypass-only and reassign-only reports cannot open an empty picker, while shared actions remain available
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_APPROVER)).toBe(expected);
    });

    it.each([
        {approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, preventSelfApproval: true},
        {approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, preventSelfApproval: false},
    ])(
        'uses the live workspace settings instead of the selection flag: approvalMode=$approvalMode, preventSelfApproval=$preventSelfApproval',
        async ({approvalMode, preventSelfApproval}) => {
            // Given an admin's own report selected while Prevent self-approvals was on for a dynamic external workflow, so its
            // selection flag says Change approver is unavailable, and then the workspace switched workflows or turned the setting off
            mockSelectedTransactions = {transaction1: makeSelectedTransaction()};
            mockSelectedReports = [makeSelectedReport({canChangeApprover: false})];
            mockCurrentSearchResults = {
                search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {
                        reportID: 'report1',
                        policyID: 'policy1',
                        type: CONST.REPORT.TYPE.EXPENSE,
                        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                        managerID: 2,
                    },
                    [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {
                        id: 'policy1',
                        role: CONST.POLICY.ROLE.ADMIN,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                        preventSelfApproval: true,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
                id: 'policy1',
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode,
                preventSelfApproval,
            });
            await waitForBatchedUpdates();

            // When the bulk action menu is rendered
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // Then Change approver is offered without waiting for Search to refresh, because Add approver or Bypass is available again
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_APPROVER)).toBe(true);
        },
    );

    it('uses the unreported-expenses warning for a single expense report', async () => {
        // Given a single selected expense report
        mockSelectedTransactions = {report1: makeSelectedTransaction()};

        // When the bulk actions are created for an expense-report search
        renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the report deletion prompt explains that its expenses become unreported
        await waitFor(() => {
            expect(mockTranslate).toHaveBeenCalledWith('iou.deleteExpenseReportConfirmation');
        });
    });

    it('uses the generic report confirmation for a single invoice', async () => {
        // Given a single selected invoice
        mockSelectedTransactions = {report1: makeSelectedTransaction()};

        // When the bulk actions are created for an invoice search
        renderHook(() => useSearchBulkActions({queryJSON: invoiceQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the report deletion prompt does not claim that expenses become unreported
        await waitFor(() => {
            expect(mockTranslate).toHaveBeenCalledWith('iou.deleteReportConfirmation', {count: 1});
        });
        expect(mockTranslate).not.toHaveBeenCalledWith('iou.deleteExpenseReportConfirmation');
    });

    it('handleBasicExport with select-all tracks the export', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {tx2: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;
        expect(onSelected).toBeDefined();

        await act(async () => {
            onSelected?.();
        });

        expect(mockQueueExportSearchItemsToCSV).toHaveBeenCalled();
        expect(mockQueueExportSearchItemsToCSV).toHaveBeenCalledWith(expect.objectContaining({excludedTransactionIDList: ['tx2']}));
    });

    it('exports excluded unloaded groups in a groups-only export as query filters', async () => {
        const excludedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123` as const;
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {[excludedGroupKey]: makeSelectedTransaction(), tx2: makeSelectedTransaction()};
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {
                [excludedGroupKey]: {merchant: 'Excluded merchant', count: 3, total: 300, currency: 'USD'},
            },
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;

        await act(async () => {
            onSelected?.();
        });

        const exportPayload = mockQueueExportSearchItemsToCSV.mock.calls.at(-1)?.at(0);
        expect(exportPayload?.excludedTransactionIDList).toEqual(['tx2']);
        expect(exportPayload?.jsonQuery).toContain('Excluded merchant');
        expect(exportPayload?.jsonQuery).toContain(`"operator":"${CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO}"`);
        expect(exportPayload?.jsonQuery).not.toContain('group_123');

        // When the same exclusions are exported as summaries only.
        await act(async () => {
            getExportMenuItems(result.current.headerButtonsOptions)
                .find((item) => item.text === 'export.currentViewGroupsOnly')
                ?.onSelected?.();
        });

        // Then both the summary-only flag and exclusions reach the queued export.
        expect(mockQueueExportSearchItemsToCSV).toHaveBeenLastCalledWith(
            expect.objectContaining({isGroupsOnly: true, excludedTransactionIDList: ['tx2'], jsonQuery: exportPayload?.jsonQuery}),
        );
    });

    it('exports a selected merchant group with an exact merchant match', async () => {
        // Given a merchant-grouped search where the user ticked the "Amazon" group, so its loaded child is stamped with the group key
        const merchantGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123` as const;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({groupKey: merchantGroupKey, isSelectedViaGroup: true})};
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {
                [merchantGroupKey]: {merchant: 'Amazon', count: 3, total: 300, currency: 'USD'},
            },
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // When the user exports the current view of that group selection
        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;

        await act(async () => {
            onSelected?.();
        });

        // Then the backend receives the merchant filter as `eq`, because a `contains` match on "Amazon" would also
        // export "Amazon Marketplace" expenses that are not in the selected group
        const [exportPayload] = mockExportSearchItemsToCSV.mock.calls.at(-1) ?? [];
        expect(exportPayload?.isGroupExport).toBe(true);
        expect(exportPayload?.jsonQuery).toContain(`"operator":"${CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO}","left":"${CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT}","right":"Amazon"`);
        expect(exportPayload?.jsonQuery).not.toContain(`"operator":"${CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS}"`);
    });

    it('preserves excluded group negations when the query already filters the grouped field', async () => {
        const firstExcludedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123` as const;
        const secondExcludedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456` as const;
        const filteredGroupedExpenseQueryJSON: SearchQueryJSON = {
            ...groupedExpenseQueryJSON,
            inputQuery: 'type:expense sortBy:groupCategory sortOrder:asc groupBy:category category:Meals,Travel,Lodging',
            groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            flatFilters: [
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
                    filters: [
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Meals'},
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Travel'},
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Lodging'},
                    ],
                },
            ],
        };
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {
            [firstExcludedGroupKey]: makeSelectedTransaction(),
            [secondExcludedGroupKey]: makeSelectedTransaction(),
        };
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {
                [firstExcludedGroupKey]: {category: 'Meals', count: 3, total: 300, currency: 'USD'},
                [secondExcludedGroupKey]: {category: 'Travel', count: 2, total: 200, currency: 'USD'},
            },
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: filteredGroupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;

        await act(async () => {
            onSelected?.();
        });

        const exportPayload = mockQueueExportSearchItemsToCSV.mock.calls.at(-1)?.at(0);
        const exportQueryJSON: unknown = JSON.parse(exportPayload?.jsonQuery ?? '{}');
        if (!hasSearchFlatFilters(exportQueryJSON)) {
            throw new Error('Expected the exported query to contain flat filters');
        }
        const categoryFilters = exportQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY).flatMap((filter) => filter.filters);
        const includedCategoryFilters = categoryFilters.filter((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
        const excludedCategoryFilters = categoryFilters.filter((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO);
        expect(includedCategoryFilters).toEqual(
            expect.arrayContaining([
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Meals'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Travel'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Lodging'},
            ]),
        );
        expect(excludedCategoryFilters).toEqual([
            {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'Meals'},
            {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'Travel'},
        ]);
    });

    it('does not export when an excluded group cannot be resolved', async () => {
        const excludedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123` as const;
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {[excludedGroupKey]: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;

        await act(async () => {
            onSelected?.();
        });

        expect(mockQueueExportSearchItemsToCSV).not.toHaveBeenCalled();
    });

    it('keeps export available when every loaded transaction is excluded from an all-matching selection', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {};
        mockExcludedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBe(true);
        });
    });

    it('keeps expense-report export available when unloaded matching reports remain selected', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {};
        mockExcludedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBe(true);
        });
    });

    it('excludes a deselected report from an all-matching expense-report export query', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report2'})};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const onSelected = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text === 'export.currentView')?.onSelected;

        await act(async () => {
            onSelected?.();
        });

        const exportPayload = mockQueueExportSearchItemsToCSV.mock.calls.at(-1)?.at(0);
        expect(exportPayload).toBeDefined();
        expect(exportPayload).not.toHaveProperty('excludedTransactionIDList');
        expect(exportPayload?.jsonQuery).toContain('-reportID:report2');
        const exportQueryJSON: unknown = JSON.parse(exportPayload?.jsonQuery ?? '{}');
        if (!hasSearchFlatFilters(exportQueryJSON)) {
            throw new Error('Expected the exported query to contain flat filters');
        }
        expect(exportQueryJSON.flatFilters).toContainEqual({
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'report2'}],
        });
    });

    it('does not crash when selected reports remain while the snapshot has no data', async () => {
        // Given a report is still selected while a new search's snapshot only has `search` (its optimistic loading state),
        // because the selection is cleared from an effect that runs after this render
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockSelectedReports = [
            {
                reportID: 'report1',
                policyID: 'policy1',
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                canReject: false,
                total: 100,
                chatReportID: undefined,
            },
        ];
        mockCurrentSearchResults = {search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}};

        // When the bulk actions are created for an expense-report search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the hook renders its options instead of throwing, and Merge stays hidden until the results load
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.MERGE_REPORTS)).toBe(false);
    });

    it.each([
        {queryJSON: baseQueryJSON, selectionCount: 1},
        {queryJSON: baseQueryJSON, selectionCount: 2},
        {queryJSON: expenseReportQueryJSON, selectionCount: 1},
        {queryJSON: expenseReportQueryJSON, selectionCount: 2},
    ])('renders $queryJSON.type bulk actions for $selectionCount selections without search metadata', async ({queryJSON, selectionCount}) => {
        // Given expense edits can create snapshot data before search metadata exists
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        if (selectionCount === 2) {
            mockSelectedTransactions.tx2 = makeSelectedTransaction();
        }
        if (queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
            mockSelectedReports = [makeSelectedReport()];
        }
        mockCurrentSearchResults = {data: {}};

        // When selection renders bulk actions before a complete snapshot has loaded
        const {result, rerender} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});

        // Then query-based actions remain available instead of crashing on missing metadata
        await waitFor(() => {
            expect(getExportMenuItems(result.current.headerButtonsOptions).some((option) => option.text === 'export.currentView')).toBe(true);
        });
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_PDF)).toBe(
            queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
        );

        // When current results disappear, the hook can reuse the previously cached partial snapshot
        mockCurrentSearchResults = undefined;
        rerender({});

        // Then the cached snapshot is also safe to use while results are unavailable
        expect(getExportMenuItems(result.current.headerButtonsOptions).some((option) => option.text === 'export.currentView')).toBe(true);

        // When complete metadata arrives, normal action rendering resumes
        mockCurrentSearchResults = {search: {type: queryJSON.type}, data: {}};
        rerender({});

        // Then complete snapshots retain the same query-based actions
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_PDF)).toBe(
            queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
        );
    });

    it.each([
        {description: 'falls back to the query when metadata is missing', search: undefined, queryJSON: expenseReportQueryJSON},
        {description: 'prefers snapshot metadata over the query', search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}, queryJSON: baseQueryJSON},
    ])('current-view export $description', async ({search, queryJSON}) => {
        // Given export needs the report column definitions from either the snapshot or its query fallback
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockCurrentSearchResults = {search, data: {}};
        const {result} = renderHook(() => useSearchBulkActions({queryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getExportMenuItems(result.current.headerButtonsOptions).some((option) => option.text === 'export.currentView')).toBe(true);
        });

        // When the current-view export builds its column labels
        await act(async () => {
            getExportMenuItems(result.current.headerButtonsOptions)
                .find((option) => option.text === 'export.currentView')
                ?.onSelected?.();
        });

        // Then report columns prove the resolved search type was used, not the default expense type
        expect(mockExportSearchItemsToCSV.mock.calls.at(-1)?.[0]?.exportColumnLabels).toContain(`"${CONST.SEARCH.TABLE_COLUMNS.TITLE}":`);
    });

    it('handleBasicExport with manual selection does not track any export', async () => {
        mockAreAllMatchingItemsSelected = false;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        expect(mockQueueExportSearchItemsToCSV).not.toHaveBeenCalled();
    });

    it('beginExportWithTemplate tracks the export', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockGetExportTemplates.mockReturnValue({
            customTemplates: [{name: 'Custom template', templateName: 'custom-template', type: 'csv', policyID: undefined, description: ''}],
            defaultTemplates: [],
        });

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const templateSubItem = getExportMenuItems(result.current.headerButtonsOptions).find((item) => item.text !== 'export.basicExport' && item.text !== 'export.currentView');

        expect(templateSubItem).toBeDefined();
        act(() => {
            templateSubItem?.onSelected?.();
        });

        expect(mockQueueExportSearchWithTemplate).toHaveBeenCalled();
    });

    it('hides template exports when an all-matching expense selection has exclusions', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {tx2: makeSelectedTransaction()};
        mockGetExportTemplates.mockReturnValue({
            customTemplates: [{name: 'Custom template', templateName: 'custom-template', type: 'csv', policyID: undefined, description: ''}],
            defaultTemplates: [
                {name: 'Default template', templateName: 'default-template', type: 'csv', policyID: undefined, description: ''},
                {
                    name: 'export.basicExport',
                    templateName: CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV,
                    type: 'csv',
                    policyID: undefined,
                    description: '',
                },
            ],
        });

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        const exportItems = getExportMenuItems(result.current.headerButtonsOptions);

        expect(exportItems.some((item) => item.text === 'Custom template')).toBe(false);
        expect(exportItems.some((item) => item.text === 'Default template')).toBe(false);
        expect(exportItems.some((item) => item.text === 'export.currentView')).toBe(true);
        expect(exportItems.some((item) => item.text === 'export.basicExport')).toBe(true);
    });

    describe('bulk unhold', () => {
        it('calls unholdRequest with the live Onyx transaction instead of the stale selection snapshot', async () => {
            const transactionID = 'tx1';
            const liveTransaction = createRandomTransaction(1);
            const staleSnapshotTransaction = createRandomTransaction(2);
            liveTransaction.transactionID = transactionID;
            liveTransaction.merchant = 'Live Onyx merchant';
            staleSnapshotTransaction.transactionID = transactionID;
            staleSnapshotTransaction.merchant = 'Stale snapshot merchant';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, liveTransaction);

            mockSelectedTransactions = {
                [transactionID]: makeSelectedTransaction({
                    canUnhold: true,
                    policyID: undefined,
                    transaction: staleSnapshotTransaction,
                    reportAction: createMock<ReportAction>({childReportID: 'childReport1'}),
                }),
            };

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBeDefined();
            });

            act(() => {
                result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)?.onSelected?.();
            });

            expect(mockUnholdRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID,
                    transaction: expect.objectContaining({transactionID, merchant: 'Live Onyx merchant'}),
                    reportID: 'childReport1',
                }),
            );
        });

        it('shows the unhold option offline and removes the hold from every selected expense optimistically', async () => {
            // Given the user is offline with two held expenses selected that they can unhold
            mockIsOffline = true;
            mockSelectedTransactions = {
                tx1: makeSelectedTransaction({
                    canUnhold: true,
                    isHeld: true,
                    policyID: undefined,
                    reportAction: createMock<ReportAction>({childReportID: 'childReport1'}),
                }),
                tx2: makeSelectedTransaction({
                    canUnhold: true,
                    isHeld: true,
                    policyID: undefined,
                    reportAction: createMock<ReportAction>({childReportID: 'childReport2'}),
                }),
            };

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then the unhold option is offered, because unholdRequest works offline with optimistic data
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBeDefined();
            });

            // When the user selects it
            act(() => {
                result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)?.onSelected?.();
            });

            // Then each expense is unheld with the offline flag, and the offline modal is not shown
            expect(mockUnholdRequest).toHaveBeenCalledTimes(2);
            expect(mockUnholdRequest).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'tx1', reportID: 'childReport1', isOffline: true}));
            expect(mockUnholdRequest).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'tx2', reportID: 'childReport2', isOffline: true}));
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
        });

        it('starts each unhold from the totals the previous unhold on the same report returned', async () => {
            // Given two held expenses on one report, since the hook reads the report once and then removes the hold from both in one loop
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}report1`, createMock<Report>({reportID: 'report1', unheldTotal: 0, unheldReimbursableTotal: 0}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`, createMock<Transaction>({transactionID: 'tx1', reportID: 'report1'}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`, createMock<Transaction>({transactionID: 'tx2', reportID: 'report1'}));
            const reportAfterFirstUnhold = createMock<Report>({reportID: 'report1', unheldTotal: -1400, unheldReimbursableTotal: -1400});
            mockUnholdRequest.mockReturnValueOnce(reportAfterFirstUnhold);
            mockSelectedTransactions = {
                tx1: makeSelectedTransaction({
                    canUnhold: true,
                    isHeld: true,
                    policyID: undefined,
                    reportAction: createMock<ReportAction>({childReportID: 'childReport1'}),
                }),
                tx2: makeSelectedTransaction({
                    canUnhold: true,
                    isHeld: true,
                    policyID: undefined,
                    reportAction: createMock<ReportAction>({childReportID: 'childReport2'}),
                }),
            };

            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBeDefined();
            });

            // When the user removes the hold from both
            act(() => {
                result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)?.onSelected?.();
            });

            // Then the second unhold gets the totals the first one returned, not the report read before the loop
            expect(mockUnholdRequest).toHaveBeenNthCalledWith(1, expect.objectContaining({transactionID: 'tx1', transactionReport: expect.objectContaining({unheldTotal: 0})}));
            expect(mockUnholdRequest).toHaveBeenNthCalledWith(2, expect.objectContaining({transactionID: 'tx2', transactionReport: reportAfterFirstUnhold}));
        });
    });

    describe('bulk move', () => {
        function makeUnreportedCardExpense(transactionID: string, cardID: number) {
            const transaction = createRandomTransaction(Number(transactionID.replace('tx', '')));
            transaction.transactionID = transactionID;
            transaction.reportID = CONST.REPORT.UNREPORTED_REPORT_ID;
            transaction.cardID = cardID;
            return makeSelectedTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, policyID: undefined, transaction});
        }

        it('offers Move expenses for several unreported card expenses that belong to the same cardholder', async () => {
            // Given the user's own card, and two unreported expenses on it that have no money request action in the snapshot
            const cardID = 101;
            await Onyx.merge(ONYXKEYS.CARD_LIST, {[cardID]: createMock<Card>({cardID, accountID: CURRENT_USER_ACCOUNT_ID})});
            mockSelectedTransactions = {
                tx1: makeUnreportedCardExpense('tx1', cardID),
                tx2: makeUnreportedCardExpense('tx2', cardID),
            };

            // When the bulk actions are created for the Expenses search
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then the owner resolves through the card and Move expenses is offered
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT)).toBeDefined();
            });
        });

        it('hides Move expenses for several unreported expenses whose owner cannot be resolved', async () => {
            // Given two unreported expenses on a card the user cannot see, with no money request action in the snapshot
            mockSelectedTransactions = {
                tx1: makeUnreportedCardExpense('tx1', 202),
                tx2: makeUnreportedCardExpense('tx2', 202),
            };

            // When the bulk actions are created for the Expenses search
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Move expenses stays hidden, because the expenses could belong to different submitters
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
            });
            expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT)).toBeUndefined();
        });

        it.each([
            ['offers', CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN, true],
            ['hides', CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.APPROVED, false],
        ])('%s Move expenses for the user own expense on a report with state %s', async (_label, stateNum, statusNum, isMoveOffered) => {
            // Given the user's own expense on a workspace expense report, so whether it can move depends on the report's state
            const report = {
                reportID: 'report1',
                policyID: 'policy1',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum,
                statusNum,
            };
            const transaction = createRandomTransaction(1);
            transaction.transactionID = 'tx1';
            transaction.reportID = report.reportID;
            mockSelectedTransactions = {tx1: makeSelectedTransaction({transaction, report})};
            mockCurrentSearchResults = {
                search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: report,
                    [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {id: 'policy1', type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN},
                },
            };

            // When the bulk actions are created for the Expenses search
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Move expenses follows the report: offered while it is open, hidden once it is approved
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
            });
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT)).toBe(isMoveOffered);
        });

        it('hides Move expenses for an expense on a report that only the search snapshot knows is archived', async () => {
            // Given the user's own expense on an open report whose archived flag exists only in the search snapshot, as Search does not write it to live Onyx
            const report = {
                reportID: 'report1',
                policyID: 'policy1',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction = createRandomTransaction(1);
            transaction.transactionID = 'tx1';
            transaction.reportID = report.reportID;
            mockSelectedTransactions = {tx1: makeSelectedTransaction({transaction, report})};
            mockCurrentSearchResults = {
                search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT}report1`]: report,
                    [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {id: 'policy1', type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}report1`]: {private_isArchived: '2026-01-01 00:00:00'},
                },
            };

            // When the bulk actions are created for the Expenses search
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

            // Then Move expenses stays hidden, because the bulk actions read the snapshot's archived flag
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
            });
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT)).toBe(false);
        });
    });
});

describe('useSearchBulkActions - a group checked through its header while its rows load', () => {
    const groupKey = `${CONST.SEARCH.GROUP_PREFIX}acme`;

    function buildUnreportedExpense(transactionID: string): Transaction {
        return {...createRandomTransaction(0), transactionID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
    }

    function checkOnItsOwn(transactionID: string) {
        mockSelectedTransactions[transactionID] = makeSelectedTransaction({canHold: true, transaction: buildUnreportedExpense(transactionID), reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
    }

    // Every write of a group's rows stamps them, and here the two rows checked through the header are the whole group.
    function markGroupWhole() {
        mockSelectedTransactions = {
            ...mockSelectedTransactions,
            tx1: {...mockSelectedTransactions.tx1, isEntireGroupSelected: true, coveredGroupCount: 2},
            tx2: {...mockSelectedTransactions.tx2, isEntireGroupSelected: true, coveredGroupCount: 2},
        };
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockEnabledBetas = [CONST.BETAS.BULK_EDIT];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({canHold: true, groupKey, isSelectedViaGroup: true, transaction: buildUnreportedExpense('tx1'), reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
            tx2: makeSelectedTransaction({canHold: true, groupKey, isSelectedViaGroup: true, transaction: buildUnreportedExpense('tx2'), reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
        };
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        mockEnabledBetas = [];
        await Onyx.clear();
    });

    function renderWithGroupCount(count: number) {
        const loadedExpenses = Object.fromEntries(
            Object.values(mockSelectedTransactions).flatMap(({transaction}) => (transaction ? [[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]] : [])),
        );
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {...loadedExpenses, [groupKey]: {count, total: 12990, currency: CONST.CURRENCY.USD, merchant: 'Acme'}},
        };
        return renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});
    }

    async function getOfferedActions(count: number) {
        const {result} = renderWithGroupCount(count);
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        return result.current.headerButtonsOptions.map((option) => option.value);
    }

    it('offers only the actions that cover the whole group, as for a group checked while collapsed', async () => {
        // Given two loaded rows of a 692-expense group, both holdable, checked through its header

        // When the bulk actions are built
        const values = await getOfferedActions(692);

        // Then Hold is not offered, since it would hold two expenses under a selection that reads 692, while Export still is
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.HOLD);
        expect(values).toContain(CONST.SEARCH.BULK_ACTION_TYPES.EXPORT);
    });

    it('offers the Export options of the workspace its rows belong to', async () => {
        // Given two loaded rows of a 692-expense group on one workspace, each from a one-expense report, checked through its header
        mockSelectedTransactions = {
            tx1: {...mockSelectedTransactions.tx1, isFromOneTransactionReport: true},
            tx2: {...mockSelectedTransactions.tx2, isFromOneTransactionReport: true},
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {id: 'policy1', exportLayouts: {}});

        // When the bulk actions are built
        await getOfferedActions(692);

        // Then the templates are read for that workspace with report level export included, as they are for its rows
        const [, , , , policy, includeReportLevelExport] = mockGetExportTemplates.mock.lastCall ?? [];
        expect(policy?.id).toBe('policy1');
        expect(includeReportLevelExport).toBe(true);
    });

    it('offers the row actions for a wholly selected group whose rows a refresh kept off the page', async () => {
        // Given the group's two rows checked through its header and wholly selected, one of them kept off the page
        mockSelectedTransactions = {
            tx1: {...mockSelectedTransactions.tx1, isEntireGroupSelected: true},
            tx2: {...mockSelectedTransactions.tx2, isEntireGroupSelected: true, isKeptOffPage: true},
        };

        // When the bulk actions are built
        const values = await getOfferedActions(2);

        // Then Hold is still offered, since the kept row still names its expense
        expect(values).toContain(CONST.SEARCH.BULK_ACTION_TYPES.HOLD);
    });

    it('does not offer Edit multiple for expenses checked next to a group that is still loading', async () => {
        // Given two expenses checked on their own next to a 692-expense group checked through its header
        checkOnItsOwn('tx3');
        checkOnItsOwn('tx4');

        // When the bulk actions are built
        const values = await getOfferedActions(692);

        // Then Edit multiple is not offered, since it would edit the two expenses and none of the group's
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.EDIT);
    });

    it('offers the row actions and Edit multiple for the same selection once every row of the group is loaded', async () => {
        // Given the same two expenses next to the group, whose two checked rows are now the whole group
        checkOnItsOwn('tx3');
        checkOnItsOwn('tx4');
        markGroupWhole();

        // When the bulk actions are built
        const values = await getOfferedActions(2);

        // Then Hold and Edit multiple are offered, since both act on every checked expense
        expect(values).toContain(CONST.SEARCH.BULK_ACTION_TYPES.HOLD);
        expect(values).toContain(CONST.SEARCH.BULK_ACTION_TYPES.EDIT);
    });

    it('does not check whether the expenses can be edited together when the bulk edit beta is disabled', async () => {
        // Given the same fully loaded selection for a user without the bulk edit beta, who can never see Edit multiple
        checkOnItsOwn('tx3');
        checkOnItsOwn('tx4');
        markGroupWhole();
        mockEnabledBetas = [];
        const canEditMultipleTransactionsSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditMultipleTransactions');

        // When the bulk actions are built
        const values = await getOfferedActions(2);

        // Then the per expense edit checks are skipped, because their result could not change which actions are offered
        expect(canEditMultipleTransactionsSpy).not.toHaveBeenCalled();
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.EDIT);
        canEditMultipleTransactionsSpy.mockRestore();
    });

    it('does not offer Merge for an expense checked next to a group that is still loading', async () => {
        // Given one expense checked on its own next to a 692-expense group checked through its header
        checkOnItsOwn('tx3');

        // When the bulk actions are built
        const values = await getOfferedActions(692);

        // Then Merge is not offered, since it would merge the one expense as if nothing else were checked
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.MERGE);
    });

    it('offers Move under Select all next to a group that is still loading, since the move is sent as the query', async () => {
        // Given Select all, with two movable rows of one submitter loaded from a 692-expense group
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = Object.fromEntries(Object.entries(mockSelectedTransactions).map(([key, entry]) => [key, {...entry, ownerAccountID: CURRENT_USER_ACCOUNT_ID}]));

        // When the bulk actions are built
        const values = await getOfferedActions(692);

        // Then Move is offered, since the query it sends reaches the rows not loaded
        expect(values).toContain(CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT);
    });

    it('keeps the selection it acts on the same across renders while a group is still loading, so nothing derived from it is rebuilt', async () => {
        // Given two loaded rows of a 692-expense group checked through its header
        const {result, rerender} = renderWithGroupCount(692);
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        const {selectedTransactionReportIDs} = result.current;

        // When the hook renders again with nothing changed
        rerender({});

        // Then what it derives from the selection is the same, since the group entry is not built again
        expect(result.current.selectedTransactionReportIDs).toBe(selectedTransactionReportIDs);
    });
});

describe('useSearchBulkActions - approval blockers', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];
        mockExcludedTransactions = {};
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        mockIsOffline = false;
        mockIsAccountLocked = false;
        mockIsDelegateAccessRestricted = false;
        mockAreAllMatchingItemsSelected = false;
        await Onyx.clear();
    });

    describe.each([false, true])('Select all: %s', (selectAll) => {
        it.each([
            {locked: true, offline: true, delegateRestricted: false, expected: 'hidden'},
            {locked: true, offline: true, delegateRestricted: true, expected: 'hidden'},
            {locked: false, offline: true, delegateRestricted: false, expected: 'hidden'},
            {locked: true, offline: false, delegateRestricted: false, expected: 'locked'},
            {locked: true, offline: false, delegateRestricted: true, expected: 'delegate'},
        ])('uses $expected behavior (locked=$locked, offline=$offline, delegateRestricted=$delegateRestricted)', async ({locked, offline, delegateRestricted, expected}) => {
            // Given an approvable selection and overlapping access/connectivity blockers.
            mockAreAllMatchingItemsSelected = selectAll;
            mockIsAccountLocked = locked;
            mockIsOffline = offline;
            mockIsDelegateAccessRestricted = delegateRestricted;
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
            });

            // When online, select Approve; offline, the action is not offered.
            const approveOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE);
            if (offline) {
                expect(approveOption).toBeUndefined();
            } else {
                expect(approveOption).toBeDefined();
                await act(async () => {
                    await approveOption?.onSelected?.();
                });
            }

            // Then access restrictions take precedence over connectivity without approving or clearing the selection.
            expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(expected === 'delegate' ? 1 : 0);
            expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(expected === 'locked' ? 1 : 0);
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
            expect(queueBulkApproveReports).not.toHaveBeenCalled();
            expect(approveMoneyRequest).not.toHaveBeenCalled();
            expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        });
    });
});

describe('useSearchBulkActions - Approve under Select all', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockShowConfirmModal.mockReset().mockResolvedValue({action: ModalActions.CLOSE});
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = true;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('queues a server-side bulk approval instead of approving per report', async () => {
        // Given "Select all" on a reports search with a loaded report the user can approve, so the selection can span more reports than are on the page
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(true);
        });

        // When the user selects Approve
        const approveOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE);
        await act(async () => {
            await approveOption?.onSelected?.();
        });

        // Then the approval is handed to the backend via the search query, not looped per loaded report
        expect(queueBulkApproveReports).toHaveBeenCalledTimes(1);
        expect(queueBulkApproveReports).toHaveBeenCalledWith(expect.any(String));
        expect(approveMoneyRequest).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it.each([
        {action: ModalActions.CLOSE, cleared: false},
        {action: ModalActions.CONFIRM, cleared: false},
        {action: ModalActions.CLOSE, cleared: true},
    ])('handles snapshot-only warnings before bulk approval ($action, live cleared: $cleared)', async ({action, cleared}) => {
        // Given an approvable report whose transaction and violation exist only in Search data
        const transaction = createMock<Transaction>({transactionID: 'tx1', reportID: 'report1', merchant: 'Merchant', amount: 100, currency: 'USD'});
        const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}tx1` as const;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];
        mockCurrentSearchResults = {
            data: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: transaction,
                [`${ONYXKEYS.COLLECTION.REPORT}report1`]: {reportID: 'report1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                [violationKey]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}],
            },
        };
        if (cleared) {
            await Onyx.set(violationKey, []);
        }
        mockShowConfirmModal.mockResolvedValue({action});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(true));

        // When Select all approval is requested
        await act(async () => {
            await result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)?.onSelected?.();
        });

        // Then only confirmed or already-cleared warnings allow approval and selection cleanup
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(cleared ? 0 : 1);
        const shouldApprove = cleared || action === ModalActions.CONFIRM;
        expect(queueBulkApproveReports).toHaveBeenCalledTimes(shouldApprove ? 1 : 0);
        expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(shouldApprove ? 1 : 0);
    });

    it('leaves out reports the user deselected from the bulk approval', async () => {
        // Given "Select all" on a reports search, with report2 deselected afterwards
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report2'})};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(true);
        });

        // When the user selects Approve
        const approveOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE);
        await act(async () => {
            await approveOption?.onSelected?.();
        });

        // Then the query sent to the backend excludes report2, so it isn't approved
        expectQueryToExcludeReport(jest.mocked(queueBulkApproveReports).mock.calls.at(-1)?.at(0), 'report2');
    });

    it('queues the bulk approval when one of the selected reports can be approved', async () => {
        // Given "Select all" on a reports search, where only one loaded report can be approved
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true}), makeSelectedReport({reportID: 'report2'})];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(true);
        });

        // When the user selects Approve
        const approveOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE);
        await act(async () => {
            await approveOption?.onSelected?.();
        });

        // Then the backend gets the search query and skips the report the user can't approve
        expect(queueBulkApproveReports).toHaveBeenCalledTimes(1);
    });

    it('keeps the Approve option when a loaded expense is held', async () => {
        // Given a held expense on the loaded page, which hides Approve for a normal selection
        mockSelectedTransactions = {tx1: makeSelectedTransaction({isHeld: true})};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];

        // When the bulk actions are built for a reports search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Approve is still offered, because the backend leaves held expenses out of the approval
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(true);
        });
    });

    it('hides the Approve option when no loaded report can be approved', async () => {
        // Given nothing on the loaded page can be approved by the user
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport()];

        // When the bulk actions are built for a reports search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Approve is not offered
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(false);
    });

    it('hides the Approve option on an expenses search', async () => {
        // Given "Select all" on an expenses search
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canApprove: true})];

        // When the bulk actions are built for an expenses search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Approve is not offered, because approve is a report action and expense rows only offer View
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(false);
    });
});

describe('useSearchBulkActions - Submit under Select all', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = true;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('queues a server-side bulk submit instead of submitting per report', async () => {
        // Given "Select all" on a reports search with a loaded report the user can submit, so the selection can span more reports than are on the page
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true})];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(true);
        });

        // When the user selects Submit
        const submitOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT);
        await act(async () => {
            await submitOption?.onSelected?.();
        });

        // Then the submit is handed to the backend via the search query, not looped per loaded report
        expect(queueBulkSubmitReports).toHaveBeenCalledTimes(1);
        expect(queueBulkSubmitReports).toHaveBeenCalledWith(expect.any(String));
        expect(submitMoneyRequestOnSearch).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('leaves out reports the user deselected from the bulk submit', async () => {
        // Given "Select all" on a reports search, with report2 deselected afterwards
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true})];
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report2'})};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(true);
        });

        // When the user selects Submit
        const submitOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT);
        await act(async () => {
            await submitOption?.onSelected?.();
        });

        // Then the query sent to the backend excludes report2, so it isn't submitted
        expectQueryToExcludeReport(jest.mocked(queueBulkSubmitReports).mock.calls.at(-1)?.at(0), 'report2');
    });

    it('queues the bulk submit when one of the selected reports can be submitted', async () => {
        // Given "Select all" on a reports search, where only one loaded report can be submitted
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true}), makeSelectedReport({reportID: 'report2'})];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(true);
        });

        // When the user selects Submit
        const submitOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT);
        await act(async () => {
            await submitOption?.onSelected?.();
        });

        // Then the backend gets the search query and skips the report the user can't submit
        expect(queueBulkSubmitReports).toHaveBeenCalledTimes(1);
    });

    it('hides the Submit option when offline', async () => {
        // Given a submittable report is loaded but the user is offline
        mockIsOffline = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true})];

        // When the bulk actions are built for a reports search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Submit is not offered
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(false);
    });

    it('hides the Submit option for a Submit plan workspace, where the approver is picked per report', async () => {
        // Given the loaded submittable report belongs to a Submit plan workspace
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {id: 'policy1', type: CONST.POLICY.TYPE.SUBMIT});
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true})];

        // When the bulk actions are built for a reports search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Submit is not offered, because the backend cannot ask which approver to send each report to
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(false);
    });

    it('hides the Submit option when no loaded report can be submitted', async () => {
        // Given nothing on the loaded page can be submitted by the user
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport()];

        // When the bulk actions are built for a reports search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Submit is not offered
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(false);
    });

    it('hides the Submit option on an expenses search', async () => {
        // Given "Select all" on an expenses search
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({canSubmit: true})];

        // When the bulk actions are built for an expenses search
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Submit is not offered, because submit is a report action and expense rows only offer View
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT)).toBe(false);
    });
});

describe('useSearchBulkActions - Change workspace', () => {
    const OTHER_SUBMITTER_EMAIL = 'other@example.com';

    async function addDraftReport(reportID: string, ownerAccountID: number) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            policyID: 'policy1',
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
    }

    function hasChangeWorkspaceOption(options: Array<{value: unknown}>) {
        return options.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE);
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = true;
        await Onyx.clear();
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockExcludedTransactions = {};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1'}), makeSelectedReport({reportID: 'report2'})];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'test@example.com'},
            [CURRENT_USER_ACCOUNT_ID + 1]: {accountID: CURRENT_USER_ACCOUNT_ID + 1, login: 'other@example.com'},
        });
        for (const policyID of ['policy1', 'policy2']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, name: policyID, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER});
        }
        await addDraftReport('report1', CURRENT_USER_ACCOUNT_ID);
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID + 1);
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('offers Change workspace under Select all when one loaded report can be moved', async () => {
        // Given "Select all" on a reports search with the user's own draft and someone else's draft loaded
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user picks Change workspace
        await waitFor(() => {
            expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(true);
        });
        const changeWorkspaceOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE);
        await act(async () => {
            await changeWorkspaceOption?.onSelected?.();
        });

        // Then the workspace list opens, since the backend skips the reports the user can't move
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_CHANGE_WORKSPACE_RHP);
    });

    it('offers Change workspace for hand-picked reports the user can all move', async () => {
        // Given a hand-picked selection of two drafts the user owns
        mockAreAllMatchingItemsSelected = false;
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID);

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Change workspace is offered, the same as each report's own menu
        await waitFor(() => {
            expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(true);
        });
    });

    it('hides Change workspace for a hand-picked report that was exported', async () => {
        // Given a hand-picked draft of the user's that was exported, so its own menu has no Change workspace
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report2`, {isExportedToIntegration: true});

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered, the same as the exported report's own menu
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('hides Change workspace for a report whose export is only in its Onyx history', async () => {
        // Given an older draft with no export flag, whose export is in Onyx but not in the actions the search returned
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID);
        const exportAction = buildOptimisticExportIntegrationAction(CONST.POLICY.CONNECTIONS.NAME.QBO, true);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}report2`, {[exportAction.reportActionID]: exportAction});
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}report2`]: {
                    comment1: {reportActionID: 'comment1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2025-01-02 00:00:00.000'},
                },
            },
        };

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered, the same as the report's own menu
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('offers Change workspace for a report with a commuter exclusion', async () => {
        // Given a hand-picked draft of the user's with a distance expense that had a commuter exclusion applied, which the
        // server replaces with the new workspace's exclusion when the report moves
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID);
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx9`]: {
                    transactionID: 'tx9',
                    reportID: 'report2',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    comment: {customUnit: {commuterExclusion: 10}},
                },
            },
        };

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Change workspace is offered, the same as the report's own Change workspace page
        await waitFor(() => {
            expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(true);
        });
    });

    it('hides Change workspace for a report exported after the search loaded', async () => {
        // Given a hand-picked draft the search results still show as not exported, while Onyx has it exported
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await addDraftReport('report2', CURRENT_USER_ACCOUNT_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report2`, {isExportedToIntegration: true});
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
            data: {
                [`${ONYXKEYS.COLLECTION.REPORT}report2`]: {
                    reportID: 'report2',
                    policyID: 'policy1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    isExportedToIntegration: false,
                },
            },
        };

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered, the same as the exported report's own menu
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('offers Change workspace for hand-picked reports when one of them can be moved', async () => {
        // Given a hand-picked selection of the user's draft and a draft they don't own
        mockAreAllMatchingItemsSelected = false;

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Change workspace is offered, the same as Select all, since the backend skips the draft the user can't move
        await waitFor(() => {
            expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(true);
        });
    });

    it('hides Change workspace when none of the hand-picked reports can be moved', async () => {
        // Given a hand-picked draft the user doesn't own
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered, the same as the report's own menu
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('hides Change workspace when the submitter is not on any other workspace', async () => {
        // Given an admin hand-picks a draft whose submitter is only on the report's own workspace
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {[OTHER_SUBMITTER_EMAIL]: {email: OTHER_SUBMITTER_EMAIL, role: CONST.POLICY.ROLE.USER}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy2`, {role: CONST.POLICY.ROLE.ADMIN});

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered, since a bulk move can't invite the submitter to Workspace 2
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('offers Change workspace when the submitter is on another workspace the admin can move to', async () => {
        // Given an admin hand-picks a draft whose submitter is also on Workspace 2
        mockAreAllMatchingItemsSelected = false;
        mockSelectedReports = [makeSelectedReport({reportID: 'report2'})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {[OTHER_SUBMITTER_EMAIL]: {email: OTHER_SUBMITTER_EMAIL, role: CONST.POLICY.ROLE.USER}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy2`, {
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {[OTHER_SUBMITTER_EMAIL]: {email: OTHER_SUBMITTER_EMAIL, role: CONST.POLICY.ROLE.USER}},
        });

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Change workspace is offered
        await waitFor(() => {
            expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(true);
        });
    });

    it('hides Change workspace offline', async () => {
        // Given the user is offline, so the backend can't move the reports now
        mockIsOffline = true;

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('does not offer Change workspace on an expenses search', async () => {
        // Given "Select all" on an expenses search, where the backend only moves reports
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Change workspace is not offered
        expect(hasChangeWorkspaceOption(result.current.headerButtonsOptions)).toBe(false);
    });
});

describe('useSearchBulkActions - Hold, Unhold and Reject under Select all', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = true;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('hides Hold, Unhold and Reject when a deselected group cannot be left out of the query', async () => {
        // Given "Select all" on a grouped expenses search, with a collapsed group deselected that has no filter to exclude it
        const excludedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123` as const;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({canHold: true, canUnhold: true, canReject: true})};
        mockExcludedTransactions = {[excludedGroupKey]: makeSelectedTransaction()};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then none of them are offered, since the backend would act on the deselected group too
        const values = result.current.headerButtonsOptions.map((option) => option.value);
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.HOLD);
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD);
        expect(values).not.toContain(CONST.SEARCH.BULK_ACTION_TYPES.REJECT);
    });

    it('offers Hold when one loaded expense can be held, even if another cannot', async () => {
        // Given "Select all" with one holdable expense and one that is already held, which hides Hold for a normal selection
        mockSelectedTransactions = {tx1: makeSelectedTransaction({canHold: true}), tx2: makeSelectedTransaction({canHold: false, canUnhold: true})};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then both Hold and Unhold are offered, because the backend only acts on the expenses the user can act on
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.HOLD)).toBe(true);
        });
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBe(true);
    });

    it('sends an expense checked again inside a group deselected after Select all with the bulk unhold', async () => {
        // Given "Select all" on a merchant grouped search with the Airline group deselected, then one of its held expenses checked again
        const airlineGroupKey = `${CONST.SEARCH.GROUP_PREFIX}airline` as const;
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({canUnhold: true}),
            tx3: makeSelectedTransaction({canUnhold: true, groupKey: airlineGroupKey, reportAction: createMock<ReportAction>({childReportID: 'thread3'})}),
        };
        mockExcludedTransactions = {[airlineGroupKey]: makeSelectedTransaction()};
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {[airlineGroupKey]: {merchant: 'Airline', count: 2, total: 200, currency: 'USD'}},
        };

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBe(true);
        });

        // When the user selects Unhold
        const unholdOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD);
        await act(async () => {
            await unholdOption?.onSelected?.();
        });

        // Then the expense checked again goes to the backend with the search, since the search leaves its group out
        const [, , rowsCheckedInExcludedGroups] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(Object.keys(rowsCheckedInExcludedGroups ?? {})).toEqual(['tx3']);
        expect(mockUnholdRequest).not.toHaveBeenCalled();
    });

    it('queues a server-side bulk unhold without the expenses the user deselected', async () => {
        // Given "Select all" on an expenses search with a held expense loaded, and one expense deselected afterwards
        mockSelectedTransactions = {tx1: makeSelectedTransaction({canUnhold: true})};
        mockExcludedTransactions = {tx2: makeSelectedTransaction()};

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBe(true);
        });

        // When the user selects Unhold
        const unholdOption = result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD);
        await act(async () => {
            await unholdOption?.onSelected?.();
        });

        // Then the search is handed to the backend with the deselected expense listed, so it stays held
        expect(queueBulkExpenseAction).toHaveBeenCalledTimes(1);
        const [action, allMatchingQuery] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(action).toBe(CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD);
        expect(allMatchingQuery?.excludedTransactionIDList).toEqual(['tx2']);
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('does not offer the backend bulk actions on an invoice search', async () => {
        // Given "Select all" on an invoice search with an expense that could be held, unheld, rejected or approved
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({canHold: true, canUnhold: true, canReject: true, action: CONST.SEARCH.ACTION_TYPES.APPROVE}),
        };

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: {...baseQueryJSON, type: CONST.SEARCH.DATA_TYPES.INVOICE}}), {wrapper: OnyxListItemProvider});

        // Then none of them is offered, because the backend only runs them on expense and report searches
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBe(true);
        });
        const offeredValues = result.current.headerButtonsOptions.map((option) => option.value);
        for (const value of [
            CONST.SEARCH.BULK_ACTION_TYPES.HOLD,
            CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD,
            CONST.SEARCH.BULK_ACTION_TYPES.REJECT,
            CONST.SEARCH.BULK_ACTION_TYPES.APPROVE,
            CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT,
            CONST.SEARCH.BULK_ACTION_TYPES.DELETE,
        ]) {
            expect(offeredValues).not.toContain(value);
        }
    });

    it('offers Reject on an expenses search when one loaded expense can be rejected', async () => {
        // Given "Select all" on an expenses search with one rejectable expense and one that is not, which hides Reject for a normal selection
        mockSelectedTransactions = {tx1: makeSelectedTransaction({canReject: true}), tx2: makeSelectedTransaction({canReject: false})};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is offered, because the backend only rejects expenses on reports the user can reject
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.REJECT)).toBe(true);
        });
    });

    it('does not offer Reject on a reports search', async () => {
        // Given "Select all" on a reports search with a rejectable expense loaded
        mockSelectedTransactions = {tx1: makeSelectedTransaction({canReject: true})};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Reject is not offered, the same as for a normal selection of reports
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.REJECT)).toBe(false);
    });

    it('hides Hold and Unhold when no loaded expense can be held or unheld', async () => {
        // Given nothing on the loaded page can be held or unheld
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then neither is offered
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.HOLD)).toBe(false);
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD)).toBe(false);
    });
});

async function pressDelete(result: {current: ReturnType<typeof useSearchBulkActions>}) {
    await waitFor(() => {
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(true);
    });
    await act(async () => {
        await result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)?.onSelected?.();
    });
}

describe('useSearchBulkActions - Delete under Select all', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockIsNetworkOffline = false;
        mockCanDeleteAnyLoadedItem = true;
        mockAreAllMatchingItemsSelected = true;
        await Onyx.clear();
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('queues a server-side delete of every matching report once the user confirms', async () => {
        // Given "Select all" on a reports search and a user who confirms the delete
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user deletes the selection
        await pressDelete(result);

        // Then the search is handed to the backend to delete the reports, not looped per loaded report
        expect(queueBulkDeleteReports).toHaveBeenCalledWith(expect.any(String));
        expect(queueBulkDeleteExpenses).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('queues a server-side delete of every matching expense without the ones the user deselected', async () => {
        // Given "Select all" on an expenses search with one expense deselected, and a user who confirms the delete
        mockExcludedTransactions = {tx2: makeSelectedTransaction()};
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user deletes the selection
        await pressDelete(result);

        // Then the search is handed to the backend with the deselected expense listed, so it is kept
        expect(queueBulkDeleteExpenses).toHaveBeenCalledWith(expect.any(String), ['tx2']);
        expect(queueBulkDeleteReports).not.toHaveBeenCalled();
    });

    it('deletes nothing when the user goes offline while the confirmation is open', async () => {
        // Given "Select all" while online, and a user who loses connection before confirming the delete
        mockShowConfirmModal.mockImplementation(() => {
            mockIsNetworkOffline = true;
            return Promise.resolve({action: ModalActions.CONFIRM});
        });
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user confirms
        await pressDelete(result);

        // Then nothing is queued, since the backend would delete whatever matches once the device reconnects
        expect(queueBulkDeleteExpenses).not.toHaveBeenCalled();
        expect(queueBulkDeleteReports).not.toHaveBeenCalled();
        expect(mockShowDecisionModal).toHaveBeenCalled();
    });

    it('hides Delete when a deselected group cannot be left out of the query', async () => {
        // Given "Select all" on a grouped expenses search, with a collapsed group deselected that has no filter to exclude it
        mockExcludedTransactions = {[`${CONST.SEARCH.GROUP_PREFIX}123`]: makeSelectedTransaction()};

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Delete isn't offered, since the backend would delete the deselected group too
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(false);
    });

    it('hides Delete when an expense is checked again inside a group deselected after Select all', async () => {
        // Given "Select all" on a merchant grouped search with the Airline group deselected, then one of its expenses checked again
        const airlineGroupKey = `${CONST.SEARCH.GROUP_PREFIX}airline` as const;
        mockSelectedTransactions = {tx1: makeSelectedTransaction(), tx3: makeSelectedTransaction({groupKey: airlineGroupKey})};
        mockExcludedTransactions = {[airlineGroupKey]: makeSelectedTransaction()};
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {[airlineGroupKey]: {merchant: 'Airline', count: 2, total: 200, currency: 'USD'}},
        };

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: groupedExpenseQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Delete isn't offered, since the backend would skip the expense checked again with the rest of its group
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(false);
    });

    it('offers Delete when a loaded item can be deleted', async () => {
        // Given "Select all" on an expenses search with a loaded expense the user can delete
        mockCanDeleteAnyLoadedItem = true;

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Delete is offered, since the backend skips the matches the user can't delete
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(true);
        });
    });

    it('hides Delete when no loaded item can be deleted', async () => {
        // Given "Select all" on an expenses search where none of the loaded expenses can be deleted
        mockCanDeleteAnyLoadedItem = false;

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Delete isn't offered
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(false);
    });

    it('confirms the whole selection when one loaded expense is left checked', async () => {
        // Given "Select all" on an expenses search with one loaded expense left checked
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user chooses Delete
        await pressDelete(result);

        // Then the confirmation is about every selected expense, since the ones that aren't loaded are deleted too
        expect(mockTranslate).toHaveBeenCalledWith('iou.deleteExpense', {count: CONST.SEARCH.RESULTS_PAGE_SIZE});
        expect(mockTranslate).toHaveBeenCalledWith('iou.deleteAllSelectedExpensesConfirmation');
    });

    it('warns about pending expenses when one is loaded', async () => {
        // Given "Select all" on an expenses search with a pending expense left checked
        mockCurrentSearchResults = {
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE},
            data: {[`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {transactionID: 'tx1', status: CONST.TRANSACTION.STATUS.PENDING}},
        };
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user chooses Delete
        await pressDelete(result);

        // Then the confirmation says it may be imported again
        expect(mockTranslate).toHaveBeenCalledWith('iou.deleteAllSelectedExpensesSomePendingConfirmation');
    });

    it('confirms the whole selection of reports', async () => {
        // Given "Select all" on a reports search with one loaded report left checked
        mockSelectedReports = [makeSelectedReport()];
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user chooses Delete
        await pressDelete(result);

        // Then the confirmation is about every selected report
        expect(mockTranslate).toHaveBeenCalledWith('iou.deleteReport', {count: CONST.SEARCH.RESULTS_PAGE_SIZE});
        expect(mockTranslate).toHaveBeenCalledWith('iou.deleteAllSelectedReportsConfirmation');
    });

    it('hides Delete when the search has a limit', async () => {
        // Given "Select all" on an expenses search limited to 60 results, with a loaded expense the user can delete
        mockCanDeleteAnyLoadedItem = true;

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: {...baseQueryJSON, limit: 60}}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Delete isn't offered, since the backend would delete the matches past the limit too
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DELETE)).toBe(false);
    });

    it('leaves out a report the user deselected from the bulk delete', async () => {
        // Given "Select all" on a reports search, with report2 deselected afterwards, and a user who confirms the delete
        mockSelectedReports = [makeSelectedReport()];
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report2'})};
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user deletes the selection
        await pressDelete(result);

        // Then the query sent to the backend excludes report2, so it isn't deleted
        expectQueryToExcludeReport(jest.mocked(queueBulkDeleteReports).mock.calls.at(-1)?.at(0), 'report2');
    });

    it('deletes nothing when the user cancels the confirmation', async () => {
        // Given "Select all" and a user who cancels the delete confirmation
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: baseQueryJSON}), {wrapper: OnyxListItemProvider});

        // When the user backs out
        await pressDelete(result);

        // Then nothing is queued
        expect(queueBulkDeleteExpenses).not.toHaveBeenCalled();
        expect(queueBulkDeleteReports).not.toHaveBeenCalled();
    });
});

describe('useSearchBulkActions - Reject on the Reports view', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = false;
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockExcludedTransactions = {};
        mockSelectedReports = [];
        mockCurrentSearchResults = undefined;
        mockGetExportTemplates.mockReturnValue({customTemplates: [], defaultTemplates: []});

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    function hasRejectOption(headerButtonsOptions: ReturnType<typeof useSearchBulkActions>['headerButtonsOptions']) {
        return headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.REJECT);
    }

    it('offers Reject when every selected report can be rejected, even across workspaces', async () => {
        // Given two selected reports from different workspaces that the user can both reject
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'}), tx2: makeSelectedTransaction({reportID: 'report2', policyID: 'policy2'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true}), makeSelectedReport({reportID: 'report2', policyID: 'policy2', canReject: true})];

        // When the bulk actions are built on the Reports view
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is offered, since rejecting a report doesn't depend on its workspace
        await waitFor(() => {
            expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(true);
        });
    });

    it('hides Reject when one selected report cannot be rejected', async () => {
        // Given two selected reports where the user can reject only the first, e.g. the second is already approved
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'}), tx2: makeSelectedTransaction({reportID: 'report2'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true}), makeSelectedReport({reportID: 'report2', canReject: false})];

        // When the bulk actions are built on the Reports view
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is hidden rather than shown and skipping a report, like Approve
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('hides Reject when an expense from a report that is only partly selected is also selected', async () => {
        // Given a selected report plus one expense from another report whose other expenses are not selected
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'}), tx2: makeSelectedTransaction({reportID: 'report2'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true})];

        // When the bulk actions are built on the Reports view
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is hidden, because it rejects whole reports and would leave that expense out
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('hides Reject offline', async () => {
        // Given a selected report the user can reject while the device is offline
        mockIsOffline = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true})];

        // When the bulk actions are built on the Reports view
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is hidden, matching bulk Reject for expenses
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('hides Reject when Select all is checked', async () => {
        // Given "Select all" on the Reports view with a loaded report the user can reject
        mockAreAllMatchingItemsSelected = true;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true})];

        // When the bulk actions are built on the Reports view
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Reject is hidden, since only the loaded reports could be rejected and the backend has no command to reject every matching report
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });
        expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(false);
    });

    it('opens the reject reason page when Reject is selected', async () => {
        // Given a selected report the user can reject, after they dismissed the reject explanation
        await Onyx.set(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, true);
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: 'report1'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', canReject: true})];
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(hasRejectOption(result.current.headerButtonsOptions)).toBe(true);
        });
        await waitForBatchedUpdates();

        // When the user selects Reject
        act(() => {
            result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.REJECT)?.onSelected?.();
        });

        // Then the reason page opens once, so one reason applies to every selected report
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REJECT_REASON_RHP);
    });
});
