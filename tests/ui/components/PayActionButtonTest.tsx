import {act, render} from '@testing-library/react-native';

import PayActionButton from '@components/ReportActionItem/MoneyRequestReportPreview/PayActionButton';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePayViaABA from '@hooks/usePayViaABA';

import {hasHeldExpensesFromTransactions, hasViolations} from '@libs/ReportUtils';

import {payMoneyRequest} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection, UseOnyxResult} from 'react-native-onyx';

import React from 'react';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_IOU_REPORT_ID = '1001';
const TEST_CHAT_REPORT_ID = '2002';
const SELECTED_BANK_ACCOUNT_ID = 9999;

// Mutable so each test can back the mocked useReportPreviewTransactionViolations slice with a specific value.
let mockTransactionViolations: OnyxCollection<TransactionViolations> = {};

const iouReport = {
    reportID: TEST_IOU_REPORT_ID,
    chatReportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    policyID: 'policy1',
    ownerAccountID: 2,
} as Report;

const chatReport = {
    reportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.CHAT,
} as Report;

// PayActionButton reads from context instead of props; these mock-prefixed objects back the mocked context slice hooks.
const mockReportPreviewData = {iouReportID: TEST_IOU_REPORT_ID, chatReportID: TEST_CHAT_REPORT_ID, chatReport, transactions: []};
const mockReportPreviewAnimationState = {isPaidAnimationRunning: false, isApprovedAnimationRunning: false, isSubmittingAnimationRunning: false};
const mockReportPreviewActions = {
    stopAnimation: jest.fn(),
    startPaidAnimation: jest.fn(),
    startApprovedAnimation: jest.fn(),
    onPaymentOptionsShow: jest.fn(),
    onPaymentOptionsHide: jest.fn(),
};
const mockReportPreviewUIState = {buttonMaxWidth: {}};
const mockReportPreviewActionState = {
    reportPreviewAction: CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY,
    canIOUBePaid: true,
    onlyShowPayElsewhere: false,
    shouldShowPayButton: true,
    connectedIntegration: undefined,
    isChatReportArchived: false,
};

function createOnyxResult<T>(value: NonNullable<T> | undefined): UseOnyxResult<T> {
    return [value, {status: 'loaded'}];
}

// Capture the onPress (confirmPayment) handler PayActionButton passes to the settlement button so the payment can be
// confirmed with a specific selected bank account, mirroring a user picking an account in the dropdown.
const mockOnPressHolder: {current?: (params: PaymentActionParams) => void} = {current: undefined};
const mockLoadingState = {isLoading: false, isActionLoading: false};
// Also capture confirmApproval so the approval path (the only consumer of hasViolations here) can be triggered.
const mockConfirmApprovalHolder: {current?: () => void} = {current: undefined};
// Captures the color style PayActionButton passes to the settlement button.
const mockIsSecondaryHolder: {current?: boolean} = {current: undefined};
jest.mock('@components/SettlementButton/AnimatedSettlementButton', () => ({
    __esModule: true,
    default: (props: {onPress?: (params: PaymentActionParams) => void; confirmApproval?: () => void; isLoading: boolean; isSecondary?: boolean}) => {
        mockOnPressHolder.current = props.onPress;
        mockConfirmApprovalHolder.current = props.confirmApproval;
        mockLoadingState.isLoading = props.isLoading;
        mockIsSecondaryHolder.current = props.isSecondary;
        return null;
    },
}));

jest.mock('@userActions/IOU/PayMoneyRequest', () => ({
    __esModule: true,
    payMoneyRequest: jest.fn(),
    payInvoice: jest.fn(),
}));

jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    __esModule: true,
    approveMoneyRequest: jest.fn(),
}));

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        __esModule: true,
        canIOUBePaid: jest.fn(() => true),
        hasHeldExpensesFromTransactions: jest.fn(() => false),
        hasUpdatedTotal: jest.fn(() => true),
        hasViolations: jest.fn(() => false),
        isInvoiceReport: jest.fn(() => false),
    };
});

jest.mock('@libs/MoneyRequestReportUtils', () => ({
    __esModule: true,
    getTotalAmountForIOUReportPreviewButton: jest.fn(() => '$100.00'),
}));

jest.mock('@libs/actions/Policy/Policy', () => ({
    __esModule: true,
    generateDefaultWorkspaceName: jest.fn(() => 'Workspace'),
}));

jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: jest.fn(() => ({isOffline: false}))}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: jest.fn(() => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}))}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: 1, email: 'payer@test.com', login: 'payer@test.com', localCurrencyCode: 'USD'})),
}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn(() => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false}))}));
jest.mock('@hooks/useLastWorkspaceNumber', () => ({__esModule: true, default: jest.fn(() => 0)}));
jest.mock('@hooks/useCurrencyList', () => ({__esModule: true, useCurrencyListActions: jest.fn(() => ({convertToDisplayString: () => '$100.00'}))}));
jest.mock('@hooks/useParticipantsInvoiceReport', () => ({__esModule: true, default: jest.fn(() => undefined)}));
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: jest.fn(() => undefined)}));
const mockPayReportsViaABA = jest.fn();
jest.mock('@hooks/usePayViaABA', () => ({__esModule: true, default: jest.fn(() => ({payReportsViaABA: mockPayReportsViaABA, isDownloadingABAFile: false}))}));
jest.mock('@hooks/useReportTransactionsCollection', () => ({__esModule: true, default: jest.fn(() => ({}))}));
jest.mock('@hooks/useOnyx', () => jest.fn());

const mockShowHoldMenu = jest.fn();
jest.mock('@hooks/useHoldMenuModal', () => ({__esModule: true, default: jest.fn(() => ({showHoldMenu: mockShowHoldMenu}))}));
// The hold menu waits one animation frame before opening; run the frame right away so it opens synchronously.
jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
    callback(0);
    return 0;
});

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: jest.fn(() => ({isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: jest.fn(() => ({showDelegateNoAccessModal: jest.fn()})),
}));

jest.mock('@components/ReportActionItem/MoneyRequestReportPreview/MoneyRequestReportPreviewContext', () => ({
    __esModule: true,
    useReportPreviewData: () => mockReportPreviewData,
    useReportPreviewTransactionViolations: () => ({transactionViolations: mockTransactionViolations}),
    useReportPreviewAnimationState: () => mockReportPreviewAnimationState,
    useReportPreviewActions: () => mockReportPreviewActions,
    useReportPreviewUIState: () => mockReportPreviewUIState,
    useReportPreviewActionState: () => mockReportPreviewActionState,
}));

const mockedUseOnyx = jest.mocked(useOnyx);
const mockedPayMoneyRequest = jest.mocked(payMoneyRequest);
const mockedHasHeldExpenses = jest.mocked(hasHeldExpensesFromTransactions);
const mockedHasViolations = jest.mocked(hasViolations);

function renderPayActionButton() {
    return render(<PayActionButton />);
}

describe('PayActionButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockOnPressHolder.current = undefined;
        mockConfirmApprovalHolder.current = undefined;
        mockIsSecondaryHolder.current = undefined;
        mockTransactionViolations = {};
        mockLoadingState.isActionLoading = false;
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        jest.mocked(usePayViaABA).mockReturnValue({
            payReportsViaABA: mockPayReportsViaABA,
            payAllMatchingReportsViaABA: jest.fn(),
            showDifferentWorkspacesError: jest.fn(),
            isDownloadingABAFile: false,
        });
        mockedHasHeldExpenses.mockReturnValue(false);
        mockedHasViolations.mockReturnValue(false);
        mockedUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${TEST_IOU_REPORT_ID}`) {
                return createOnyxResult(mockLoadingState.isActionLoading);
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_IOU_REPORT_ID}`) {
                return createOnyxResult<Report>(iouReport);
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_CHAT_REPORT_ID}`) {
                return createOnyxResult<Report>(chatReport);
            }
            return createOnyxResult(undefined);
        });
    });

    it('keeps the settlement button green unless it is told to be secondary', () => {
        // Given the report preview's Pay button rendered without a style override
        const rendered = renderPayActionButton();

        // Then the settlement button is not secondary, because Pay is the green action by default
        expect(mockIsSecondaryHolder.current).toBe(false);

        // When the preview asks for the secondary style, because Approve was grey before its animation started
        rendered.rerender(<PayActionButton isSecondary />);

        // Then the settlement button receives it, so the "Approved" animation stays grey
        expect(mockIsSecondaryHolder.current).toBe(true);
    });

    it('stops showing queued payment loading offline and restores protection on reconnect', () => {
        // Given a payable report with a payment still queued after cancelling it offline
        mockLoadingState.isActionLoading = true;
        const view = renderPayActionButton();
        expect(mockLoadingState.isLoading).toBe(true);

        // When connectivity changes without the queued payment completing
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        view.rerender(<PayActionButton />);

        // Then offline loading stops, but reconnecting protects against duplicate payment again
        expect(mockLoadingState.isLoading).toBe(false);
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        view.rerender(<PayActionButton />);
        expect(mockLoadingState.isLoading).toBe(true);
    });

    it('keeps ABA download loading visible even offline', () => {
        // Given an ABA file download that has not completed
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        jest.mocked(usePayViaABA).mockReturnValue({
            payReportsViaABA: mockPayReportsViaABA,
            payAllMatchingReportsViaABA: jest.fn(),
            showDifferentWorkspacesError: jest.fn(),
            isDownloadingABAFile: true,
        });

        // When the payable report preview renders offline
        renderPayActionButton();

        // Then the unrelated file download still shows its loading indicator
        expect(mockLoadingState.isLoading).toBe(true);
    });

    it('forwards the selected bank account to payMoneyRequest when paying with a business bank account', async () => {
        // Given a report preview Pay button for a report without held expenses
        renderPayActionButton();

        // When the user pays with a business bank account
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                payAsBusiness: true,
                methodID: SELECTED_BANK_ACCOUNT_ID,
                paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
            });
        });
        await waitForBatchedUpdates();

        // Then the payment uses the selected bank account, because the business bank account choice must reach the API
        expect(mockedPayMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                methodID: SELECTED_BANK_ACCOUNT_ID,
            }),
        );
    });

    it('downloads the ABA file instead of only instantly marking the report as paid when paying via ABA', async () => {
        // Given the report preview's pay button
        renderPayActionButton();

        // When "Pay via ABA" is picked
        act(() => {
            mockOnPressHolder.current?.({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });
        await waitForBatchedUpdates();

        // Then the report's ABA file is downloaded, which marks it as paid, instead of only marking it as "paid elsewhere" instantly, and the paid animation plays once it has
        expect(mockPayReportsViaABA).toHaveBeenCalledWith([expect.objectContaining({reportID: TEST_IOU_REPORT_ID})], undefined, {onPaid: mockReportPreviewActions.startPaidAnimation});
        expect(mockedPayMoneyRequest).not.toHaveBeenCalled();
    });

    it('does not send a bank account for non-VBBA payment types', async () => {
        // Given a report preview Pay button for a report without held expenses
        renderPayActionButton();

        // When the user pays elsewhere while a bank account ID is still attached to the press
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                methodID: SELECTED_BANK_ACCOUNT_ID,
            });
        });
        await waitForBatchedUpdates();

        // Then no bank account is sent, because only business bank account payments use one
        expect(mockedPayMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({methodID: undefined}));
    });

    it('opens the global hold menu with the selected bank account when the report has held expenses', async () => {
        // Given a report preview whose report has held expenses
        mockedHasHeldExpenses.mockReturnValue(true);
        renderPayActionButton();

        // When the user pays with a business bank account
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                payAsBusiness: true,
                methodID: SELECTED_BANK_ACCOUNT_ID,
                paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
            });
        });
        await waitForBatchedUpdates();

        // Then the global hold menu opens for this report with the chosen account, and the payment waits for the user's choice
        expect(mockShowHoldMenu).toHaveBeenCalledWith(
            expect.objectContaining({
                reportID: TEST_IOU_REPORT_ID,
                chatReportID: TEST_CHAT_REPORT_ID,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                methodID: SELECTED_BANK_ACCOUNT_ID,
                transactionCount: 0,
                onConfirm: mockReportPreviewActions.startPaidAnimation,
            }),
        );
        expect(mockedPayMoneyRequest).not.toHaveBeenCalled();
    });

    it('does not open the hold menu when the report has no held expenses', async () => {
        // Given a report preview without held expenses
        renderPayActionButton();

        // When the user pays
        act(() => {
            mockOnPressHolder.current?.({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE});
        });
        await waitForBatchedUpdates();

        // Then the payment goes straight through without asking about held expenses
        expect(mockShowHoldMenu).not.toHaveBeenCalled();
        expect(mockedPayMoneyRequest).toHaveBeenCalled();
    });

    it('opens the hold menu for paying via ABA when the report has held expenses', () => {
        // Given a report with held expenses
        mockedHasHeldExpenses.mockReturnValue(true);
        renderPayActionButton();

        // When "Pay via ABA" is picked
        act(() => {
            mockOnPressHolder.current?.({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });

        // Then the hold menu asks whether to pay the held expenses too, and remembers that the report is paid via ABA
        expect(mockShowHoldMenu).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA}));
        expect(mockPayReportsViaABA).not.toHaveBeenCalled();
    });
});
