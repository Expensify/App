/* eslint-disable @typescript-eslint/naming-convention */
import {act, renderHook, waitFor} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import useBulkDuplicateAction from '@hooks/useBulkDuplicateAction';
import useBulkDuplicateReportAction from '@hooks/useBulkDuplicateReportAction';
import useSearchBulkActions from '@hooks/useSearchBulkActions';

import {bulkDuplicateExpenses, bulkDuplicateReports} from '@libs/actions/IOU/Duplicate';
import type * as SearchActions from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyCategories, PolicyTagLists, Report} from '@src/types/onyx';

import {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import type * as MockUsePaymentContextUtil from '../../utils/mockUsePaymentContext';

import createRandomTransaction, {createRandomDistanceRequestTransaction} from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/IOU/Duplicate', () => ({
    bulkDuplicateExpenses: jest.fn(),
    bulkDuplicateReports: jest.fn(() => Promise.resolve()),
}));

jest.mock('@libs/actions/Search', () => ({
    // The hook and shouldShowDeleteOption resolve report actions through this helper, so the real implementation has to stay available
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportActionsFromSearchSnapshot,
    getPolicyFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getPolicyFromSearchSnapshot,
    openSearchCardFiltersPage: jest.fn(),
    getExportTemplates: jest.fn(() => ({customTemplates: [], defaultTemplates: []})),
    exportSearchItemsToCSV: jest.fn(),
    queueExportSearchItemsToCSV: jest.fn(),
    queueExportSearchWithTemplate: jest.fn(),
    getSearchApproveOnyxData: jest.fn(() => ({})),
    getLastPolicyBankAccountID: jest.fn(),
    getLastPolicyPaymentMethod: jest.fn(),
    getPayMoneyOnSearchInvoiceParams: jest.fn(),
    getPayOption: jest.fn(() => ({shouldEnableBulkPayOption: false, isFirstTimePayment: false})),
    getReportFromSearchSnapshot: jest.fn((reportID?: string, searchData?: Record<string, unknown>, allReports?: Record<string, unknown>) =>
        reportID ? (searchData?.[`report_${reportID}`] ?? allReports?.[`report_${reportID}`]) : undefined,
    ),
    getReportType: jest.fn(),
    getSearchPayOnyxData: jest.fn(() => ({})),
    getTotalFormattedAmount: jest.fn(() => ''),
    isCurrencySupportWalletBulkPay: jest.fn(() => false),
    submitMoneyRequestOnSearch: jest.fn(),
    unholdMoneyRequestOnSearch: jest.fn(),
}));

jest.mock('@libs/actions/IOU/PayMoneyRequest', () => ({
    payInvoice: jest.fn(),
    payMoneyRequest: jest.fn(),
}));

jest.mock('@libs/actions/MergeTransaction', () => ({
    setupMergeTransactionDataAndNavigate: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses.ts', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/actions/PaymentMethods', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/PaymentMethods'),
    openPaymentMethods: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    deleteAppReport: jest.fn(),
    moveIOUReportToPolicy: jest.fn(),
    moveIOUReportToPolicyAndInviteSubmitter: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => '/test'),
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

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

jest.mock('@hooks/useEnvironment', () => ({
    __esModule: true,
    default: () => ({isProduction: false, isDevelopment: true, environment: 'development'}),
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

let mockDefaultExpensePolicy: Policy | undefined;
jest.mock('@hooks/useDefaultExpensePolicy', () => ({
    __esModule: true,
    default: () => mockDefaultExpensePolicy,
}));

jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({policyForMovingExpensesID: 'policy1'}),
}));

const mockClearSelectedTransactions = jest.fn();
const mockSelectAllMatchingItems = jest.fn();
let mockSelectedTransactions: SelectedTransactions = {};
let mockSelectedReports: SelectedReports[] = [];
let mockAreAllMatchingItemsSelected = false;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({
        selectedTransactions: mockSelectedTransactions,
        selectedReports: mockSelectedReports,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected,
    }),
    useSearchResultsContext: () => ({
        currentSearchResults: undefined,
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

jest.mock('@hooks/usePaymentContext', () => {
    const {default: mockUsePaymentContext} = jest.requireActual<typeof MockUsePaymentContextUtil>('../../utils/mockUsePaymentContext');
    return mockUsePaymentContext;
});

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
        reportID: 'report1',
        policyID: 'policy1',
        amount: 100,
        displayAmount: 100,
        currency: 'USD',
        isFromOneTransactionReport: false,
        ...overrides,
    };
}

const expenseReportQueryJSON: SearchQueryJSON = {
    ...baseQueryJSON,
    inputQuery: 'type:expense-report status:all',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense-report'},
};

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
        currency: 'USD',
        chatReportID: undefined,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ...overrides,
    };
}

/**
 * Renders useSearchBulkActions + useBulkDuplicateAction together (mirrors the real app tree
 * where BulkDuplicateHandler mounts when the option is visible and populates the handler ref).
 */
function useSearchBulkActionsWithDuplicate({queryJSON}: {queryJSON: SearchQueryJSON}) {
    const actions = useSearchBulkActions({queryJSON});
    const {setDuplicateHandler, allTransactions, allReports, searchData} = actions;
    const handleDuplicate = useBulkDuplicateAction({
        selectedTransactionsKeys: Object.keys(mockSelectedTransactions),
        allTransactions,
        allReports,
        searchData,
    });
    useEffect(() => {
        setDuplicateHandler(handleDuplicate);
    }, [handleDuplicate, setDuplicateHandler]);
    return actions;
}

/**
 * Renders useSearchBulkActions + useBulkDuplicateReportAction together (mirrors the real app tree
 * where BulkDuplicateReportHandler mounts when the option is visible and populates the handler ref).
 */
function useSearchBulkActionsWithDuplicateReport({queryJSON}: {queryJSON: SearchQueryJSON}) {
    const actions = useSearchBulkActions({queryJSON});
    const {setDuplicateReportHandler, allReports, allTransactions} = actions;
    const handleDuplicateReport = useBulkDuplicateReportAction({
        selectedReports: mockSelectedReports,
        allReports,
        allTransactions,
        searchData: undefined,
    });
    useEffect(() => {
        setDuplicateReportHandler(handleDuplicateReport);
    }, [handleDuplicateReport, setDuplicateReportHandler]);
    return actions;
}

const renderHookWithProvider: typeof renderHook = (callback, options) => renderHook(callback, {...options, wrapper: OnyxListItemProvider});

const STORED_ONBOARDING = {hasCompletedGuidedSetupFlow: true, selfTourViewed: true};
const STORED_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const STORED_QUICK_ACTION = {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: 'quickActionChat'};
const STORED_RECENTLY_USED_CURRENCIES = ['EUR', 'GBP'];
const STORED_RECENT_WAYPOINTS = [{name: 'Office', address: '1 Main St', lat: 1, lng: 2}];
const STORED_CONCIERGE_REPORT_ID = 'concierge1';
const STORED_CONCIERGE_CHAT = {reportID: STORED_CONCIERGE_REPORT_ID, reportName: 'Concierge'};

async function seedStoredDuplicateData() {
    await Onyx.multiSet({
        [ONYXKEYS.NVP_ONBOARDING]: STORED_ONBOARDING,
        [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
        [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: STORED_QUICK_ACTION,
        [ONYXKEYS.RECENTLY_USED_CURRENCIES]: STORED_RECENTLY_USED_CURRENCIES,
        [ONYXKEYS.NVP_RECENT_WAYPOINTS]: STORED_RECENT_WAYPOINTS,
        [ONYXKEYS.CONCIERGE_REPORT_ID]: STORED_CONCIERGE_REPORT_ID,
        [`${ONYXKEYS.COLLECTION.REPORT}${STORED_CONCIERGE_REPORT_ID}` as const]: STORED_CONCIERGE_CHAT,
    });
}

describe('useSearchBulkActions - duplicate option', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockSelectedReports = [];
        mockAreAllMatchingItemsSelected = false;
        mockDefaultExpensePolicy = undefined;

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});

        const defaultReportIDs = ['report1', 'r0', 'r1', 'r2', 'r3'];
        for (const reportID of defaultReportIDs) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: `Report ${reportID}`,
            });
        }
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    // ============================================================
    // Visibility tests
    // ============================================================

    it('should show duplicate option for a single cash expense', async () => {
        const transactionID = '100';
        const transaction = {
            ...createRandomTransaction(1),
            transactionID,
            managedCard: false,
        };

        mockSelectedTransactions = {[transactionID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            const opt = result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE);
            expect(opt).toBeDefined();
            expect(opt?.text).toBe('search.bulkActions.duplicateExpense');
        });
    });

    it('should not show duplicate option for an expense on a bill', async () => {
        // Given a cash expense that belongs to a bill owned by the current user
        const transactionID = '150';
        const transaction = {...createRandomTransaction(1), transactionID, managedCard: false};
        mockSelectedTransactions = {[transactionID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, {type: CONST.REPORT.TYPE.BILL});

        // When Search checks whether to show Bulk Duplicate
        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        // Then it hides Duplicate, because copying the vendor's expense would make it the owner's expense
        expect(result.current.headerButtonsOptions.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for a card expense', async () => {
        const transactionID = '200';
        const transaction = {...createRandomTransaction(1), transactionID, managedCard: true};

        mockSelectedTransactions = {[transactionID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option when selection includes a mix of cash and card expenses', async () => {
        const cashTxn = {...createRandomTransaction(1), transactionID: '300', managedCard: false};
        const cardTxn = {...createRandomTransaction(2), transactionID: '301', managedCard: true};

        mockSelectedTransactions = {
            '300': makeSelectedTransaction({reportID: 'r1'}),
            '301': makeSelectedTransaction({reportID: 'r2'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}300`, cashTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}301`, cardTxn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should show duplicate option for multiple cash expenses', async () => {
        const txn1 = {...createRandomTransaction(1), transactionID: '400', managedCard: false};
        const txn2 = {...createRandomTransaction(2), transactionID: '401', managedCard: false};

        mockSelectedTransactions = {
            '400': makeSelectedTransaction({reportID: 'r1'}),
            '401': makeSelectedTransaction({reportID: 'r2'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}400`, txn1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}401`, txn2);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    it('should not show duplicate option for expense_report type', async () => {
        const txn = {...createRandomTransaction(1), transactionID: '500', managedCard: false};
        mockSelectedTransactions = {'500': makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}500`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: {...baseQueryJSON, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option when no transactions are selected', () => {
        mockSelectedTransactions = {};
        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should show duplicate option for a Per Diem expense with dates', async () => {
        const txnID = '1500';
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});
        const txn = {
            ...createRandomTransaction(1),
            transactionID: txnID,
            managedCard: false,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {dates: {start: '2026-03-01', end: '2026-03-05'}},
                },
            },
        };

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, {reportID: 'report1', policyID});

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    it('should show duplicate option for a Distance expense', async () => {
        const txnID = '1600';
        const txn = {
            ...createRandomDistanceRequestTransaction(1),
            transactionID: txnID,
            managedCard: false,
        };

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    it('should show duplicate option for a mix of cash, Per Diem, and Distance expenses', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});
        const cashTxn = {...createRandomTransaction(1), transactionID: '1700', managedCard: false};
        const perDiemTxn = {
            ...createRandomTransaction(2),
            transactionID: '1701',
            managedCard: false,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {dates: {start: '2026-03-01', end: '2026-03-05'}},
                },
            },
        };
        const distanceTxn = {...createRandomDistanceRequestTransaction(3), transactionID: '1702', managedCard: false};

        mockSelectedTransactions = {
            '1700': makeSelectedTransaction({reportID: 'r1'}),
            '1701': makeSelectedTransaction({reportID: 'r2'}),
            '1702': makeSelectedTransaction({reportID: 'r3'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1700`, cashTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1701`, perDiemTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1702`, distanceTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r1`, {reportID: 'r1', policyID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r2`, {reportID: 'r2', policyID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r3`, {reportID: 'r3', policyID});

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    it('should not show duplicate option when card expense is mixed with Per Diem or Distance', async () => {
        const cardTxn = {...createRandomTransaction(1), transactionID: '1800', managedCard: true};
        const perDiemTxn = {
            ...createRandomTransaction(2),
            transactionID: '1801',
            managedCard: false,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {dates: {start: '2026-03-01', end: '2026-03-05'}},
                },
            },
        };
        const distanceTxn = {...createRandomDistanceRequestTransaction(3), transactionID: '1802', managedCard: false};

        mockSelectedTransactions = {
            '1800': makeSelectedTransaction({reportID: 'r1'}),
            '1801': makeSelectedTransaction({reportID: 'r2'}),
            '1802': makeSelectedTransaction({reportID: 'r3'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1800`, cardTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1801`, perDiemTxn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1802`, distanceTxn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should show duplicate option for expenses in any state (submit, approve, pay, done)', async () => {
        const states = [CONST.SEARCH.ACTION_TYPES.SUBMIT, CONST.SEARCH.ACTION_TYPES.APPROVE, CONST.SEARCH.ACTION_TYPES.PAY, CONST.SEARCH.ACTION_TYPES.DONE];

        const transactionIDs = states.map((_, i) => `1900${i}`);
        for (const [i, txnID] of transactionIDs.entries()) {
            const txn = {...createRandomTransaction(i + 1), transactionID: txnID, managedCard: false};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
        }

        mockSelectedTransactions = Object.fromEntries(
            transactionIDs.map((id, i) => [id, makeSelectedTransaction({reportID: `r${i}`, action: states.at(i) ?? CONST.SEARCH.ACTION_TYPES.VIEW})]),
        );

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    it('should show duplicate option when only deleted expenses are selected', async () => {
        const transactionID = '1950';
        const transaction = {
            ...createRandomTransaction(1),
            transactionID,
            managedCard: false,
        };

        mockSelectedTransactions = {
            [transactionID]: makeSelectedTransaction({reportID: CONST.REPORT.TRASH_REPORT_ID}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
    });

    it('should show duplicate option when selection includes deleted and non-deleted expenses that can be duplicated', async () => {
        const deletedTransactionID = '1951';
        const nonDeletedTransactionID = '1952';
        const deletedTransaction = {
            ...createRandomTransaction(1),
            transactionID: deletedTransactionID,
            managedCard: false,
        };
        const nonDeletedTransaction = {
            ...createRandomTransaction(2),
            transactionID: nonDeletedTransactionID,
            managedCard: false,
        };

        mockSelectedTransactions = {
            [deletedTransactionID]: makeSelectedTransaction({reportID: CONST.REPORT.TRASH_REPORT_ID}),
            [nonDeletedTransactionID]: makeSelectedTransaction({reportID: 'r1', action: CONST.SEARCH.ACTION_TYPES.SUBMIT}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`, deletedTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${nonDeletedTransactionID}`, nonDeletedTransaction);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
    });

    it('should show duplicate option for expenses with VIEW action (unreported/paid)', async () => {
        const txnID = '2000';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({action: CONST.SEARCH.ACTION_TYPES.VIEW})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });
    });

    // ============================================================
    // Data / invocation tests
    // ============================================================

    it('should pass the stored onboarding, intent, quick action, recent data, drafts and Concierge chat to bulkDuplicateExpenses', async () => {
        // Given a user who saw the tour, chose a track intent, and has a quick action, recent currencies, recent waypoints, a transaction draft and a Concierge chat, which the copies' optimistic data is built from
        await seedStoredDuplicateData();
        const draft = {...createRandomTransaction(3), transactionID: 'draft1'};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${draft.transactionID}`, draft);
        const txn = {...createRandomTransaction(1), transactionID: '610', managedCard: false};
        mockSelectedTransactions = {[txn.transactionID]: makeSelectedTransaction({reportID: 'r1'})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`, txn);
        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        // When the user duplicates the selected expense
        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then the stored onboarding state, intent, quick action, recent currencies, recent waypoints, drafts and Concierge chat still reach bulkDuplicateExpenses
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                isSelfTourViewed: true,
                isTrackIntentUser: true,
                quickAction: STORED_QUICK_ACTION,
                policyRecentlyUsedCurrencies: STORED_RECENTLY_USED_CURRENCIES,
                recentWaypoints: STORED_RECENT_WAYPOINTS,
                conciergeChat: STORED_CONCIERGE_CHAT,
                transactionDrafts: expect.objectContaining({[draft.transactionID]: expect.objectContaining({transactionID: draft.transactionID})}),
            }),
        );
    });

    it('should call bulkDuplicateExpenses with all selected transaction IDs', async () => {
        const txn1 = {...createRandomTransaction(1), transactionID: '600', managedCard: false};
        const txn2 = {...createRandomTransaction(2), transactionID: '601', managedCard: false};

        mockSelectedTransactions = {
            '600': makeSelectedTransaction({reportID: 'r1'}),
            '601': makeSelectedTransaction({reportID: 'r2'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}600`, txn1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}601`, txn2);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledTimes(1);
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionIDs: expect.arrayContaining(['600', '601']),
            }),
        );
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('should pass defaultExpensePolicy as targetPolicy when available', async () => {
        const policyID = 'POLICY_TEAM_1';
        const teamPolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test Workspace'});
        mockDefaultExpensePolicy = teamPolicy;

        const txnID = '700';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({policyID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetPolicy: teamPolicy,
            }),
        );
    });

    it('should pass undefined targetPolicy when no defaultExpensePolicy exists', async () => {
        mockDefaultExpensePolicy = undefined;

        const txnID = '800';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetPolicy: undefined,
            }),
        );
    });

    it('should resolve policy categories and tags from defaultExpensePolicy', async () => {
        const policyID = 'POLICY_CAT_TEST';
        const teamPolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Category WS'});
        mockDefaultExpensePolicy = teamPolicy;

        const categories: PolicyCategories = {
            Food: {name: 'Food', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
            Travel: {name: 'Travel', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
        };
        const tags: PolicyTagLists = {
            Tag: {name: 'Tag', required: false, tags: {ProjectA: {name: 'ProjectA', enabled: true, 'GL Code': '', pendingAction: undefined}}, orderWeight: 1},
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, categories);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, tags);

        const txnID = '900';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false, category: 'Food'};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({policyID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetPolicy: teamPolicy,
                targetPolicyCategories: categories,
                targetPolicyTags: tags,
            }),
        );
    });

    it('should pass activePolicyExpenseChat as targetReport when it exists', async () => {
        const policyID = 'POLICY_REPORT_TEST';
        const teamPolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Report WS'});
        mockDefaultExpensePolicy = teamPolicy;

        const policyExpenseChat: Report = {
            reportID: 'pec_123',
            policyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            reportName: 'Test Workspace',
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);

        const txnID = '1000';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({policyID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetReport: expect.objectContaining({
                    reportID: policyExpenseChat.reportID,
                    policyID,
                }),
            }),
        );
    });

    it('should pass the default workspace tags as participantsPolicyTags', async () => {
        // Given a default workspace with tags and its workspace chat, which the copies go to
        const policyID = 'POLICY_PARTICIPANT_TAGS_TEST';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Tags WS'});
        const tags: PolicyTagLists = {
            Tag: {name: 'Tag', required: false, tags: {ProjectB: {name: 'ProjectB', enabled: true, 'GL Code': '', pendingAction: undefined}}, orderWeight: 1},
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, tags);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}pec_tags`, {
            reportID: 'pec_tags',
            policyID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            reportName: 'Tags Workspace',
        });
        const txn = {...createRandomTransaction(1), transactionID: '1050', managedCard: false};
        mockSelectedTransactions = {[txn.transactionID]: makeSelectedTransaction({policyID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`, txn);
        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        // When the user duplicates the selected expense
        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then the workspace's stored tags reach bulkDuplicateExpenses keyed by its policy ID
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(expect.objectContaining({participantsPolicyTags: {[policyID]: tags}}));
    });

    it('should duplicate expenses from multiple policies using the default expense policy data', async () => {
        const defaultPolicyID = 'DEFAULT_POLICY';
        const otherPolicyID = 'OTHER_POLICY';
        const teamPolicy = createMock<Policy>({id: defaultPolicyID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});
        mockDefaultExpensePolicy = teamPolicy;

        const defaultCategories: PolicyCategories = {
            Materials: {name: 'Materials', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
        };
        const otherCategories: PolicyCategories = {
            Supplies: {name: 'Supplies', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${defaultPolicyID}`, defaultCategories);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${otherPolicyID}`, otherCategories);

        const txn1 = {...createRandomTransaction(1), transactionID: '1100', managedCard: false, category: 'Materials'};
        const txn2 = {...createRandomTransaction(2), transactionID: '1101', managedCard: false, category: 'Supplies'};

        mockSelectedTransactions = {
            '1100': makeSelectedTransaction({reportID: 'r1', policyID: defaultPolicyID}),
            '1101': makeSelectedTransaction({reportID: 'r2', policyID: otherPolicyID}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1100`, txn1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1101`, txn2);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledTimes(1);
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionIDs: expect.arrayContaining(['1100', '1101']),
                targetPolicy: teamPolicy,
                targetPolicyCategories: defaultCategories,
            }),
        );
    });

    it('should pass empty categories and tags when defaultExpensePolicy is undefined', async () => {
        mockDefaultExpensePolicy = undefined;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}somePolicyID`, {
            Ignored: {name: 'Ignored', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
        });

        const txnID = '1200';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false, category: 'Ignored'};
        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetPolicy: undefined,
                targetPolicyCategories: {},
                targetPolicyTags: {},
            }),
        );
    });

    it('should include allTransactions data in bulkDuplicateExpenses call', async () => {
        const txn1 = {...createRandomTransaction(1), transactionID: '1300', managedCard: false, category: 'A', amount: 5000};
        const txn2 = {...createRandomTransaction(2), transactionID: '1301', managedCard: false, category: 'B', amount: 7500};

        mockSelectedTransactions = {
            '1300': makeSelectedTransaction({reportID: 'r1'}),
            '1301': makeSelectedTransaction({reportID: 'r2'}),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1300`, txn1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1301`, txn2);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                allTransactions: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1300`]: expect.objectContaining({transactionID: '1300', category: 'A', amount: 5000}),
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1301`]: expect.objectContaining({transactionID: '1301', category: 'B', amount: 7500}),
                }),
            }),
        );
    });

    it('should duplicate a grouped child transaction that only exists in selected transaction metadata', async () => {
        const txnID = '1302';
        const txn = {...createRandomTransaction(1), transactionID: txnID, reportID: 'report1', managedCard: false, category: 'Grouped child', amount: 9000};

        mockSelectedTransactions = {
            [txnID]: makeSelectedTransaction({reportID: 'report1', transaction: txn}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionIDs: [txnID],
                allTransactions: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`]: expect.objectContaining({transactionID: txnID, category: 'Grouped child', amount: 9000}),
                }),
            }),
        );
    });

    it('should not show duplicate option for a grouped child managed-card transaction from selected transaction metadata', async () => {
        const txnID = '1303';
        const txn = {...createRandomTransaction(1), transactionID: txnID, reportID: 'report1', managedCard: true};

        mockSelectedTransactions = {
            [txnID]: makeSelectedTransaction({reportID: 'report1', transaction: txn}),
        };

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for per-diem expense on non-default workspace', async () => {
        const defaultPolicyID = 'DEFAULT_POLICY';
        const otherPolicyID = 'OTHER_POLICY';
        mockDefaultExpensePolicy = createMock<Policy>({id: defaultPolicyID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});

        const txnID = '2100';
        const txn = {
            ...createRandomTransaction(1),
            transactionID: txnID,
            managedCard: false,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL}},
        };

        const report: Report = {
            reportID: 'r_other',
            policyID: otherPolicyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Other WS Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r_other`, report);

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({reportID: 'r_other', policyID: otherPolicyID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for transaction with custom unit out of policy violation', async () => {
        const txnID = '2200';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${txnID}`, [{name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}]);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for distance expense from archived report', async () => {
        const txnID = '2300';
        const reportID = 'r_archived';
        const txn = {
            ...createRandomDistanceRequestTransaction(1),
            transactionID: txnID,
            managedCard: false,
        };

        const report: Report = {
            reportID,
            policyID: 'policy1',
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Archived Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {private_isArchived: new Date().toISOString()});

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({reportID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for distance expense from DM chat', async () => {
        const defaultPolicyID = 'DEFAULT_POLICY';
        mockDefaultExpensePolicy = createMock<Policy>({id: defaultPolicyID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});

        const txnID = '2400';
        const expenseReportID = 'r_expense_dm';
        const chatReportID = 'r_chat_dm';
        const txn = {
            ...createRandomDistanceRequestTransaction(1),
            transactionID: txnID,
            managedCard: false,
        };

        const policyExpenseChat: Report = {
            reportID: 'pec_dm',
            policyID: defaultPolicyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            reportName: 'Default WS',
        };
        const chatReport: Report = {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            reportName: 'DM Chat',
        };
        const expenseReport: Report = {
            reportID: expenseReportID,
            policyID: defaultPolicyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID,
            reportName: 'DM Expense',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({reportID: expenseReportID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option when all selected transactions are scanning', async () => {
        const txnID = '1400';
        const txn = {
            ...createRandomTransaction(1),
            transactionID: txnID,
            managedCard: false,
            merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            modifiedMerchant: '',
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_READY, source: 'test.jpg'},
        };

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));

        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));
        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for unreported per diem expense (no policyID on report)', async () => {
        const defaultPolicyID = 'DEFAULT_POLICY';
        mockDefaultExpensePolicy = createMock<Policy>({id: defaultPolicyID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});

        const txnID = '2500';
        const txn = {
            ...createRandomTransaction(1),
            transactionID: txnID,
            managedCard: false,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {dates: {start: '2026-03-01', end: '2026-03-05'}},
                },
            },
        };

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should not show duplicate option for unreported distance expense when policy expense chat exists', async () => {
        const defaultPolicyID = 'DEFAULT_POLICY';
        mockDefaultExpensePolicy = createMock<Policy>({id: defaultPolicyID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});

        const txnID = '2600';
        const txn = {
            ...createRandomDistanceRequestTransaction(1),
            transactionID: txnID,
            managedCard: false,
        };

        const policyExpenseChat: Report = {
            reportID: 'pec_unreported',
            policyID: defaultPolicyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            reportName: 'Default WS',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID})};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeUndefined();
    });

    it('should show modal instead of duplicating when more than 50 expenses are selected', async () => {
        const selected: SelectedTransactions = {};
        const mergePromises: Array<Promise<void>> = [];
        for (let i = 0; i < CONST.SEARCH.BULK_DUPLICATE_LIMIT + 1; i++) {
            const txnID = `limit_${i}`;
            selected[txnID] = makeSelectedTransaction({reportID: `r_limit_${i}`});
            mergePromises.push(
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, {
                    ...createRandomTransaction(i),
                    transactionID: txnID,
                    managedCard: false,
                }),
            );
            mergePromises.push(
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r_limit_${i}`, {
                    reportID: `r_limit_${i}`,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                } as Report),
            );
        }
        await Promise.all(mergePromises);
        mockSelectedTransactions = selected;

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'common.duplicateExpense',
                prompt: 'iou.bulkDuplicateLimit',
            }),
        );
    });

    it('should call clearSelectedTransactions with no arguments after bulk duplicate on search page', async () => {
        const txnID = '2700';
        const txn = {...createRandomTransaction(1), transactionID: txnID, managedCard: false};

        mockSelectedTransactions = {[txnID]: makeSelectedTransaction()};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicate({queryJSON: baseQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateExpenses).toHaveBeenCalledTimes(1);
        expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(1);
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith();
    });
});

describe('useBulkDuplicateAction - source report target', () => {
    const defaultPolicy = createMock<Policy>({id: 'DEFAULT_POLICY', type: CONST.POLICY.TYPE.TEAM, name: 'Default WS', role: CONST.POLICY.ROLE.USER});
    const sourcePolicy = createMock<Policy>({id: 'SOURCE_POLICY', type: CONST.POLICY.TYPE.TEAM, name: 'Source WS', role: CONST.POLICY.ROLE.USER, autoReporting: false});
    const defaultPolicyExpenseChat: Report = {
        reportID: 'default_pec',
        policyID: defaultPolicy.id,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        iouReportID: 'newest_report',
    };
    const sourceChatReport: Report = {
        reportID: 'source_chat',
        policyID: sourcePolicy.id,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    };
    const sourceReport: Report = {
        reportID: 'source_report',
        policyID: sourcePolicy.id,
        chatReportID: sourceChatReport.reportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockDefaultExpensePolicy = defaultPolicy;
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${defaultPolicyExpenseChat.reportID}`, defaultPolicyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`, sourcePolicy);
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('should target the source report and its policy when every selected expense is on it and it can accept them', async () => {
        // Given two expenses selected on an open expense report that is not the one the default workspace chat points at
        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3000`]: {...createRandomTransaction(1), transactionID: '3000', reportID: sourceReport.reportID},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3001`]: {...createRandomTransaction(2), transactionID: '3001', reportID: sourceReport.reportID},
        };

        // When the selection is bulk duplicated from that report
        const {result} = renderHookWithProvider(() =>
            useBulkDuplicateAction({
                selectedTransactionsKeys: ['3000', '3001'],
                allTransactions,
                allReports: undefined,
                searchData: undefined,
                sourceReport,
                sourceChatReport,
                sourcePolicy,
            }),
        );
        await waitFor(() => expect(result.current).toBeDefined());
        await act(async () => {
            await result.current();
        });

        // Then the copies go to the source report on its own policy, like the single-expense duplicate
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetReport: expect.objectContaining({reportID: sourceReport.reportID}),
                targetPolicy: expect.objectContaining({id: sourcePolicy.id}),
            }),
        );
    });

    it('should fall back to the default workspace chat when a selected expense is not on the source report', async () => {
        // Given a selection where one expense lives on a different report
        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3100`]: {...createRandomTransaction(1), transactionID: '3100', reportID: sourceReport.reportID},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3101`]: {...createRandomTransaction(2), transactionID: '3101', reportID: 'other_report'},
        };

        // When the selection is bulk duplicated
        const {result} = renderHookWithProvider(() =>
            useBulkDuplicateAction({
                selectedTransactionsKeys: ['3100', '3101'],
                allTransactions,
                allReports: undefined,
                searchData: undefined,
                sourceReport,
                sourceChatReport,
                sourcePolicy,
            }),
        );
        await waitFor(() => expect(result.current).toBeDefined());
        await act(async () => {
            await result.current();
        });

        // Then the copies keep the existing routing to the default workspace chat and policy
        expect(bulkDuplicateExpenses).toHaveBeenCalledWith(
            expect.objectContaining({
                targetReport: expect.objectContaining({reportID: defaultPolicyExpenseChat.reportID}),
                targetPolicy: expect.objectContaining({id: defaultPolicy.id}),
            }),
        );
    });

    it('should open the restricted action page instead of duplicating when the source policy has restricted billing', async () => {
        // Given the source workspace's owner is past their billing grace period, while the default workspace is still usable
        const restrictedOwnerAccountID = 4242;
        const restrictedSourcePolicy = {...sourcePolicy, ownerAccountID: restrictedOwnerAccountID};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`, restrictedSourcePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${restrictedOwnerAccountID}`, {value: Math.floor(Date.now() / 1000) - 3 * 24 * 60 * 60});
        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3200`]: {...createRandomTransaction(1), transactionID: '3200', reportID: sourceReport.reportID},
        };

        // When an expense on the source report is bulk duplicated
        const {result} = renderHookWithProvider(() =>
            useBulkDuplicateAction({
                selectedTransactionsKeys: ['3200'],
                allTransactions,
                allReports: undefined,
                searchData: undefined,
                sourceReport,
                sourceChatReport,
                sourcePolicy: restrictedSourcePolicy,
            }),
        );
        await waitFor(() => expect(result.current).toBeDefined());
        await act(async () => {
            await result.current();
        });

        // Then the user is sent to the restricted action page for the source workspace, like the single-expense duplicate, and no copy is written
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(sourcePolicy.id));
        expect(bulkDuplicateExpenses).not.toHaveBeenCalled();
    });

    it('should open the restricted action page for the default workspace when the copies fall back to it and its billing is restricted', async () => {
        // Given the default workspace's owner is past their billing grace period, and a selection on the report view that spans two reports,
        // so the copies can't stay on the source report and fall back to the default workspace chat
        const restrictedOwnerAccountID = 4343;
        mockDefaultExpensePolicy = {...defaultPolicy, ownerAccountID: restrictedOwnerAccountID};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${restrictedOwnerAccountID}`, {value: Math.floor(Date.now() / 1000) - 3 * 24 * 60 * 60});
        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3300`]: {...createRandomTransaction(1), transactionID: '3300', reportID: sourceReport.reportID},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3301`]: {...createRandomTransaction(2), transactionID: '3301', reportID: 'other_report'},
        };

        // When the selection is bulk duplicated
        const {result} = renderHookWithProvider(() =>
            useBulkDuplicateAction({
                selectedTransactionsKeys: ['3300', '3301'],
                allTransactions,
                allReports: undefined,
                searchData: undefined,
                sourceReport,
                sourceChatReport,
                sourcePolicy,
            }),
        );
        await waitFor(() => expect(result.current).toBeDefined());
        await act(async () => {
            await result.current();
        });

        // Then the user is sent to the restricted action page for the default workspace the copies would go to, and no copy is written
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(defaultPolicy.id));
        expect(bulkDuplicateExpenses).not.toHaveBeenCalled();
    });
});

describe('useSearchBulkActions - duplicate report option', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockSelectedTransactions = {};
        mockSelectedReports = [];
        mockAreAllMatchingItemsSelected = false;
        mockDefaultExpensePolicy = undefined;

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    // ============================================================
    // Visibility tests
    // ============================================================

    it('should show duplicate report option for a single expense report owned by current user', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        const report: Report = {
            reportID: 'report1',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Test Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, report);

        mockSelectedTransactions = {txn1: makeSelectedTransaction({reportID: 'report1', policyID})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', policyID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            const opt = result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT);
            expect(opt).toBeDefined();
        });
    });

    it('should show duplicate report option for multiple expense reports owned by current user', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        for (const reportID of ['rpt1', 'rpt2', 'rpt3']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                policyID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: `Report ${reportID}`,
            });
        }

        mockSelectedTransactions = {
            txn1: makeSelectedTransaction({reportID: 'rpt1', policyID}),
            txn2: makeSelectedTransaction({reportID: 'rpt2', policyID}),
            txn3: makeSelectedTransaction({reportID: 'rpt3', policyID}),
        };
        mockSelectedReports = [makeSelectedReport({reportID: 'rpt1', policyID}), makeSelectedReport({reportID: 'rpt2', policyID}), makeSelectedReport({reportID: 'rpt3', policyID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeDefined();
        });
    });

    it('should not show duplicate report option when no default expense policy exists', async () => {
        mockDefaultExpensePolicy = undefined;

        const report: Report = {
            reportID: 'report1',
            policyID: 'policy1',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Test Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, report);

        mockSelectedTransactions = {txn1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport()];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    it.each([
        ['shows', 'can still receive reports', {}, true, true],
        ['hides', 'is archived', {archivedDate: '2024-01-01'}, true, false],
        ['hides', "can still receive reports but its chat isn't loaded", {}, false, false],
    ])('%s the duplicate report option without a default workspace when the report workspace %s', async (_, __, policyOverrides, isChatLoaded, shouldShow) => {
        // Given no single default workspace (for example an archived default with two eligible workspaces left), and a report on a workspace the user belongs to
        mockDefaultExpensePolicy = undefined;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            ...createMock<Policy>({id: 'policy1', type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER, name: 'Test WS'}),
            ...policyOverrides,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, {
            reportID: 'report1',
            policyID: 'policy1',
            chatReportID: 'chat1',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Test Report',
        });
        if (isChatLoaded) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}chat1`, {
                reportID: 'chat1',
                policyID: 'policy1',
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
        }
        mockSelectedTransactions = {txn1: makeSelectedTransaction({reportID: 'report1', policyID: 'policy1'})};
        mockSelectedReports = [makeSelectedReport({reportID: 'report1', policyID: 'policy1', chatReportID: 'chat1'})];

        // When the bulk actions are built for the selection
        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        // Then the option is offered only when the copy can stay on the report's own workspace, which needs the workspace to receive reports and its chat to be the copy's parent
        const option = result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT);
        expect(!!option).toBe(shouldShow);
    });

    it('should not show duplicate report option on expense (non-report) search type', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        const report: Report = {
            reportID: 'report1',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Test Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, report);

        mockSelectedTransactions = {txn1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport()];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: baseQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    it('should not show duplicate report option when current user is not the submitter', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        const otherUserAccountID = 9999;
        const report: Report = {
            reportID: 'report1',
            policyID,
            ownerAccountID: otherUserAccountID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Not My Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report1`, report);

        mockSelectedTransactions = {txn1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({ownerAccountID: otherUserAccountID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    it('should not show duplicate report option when one selected report is not an expense report', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        const expenseReport: Report = {
            reportID: 'rpt1',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Expense Report',
        };
        const iouReport: Report = {
            reportID: 'rpt2',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.IOU,
            reportName: 'IOU Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rpt1`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rpt2`, iouReport);

        mockSelectedTransactions = {
            txn1: makeSelectedTransaction({reportID: 'rpt1', policyID}),
            txn2: makeSelectedTransaction({reportID: 'rpt2', policyID}),
        };
        mockSelectedReports = [makeSelectedReport({reportID: 'rpt1', policyID}), makeSelectedReport({reportID: 'rpt2', policyID, type: CONST.REPORT.TYPE.IOU})];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    it('should not show duplicate report option when no reports are selected', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        mockSelectedReports = [];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    it('should not show duplicate report option when one report has undefined reportID', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        const report: Report = {
            reportID: 'rpt1',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Valid Report',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rpt1`, report);

        mockSelectedTransactions = {
            txn1: makeSelectedTransaction({reportID: 'rpt1', policyID}),
            txn2: makeSelectedTransaction({reportID: undefined, policyID}),
        };
        mockSelectedReports = [makeSelectedReport({reportID: 'rpt1', policyID}), makeSelectedReport({reportID: undefined, policyID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}));
        await waitFor(() => expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0));

        expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeUndefined();
    });

    // ============================================================
    // Invocation tests
    // ============================================================

    it('should call bulkDuplicateReports with correct reportIDs when invoked', async () => {
        const policyID = 'policy1';
        const teamPolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});
        mockDefaultExpensePolicy = teamPolicy;

        for (const reportID of ['rpt1', 'rpt2']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                policyID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: `Report ${reportID}`,
            });
        }

        mockSelectedTransactions = {
            txn1: makeSelectedTransaction({reportID: 'rpt1', policyID}),
            txn2: makeSelectedTransaction({reportID: 'rpt2', policyID}),
        };
        mockSelectedReports = [makeSelectedReport({reportID: 'rpt1', policyID}), makeSelectedReport({reportID: 'rpt2', policyID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicateReport({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(bulkDuplicateReports).toHaveBeenCalledTimes(1);
        expect(bulkDuplicateReports).toHaveBeenCalledWith(
            expect.objectContaining({
                selectedReports: expect.arrayContaining([expect.objectContaining({reportID: 'rpt1'}), expect.objectContaining({reportID: 'rpt2'})]),
                defaultExpensePolicy: teamPolicy,
            }),
        );
    });

    it('should clear selected transactions after invoking duplicate report', async () => {
        const policyID = 'policy1';
        mockDefaultExpensePolicy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.TEAM, name: 'Test WS'});

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rpt1`, {
            reportID: 'rpt1',
            policyID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Report',
        });

        mockSelectedTransactions = {txn1: makeSelectedTransaction({reportID: 'rpt1', policyID})};
        mockSelectedReports = [makeSelectedReport({reportID: 'rpt1', policyID})];

        const {result} = renderHookWithProvider(() => useSearchBulkActionsWithDuplicateReport({queryJSON: expenseReportQueryJSON}));

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)).toBeDefined();
        });

        await act(async () => {
            result.current.headerButtonsOptions.find((o) => o.value === CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(undefined, true);
    });
});
