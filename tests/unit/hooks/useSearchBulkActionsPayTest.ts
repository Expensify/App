import {act, renderHook, waitFor} from '@testing-library/react-native';

import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import type useBankPaySkippedModal from '@hooks/useBankPaySkippedModal';
import useBulkPayOptions from '@hooks/useBulkPayOptions';
import useSearchBulkActions from '@hooks/useSearchBulkActions';
import type {SearchHeaderOptionValue} from '@hooks/useSearchBulkActions';

import {payBill} from '@libs/actions/BillPay';
import {followGlobalReimbursementsBulkPay} from '@libs/actions/GlobalReimbursementsBulkPay';
import {payInvoice, payMoneyRequest, savePreferredPaymentMethod} from '@libs/actions/IOU/PayMoneyRequest';
import type * as PayMoneyRequestActions from '@libs/actions/IOU/PayMoneyRequest';
import {openPaymentMethods} from '@libs/actions/PaymentMethods';
import {moveIOUReportToPolicy} from '@libs/actions/Report';
import {getLastPolicyPaymentMethod, getSearchPayOnyxData, queueBulkPayReports, queueBulkPaySelectedReports} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import {getWiseQuote} from '@libs/actions/Wise';
import Navigation from '@libs/Navigation/Navigation';
import type * as NetworkState from '@libs/NetworkState';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import type * as SubscriptionUtilsModule from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccount, Report} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';

// The Pay option is shown only when getPayOption enables it and useBulkPayOptions returns at least one payment option.
// Both are driven from these module-level flags so each test can toggle them independently.
let mockShouldEnableBulkPayOption = true;
let mockBulkPayButtonOptions: Array<Record<string, unknown>> = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];

// The real check runs so the tests cover the beta gate and the bank account rules, not just the modal
jest.mock('@libs/actions/IOU/PayMoneyRequest', () => ({
    payMoneyRequest: jest.fn(),
    payInvoice: jest.fn(),
    savePreferredPaymentMethod: jest.fn(),
    getBankAccountToSetUpBeforePaying: jest.requireActual<typeof PayMoneyRequestActions>('@libs/actions/IOU/PayMoneyRequest').getBankAccountToSetUpBeforePaying,
}));

jest.mock('@libs/actions/BillPay', () => ({
    payBill: jest.fn(),
}));

// On iOS the offline modal is deferred until the payment popover finishes dismissing (via TransitionTracker),
// which never fires under Jest. Invoke the callback synchronously so we can assert the modal opens.
const mockDeferModalPresentation = jest.fn((presentModal: () => void) => presentModal());
jest.mock('@libs/deferModalPresentationAfterPopoverDismiss', () => ({
    __esModule: true,
    default: (presentModal: () => void) => mockDeferModalPresentation(presentModal),
}));

type WiseQuoteCarouselModalOptions = {onConfirm: (wiseQuoteIDsByReportID: Record<string, string>) => void};
const mockShowWiseQuoteCarouselModal = jest.fn<Promise<{action: ValueOf<typeof ModalActions>}>, [WiseQuoteCarouselModalOptions]>(() => Promise.resolve({action: ModalActions.CLOSE}));
jest.mock('@hooks/useWiseQuoteConfirmModal', () => ({
    __esModule: true,
    default: () => ({showWiseQuoteConfirmModal: jest.fn(), showWiseQuoteCarouselModal: mockShowWiseQuoteCarouselModal}),
}));

jest.mock('@libs/actions/Wise', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Wise'),
    getWiseQuote: jest.fn(),
}));

// The modal that lists the unpaid reports shows once the payments have a response, so these tests check what bulk pay hands over to it
jest.mock('@libs/actions/GlobalReimbursementsBulkPay', () => ({
    followGlobalReimbursementsBulkPay: jest.fn(),
}));

let mockIsNetworkOffline = false;
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkState>('@libs/NetworkState'),
    getIsOffline: () => mockIsNetworkOffline,
}));

// Only the leader tab sends the queued requests, so the tests choose which tab pays
let mockIsClientTheLeader = true;
jest.mock('@libs/ActiveClientManager', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ActiveClientManager'),
    isClientTheLeader: () => mockIsClientTheLeader,
}));

let mockShouldConfirmWiseQuote = false;
// Bulk pay asks for quotes report by report, so a test can leave some reports out
let mockReportIDsWithoutQuote = new Set<string>();
jest.mock('@libs/BankAccountUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/BankAccountUtils'),
    shouldConfirmWiseQuoteBeforePaying: () => mockShouldConfirmWiseQuote,
    shouldGetWiseQuote: ({iouReport}: {iouReport?: {reportID: string}}) => mockShouldConfirmWiseQuote && !(iouReport && mockReportIDsWithoutQuote.has(iouReport.reportID)),
}));

jest.mock('@libs/actions/Search', () => {
    const actualSearch = jest.requireActual<typeof SearchActions>('@libs/actions/Search');
    return {
        openSearchCardFiltersPage: jest.fn(),
        getExportTemplates: jest.fn(() => ({customTemplates: [], defaultTemplates: []})),
        exportSearchItemsToCSV: jest.fn(),
        queueExportSearchItemsToCSV: jest.fn(),
        queueExportSearchWithTemplate: jest.fn(),
        queueBulkPayReports: jest.fn(),
        queueBulkPaySelectedReports: jest.fn(),
        getSearchApproveOnyxData: jest.fn(() => ({})),
        getSearchPayOnyxData: jest.fn(() => ({})),
        bulkDeleteReports: jest.fn(),
        getLastPolicyBankAccountID: jest.fn(),
        getLastPolicyPaymentMethod: jest.fn(),
        getPayMoneyOnSearchInvoiceParams: jest.fn(),
        getPayOption: jest.fn(() => ({shouldEnableBulkPayOption: mockShouldEnableBulkPayOption, isFirstTimePayment: false})),
        getReportType: jest.fn(),
        getTotalFormattedAmount: jest.fn(() => ''),
        isCurrencySupportWalletBulkPay: jest.fn(() => false),
        payMoneyRequestOnSearch: jest.fn(),
        submitMoneyRequestOnSearch: jest.fn(),
        unholdMoneyRequestOnSearch: jest.fn(),
        getChatReportWithFallback: actualSearch.getChatReportWithFallback,
        getReportFromSearchSnapshot: actualSearch.getReportFromSearchSnapshot,
        getReportActionsFromSearchSnapshot: actualSearch.getReportActionsFromSearchSnapshot,
        getPolicyFromSearchSnapshot: actualSearch.getPolicyFromSearchSnapshot,
        resolveSearchPayPaymentMethod: actualSearch.resolveSearchPayPaymentMethod,
        isStandardIOUPaymentType: actualSearch.isStandardIOUPaymentType,
    };
});

const mockLogInfo = jest.fn();
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {
        info: (...args: unknown[]) => {
            mockLogInfo(...args);
        },
        warn: jest.fn(),
    },
}));

jest.mock('@libs/actions/MergeTransaction', () => ({
    setupMergeTransactionDataAndNavigate: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses.ts', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    deleteAppReport: jest.fn(),
    exportReportToPDF: jest.fn(),
    markAsManuallyExported: jest.fn(),
    moveIOUReportToPolicy: jest.fn(),
    moveIOUReportToPolicyAndInviteSubmitter: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@libs/SubscriptionUtils', () => ({
    ...jest.requireActual<typeof SubscriptionUtilsModule>('@libs/SubscriptionUtils'),
    shouldRestrictUserBillableActions: jest.fn(() => false),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => '/test'),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: (key: string) => key,
        localeCompare: (first: string, second: string) => first && second,
        formatPhoneNumber: (phone: string) => phone,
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

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));

const mockShowConfirmModal = jest.fn((): Promise<{action: ValueOf<typeof ModalActions>}> => Promise.resolve({action: ModalActions.CLOSE}));
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

let mockEnabledBetas = new Set<string>();
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.has(beta), isBetaEnabledOrUnknown: (beta: string) => mockEnabledBetas.has(beta)}),
}));

jest.mock('@hooks/useSelfDMReport', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useBulkPayOptions', () => ({
    __esModule: true,
    default: jest.fn(() => ({bulkPayButtonOptions: mockBulkPayButtonOptions, latestBankItems: []})),
}));

type ShowBankPaySkippedModal = ReturnType<typeof useBankPaySkippedModal>['showBankPaySkippedModal'];
const mockShowBankPaySkippedModal = jest.fn<ReturnType<ShowBankPaySkippedModal>, Parameters<ShowBankPaySkippedModal>>();
jest.mock('@hooks/useBankPaySkippedModal', () => ({
    __esModule: true,
    default: () => ({showBankPaySkippedModal: mockShowBankPaySkippedModal}),
}));

const mockPayReportsViaABA = jest.fn();
const mockPayAllMatchingReportsViaABA = jest.fn();
const mockShowDifferentWorkspacesError = jest.fn();
jest.mock('@hooks/usePayViaABA', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        payReportsViaABA: mockPayReportsViaABA,
        payAllMatchingReportsViaABA: mockPayAllMatchingReportsViaABA,
        showDifferentWorkspacesError: mockShowDifferentWorkspacesError,
        isDownloadingABAFile: false,
    })),
}));

jest.mock('@libs/actions/PaymentMethods', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/PaymentMethods'),
    openPaymentMethods: jest.fn(),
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
let mockSelectedTransactions: SelectedTransactions = {};
let mockExcludedTransactions: SelectedTransactions = {};
let mockSelectedReports: SelectedReports[] = [];
let mockAreAllMatchingItemsSelected = false;
let mockCurrentSearchResults: {data: Record<string, unknown>; search: Record<string, unknown>} | undefined;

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
        selectAllMatchingItems: jest.fn(),
    }),
}));

const CURRENT_USER_ACCOUNT_ID = 1;
const RESTRICTED_POLICY_OWNER_ACCOUNT_ID = 2;

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        login: 'test@example.com',
        accountID: CURRENT_USER_ACCOUNT_ID,
        email: 'test@example.com',
    })),
}));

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

const expenseQueryJSON: SearchQueryJSON = {
    ...expenseReportQueryJSON,
    inputQuery: 'type:expense status:all',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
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
        action: CONST.SEARCH.ACTION_TYPES.PAY,
        reportID: '1',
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
        reportID: '1',
        policyID: 'policy1',
        chatReportID: undefined,
        total: 100,
        action: CONST.SEARCH.ACTION_TYPES.PAY,
        canPay: true,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        ...overrides,
    };
}

function makeBankAccount(bankAccountID: number, accountNumber: string, isGlobalReimbursementEnabled: boolean): BankAccount {
    return {
        accountData: {
            bankAccountID,
            accountNumber,
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            additionalData: {currency: CONST.CURRENCY.USD, isGlobalReimbursementEnabled},
        },
        bankCountry: 'US',
        bankCurrency: CONST.CURRENCY.USD,
    };
}

function getPayOptionFromResult(options: Array<DropdownOption<SearchHeaderOptionValue>>): DropdownOption<SearchHeaderOptionValue> | undefined {
    return options.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.PAY);
}

describe('useSearchBulkActions - Pay option', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockBulkPayButtonOptions = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        jest.mocked(shouldRestrictUserBillableActions).mockImplementation(() => false);
        await Onyx.clear();
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [];

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            id: 'policy1',
            role: CONST.POLICY.ROLE.ADMIN,
        });
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('shows the Pay option when online', async () => {
        // Given a payable selected transaction while the user is online (set up in beforeEach)

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the Pay option should be offered because the selection is payable and nothing blocks the payment
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
    });

    it('still shows the Pay option when offline', async () => {
        // Given a payable selected transaction while the user is offline
        mockIsOffline = true;

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then the Pay option should still be offered because being offline only defers the payment
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
    });

    it('opens the offline modal instead of paying when Pay is selected offline', async () => {
        // Given a payable selected transaction while the user is offline
        mockIsOffline = true;

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user selects the Pay option from the header dropdown
        const payOption = getPayOptionFromResult(result.current.headerButtonsOptions);
        await act(async () => {
            await payOption?.onSelected?.();
        });

        // Then the offline modal should open and no payment should be triggered because the main Pay option doesn't name a
        // payment method, and only Mark as paid can be queued offline
        expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.youAppearToBeOffline', prompt: 'common.offlinePrompt'}));
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });

    it('moves an IOU report to the paying workspace once when several of its expenses are selected', async () => {
        // Given two selected expenses of the same IOU report, paid through workspace policy1
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.IOU, chatReportID: '2'});
        mockSelectedTransactions = {tx1: makeSelectedTransaction(), tx2: makeSelectedTransaction()};
        // The last payment method of an IOU paid through a workspace is that workspace's ID
        await Onyx.merge(ONYXKEYS.NVP_LAST_PAYMENT_METHOD, {policy1: 'policy1'});
        jest.mocked(getLastPolicyPaymentMethod).mockImplementation(jest.requireActual<typeof SearchActions>('@libs/actions/Search').getLastPolicyPaymentMethod);
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user selects bulk Pay
        await act(async () => {
            await getPayOptionFromResult(result.current.headerButtonsOptions)?.onSelected?.();
        });

        // Then the report moves once, because a second move fails and its rollback would undo the first
        expect(moveIOUReportToPolicy).toHaveBeenCalledTimes(1);
    });

    it('queues a server-side bulk payment instead of paying per report when all matching items are selected', async () => {
        // Given "Select all" is checked, so the selection can span more reports than are loaded on the current page
        mockAreAllMatchingItemsSelected = true;
        // Mark as paid is the only option offered in this mode
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user selects the Pay option
        const payOption = getPayOptionFromResult(result.current.headerButtonsOptions);
        await act(async () => {
            await payOption?.onSelected?.();
        });

        // Then the payment is handed to the backend via the search query (which covers every page), not looped per loaded report
        expect(queueBulkPayReports).toHaveBeenCalledTimes(1);
        expect(queueBulkPayReports).toHaveBeenCalledWith(expect.any(String), undefined);
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('excludes deselected reports from an all-matching bulk payment', async () => {
        mockAreAllMatchingItemsSelected = true;
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'excluded-report'})};
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        const payOption = getPayOptionFromResult(result.current.headerButtonsOptions);
        await act(async () => {
            await payOption?.onSelected?.();
        });

        const serializedQuery = jest.mocked(queueBulkPayReports).mock.calls.at(0)?.at(0);
        expect(serializedQuery).toBeDefined();
        expect(serializedQuery).toContain('-reportID:excluded-report');
    });

    it('hides unsupported server bulk actions such as Pay and Approve under Select all on a bill search', async () => {
        // Given every matching bill is selected on a bill search, which Auth's QueueBulk* commands reject
        mockAreAllMatchingItemsSelected = true;
        mockSelectedReports = [makeSelectedReport({canApprove: true, canPay: true})];
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        const billQueryJSON: SearchQueryJSON = {
            ...expenseReportQueryJSON,
            inputQuery: 'type:bill status:all',
            type: CONST.SEARCH.DATA_TYPES.BILL,
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE, right: CONST.SEARCH.DATA_TYPES.BILL},
        };

        // When the bulk action bar builds options for the all-matching bill selection
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: billQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT)).toBe(true);
        });

        // Then Pay and Approve are omitted while Export remains available, and confirming payment does not call QueueBulkPayReports
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
        expect(result.current.headerButtonsOptions.some((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.APPROVE)).toBe(false);
        act(() => result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE));
        expect(queueBulkPayReports).not.toHaveBeenCalled();
    });

    it('pays every matching report under Select all in an expense search with nothing unchecked', async () => {
        // Given every matching expense selected on the Expenses search, none of them unchecked
        mockAreAllMatchingItemsSelected = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When Pay is selected
        await act(async () => {
            await getPayOptionFromResult(result.current.headerButtonsOptions)?.onSelected?.();
        });

        // Then the search itself is sent, since it holds exactly what is selected
        expect(queueBulkPayReports).toHaveBeenCalledTimes(1);
    });

    it('hides the Pay option under Select all in an expense search once an expense is unchecked, since paying its report would pay it too', async () => {
        // Given every matching expense selected on the Expenses search, then one of them unchecked
        mockAreAllMatchingItemsSelected = true;
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'report-with-unchecked-expense'})};
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];

        // When the bulk actions are built
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(result.current.headerButtonsOptions.length).toBeGreaterThan(0);
        });

        // Then Pay is not offered, since a report cannot leave out one of its expenses
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
    });

    it('keeps the Pay option under Select all when getPayOption rejects the loaded page', async () => {
        // Given "Select all" with at least one payable report loaded, but getPayOption rejecting the selection.
        // getPayOption compares getReportType() across the payable subset, which reads live Onyx and returns
        // undefined for reports the viewer never opened, so it says "no" for reasons that don't apply to the
        // full query the backend will re-resolve.
        mockAreAllMatchingItemsSelected = true;
        mockShouldEnableBulkPayOption = false;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockSelectedReports = [makeSelectedReport({canPay: true}), makeSelectedReport({reportID: '2', canPay: false})];

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Pay is still offered, because eligibility for a select-all is decided server-side from the query
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
    });

    it('keeps the Pay option under Select all when a loaded transaction is held', async () => {
        // Given "Select all" where one expense on the loaded page is held. The hold says nothing about the
        // reports on the pages that were never loaded, so it must not drop Pay for the whole query.
        mockAreAllMatchingItemsSelected = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockSelectedTransactions = {tx1: makeSelectedTransaction({isHeld: true})};
        mockSelectedReports = [makeSelectedReport({canPay: true})];

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then Pay is still offered
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
    });

    it('queues the Select all payment when only a report that cannot be paid is in a restricted workspace', async () => {
        // Given "Select all" where report 2 cannot be paid and its workspace has billing restrictions
        mockAreAllMatchingItemsSelected = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockSelectedReports = [makeSelectedReport({canPay: true}), makeSelectedReport({reportID: '2', policyID: 'policy2', canPay: false, action: CONST.SEARCH.ACTION_TYPES.VIEW})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy2`, {id: 'policy2', role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: RESTRICTED_POLICY_OWNER_ACCOUNT_ID});
        jest.mocked(shouldRestrictUserBillableActions).mockImplementation((policy) => policy?.ownerAccountID === RESTRICTED_POLICY_OWNER_ACCOUNT_ID);

        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user selects the Pay option
        await act(async () => {
            await getPayOptionFromResult(result.current.headerButtonsOptions)?.onSelected?.();
        });

        // Then the payment is queued, because report 2 is not one that gets paid
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(queueBulkPayReports).toHaveBeenCalledTimes(1);
    });

    it('hides the Pay option under Select all when no loaded report is payable', async () => {
        // Given "Select all" where every report on the loaded page is view-only. That is the one honest signal
        // the loaded page gives us that the query has nothing to pay.
        mockAreAllMatchingItemsSelected = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockSelectedReports = [makeSelectedReport({canPay: false}), makeSelectedReport({reportID: '2', canPay: false})];

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });

        // Then Pay is hidden
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
    });

    it('hides the Pay option when bulk pay is not enabled', async () => {
        // Given a selection for which bulk pay is not enabled (getPayOption rejected it)
        mockShouldEnableBulkPayOption = false;

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });

        // Then the Pay option should be hidden because offering it would let the user attempt a payment that cannot succeed
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
    });

    it('hides the Pay option when a held expense sits in any selected report', async () => {
        // Given two selected reports where only the second one contains a held expense and cannot be paid
        mockSelectedReports = [makeSelectedReport({reportID: '1', canPay: true}), makeSelectedReport({reportID: '2', canPay: false})];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: '1'}),
            tx2: makeSelectedTransaction({reportID: '2', isHeld: true, action: CONST.SEARCH.ACTION_TYPES.VIEW}),
        };

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });

        // Then Pay is hidden, the same way a held expense in any selected report hides Approve
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
    });

    it('hides the Pay option when a held expense sits in a report that is being paid', async () => {
        // Given a selection whose only payable report contains a held expense
        mockSelectedReports = [makeSelectedReport({reportID: '1', canPay: true})];
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: '1', isHeld: true})};

        // When the bulk actions hook computes the header dropdown options
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        await waitFor(() => {
            expect(result.current.headerButtonsOptions).toBeDefined();
        });

        // Then Pay is hidden, because the hold blocks the payment the user would be making
        expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeUndefined();
    });

    describe('while offline', () => {
        beforeEach(async () => {
            mockIsOffline = true;
            mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
            mockSelectedReports = [makeSelectedReport({chatReportID: '2'})];
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '2', policyID: 'policy1'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {reportID: '2', type: CONST.REPORT.TYPE.CHAT, policyID: 'policy1'});
        });

        async function markAsPaid() {
            const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
            await waitFor(() => {
                expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
            });
            await act(async () => {
                result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            });
        }

        it('marks the selected report as paid', async () => {
            // Given an approved expense report selected in Ready to pay (set up in beforeEach)

            // When the user picks Mark as paid from the bulk Pay submenu
            await markAsPaid();

            // Then the report is paid optimistically, because Mark as paid only records a payment made outside
            // Expensify, so it can be queued and sent when the user reconnects
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
            expect(payMoneyRequest).toHaveBeenCalledTimes(1);
            expect(payMoneyRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    iouReport: expect.objectContaining({reportID: '1'}),
                }),
            );
            expect(mockClearSelectedTransactions).toHaveBeenCalled();
        });

        it('marks the selected invoice as paid', async () => {
            // Given an invoice selected in Ready to pay whose invoice room is loaded
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {type: CONST.REPORT.TYPE.INVOICE});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {chatType: CONST.REPORT.CHAT_TYPE.INVOICE});

            // When the user picks Mark as paid from the bulk Pay submenu
            await markAsPaid();

            // Then the invoice is paid optimistically through the invoice flow, because invoices are paid with a
            // different command than expense reports
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
            expect(payMoneyRequest).not.toHaveBeenCalled();
            expect(payInvoice).toHaveBeenCalledTimes(1);
            expect(payInvoice).toHaveBeenCalledWith(
                expect.objectContaining({
                    paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    invoiceReport: expect.objectContaining({reportID: '1'}),
                }),
            );
        });

        it('shows the offline modal when marking all matching reports as paid', async () => {
            // Given "Select all" is checked
            mockAreAllMatchingItemsSelected = true;

            // When the user picks Mark as paid from the bulk Pay submenu
            await markAsPaid();

            // Then the offline modal is shown and nothing is queued, because the server resolves which reports the
            // search query matches
            expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({title: 'common.youAppearToBeOffline', prompt: 'common.offlinePrompt'}));
            expect(queueBulkPayReports).not.toHaveBeenCalled();
            expect(payMoneyRequest).not.toHaveBeenCalled();
        });
    });
});

describe('useSearchBulkActions - bulk pay chat report fallback', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockAreAllMatchingItemsSelected = false;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [
            {
                reportID: '1',
                policyID: 'policy1',
                chatReportID: '2',
                total: 100,
                action: CONST.SEARCH.ACTION_TYPES.PAY,
                canPay: true,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                canReject: false,
            },
        ];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {id: 'policy1', role: CONST.POLICY.ROLE.ADMIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '2', policyID: 'policy1'});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    async function selectBulkPay() {
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
        const payOption = getPayOptionFromResult(result.current.headerButtonsOptions);
        await act(async () => {
            await payOption?.onSelected?.();
        });
    }

    it('pays with a fallback chat report when the chat is not loaded', async () => {
        // Given a payable selected expense report whose chat report is not loaded in Onyx while its chatReportID is known (set up in beforeEach)

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the payment should proceed with a minimal fallback chat report built from the known IDs
        expect(payMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                chatReport: {reportID: '2', policyID: 'policy1'},
                isFallbackChatReport: true,
            }),
        );
    });

    it('pays with the loaded chat report when it is available', async () => {
        // Given a payable selected expense report whose chat report is loaded in Onyx
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {reportID: '2', type: CONST.REPORT.TYPE.CHAT, policyID: 'policy1'});

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the payment should use the loaded chat report
        expect(payMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                chatReport: expect.objectContaining({reportID: '2', type: CONST.REPORT.TYPE.CHAT}),
                isFallbackChatReport: false,
            }),
        );
    });

    it('skips an invoice whose chat is not loaded', async () => {
        // Given a payable selected invoice report whose invoice chat is not loaded in Onyx
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {type: CONST.REPORT.TYPE.INVOICE});

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the invoice should be skipped and the skip logged because paying an invoice needs the real invoice chat data and a minimal fallback could produce a wrong payment
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(payInvoice).not.toHaveBeenCalled();
        expect(mockLogInfo).toHaveBeenCalledWith(
            '[BulkPay] Skipping report: chat report not found in the search snapshot or Onyx',
            false,
            expect.objectContaining({reportID: '1', isItemInvoice: true}),
        );
    });

    it('marks a bill as paid without a parent chat when paying in bulk', async () => {
        // Given a payable bill, which has no parent chat report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1'});
        mockSelectedReports = [makeSelectedReport({chatReportID: undefined})];

        // When the user selects Mark as paid from the bulk Pay menu
        await selectBulkPay();

        // Then the bill should use the bill payment action instead of the money request action
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: expect.objectContaining({reportID: '1', type: CONST.REPORT.TYPE.BILL}),
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                bankAccountID: undefined,
                shouldPlaySuccessSound: false,
            }),
        );
        expect(getSearchPayOnyxData).toHaveBeenCalledWith(12345, '1', undefined);
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });

    it('does not pay a bill in another currency by ACH when paying in bulk', async () => {
        // Given a EUR bill on a workspace with a business bank account, paid with that account
        const BANK_ACCOUNT_ID = 1;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {achAccount: {bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN}});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {bankAccountID: BANK_ACCOUNT_ID}}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1', currency: CONST.CURRENCY.EUR});
        mockSelectedReports = [makeSelectedReport({chatReportID: undefined})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.VBBA);

        // When the user pays the selection in bulk
        await selectBulkPay();

        // Then the bill is skipped, because ReimburseReport pays bills by ACH only in USD
        expect(payBill).not.toHaveBeenCalled();
    });

    it('pays a USD bill by ACH from the selected bank account in bulk', async () => {
        // Given an approved USD bill and a selected business bank account
        const BANK_ACCOUNT_ID = 789;
        const additionalOnyxData: ReturnType<typeof getSearchPayOnyxData> = {
            optimisticData: [],
            successData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}12345`,
                    value: {data: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: null}},
                },
            ],
            failureData: [],
        };
        jest.mocked(getSearchPayOnyxData).mockReturnValueOnce(additionalOnyxData);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1', currency: CONST.CURRENCY.USD});
        mockSelectedReports = [makeSelectedReport({chatReportID: undefined})];
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user pays the selected bill by ACH
        act(() => result.current.confirmPayment?.(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: BANK_ACCOUNT_ID}));

        // Then the bill payment uses the selected bank account instead of looking for a parent chat report
        await waitFor(() => expect(payBill).toHaveBeenCalledTimes(1));
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: expect.objectContaining({reportID: '1', type: CONST.REPORT.TYPE.BILL}),
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.VBBA,
                bankAccountID: BANK_ACCOUNT_ID,
                additionalOnyxData,
                shouldPlaySuccessSound: false,
            }),
        );
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });

    it('skips a report when the chat is not loaded and no chatReportID is available', async () => {
        // Given a payable selected expense report whose chat report is not loaded and which has no chatReportID to build a fallback from
        mockSelectedReports = [
            {
                reportID: '1',
                policyID: 'policy1',
                chatReportID: undefined,
                total: 100,
                action: CONST.SEARCH.ACTION_TYPES.PAY,
                canPay: true,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                canReject: false,
            },
        ];
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'});

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the report should be skipped and both the skip and the final summary logged because there is no way to resolve any chat report for the payment
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(mockLogInfo).toHaveBeenCalledWith(
            '[BulkPay] Skipping report: chat report not found in the search snapshot or Onyx',
            false,
            expect.objectContaining({reportID: '1', isItemInvoice: false}),
        );
        expect(mockLogInfo).toHaveBeenCalledWith('[BulkPay] Bulk pay finished with skipped reports', false, {paidReportCount: 0, selectedCount: 1});
    });
});

describe('useSearchBulkActions - bulk pay with reports that need global reimbursements', () => {
    const BANK_ACCOUNT_ID = 99;
    const ENABLED_BANK_ACCOUNT_ID = 88;
    const OTHER_BANK_ACCOUNT_ID = 77;

    async function seedPolicy(policyID: string, bankAccountID: number) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, role: CONST.POLICY.ROLE.ADMIN, achAccount: {bankAccountID}});
    }

    async function seedReport(reportID: string, chatReportID: string, policyID: string, reportName: string, requiresGlobalReimbursement: boolean) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID,
            policyID,
            reportName,
            nextStep: {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, icon: CONST.NEXT_STEP.ICONS.HOURGLASS, requiresGlobalReimbursement},
        });
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockBulkPayButtonOptions = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];
        mockAreAllMatchingItemsSelected = false;
        mockEnabledBetas = new Set([CONST.BETAS.WISE_REIMBURSEMENTS]);
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'}), makeSelectedReport({reportID: '3', chatReportID: '4', policyID: 'policy2'})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.VBBA);

        // policy1 and policy3 pay from USD business accounts without global reimbursements, policy2 from one that already has them
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [BANK_ACCOUNT_ID]: makeBankAccount(BANK_ACCOUNT_ID, 'XXXXXX1234', false),
            [ENABLED_BANK_ACCOUNT_ID]: makeBankAccount(ENABLED_BANK_ACCOUNT_ID, 'XXXXXX9999', true),
            [OTHER_BANK_ACCOUNT_ID]: makeBankAccount(OTHER_BANK_ACCOUNT_ID, 'XXXXXX5678', false),
        });
        await seedPolicy('policy1', BANK_ACCOUNT_ID);
        await seedPolicy('policy2', ENABLED_BANK_ACCOUNT_ID);
        await seedPolicy('policy3', OTHER_BANK_ACCOUNT_ID);
        // The backend flags the reports whose submitters are paid through global reimbursements, report 9 goes to a domestic account
        await seedReport('1', '2', 'policy1', 'Report needing GR', true);
        await seedReport('3', '4', 'policy2', 'Payable report', true);
        await seedReport('5', '6', 'policy3', 'Other report needing GR', true);
        await seedReport('7', '8', 'policy1', 'Second report needing GR', true);
        await seedReport('9', '10', 'policy1', 'Domestic report', false);
    });

    afterEach(async () => {
        mockEnabledBetas = new Set();
        mockShouldConfirmWiseQuote = false;
        mockIsClientTheLeader = true;
        await Onyx.clear();
    });

    async function selectBulkPay() {
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
        const payOption = getPayOptionFromResult(result.current.headerButtonsOptions);
        await act(async () => {
            await payOption?.onSelected?.();
        });
    }

    function getFollowedBulkPay() {
        return jest.mocked(followGlobalReimbursementsBulkPay).mock.calls.at(0)?.at(0);
    }

    const PAID_REPORT_ID = '3';

    it('pays the other reports and hands over the ones that need global reimbursements', async () => {
        // Given one flagged report of a workspace whose account has no global reimbursements, and one flagged report of a workspace whose account has them

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then only the second report is paid, from the first report's account, because bulk pay pays every report from one account and the backend would reject paying the first one
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '3'}), methodID: BANK_ACCOUNT_ID}));

        // And the selection is cleared, the same as after any bulk pay that paid at least one report
        expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(1);

        // And the skipped report is handed over with the paying account and the payment to wait for, so a backend rejection ends up in the same modal
        expect(followGlobalReimbursementsBulkPay).toHaveBeenCalledTimes(1);
        expect(getFollowedBulkPay()).toEqual({
            bankAccount: {bankAccountID: BANK_ACCOUNT_ID, bankCountry: 'US', bankCurrency: CONST.CURRENCY.USD, accountNumber: 'XXXXXX1234'},
            pendingReportNames: new Map([[PAID_REPORT_ID, 'Payable report']]),
            skippedReportNames: ['Report needing GR'],
            nothingOwedReportNames: [],
            hasPaidReports: false,
        });
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('lists the skipped reports right away from a tab that does not send the requests', async () => {
        // Given the mixed selection from the first test, paid from a tab that isn't the leader, which only queues the requests
        mockIsClientTheLeader = false;

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then no payment is waited for, because its response arrives in the leader tab, and the paid report is counted right away
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(getFollowedBulkPay()).toEqual(expect.objectContaining({pendingReportNames: new Map(), skippedReportNames: ['Report needing GR'], hasPaidReports: true}));
    });

    it('skips a flagged report when the bank account comes without the global reimbursements flag', async () => {
        // Given the mixed selection from the first test, paid from an account the backend sent without the flag, which it treats as not enabled
        const bankAccountWithoutFlag = makeBankAccount(BANK_ACCOUNT_ID, 'XXXXXX1234', false);
        delete bankAccountWithoutFlag.accountData?.additionalData?.isGlobalReimbursementEnabled;
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [BANK_ACCOUNT_ID]: bankAccountWithoutFlag,
            [ENABLED_BANK_ACCOUNT_ID]: makeBankAccount(ENABLED_BANK_ACCOUNT_ID, 'XXXXXX9999', true),
        });

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then only the second report is paid, because the backend would reject paying the first one
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '3'})}));

        // And the skipped report is handed over instead of the backend opening the onboarding after a failed payment
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual(['Report needing GR']);
    });

    it('pays every report and shows no modal when the global reimbursements beta is off', async () => {
        // Given the same selection, but an admin without the global reimbursements beta
        mockEnabledBetas = new Set();

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then bulk pay behaves as before the beta, leaving the final call to the backend
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL)).toBeUndefined();

        // And the payments aren't followed, so each backend rejection opens the setup as it does for a single report
        expect(followGlobalReimbursementsBulkPay).not.toHaveBeenCalled();
    });

    it('pays a report the backend does not flag for global reimbursements, even from an account without them', async () => {
        // Given two reports paid from the same account without global reimbursements, where only the first one goes to a submitter abroad
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'}), makeSelectedReport({reportID: '9', chatReportID: '10'})];

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the domestic report is paid, because only the flagged report would be rejected by the backend
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '9'})}));

        // And only the flagged report is handed over as skipped
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual(['Report needing GR']);
    });

    async function payWithBankAccount(bankAccountID: number) {
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });
        await act(async () => {
            result.current.confirmPayment?.(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID, paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT});
        });
    }

    it('pays a flagged report from a bank account other than the workspace one and leaves the decision to the backend', async () => {
        // Given a flagged report of policy1, whose flag describes a payment from the policy1 account only
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'})];

        // When the user picks another account without global reimbursements in the bulk Pay menu
        await payWithBankAccount(OTHER_BANK_ACCOUNT_ID);

        // Then the report is paid from that account and nothing is skipped, because the flag says nothing about it
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '1'}), methodID: OTHER_BANK_ACCOUNT_ID}));
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual([]);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL)).toBeUndefined();
    });

    it('skips a flagged report when the user picks the workspace bank account in the bulk Pay menu', async () => {
        // Given a flagged report of policy1 and a domestic one
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'}), makeSelectedReport({reportID: '9', chatReportID: '10'})];

        // When the user picks the policy1 account, which has not enabled global reimbursements
        await payWithBankAccount(BANK_ACCOUNT_ID);

        // Then only the domestic report is paid, because the flag describes exactly this account
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '9'})}));
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual(['Report needing GR']);
    });

    it('pays a report of another workspace from the same bank account instead of skipping it', async () => {
        // Given two flagged reports from workspaces linked to two different bank accounts without global reimbursements
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'}), makeSelectedReport({reportID: '5', chatReportID: '6', policyID: 'policy3'})];

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the second report is paid from the first report's account, because bulk pay pays every report from one account and the flag describes the policy3 account only
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: '5'}), methodID: BANK_ACCOUNT_ID}));

        // And the first report is handed over under that account, which can't pay it until it sets up global reimbursements
        expect(getFollowedBulkPay()).toEqual(expect.objectContaining({bankAccount: expect.objectContaining({bankAccountID: BANK_ACCOUNT_ID}), skippedReportNames: ['Report needing GR']}));
    });

    it('lists a report once when several of its expenses are selected', async () => {
        // Given two selected expenses from a report that needs global reimbursements, and one expense from a payable report
        mockSelectedReports = [];
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: '1'}),
            tx2: makeSelectedTransaction({reportID: '1'}),
            tx3: makeSelectedTransaction({reportID: '3', policyID: 'policy2'}),
        };

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the report is handed over once, because it is one report the user has to set up global reimbursements for
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual(['Report needing GR']);
    });

    it('falls back to a generic name for a skipped report without a name', async () => {
        // Given a skipped report without a name, next to a payable one
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: ''});

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the report is still handed over, so the modal list is never empty
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual(['common.report']);
    });

    it('hands over the only selected report with nothing paid next to it', async () => {
        // Given a single selected report that needs global reimbursements
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'})];

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then nothing is paid and the selection stays, so the user can pay the report after the setup
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();

        // And the report is handed over with nothing paid or pending, so the onboarding opens directly, the same way paying a single report does
        expect(getFollowedBulkPay()).toEqual(expect.objectContaining({pendingReportNames: new Map(), skippedReportNames: ['Report needing GR'], hasPaidReports: false}));
    });

    it('hands over every selected report when none of them can be paid', async () => {
        // Given two selected reports paid from the same bank account that needs global reimbursements
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: '2'}), makeSelectedReport({reportID: '7', chatReportID: '8'})];

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then nothing is paid and both reports are handed over, so the onboarding explains that all the selected reports need it
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(getFollowedBulkPay()).toEqual(expect.objectContaining({skippedReportNames: ['Report needing GR', 'Second report needing GR'], hasPaidReports: false}));
    });

    it('hands over the skipped reports only once the Wise quotes are confirmed', async () => {
        // Given a report that needs global reimbursements and a payable report whose expenses need a Wise quote
        mockShouldConfirmWiseQuote = true;
        const PAYABLE_REPORT_ID = '3';
        let resolveCarouselClose: ((payload: {action: ValueOf<typeof ModalActions>}) => void) | undefined;
        mockShowWiseQuoteCarouselModal.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveCarouselClose = resolve;
                }),
        );

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the carousel opens and nothing is paid or handed over yet, because cancelling the carousel backs out of bulk pay
        expect(mockShowWiseQuoteCarouselModal).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(followGlobalReimbursementsBulkPay).not.toHaveBeenCalled();

        // When the user confirms the quotes and the carousel closes
        await act(async () => {
            mockShowWiseQuoteCarouselModal.mock.calls
                .at(0)
                ?.at(0)
                ?.onConfirm({[PAYABLE_REPORT_ID]: 'quote3'});
            resolveCarouselClose?.({action: ModalActions.CONFIRM});
        });

        // Then the payable report is paid with its quote, and the skipped report is handed over with that payment to wait for
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: PAYABLE_REPORT_ID}), wiseQuoteID: 'quote3'}));
        expect(getFollowedBulkPay()).toEqual(expect.objectContaining({pendingReportNames: new Map([[PAYABLE_REPORT_ID, 'Payable report']]), skippedReportNames: ['Report needing GR']}));
    });

    it('does not show the modal when no report needs global reimbursements', async () => {
        // Given a selected report paid from an account that already has global reimbursements
        mockSelectedReports = [makeSelectedReport({reportID: '3', chatReportID: '4', policyID: 'policy2'})];

        // When the user selects bulk Pay
        await selectBulkPay();

        // Then the report is paid and nothing is skipped, so no modal interrupts the user unless the backend rejects it
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(getFollowedBulkPay()?.skippedReportNames).toEqual([]);
    });
});

describe('useSearchBulkActions - bulk pay Wise quote', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockShouldConfirmWiseQuote = true;
        mockBulkPayButtonOptions = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];
        mockAreAllMatchingItemsSelected = false;
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({chatReportID: '2'})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.VBBA);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {id: 'policy1', role: CONST.POLICY.ROLE.ADMIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '2', policyID: 'policy1'});
    });

    afterEach(async () => {
        mockShouldConfirmWiseQuote = false;
        mockReportIDsWithoutQuote = new Set();
        await Onyx.clear();
    });

    it('opens the Wise quote carousel only once the pay popover has dismissed', async () => {
        // Given a selected report whose expenses need a Wise quote, and a pay popover that is still dismissing
        let presentAfterPopoverDismiss: (() => void) | undefined;
        mockDeferModalPresentation.mockImplementationOnce((presentModal) => {
            presentAfterPopoverDismiss = presentModal;
        });
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user picks the business bank account from the pay popover
        act(() => result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: 999}));

        // Then the carousel waits, because iOS can't present a modal while the popover is still on screen, and nothing is paid
        await waitFor(() => expect(mockDeferModalPresentation).toHaveBeenCalled());
        expect(mockShowWiseQuoteCarouselModal).not.toHaveBeenCalled();
        expect(payMoneyRequest).not.toHaveBeenCalled();

        // When the popover finishes dismissing
        act(() => presentAfterPopoverDismiss?.());

        // Then the carousel opens for the selected report
        expect(mockShowWiseQuoteCarouselModal).toHaveBeenCalledWith(expect.objectContaining({quotedReportIDs: ['1']}));
    });

    it('asks for a quote only for the report paid in another currency, and still lists the domestic report', async () => {
        // Given a selected report paid in another currency than the bank account, and a domestic report that Wise gives no quote for
        mockReportIDsWithoutQuote = new Set(['3']);
        mockSelectedReports = [makeSelectedReport({chatReportID: '2'}), makeSelectedReport({reportID: '3', chatReportID: '4'})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}3`, {reportID: '3', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '4', policyID: 'policy1'});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user pays both with the business bank account
        act(() => result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: 999}));

        // Then the carousel shows both reports but waits for the quote of the first one only, so Pay all doesn't wait for a quote that never comes
        await waitFor(() =>
            expect(mockShowWiseQuoteCarouselModal).toHaveBeenCalledWith(
                expect.objectContaining({reports: [expect.objectContaining({reportID: '1'}), expect.objectContaining({reportID: '3'})], quotedReportIDs: ['1']}),
            ),
        );
        expect(getWiseQuote).toHaveBeenCalledTimes(1);
        expect(getWiseQuote).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}), true, 999, undefined);

        // And nothing is paid before the user confirms the quote
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('asks Wise for a quote from the bank account picked in the pay popover', async () => {
        // Given a selected report whose expenses need a Wise quote, on a workspace that pays from another account
        const PICKED_BANK_ACCOUNT_ID = 999;
        const WORKSPACE_BANK_ACCOUNT_ID = 888;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {achAccount: {bankAccountID: WORKSPACE_BANK_ACCOUNT_ID}});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user picks a bank account that is not set as the workspace account
        act(() => result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: PICKED_BANK_ACCOUNT_ID}));

        // Then Wise prices the transfer from that account, the same one the payment debits
        await waitFor(() => expect(getWiseQuote).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}), true, PICKED_BANK_ACCOUNT_ID, undefined));
    });

    it('asks for each quote with who pays the FX costs in the report workspace', async () => {
        // Given a selected report in a workspace where the employee pays the FX costs
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {globalReimbursementFXPreferCompany: false});
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined();
        });

        // When the user pays with the business bank account
        act(() => result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: 999}));

        // Then the quote is asked with the employee paying the FX costs, so a quote saved for the company paying them isn't reused
        await waitFor(() => expect(getWiseQuote).toHaveBeenCalledWith(expect.objectContaining({reportID: '1'}), true, 999, false));
    });
});

describe('useSearchBulkActions - pay via ABA', () => {
    const ABA_BANK_ACCOUNT_ID = 1;
    const ABAPolicy = {
        id: 'policy1',
        role: CONST.POLICY.ROLE.ADMIN,
        outputCurrency: CONST.CURRENCY.AUD,
        reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: ABA_BANK_ACCOUNT_ID, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN}}},
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        mockEnabledBetas = new Set([CONST.BETAS.PAY_VIA_ABA]);
        mockSelectedTransactions = {tx1: makeSelectedTransaction()};
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: 'chat1'}), makeSelectedReport({reportID: '3', chatReportID: 'chat3'})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, ABAPolicy);
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [ABA_BANK_ACCOUNT_ID]: {accountData: {bankAccountID: ABA_BANK_ACCOUNT_ID, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: 'chat1', policyID: 'policy1'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}3`, {reportID: '3', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: 'chat3', policyID: 'policy1'});
    });

    afterEach(async () => {
        mockEnabledBetas = new Set();
        await Onyx.clear();
    });

    async function renderBulkActions() {
        const rendered = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(rendered.result.current.headerButtonsOptions)).toBeDefined();
        });
        return rendered;
    }

    it('offers paying via ABA and loads the withdrawal account when the reports are from one AUD workspace', async () => {
        // Given reports selected from an AUD workspace with an open AU withdrawal account (set up in beforeEach)

        // When the bulk actions are shown
        await renderBulkActions();

        // Then the AU withdrawal account is loaded and paying via ABA is offered
        expect(openPaymentMethods).toHaveBeenCalled();
        expect(jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0)?.shouldShowPayViaABAOption).toBe(true);
    });

    it('tells the pay options when the selected reports are in different currencies', async () => {
        // Given an AUD report and a USD report selected from the same AUD workspace, e.g. because the USD report's first expense was in USD
        mockSelectedReports = [
            makeSelectedReport({reportID: '1', chatReportID: 'chat1', currency: CONST.CURRENCY.AUD}),
            makeSelectedReport({reportID: '3', chatReportID: 'chat3', currency: CONST.CURRENCY.USD}),
        ];

        // When the bulk actions are shown
        await renderBulkActions();

        // Then the pay options know about the mix of currencies, so they can still offer paying via ABA
        const bulkPayOptionsProps = jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0);
        expect(bulkPayOptionsProps?.hasMultipleCurrencies).toBe(true);
        expect(bulkPayOptionsProps?.shouldShowPayViaABAOption).toBe(true);
    });

    it('offers paying via ABA when select all items is selected', async () => {
        // Given every report matching the search is selected, with the loaded ones being all from one AUD workspace
        mockAreAllMatchingItemsSelected = true;

        // When the bulk actions are shown
        await renderBulkActions();

        // Then paying via ABA is offered
        expect(jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0)?.shouldShowPayViaABAOption).toBe(true);
    });

    it('uses the search query for Pay via ABA when select all items is selected', async () => {
        // Given every report matching the search is selected except one the user unchecked
        mockAreAllMatchingItemsSelected = true;
        mockExcludedTransactions = {tx2: makeSelectedTransaction({reportID: 'excluded-report'})};
        const {result} = await renderBulkActions();

        // When "Pay via ABA" is picked
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, {paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });

        // Then the search query, minus the unchecked report, goes to the ABA payment instead of the loaded reports' IDs or the regular bulk payment
        expect(mockPayAllMatchingReportsViaABA).toHaveBeenCalledTimes(1);
        expect(mockPayAllMatchingReportsViaABA).toHaveBeenCalledWith(expect.stringContaining('-reportID:excluded-report'), expect.objectContaining({id: 'policy1'}));
        expect(mockPayReportsViaABA).not.toHaveBeenCalled();
        expect(queueBulkPayReports).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('offers paying via ABA when the selected reports are on different workspaces', async () => {
        // Given a report from the AUD workspace and one from a workspace that can't pay via ABA
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: 'chat1'}), makeSelectedReport({reportID: '2', chatReportID: 'chat2', policyID: 'policy2'})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy2`, {id: 'policy2', role: CONST.POLICY.ROLE.ADMIN, outputCurrency: CONST.CURRENCY.USD});

        // When the bulk actions are shown
        await renderBulkActions();

        // Then paying via ABA is still offered, so that picking it can tell the user why it can't pay these reports
        expect(jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0)?.shouldShowPayViaABAOption).toBe(true);
    });

    it.each([
        ['the selected reports', false],
        ['select all items', true],
    ])('tells the user that reports on different workspaces cannot be paid via ABA together, for %s', async (_, areAllMatchingItemsSelected) => {
        // Given loaded reports from two workspaces, whether they were selected one by one or with select all items
        mockAreAllMatchingItemsSelected = areAllMatchingItemsSelected;
        mockSelectedReports = [makeSelectedReport({reportID: '1', chatReportID: 'chat1'}), makeSelectedReport({reportID: '2', chatReportID: 'chat2', policyID: 'policy2'})];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy2`, {id: 'policy2', role: CONST.POLICY.ROLE.ADMIN, outputCurrency: CONST.CURRENCY.USD});
        const {result} = await renderBulkActions();

        // When "Pay via ABA" is picked
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, {paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });

        // Then the user is told why instead of the payment being sent, since one ABA file can only pay from one workspace
        expect(mockShowDifferentWorkspacesError).toHaveBeenCalled();
        expect(mockPayReportsViaABA).not.toHaveBeenCalled();
        expect(mockPayAllMatchingReportsViaABA).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
    });

    it('uses the selected reports for Pay via ABA', async () => {
        // Given two reports selected for bulk pay
        const {result} = await renderBulkActions();

        // When "Pay via ABA" is picked
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, {paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });

        // Then both reports go to one ABA payment instead of each being marked as paid elsewhere
        expect(mockPayReportsViaABA).toHaveBeenCalledWith(
            [expect.objectContaining({reportID: '1'}), expect.objectContaining({reportID: '3'})],
            expect.objectContaining({id: 'policy1'}),
            undefined,
        );
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });
});

describe('useSearchBulkActions - bank pay with nothing owed', () => {
    const OWED_REPORT_ID = '1';
    const NON_REIMBURSABLE_REPORT_ID = '3';
    const BANK_ACCOUNT_ID = 999;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockShouldConfirmWiseQuote = false;
        mockBulkPayButtonOptions = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        mockCurrentSearchResults = undefined;
        // Selecting a report selects its expenses too, and the bulk actions need at least one selected expense
        mockSelectedTransactions = {
            tx1: makeSelectedTransaction({reportID: OWED_REPORT_ID}),
            tx3: makeSelectedTransaction({reportID: NON_REIMBURSABLE_REPORT_ID}),
        };
        mockSelectedReports = [makeSelectedReport({reportID: OWED_REPORT_ID, chatReportID: '2'}), makeSelectedReport({reportID: NON_REIMBURSABLE_REPORT_ID, chatReportID: '4', total: 50})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.VBBA);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            id: 'policy1',
            role: CONST.POLICY.ROLE.ADMIN,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OWED_REPORT_ID}`, {
            reportID: OWED_REPORT_ID,
            reportName: 'Team offsite',
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: '2',
            policyID: 'policy1',
            total: -10000,
            nonReimbursableTotal: 0,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${NON_REIMBURSABLE_REPORT_ID}`, {
            reportID: NON_REIMBURSABLE_REPORT_ID,
            reportName: 'Card lunch',
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: '4',
            policyID: 'policy1',
            total: -5000,
            nonReimbursableTotal: -5000,
        });
    });

    afterEach(async () => {
        mockEnabledBetas = new Set();
        mockCurrentSearchResults = undefined;
        await Onyx.clear();
    });

    async function renderBulkActions() {
        const rendered = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => {
            expect(getPayOptionFromResult(rendered.result.current.headerButtonsOptions)).toBeDefined();
        });
        return rendered;
    }

    it('pays the owed report through the bank account and lists the non-reimbursable one afterwards', async () => {
        // Given a selection holding an owed report and a report whose only expense is non-reimbursable (set up in beforeEach)
        const {result} = await renderBulkActions();

        // When the user pays the selection with a business bank account
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: BANK_ACCOUNT_ID});
        });

        // Then only the owed report is paid, since the bank account can't pay a report with nothing owed
        await waitFor(() => expect(payMoneyRequest).toHaveBeenCalledTimes(1));
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: OWED_REPORT_ID})}));

        // And the skipped report is listed by name so the user knows to mark it as paid manually
        expect(mockShowBankPaySkippedModal).toHaveBeenCalledTimes(1);
        expect(mockShowBankPaySkippedModal).toHaveBeenCalledWith(expect.objectContaining({bankAccountID: BANK_ACCOUNT_ID, skippedReportNames: ['Card lunch']}));
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('hands the report with nothing owed to the global reimbursements flow, so the click ends in one modal', async () => {
        // Given the mixed selection, paid on the Wise beta from a bank account whose payments the global reimbursements flow follows
        mockEnabledBetas = new Set([CONST.BETAS.WISE_REIMBURSEMENTS]);
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [BANK_ACCOUNT_ID]: {bankCountry: CONST.COUNTRY.US, bankCurrency: CONST.CURRENCY.USD, accountData: {bankAccountID: BANK_ACCOUNT_ID, accountNumber: 'XXXXXX1234'}},
        });
        const {result} = await renderBulkActions();

        // When the user pays the selection with that bank account
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: BANK_ACCOUNT_ID});
        });

        // Then only the owed report is paid
        await waitFor(() => expect(payMoneyRequest).toHaveBeenCalledTimes(1));
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({iouReport: expect.objectContaining({reportID: OWED_REPORT_ID})}));

        // And the skipped report goes to the modal that lists any report needing global reimbursements, instead of a modal of its own next to it
        expect(followGlobalReimbursementsBulkPay).toHaveBeenCalledWith(expect.objectContaining({nothingOwedReportNames: ['Card lunch']}));
        expect(mockShowBankPaySkippedModal).not.toHaveBeenCalled();
    });

    it('leaves the report with nothing owed out of an ABA payment and lets the download modal explain it', async () => {
        // Given an owed report and a non-reimbursable report selected on a workspace that pays via ABA
        mockEnabledBetas = new Set([CONST.BETAS.PAY_VIA_ABA]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            outputCurrency: CONST.CURRENCY.AUD,
            reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN}}},
        });
        const {result} = await renderBulkActions();

        // When the user pays the selection via ABA
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, {paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });

        // Then only the owed report is in the ABA file, and the skipped report goes to the download modal instead of a modal of its own, which would replace the download modal
        expect(mockPayReportsViaABA).toHaveBeenCalledWith([expect.objectContaining({reportID: OWED_REPORT_ID})], expect.objectContaining({id: 'policy1'}), {
            skippedBeforePaymentReportIDs: [NON_REIMBURSABLE_REPORT_ID],
        });
        expect(mockShowBankPaySkippedModal).not.toHaveBeenCalled();
    });

    it('pays nothing and explains why when every selected report has nothing owed', async () => {
        // Given a selection holding only the non-reimbursable report
        mockSelectedTransactions = {tx3: makeSelectedTransaction({reportID: NON_REIMBURSABLE_REPORT_ID})};
        mockSelectedReports = [makeSelectedReport({reportID: NON_REIMBURSABLE_REPORT_ID, chatReportID: '4', total: 50})];
        const {result} = await renderBulkActions();

        // When the user pays the selection with a business bank account
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: BANK_ACCOUNT_ID});
        });

        // Then the modal explains that none of the reports can be paid through the bank account, without listing them
        await waitFor(() => expect(mockShowBankPaySkippedModal).toHaveBeenCalledTimes(1));
        expect(mockShowBankPaySkippedModal).toHaveBeenCalledWith(expect.objectContaining({bankAccountID: BANK_ACCOUNT_ID}));
        expect(mockShowBankPaySkippedModal.mock.calls.at(0)?.at(0)?.skippedReportNames).toBeUndefined();

        // And nothing is paid while the selection stays, so the user can mark the reports as paid right away
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
    });

    it('flags a selection with nothing owed so a bank payment skips account validation and bank setup', async () => {
        // Given a selection holding only the non-reimbursable report
        mockSelectedTransactions = {tx3: makeSelectedTransaction({reportID: NON_REIMBURSABLE_REPORT_ID})};
        mockSelectedReports = [makeSelectedReport({reportID: NON_REIMBURSABLE_REPORT_ID, chatReportID: '4', total: 50})];

        // When the bulk actions are built
        const {result} = await renderBulkActions();

        // Then the selection is flagged, so the pay menu explains why instead of sending the user through bank setup
        await waitFor(() => expect(result.current.isBankPayBlockedForSelection).toBe(true));
    });

    it('does not flag a selection that holds an owed report', async () => {
        // Given the mixed selection, where the bank account can still pay the owed report (set up in beforeEach)

        // When the bulk actions are built
        const {result} = await renderBulkActions();

        // Then the selection isn't flagged, so a bank payment still asks for whatever setup it needs to pay the owed report
        expect(result.current.isBankPayBlockedForSelection).toBe(false);
    });

    it('marks every report as paid when the user picks Mark as paid', async () => {
        // Given the same mixed selection
        const {result} = await renderBulkActions();

        // When the user marks the selection as paid instead of paying through the bank account
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
        });

        // Then both reports are marked as paid and nothing is skipped, since marking as paid works whatever is owed
        await waitFor(() => expect(queueBulkPaySelectedReports).toHaveBeenCalledWith({[OWED_REPORT_ID]: 10000, [NON_REIMBURSABLE_REPORT_ID]: 0}, undefined));
        expect(mockShowBankPaySkippedModal).not.toHaveBeenCalled();
    });

    it('sends the bank payment to the backend under Select all', async () => {
        // Given "Select all" is checked, so the backend pays the matching reports itself and only skips the ones with a negative total
        mockAreAllMatchingItemsSelected = true;
        const {result} = await renderBulkActions();

        // When the user pays with a business bank account
        await act(async () => {
            result.current.confirmPayment(CONST.IOU.PAYMENT_TYPE.VBBA, {bankAccountID: BANK_ACCOUNT_ID});
        });

        // Then the queued payment carries the bank account, so the backend pays instead of marking the reports as paid
        expect(queueBulkPayReports).toHaveBeenCalledWith(expect.any(String), {paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, bankAccountID: BANK_ACCOUNT_ID});
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(mockShowBankPaySkippedModal).not.toHaveBeenCalled();
    });
});

describe('useSearchBulkActions - Select all bank pay option', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockBulkPayButtonOptions = [{text: 'Mark as paid', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}];
        mockAreAllMatchingItemsSelected = true;
        mockExcludedTransactions = {};
        mockSelectedTransactions = {};
        mockSelectedReports = [makeSelectedReport()];
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
    });

    afterEach(async () => {
        mockCurrentSearchResults = undefined;
        await Onyx.clear();
    });

    function setLoadedReportType(type: string) {
        mockCurrentSearchResults = {
            data: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', type, policyID: 'policy1'}},
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
        };
    }

    it('offers the bank account under Select all for expense reports', async () => {
        // Given "Select all" over expense reports, which the backend can pay through a bank account
        setLoadedReportType(CONST.REPORT.TYPE.EXPENSE);

        // When the bulk pay options are built
        renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then they aren't limited to Mark as paid
        await waitFor(() => expect(jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0)?.onlyShowPayElsewhere).toBe(false));
    });

    it('keeps Select all to Mark as paid for IOU reports', async () => {
        // Given "Select all" over IOU reports, which the backend only marks as paid
        setLoadedReportType(CONST.REPORT.TYPE.IOU);

        // When the bulk pay options are built
        renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});

        // Then only Mark as paid is offered, so picking a wallet or workspace can't silently mark the reports as paid
        await waitFor(() => expect(jest.mocked(useBulkPayOptions).mock.calls.at(-1)?.at(0)?.onlyShowPayElsewhere).toBe(true));
    });
});

describe('useSearchBulkActions - Pay for selected reports', () => {
    const WORKSPACE_BANK_ACCOUNT_ID = 111;
    const OTHER_WORKSPACE_BANK_ACCOUNT_ID = 222;
    const PICKED_BANK_ACCOUNT_ID = 999;
    const COPILOT_ACCOUNT_ID = 77;
    const FIRST_REPORT_ID = '1';
    const SECOND_REPORT_ID = '3';
    const NON_REIMBURSABLE_REPORT_ID = '5';

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockIsNetworkOffline = false;
        mockShouldEnableBulkPayOption = true;
        mockShouldConfirmWiseQuote = false;
        mockBulkPayButtonOptions = [{text: 'Pay with bank account', key: CONST.IOU.PAYMENT_TYPE.VBBA}];
        mockAreAllMatchingItemsSelected = false;
        mockExcludedTransactions = {};
        mockCurrentSearchResults = undefined;
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: FIRST_REPORT_ID}), tx3: makeSelectedTransaction({reportID: SECOND_REPORT_ID})};
        mockSelectedReports = [makeSelectedReport({reportID: FIRST_REPORT_ID, chatReportID: '2'}), makeSelectedReport({reportID: SECOND_REPORT_ID, chatReportID: '4'})];
        jest.mocked(getLastPolicyPaymentMethod).mockReturnValue(CONST.IOU.PAYMENT_TYPE.VBBA);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@example.com'});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [WORKSPACE_BANK_ACCOUNT_ID]: makeBankAccount(WORKSPACE_BANK_ACCOUNT_ID, 'XXXXXX1234', false),
            [OTHER_WORKSPACE_BANK_ACCOUNT_ID]: makeBankAccount(OTHER_WORKSPACE_BANK_ACCOUNT_ID, 'XXXXXX5678', false),
        });
        await seedPolicy('policy1', WORKSPACE_BANK_ACCOUNT_ID);
        await seedReport(FIRST_REPORT_ID, {chatReportID: '2', total: -10000});
        await seedReport(SECOND_REPORT_ID, {chatReportID: '4', total: -5000});
    });

    afterEach(async () => {
        mockEnabledBetas = new Set();
        await Onyx.clear();
    });

    async function seedPolicy(policyID: string, bankAccountID: number) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, role: CONST.POLICY.ROLE.ADMIN, achAccount: {bankAccountID}});
    }

    async function seedReport(reportID: string, report: Partial<Report>) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1', nonReimbursableTotal: 0, ...report});
    }

    async function pay(paymentType?: PaymentMethodType, bankAccountID?: number) {
        const {result} = renderHook(() => useSearchBulkActions({queryJSON: expenseReportQueryJSON}), {wrapper: OnyxListItemProvider});
        await waitFor(() => expect(getPayOptionFromResult(result.current.headerButtonsOptions)).toBeDefined());
        await act(async () => {
            result.current.confirmPayment(paymentType, {bankAccountID});
        });
        await waitFor(() => expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(1));
    }

    it('pays several selected reports from the picked bank account in one request', async () => {
        // Given two selected expense reports

        // When the user pays them from a bank account they pick
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA, PICKED_BANK_ACCOUNT_ID);

        // Then one request carries both reports with the amount shown for each
        expect(queueBulkPaySelectedReports).toHaveBeenCalledTimes(1);
        expect(queueBulkPaySelectedReports).toHaveBeenCalledWith(
            {[FIRST_REPORT_ID]: 10000, [SECOND_REPORT_ID]: 5000},
            {paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, bankAccountID: PICKED_BANK_ACCOUNT_ID},
        );
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });

    it('saves the payment method as the last used one of each workspace', async () => {
        // Given two selected reports on different workspaces
        await seedPolicy('policy2', WORKSPACE_BANK_ACCOUNT_ID);
        await seedReport(SECOND_REPORT_ID, {policyID: 'policy2'});
        mockSelectedReports = [makeSelectedReport({reportID: FIRST_REPORT_ID, chatReportID: '2'}), makeSelectedReport({reportID: SECOND_REPORT_ID, chatReportID: '4', policyID: 'policy2'})];

        // When the user marks them as paid
        await pay(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        // Then both workspaces remember it, because the backend doesn't send the last used payment method back
        expect(queueBulkPaySelectedReports).toHaveBeenCalledTimes(1);
        expect(savePreferredPaymentMethod).toHaveBeenCalledWith('policy1', CONST.IOU.PAYMENT_TYPE.ELSEWHERE, CONST.LAST_PAYMENT_METHOD.EXPENSE);
        expect(savePreferredPaymentMethod).toHaveBeenCalledWith('policy2', CONST.IOU.PAYMENT_TYPE.ELSEWHERE, CONST.LAST_PAYMENT_METHOD.EXPENSE);
    });

    it('leaves the bank account out when each report is paid from its workspace bank account', async () => {
        // Given two selected reports of one workspace

        // When the user pays them without picking a bank account
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA);

        // Then the backend pays each report from its workspace bank account
        expect(queueBulkPaySelectedReports).toHaveBeenCalledWith({[FIRST_REPORT_ID]: 10000, [SECOND_REPORT_ID]: 5000}, {paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, bankAccountID: undefined});
        expect(payMoneyRequest).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when one is paid from the bank account of another workspace', async () => {
        // Given a second selected report on a workspace with another bank account
        await seedPolicy('policy2', OTHER_WORKSPACE_BANK_ACCOUNT_ID);
        await seedReport(SECOND_REPORT_ID, {policyID: 'policy2'});
        mockSelectedReports = [makeSelectedReport({reportID: FIRST_REPORT_ID, chatReportID: '2'}), makeSelectedReport({reportID: SECOND_REPORT_ID, chatReportID: '4', policyID: 'policy2'})];

        // When the user pays both without picking a bank account
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA);

        // Then nothing is queued in bulk, because the backend would pay the second report from its own workspace bank account
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays a single selected report with its own request', async () => {
        // Given one selected report
        mockSelectedTransactions = {tx1: makeSelectedTransaction({reportID: FIRST_REPORT_ID})};
        mockSelectedReports = [makeSelectedReport({reportID: FIRST_REPORT_ID, chatReportID: '2'})];

        // When the user pays it
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA, PICKED_BANK_ACCOUNT_ID);

        // Then it is paid right away, without the status modal of a bulk action
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when an IOU report is selected', async () => {
        // Given a selected expense report and a selected IOU report
        await seedReport(SECOND_REPORT_ID, {type: CONST.REPORT.TYPE.IOU});

        // When the user marks them as paid
        await pay(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        // Then nothing is queued in bulk
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when a copilot pays them', async () => {
        // Given a copilot acting for the payer of two selected reports
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@example.com'}});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[COPILOT_ACCOUNT_ID]: {accountID: COPILOT_ACCOUNT_ID, login: 'copilot@example.com'}});

        // When they mark them as paid
        await pay(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        // Then nothing is queued in bulk, because each report's history has to say that the copilot paid it
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({delegateAccountID: COPILOT_ACCOUNT_ID}));
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('marks each report as paid with its own request when the user is offline', async () => {
        // Given two selected reports and no connection
        mockIsOffline = true;
        mockIsNetworkOffline = true;

        // When the user marks them as paid
        await pay(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);

        // Then nothing is queued in bulk, because the status modal can't finish until the user is back online
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when one has a held expense', async () => {
        // Given two selected reports, one of them with an expense on hold
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}tx3`, {
            transactionID: 'tx3',
            reportID: SECOND_REPORT_ID,
            amount: -5000,
            currency: CONST.CURRENCY.USD,
            comment: {hold: 'holdAction'},
        });

        // When the user pays them
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA, PICKED_BANK_ACCOUNT_ID);

        // Then nothing is queued in bulk, because the backend job can't leave the held expense out
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when their workspaces last paid in different ways', async () => {
        // Given two selected reports, one on a workspace last paid by bank account and one on a workspace last marked as paid
        await seedPolicy('policy2', OTHER_WORKSPACE_BANK_ACCOUNT_ID);
        await seedReport(SECOND_REPORT_ID, {policyID: 'policy2'});
        mockSelectedReports = [makeSelectedReport({reportID: FIRST_REPORT_ID, chatReportID: '2'}), makeSelectedReport({reportID: SECOND_REPORT_ID, chatReportID: '4', policyID: 'policy2'})];
        jest.mocked(getLastPolicyPaymentMethod).mockImplementation((policyID) => (policyID === 'policy2' ? CONST.IOU.PAYMENT_TYPE.ELSEWHERE : CONST.IOU.PAYMENT_TYPE.VBBA));

        // When the user pays them without picking a payment type
        await pay();

        // Then each report is paid the way its workspace pays
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.VBBA}));
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}));
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request on the global reimbursements beta', async () => {
        // Given a payer on the global reimbursements beta
        mockEnabledBetas = new Set([CONST.BETAS.WISE_REIMBURSEMENTS]);

        // When they pay two selected reports from their workspace bank account
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA, WORKSPACE_BANK_ACCOUNT_ID);

        // Then nothing is queued in bulk, because the global reimbursements modal waits for the response of each payment
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });

    it('pays each report with its own request when a selected report has nothing owed', async () => {
        // Given two owed reports and one with nothing reimbursable
        await seedReport(NON_REIMBURSABLE_REPORT_ID, {chatReportID: '6', total: -700, nonReimbursableTotal: -700});
        mockSelectedReports = [...mockSelectedReports, makeSelectedReport({reportID: NON_REIMBURSABLE_REPORT_ID, chatReportID: '6'})];

        // When the user pays them from a bank account
        await pay(CONST.IOU.PAYMENT_TYPE.VBBA, PICKED_BANK_ACCOUNT_ID);

        // Then the owed reports are paid and the other one is listed, without the status modal of a bulk action next to that list
        expect(payMoneyRequest).toHaveBeenCalledTimes(2);
        expect(mockShowBankPaySkippedModal).toHaveBeenCalledTimes(1);
        expect(queueBulkPaySelectedReports).not.toHaveBeenCalled();
    });
});
