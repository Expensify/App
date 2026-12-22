/* eslint-disable @typescript-eslint/naming-convention */
import {act, renderHook, waitFor} from '@testing-library/react-native';

import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import type {HoldMenuModalWrapperProps} from '@components/Modal/Global/HoldMenuModalWrapper';

import useLifecycleActions from '@hooks/useLifecycleActions';
import type {ReportSubmitToPopoverOpenOptions} from '@hooks/useReportSubmitToPopover';
import useSelectionModePayment from '@hooks/useSelectionModePayment';
import useSelectionModeReportActions from '@hooks/useSelectionModeReportActions';

import {submitReport} from '@libs/actions/IOU/ReportWorkflow';
import {setCloseModal} from '@libs/actions/Modal';
import type * as MoneyRequestReportUtils from '@libs/MoneyRequestReportUtils';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {
    getNextApproverAccountID,
    hasHeldExpensesFromTransactions,
    hasOnlyHeldExpenses,
    hasUpdatedTotal,
    isAllowedToApproveExpenseReport,
    isInvoiceReport,
    isReportOwner,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxInputOrEntry, Policy, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_ACCOUNT_ID = 12345;
const TEST_EMAIL = 'test@expensify.com';
const TEST_REPORT_ID = '1';
const TEST_CHAT_REPORT_ID = '2';
const TEST_POLICY_ID = '3';

const mockClearSelectedTransactions = jest.fn();

jest.mock('@hooks/useCurrencyList', () => {
    const {CURRENCY} = jest.requireActual<{default: typeof CONST}>('@src/CONST').default;
    return {
        useCurrencyListActions: () => ({
            convertToDisplayString: (amount = 0, currency: string = CURRENCY.USD) => `${currency === CURRENCY.USD ? '$' : `${currency} `}${(amount / 100).toFixed(2)}`,
        }),
    };
});

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        translate: jest.fn((key: string, ...args: string[]) => {
            if (key === 'common.submit') {
                return 'Submit';
            }
            if (key === 'iou.approve') {
                return 'Approve';
            }
            if (key === 'iou.settlePayment') {
                return `Pay ${args.at(0) ?? ''}`.trim();
            }
            return key;
        }),
        localeCompare: jest.fn((a: string, b: string) => a.localeCompare(b)),
    })),
}));

jest.mock('@components/Search/SearchScopeProvider', () => ({
    __esModule: true,
    useIsOnSearch: jest.fn(() => false),
    SearchScopeProvider: ({children}: {children: React.ReactNode}) => children,
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: TEST_ACCOUNT_ID, login: TEST_EMAIL, email: TEST_EMAIL})),
}));

jest.mock('@hooks/useEnvironment', () => ({
    __esModule: true,
    default: jest.fn(() => ({environment: 'dev'})),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        isBetaEnabled: (beta: string) => beta === 'bulkSubmitApprovePay',
        isBetaEnabledOrUnknown: (beta: string) => beta === 'bulkSubmitApprovePay',
    })),
}));

jest.mock('@hooks/useStrictPolicyRules', () => ({
    __esModule: true,
    default: jest.fn(() => ({areStrictPolicyRulesEnabled: false})),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({showConfirmModal: jest.fn()})),
}));

jest.mock('@hooks/useReportIsArchived', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

jest.mock('@hooks/useSearchShouldCalculateTotals', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

jest.mock('@hooks/useActiveAdminPolicies', () => ({
    __esModule: true,
    default: jest.fn(() => []),
}));

jest.mock('@hooks/useParticipantsInvoiceReport', () => ({
    __esModule: true,
    default: jest.fn(() => undefined),
}));

jest.mock('@hooks/usePolicy', () => ({
    __esModule: true,
    default: jest.fn(() => null),
}));

jest.mock('@hooks/usePaymentOptions', () => ({
    __esModule: true,
    default: jest.fn(() => []),
}));

const mockLifecycleHandleSubmitReport = jest.fn();
const mockLifecycleConfirmApproval = jest.fn();
const mockLifecycleHandleUnapproveReport = jest.fn();
const mockMoreMenuUnapprove = jest.fn();

function mockLifecycleActionsReturn(overrides?: {shouldBlockSubmit?: boolean; isBlockSubmitDueToPreventSelfApproval?: boolean}) {
    return {
        actions: {
            [CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE]: {
                value: CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE,
                text: 'Unapprove',
                sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.UNAPPROVE,
                onSelected: mockMoreMenuUnapprove,
            },
        },
        confirmApproval: mockLifecycleConfirmApproval,
        handleSubmitReport: mockLifecycleHandleSubmitReport,
        handleUnapproveReport: mockLifecycleHandleUnapproveReport,
        shouldBlockSubmit: overrides?.shouldBlockSubmit ?? false,
        isBlockSubmitDueToPreventSelfApproval: overrides?.isBlockSubmitDueToPreventSelfApproval ?? false,
        approveSubMenuItems: undefined,
        approveSubMenuHeaderText: '',
        shouldShowApproveSubMenu: false,
    };
}

jest.mock('@hooks/useLifecycleActions', () => ({
    __esModule: true,
    default: jest.fn(() => mockLifecycleActionsReturn()),
}));

const mockConfirmPayment = jest.fn();
const mockRunPaymentAction = jest.fn();
const mockOnSelectionModePaymentSelect = jest.fn();
const mockSelectionModeKYCSuccess = jest.fn();
const mockHandleWorkspaceSelected = jest.fn();

jest.mock('@hooks/useSelectionModePayment', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        confirmPayment: mockConfirmPayment,
        runPaymentAction: mockRunPaymentAction,
        onSelectionModePaymentSelect: mockOnSelectionModePaymentSelect,
        selectionModeKYCSuccess: mockSelectionModeKYCSuccess,
        paymentSubMenuItems: [],
        handleWorkspaceSelected: mockHandleWorkspaceSelected,
        hasPayInSelectionMode: false,
        hasActualPaymentOptions: false,
        isAnyTransactionOnHold: false,
        isInvoiceReport: false,
        kycWallRef: {current: null},
    })),
}));

const mockShowHoldMenu = jest.fn<void, [Partial<HoldMenuModalWrapperProps>]>();

jest.mock('@hooks/useHoldMenuModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({showHoldMenu: mockShowHoldMenu})),
}));

// The hold menu waits one animation frame before opening; run the frame right away so it opens synchronously.
jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
    callback(0);
    return 0;
});

jest.mock('@hooks/useLazyAsset', () => ({
    __esModule: true,
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        Send: 'Send',
        ThumbsUp: 'ThumbsUp',
        Cash: 'Cash',
        ArrowRight: 'ArrowRight',
        Building: 'Building',
    })),
}));

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: jest.fn(() => ({isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: jest.fn(() => ({showDelegateNoAccessModal: jest.fn()})),
}));

jest.mock('@components/LockedAccountModalProvider', () => ({
    __esModule: true,
    useLockedAccountState: jest.fn(() => ({isAccountLocked: false})),
    useLockedAccountActions: jest.fn(() => ({showLockedAccountModal: jest.fn()})),
}));

jest.mock('@components/KYCWall/KYCWallContext', () => ({
    __esModule: true,
    KYCWallContext: {
        _currentValue: {current: null},
        Provider: ({children}: {children: React.ReactNode}) => children,
        Consumer: ({children}: {children: (value: unknown) => React.ReactNode}) => children({current: null}),
    },
}));

jest.mock('@components/Search/SearchContext', () => ({
    __esModule: true,
    useSearchQueryContext: jest.fn(() => ({
        currentSearchQueryJSON: null,
        currentSearchKey: '',
    })),
    useSearchResultsContext: jest.fn(() => ({
        currentSearchResults: null,
    })),
    useSearchSelectionContext: jest.fn(() => ({
        selectedTransactionIDs: [],
    })),
    useSearchSelectionActions: jest.fn(() => ({
        clearSelectedTransactions: mockClearSelectedTransactions,
        setSelectedTransactions: jest.fn(),
    })),
}));

let mockPrimaryAction = '';
jest.mock('@libs/ReportPrimaryActionUtils', () => ({
    __esModule: true,
    getReportPrimaryAction: jest.fn(() => mockPrimaryAction),
}));

let mockSecondaryActions: string[] = [];
jest.mock('@libs/ReportSecondaryActionUtils', () => ({
    __esModule: true,
    getSecondaryReportActions: jest.fn(() => mockSecondaryActions),
}));

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        canApproveIOU: jest.fn(() => false),
        canIOUBePaid: jest.fn(() => false),
        hasHeldExpensesFromTransactions: jest.fn(() => false),
        hasOnlyHeldExpenses: jest.fn(() => false),
        hasUpdatedTotal: jest.fn(() => true),
        hasViolations: jest.fn(() => false),
        getNextApproverAccountID: jest.fn(() => 0),
        isReportOwner: jest.fn(() => false),
        isAllowedToApproveExpenseReport: jest.fn(() => true),
        shouldBlockSubmitDueToStrictPolicyRules: jest.fn(() => false),
        getNonHeldAndFullAmount: jest.fn(() => ({nonHeldAmount: '$100.00', fullAmount: '$100.00', hasValidNonHeldAmount: true})),
        isInvoiceReport: jest.fn(() => false),
    };
});

jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({
    __esModule: true,
    submitReport: jest.fn(),
    approveMoneyRequest: jest.fn(),
}));

jest.mock('@libs/actions/IOU/PayMoneyRequest', () => ({
    __esModule: true,
    payMoneyRequest: jest.fn(),
    payInvoice: jest.fn(),
    completePaymentOnboarding: jest.fn(),
    savePreferredPaymentMethod: jest.fn(),
}));

jest.mock('@libs/actions/Link', () => ({
    __esModule: true,
    openOldDotLink: jest.fn(),
}));

jest.mock('@libs/actions/Search', () => ({
    __esModule: true,
    search: jest.fn(),
}));

jest.mock('@libs/PolicyUtils', () => ({
    __esModule: true,
    hasDynamicExternalWorkflow: jest.fn(() => false),
    getPolicyByCustomUnitID: jest.fn(() => undefined),
    isSubmitPolicy: jest.fn(() => false),
    sortPoliciesByName: jest.fn(() => []),
}));

jest.mock('@libs/ReportActionsUtils', () => ({
    __esModule: true,
    hasRequestFromCurrentAccount: jest.fn(() => false),
    getFilteredReportActionsForReportView: jest.fn(() => []),
}));

jest.mock('@libs/MoneyRequestReportUtils', () => ({
    ...jest.requireActual<typeof MoneyRequestReportUtils>('@libs/MoneyRequestReportUtils'),
    __esModule: true,
    getTotalAmountForIOUReportPreviewButton: jest.fn(() => '$100.00'),
}));

jest.mock('@libs/PaymentUtils', () => ({
    __esModule: true,
    selectPaymentType: jest.fn(),
}));

jest.mock('@libs/TransactionUtils', () => ({
    __esModule: true,
    hasOnlyPendingCardTransactions: jest.fn(() => false),
    isExpensifyCardTransaction: jest.fn(() => false),
    isPending: jest.fn(() => false),
    getReimbursable: jest.fn(() => true),
    isTransactionPendingDelete: jest.fn(() => false),
}));

const mockOpenReportSubmitToPopover = jest.fn<void, [ReportSubmitToPopoverOpenOptions | undefined]>();

jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    __esModule: true,
    ReportSubmitToPopoverAnchor: ({children}: {children: React.ReactNode}) => children,
    ReportSubmitToPopoverHost: ({children}: {children: React.ReactNode}) => children,
    ReportSubmitToPopoverRoot: ({children}: {children: React.ReactNode}) => children,
    ReportSubmitToPopoverMeasurableAnchor: ({children}: {children: React.ReactNode}) => children,
    useOpenReportSubmitToPopover: () => mockOpenReportSubmitToPopover,
}));

const mockedIsSubmitPolicy = jest.mocked(isSubmitPolicy);

function isSubmitPolicyType(policy: OnyxInputOrEntry<Policy>): boolean {
    return policy?.type === CONST.POLICY.TYPE.SUBMIT;
}

function resetMocksToDefaults() {
    mockedIsSubmitPolicy.mockReturnValue(false);
    jest.mocked(hasHeldExpensesFromTransactions).mockReturnValue(false);
    jest.mocked(hasOnlyHeldExpenses).mockReturnValue(false);
    jest.mocked(isReportOwner).mockReturnValue(false);
    jest.mocked(getNextApproverAccountID).mockReturnValue(0);
    jest.mocked(isInvoiceReport).mockReturnValue(false);
    jest.mocked(hasUpdatedTotal).mockReturnValue(true);
    jest.mocked(isAllowedToApproveExpenseReport).mockReturnValue(true);

    jest.mocked(useDelegateNoAccessState).mockReturnValue({isDelegateAccessRestricted: false, isActingAsDelegate: false});
    jest.mocked(useDelegateNoAccessActions).mockReturnValue({showDelegateNoAccessModal: jest.fn()});

    jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: false});
    jest.mocked(useLockedAccountActions).mockReturnValue({showLockedAccountModal: jest.fn()});
}

function buildReport(overrides: Partial<Report> = {}): Report {
    return {
        reportID: TEST_REPORT_ID,
        chatReportID: TEST_CHAT_REPORT_ID,
        policyID: TEST_POLICY_ID,
        ownerAccountID: TEST_ACCOUNT_ID,
        currency: 'USD',
        type: CONST.REPORT.TYPE.EXPENSE,
        ...overrides,
    } as Report;
}

function buildChatReport(overrides: Partial<Report> = {}): Report {
    return {
        reportID: TEST_CHAT_REPORT_ID,
        type: CONST.REPORT.TYPE.CHAT,
        ...overrides,
    } as Report;
}

function buildPolicy(overrides: Partial<Policy> = {}): Policy {
    return {
        ...createRandomPolicy(Number(TEST_POLICY_ID)),
        id: TEST_POLICY_ID,
        preventSelfApproval: false,
        pendingAction: undefined,
        ...overrides,
    };
}

function buildTransaction(id: number, overrides: Partial<Transaction> = {}): Transaction {
    return {
        ...createRandomTransaction(id),
        transactionID: id.toString(),
        reportID: TEST_REPORT_ID,
        ...overrides,
    };
}

function renderSelectionModeHook(overrides: Partial<Parameters<typeof useSelectionModeReportActions>[0]> = {}) {
    const defaultParams = {
        report: buildReport(),
        chatReport: buildChatReport(),
        policy: buildPolicy(),
        reportActions: [],
        reportNameValuePairs: undefined,
        reportMetadata: undefined,
        transactions: [buildTransaction(1), buildTransaction(2)],
        selectedTransactionIDs: ['1', '2'],
    };
    return renderHook(() => useSelectionModeReportActions({...defaultParams, ...overrides}));
}

describe('useSelectionModeReportActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        resetMocksToDefaults();
        mockPrimaryAction = '';
        mockSecondaryActions = [];
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
        await Onyx.merge(ONYXKEYS.SESSION, {email: TEST_EMAIL, accountID: TEST_ACCOUNT_ID});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    describe('allExpensesSelected', () => {
        it('returns true when all transactions are selected', () => {
            const transactions = [buildTransaction(1), buildTransaction(2)];
            const {result} = renderSelectionModeHook({
                transactions,
                selectedTransactionIDs: ['1', '2'],
            });

            expect(result.current.allExpensesSelected).toBe(true);
        });

        it('returns false when only some transactions are selected', () => {
            const transactions = [buildTransaction(1), buildTransaction(2), buildTransaction(3)];
            const {result} = renderSelectionModeHook({
                transactions,
                selectedTransactionIDs: ['1', '2'],
            });

            expect(result.current.allExpensesSelected).toBe(false);
        });

        it('returns true when Select All has written every row it can, leaving only an expense the backend refused to reject', () => {
            // Given a report whose third expense carries a refused reject, which keeps it on the report until the user dismisses it
            const transactions = [buildTransaction(1), buildTransaction(2), buildTransaction(3, {errorFields: {reject: {1700000000000: 'iou.rejectReport.couldNotRejectExpense'}}})];

            // When Select All writes the two rows a checkbox can reach
            const {result} = renderSelectionModeHook({
                transactions,
                selectedTransactionIDs: ['1', '2'],
            });

            // Then the report counts as covered, or Submit, Approve and Pay stay hidden for as long as that error stands
            expect(result.current.allExpensesSelected).toBe(true);
        });

        it('returns false when no transactions are selected', () => {
            const {result} = renderSelectionModeHook({
                selectedTransactionIDs: [],
            });

            expect(result.current.allExpensesSelected).toBe(false);
        });
    });

    describe('selectionModeReportLevelActions', () => {
        it('includes Submit when primaryAction is SUBMIT', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;

            const {result} = renderSelectionModeHook();

            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            expect(submitAction).toBeDefined();
            expect(submitAction?.text).toBe('Submit');
        });

        it('includes Submit when secondaryActions includes SUBMIT', () => {
            mockSecondaryActions = [CONST.REPORT.SECONDARY_ACTIONS.SUBMIT];

            const {result} = renderSelectionModeHook();

            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            expect(submitAction).toBeDefined();
        });

        it('includes Approve when primaryAction is APPROVE', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.APPROVE;

            const {result} = renderSelectionModeHook();

            const approveAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
            expect(approveAction).toBeDefined();
            expect(approveAction?.text).toBe('Approve');
        });

        it('includes Pay when primaryAction is PAY', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.PAY;

            const {result} = renderSelectionModeHook();

            const payAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.PAY);
            expect(payAction).toBeDefined();
        });

        it('includes Pay for a bill when its primary action is PAY', () => {
            // Given an approved bill whose header offers Pay
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.PAY;

            // When the payer selects all of its expenses
            const {result} = renderSelectionModeHook({
                report: buildReport({type: CONST.REPORT.TYPE.BILL, chatReportID: undefined, total: -12500, currency: CONST.CURRENCY.USD}),
                chatReport: undefined,
            });

            // Then the selection menu offers Pay with the bill's reimbursable total
            const payAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.PAY);
            expect(result.current.hasPayAction).toBe(true);
            expect(payAction).toBeDefined();
            expect(payAction?.text).toBe('Pay $125.00');
            expect(payAction?.disabled).toBeUndefined();
        });

        it('disables Pay for a bill while a reimbursement change is pending', () => {
            // Given a bill with a pending reimbursement change
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.PAY;

            // When the payer selects all of its expenses
            const {result} = renderSelectionModeHook({
                report: buildReport({
                    type: CONST.REPORT.TYPE.BILL,
                    chatReportID: undefined,
                    total: -12500,
                    currency: CONST.CURRENCY.USD,
                    pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                }),
                chatReport: undefined,
            });

            // Then Pay is disabled until the pending change finishes
            const payAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.PAY);
            expect(payAction?.disabled).toBe(true);
        });

        it('returns empty array when no Submit/Approve/Pay actions exist', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH;

            const {result} = renderSelectionModeHook();

            expect(result.current.selectionModeReportLevelActions).toHaveLength(0);
        });

        it('can include multiple actions simultaneously', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
            mockSecondaryActions = [CONST.REPORT.SECONDARY_ACTIONS.APPROVE, CONST.REPORT.SECONDARY_ACTIONS.PAY];

            const {result} = renderSelectionModeHook();

            expect(result.current.selectionModeReportLevelActions.length).toBeGreaterThanOrEqual(2);
            expect(result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT)).toBeDefined();
            expect(result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.APPROVE)).toBeDefined();
        });
    });

    describe('hasPayInSelectionMode', () => {
        it('exposes hasPayInSelectionMode from useSelectionModePayment', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.hasPayInSelectionMode).toBe(false);
        });
    });

    describe('hold menu', () => {
        it('opens the global hold menu with the selected bank account when paying a report with held expenses', () => {
            // Given selection mode on a report
            renderSelectionModeHook();
            const {onHoldMenuOpen} = jest.mocked(useSelectionModePayment).mock.calls.at(-1)?.[0] ?? {};

            // When paying with a business bank account while some expenses are on hold
            act(() => {
                onHoldMenuOpen?.({requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, methodID: 42});
            });

            // Then the global hold menu opens for the report with the amounts and chosen account
            expect(mockShowHoldMenu).toHaveBeenCalledWith(
                expect.objectContaining({
                    reportID: TEST_REPORT_ID,
                    chatReportID: TEST_CHAT_REPORT_ID,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                    methodID: 42,
                    nonHeldAmount: '$100.00',
                    fullAmount: '$100.00',
                    hasNonHeldExpenses: true,
                    transactionCount: 2,
                }),
            );
        });

        it('does not forward a bank account for non-VBBA payments', () => {
            // Given selection mode on a report
            renderSelectionModeHook();
            const {onHoldMenuOpen} = jest.mocked(useSelectionModePayment).mock.calls.at(-1)?.[0] ?? {};

            // When paying elsewhere while some expenses are on hold
            act(() => {
                onHoldMenuOpen?.({requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, methodID: 42});
            });

            // Then the hold menu does not receive a bank account, since only VBBA payments use one
            expect(mockShowHoldMenu).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, methodID: undefined}));
        });

        it('runs the lifecycle confirm callback and clears the selection when the hold menu is confirmed', () => {
            // Given selection mode on a report, and a lifecycle action (mark as paid) that opens the hold menu with its own confirm callback
            renderSelectionModeHook();
            const {onHoldMenuOpen} = jest.mocked(useLifecycleActions).mock.calls.at(-1)?.[0] ?? {};
            const lifecycleOnConfirm = jest.fn();
            act(() => {
                onHoldMenuOpen?.(CONST.IOU.REPORT_ACTION_TYPE.PAY, lifecycleOnConfirm, CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            });

            // When the user confirms the hold menu
            const {onConfirm} = mockShowHoldMenu.mock.calls.at(-1)?.[0] ?? {};
            act(() => {
                onConfirm?.(true);
            });

            // Then the lifecycle callback is no longer dropped, and the selection is cleared like before
            expect(lifecycleOnConfirm).toHaveBeenCalled();
            expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
        });

        it('keeps the payment method the hold menu was opened with, so paying via ABA downloads the ABA file', () => {
            // Given selection mode on a report
            renderSelectionModeHook();
            const {onHoldMenuOpen} = jest.mocked(useSelectionModePayment).mock.calls.at(-1)?.[0] ?? {};

            // When its hold menu opens for paying via ABA
            act(() => {
                onHoldMenuOpen?.({requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA});
            });

            // Then the hold menu gets the ABA payment method along with the payment type
            expect(mockShowHoldMenu).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA}));
        });
    });

    describe('action flags', () => {
        it('correctly identifies hasSubmitAction from primaryAction', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;

            const {result} = renderSelectionModeHook();

            expect(result.current.hasSubmitAction).toBe(true);
            expect(result.current.hasApproveAction).toBe(false);
            expect(result.current.hasPayAction).toBe(false);
        });

        it('correctly identifies hasApproveAction from secondaryActions', () => {
            mockSecondaryActions = [CONST.REPORT.SECONDARY_ACTIONS.APPROVE];

            const {result} = renderSelectionModeHook();

            expect(result.current.hasSubmitAction).toBe(false);
            expect(result.current.hasApproveAction).toBe(true);
            expect(result.current.hasPayAction).toBe(false);
        });

        it('correctly identifies hasPayAction from primaryAction', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.PAY;

            const {result} = renderSelectionModeHook();

            expect(result.current.hasPayAction).toBe(true);
        });
    });

    describe('Submit action callback', () => {
        it('delegates to useLifecycleActions.handleSubmitReport with skipAnimation=true', async () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;

            const {result} = renderSelectionModeHook();

            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            const menuHidden = Promise.resolve();
            submitAction?.onSelected?.(menuHidden);

            // Runs at the press to read Onyx there, and hands the menu's hide promise to the handler
            expect(submitAction?.shouldPassMenuHidden).toBe(true);
            await waitFor(() => {
                expect(mockLifecycleHandleSubmitReport).toHaveBeenCalledWith(true, menuHidden);
            });
        });

        it('delegates submit-to popover flow to useLifecycleActions when a single selected transaction belongs to a submit policy', async () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const submitPolicy = buildPolicy({type: CONST.POLICY.TYPE.SUBMIT});
            const transactions = [buildTransaction(1), buildTransaction(2)];
            const {result} = renderSelectionModeHook({
                policy: submitPolicy,
                transactions,
                selectedTransactionIDs: ['1'],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(true);
            expect(result.current.shouldBlockSubmit).toBe(false);

            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            const menuHidden = Promise.resolve();
            submitAction?.onSelected?.(menuHidden);

            await waitFor(() => {
                expect(mockLifecycleHandleSubmitReport).toHaveBeenCalledWith(true, menuHidden);
            });
            expect(jest.mocked(submitReport)).not.toHaveBeenCalled();
        });

        it('does not submit when multiple selected transactions belong to a submit policy', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const submitPolicy = buildPolicy({type: CONST.POLICY.TYPE.SUBMIT});
            const {result} = renderSelectionModeHook({policy: submitPolicy});

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(true);
            expect(result.current.shouldBlockSubmit).toBe(true);

            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            expect(submitAction).toBeUndefined();
            expect(mockLifecycleHandleSubmitReport).not.toHaveBeenCalled();
            expect(jest.mocked(submitReport)).not.toHaveBeenCalled();
        });

        it('returns false for hasSelectedTransactionsOnSubmitPolicy when no selected transactions are on a submit policy', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
            mockedIsSubmitPolicy.mockReturnValue(false);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.TEAM}),
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(false);
            expect(result.current.shouldBlockSubmit).toBe(false);
        });
    });

    describe('Approve action callback', () => {
        it('delegates to useLifecycleActions.confirmApproval with skipAnimation=true', async () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.APPROVE;

            const {result} = renderSelectionModeHook();

            const approveAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
            const menuHidden = Promise.resolve();
            approveAction?.onSelected?.(menuHidden);

            // Runs at the press to read Onyx there, and hands the menu's hide promise to the handler
            expect(approveAction?.shouldPassMenuHidden).toBe(true);
            await waitFor(() => {
                expect(mockLifecycleConfirmApproval).toHaveBeenCalledWith(true, menuHidden);
            });
        });
    });

    describe('primaryAction output', () => {
        it('returns the computed primaryAction', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.APPROVE;

            const {result} = renderSelectionModeHook();

            expect(result.current.primaryAction).toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
        });
    });

    describe('handleWorkspaceSelected', () => {
        it('exposes handleWorkspaceSelected from useSelectionModePayment', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.handleWorkspaceSelected).toBe(mockHandleWorkspaceSelected);
        });
    });

    describe('Unapprove action callback', () => {
        it('delegates to useLifecycleActions.handleUnapproveReport with shouldClearSelection=true', async () => {
            // Given a report the user can unapprove, so the toolbar offers Unapprove
            mockSecondaryActions = [CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE];

            const {result} = renderSelectionModeHook();

            // When the user picks Unapprove from the selection toolbar
            const unapproveAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);
            const menuHidden = Promise.resolve();
            unapproveAction?.onSelected?.(menuHidden);

            // Then the selection-aware handler runs at the press, so the selection is cleared once the unapprove proceeds, instead of the More menu handler that leaves rows checked
            expect(unapproveAction?.shouldPassMenuHidden).toBe(true);
            await waitFor(() => {
                expect(mockLifecycleHandleUnapproveReport).toHaveBeenCalledWith(true, menuHidden);
            });
            expect(mockMoreMenuUnapprove).not.toHaveBeenCalled();
        });
    });

    describe('inline bulk bar buttons', () => {
        it.each([
            ['Submit', CONST.REPORT.PRIMARY_ACTIONS.SUBMIT, [], () => mockLifecycleHandleSubmitReport],
            ['Approve', CONST.REPORT.PRIMARY_ACTIONS.APPROVE, [], () => mockLifecycleConfirmApproval],
            ['Unapprove', '', [CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE], () => mockLifecycleHandleUnapproveReport],
        ])('runs %s without closing another open modal, since there is no menu to wait for', (_, primaryAction, secondaryActions, getHandler) => {
            // Given another modal is open, and the bulk bar shows the action as a button, not in a menu
            mockPrimaryAction = primaryAction;
            mockSecondaryActions = secondaryActions;
            const closeOtherModal = jest.fn();
            const unregisterOtherModal = setCloseModal(closeOtherModal);
            const {result} = renderSelectionModeHook();
            const action = result.current.selectionModeReportLevelActions.find((a) => a.value === (primaryAction || CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE));

            // When the user presses that button, which calls onSelected without a hide promise
            action?.onSelected?.();

            // Then the other modal stays open and the action runs right away
            expect(closeOtherModal).not.toHaveBeenCalled();
            expect(getHandler()).toHaveBeenCalledWith(true, undefined);
            unregisterOtherModal();
        });
    });

    describe('handleSubmitReport guards', () => {
        it('hides Submit action when shouldBlockSubmit is true (from useLifecycleActions)', () => {
            mockPrimaryAction = CONST.REPORT.PRIMARY_ACTIONS.SUBMIT;
            jest.mocked(useLifecycleActions).mockReturnValue(mockLifecycleActionsReturn({shouldBlockSubmit: true, isBlockSubmitDueToPreventSelfApproval: true}));

            const {result} = renderSelectionModeHook();

            expect(result.current.shouldBlockSubmit).toBe(true);
            const submitAction = result.current.selectionModeReportLevelActions.find((a) => a.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
            expect(submitAction).toBeUndefined();

            jest.mocked(useLifecycleActions).mockReturnValue(mockLifecycleActionsReturn());
        });
    });

    describe('confirmPayment', () => {
        it('exposes confirmPayment from useSelectionModePayment', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.confirmPayment).toBe(mockConfirmPayment);
        });
    });

    describe('confirmApproval', () => {
        it('delegates to useLifecycleActions.confirmApproval with skipAnimation=true', () => {
            const {result} = renderSelectionModeHook();
            act(() => {
                result.current.confirmApproval();
            });

            expect(mockLifecycleConfirmApproval).toHaveBeenCalledWith(true);
        });
    });

    describe('selectionModeKYCSuccess', () => {
        it('exposes selectionModeKYCSuccess from useSelectionModePayment', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.selectionModeKYCSuccess).toBeDefined();
        });
    });

    describe('shouldBlockSubmit', () => {
        it('returns false by default', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.shouldBlockSubmit).toBe(false);
        });

        it('returns true when multiple selected transactions belong to a submit policy', () => {
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.SUBMIT}),
                transactions: [buildTransaction(1), buildTransaction(2)],
                selectedTransactionIDs: ['1', '2'],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(true);
            expect(result.current.shouldBlockSubmit).toBe(true);
        });

        it('returns false when only one selected transaction belongs to a submit policy', () => {
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.SUBMIT}),
                transactions: [buildTransaction(1), buildTransaction(2)],
                selectedTransactionIDs: ['1'],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(true);
            expect(result.current.shouldBlockSubmit).toBe(false);
        });

        it('returns false when multiple selected transactions are not on a submit policy', () => {
            mockedIsSubmitPolicy.mockReturnValue(false);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.TEAM}),
                transactions: [buildTransaction(1), buildTransaction(2)],
                selectedTransactionIDs: ['1', '2'],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(false);
            expect(result.current.shouldBlockSubmit).toBe(false);
        });
    });

    describe('hasSelectedTransactionsOnSubmitPolicy', () => {
        it('returns true when any selected transaction is on a submit policy', () => {
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.SUBMIT}),
                selectedTransactionIDs: ['1'],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(true);
        });

        it('returns false when no transactions are selected', () => {
            mockedIsSubmitPolicy.mockImplementation(isSubmitPolicyType);

            const {result} = renderSelectionModeHook({
                policy: buildPolicy({type: CONST.POLICY.TYPE.SUBMIT}),
                selectedTransactionIDs: [],
            });

            expect(result.current.hasSelectedTransactionsOnSubmitPolicy).toBe(false);
        });
    });

    describe('isInvoiceReport', () => {
        it('exposes isInvoiceReport from useSelectionModePayment', () => {
            const {result} = renderSelectionModeHook();
            expect(result.current.isInvoiceReport).toBe(false);
        });
    });
});
