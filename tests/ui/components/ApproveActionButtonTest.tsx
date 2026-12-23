import {act, render} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import ApproveActionButton from '@components/ReportActionItem/MoneyRequestReportPreview/ApproveActionButton';

import type useConfirmModal from '@hooks/useConfirmModal';
import useOnyx from '@hooks/useOnyx';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {hasHeldExpensesFromTransactions} from '@libs/ReportUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';

import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection, UseOnyxResult} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

import createMock from '../../utils/createMock';

type ShowConfirmModal = ReturnType<typeof useConfirmModal>['showConfirmModal'];
type ModalResult = Awaited<ReturnType<ShowConfirmModal>>;

const TEST_IOU_REPORT_ID = '1001';

const iouReport = {
    reportID: TEST_IOU_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: 'policy1',
} as Report;

function createOnyxResult<T>(value: NonNullable<T> | undefined): UseOnyxResult<T> {
    return [value, {status: 'loaded'}];
}

const mockApprovalButtonProps: {current?: {onApprove: (full: boolean) => void; isAnyTransactionOnHold: boolean; isSecondary: boolean}} = {
    current: undefined,
};
jest.mock('@components/ExpenseHeaderApprovalButton', () => ({
    __esModule: true,
    default: (props: {onApprove: (full: boolean) => void; isAnyTransactionOnHold: boolean; isSecondary: boolean}) => {
        mockApprovalButtonProps.current = props;
        return null;
    },
}));

// Capture the onPress (confirmApproval) handler the button passes to the underlying Button so approval can be triggered.
const mockOnPressHolder: {current?: () => void} = {current: undefined};
jest.mock('@components/Button', () => {
    function MockButton(props: {onPress?: () => void}) {
        mockOnPressHolder.current = props.onPress;
        return null;
    }

    MockButton.Text = () => null;

    return {
        __esModule: true,
        default: MockButton,
    };
});

jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    __esModule: true,
    approveMoneyRequest: jest.fn(),
}));

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- partial mock of the real module
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- spread the real module and override selected exports
    return {
        ...actual,
        __esModule: true,
        hasHeldExpensesFromTransactions: jest.fn(() => false),
        hasViolations: jest.fn(() => false),
    };
});

// ApproveActionButton reads from context instead of props; these mock-prefixed objects back the mocked slice hooks.
const mockStartApprovedAnimation = jest.fn();
let mockReportPreviewAction: ValueOf<typeof CONST.REPORT.REPORT_PREVIEW_ACTIONS> = CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE;
jest.mock('@components/ReportActionItem/MoneyRequestReportPreview/MoneyRequestReportPreviewContext', () => ({
    __esModule: true,
    useReportPreviewData: () => ({iouReportID: TEST_IOU_REPORT_ID}),
    useReportPreviewActionState: () => ({shouldShowPayButton: true, reportPreviewAction: mockReportPreviewAction, isChatReportArchived: false}),
    useReportPreviewActions: () => ({startApprovedAnimation: mockStartApprovedAnimation}),
}));

let mockIsDelegateAccessRestricted = false;
const mockShowDelegateNoAccessModal = jest.fn();
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: mockIsDelegateAccessRestricted}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: 1, email: 'approver@test.com'})),
}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: jest.fn(() => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false})),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({translate: (key: string) => key})),
}));
jest.mock('@hooks/useReportTransactionsCollection', () => ({
    __esModule: true,
    default: jest.fn(() => ({})),
}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const mockShowConfirmModal = jest.fn<ReturnType<ShowConfirmModal>, Parameters<ShowConfirmModal>>();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));
// Keep modal presentation synchronous here; transition timing has separate coverage.
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({
    __esModule: true,
    default: jest.fn((showConfirmModal: ShowConfirmModal, options: Parameters<ShowConfirmModal>[0]) => showConfirmModal(options)),
}));

const mockedUseOnyx = jest.mocked(useOnyx);
const mockedUseTransactionsAndViolationsForReport = jest.mocked(useTransactionsAndViolationsForReport);
const mockedApproveMoneyRequest = jest.mocked(approveMoneyRequest);
const mockedHasHeldExpenses = jest.mocked(hasHeldExpensesFromTransactions);

describe('ApproveActionButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedUseTransactionsAndViolationsForReport.mockReturnValue({transactions: {}, violations: {}, isLoaded: true});
        mockShowConfirmModal.mockReset().mockResolvedValue({action: ModalActions.CLOSE});
        mockApprovalButtonProps.current = undefined;
        mockReportPreviewAction = CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE;
        mockIsDelegateAccessRestricted = false;
        mockedHasHeldExpenses.mockReturnValue(false);
        mockedUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_IOU_REPORT_ID}`) {
                return createOnyxResult<Report>(iouReport);
            }
            return createOnyxResult(undefined);
        });
    });

    it('approves the report with the full expense report and starts the approved animation', () => {
        render(<ApproveActionButton />);

        act(() => {
            mockApprovalButtonProps.current?.onApprove(true);
        });

        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                expenseReport: iouReport,
                full: true,
                onApproved: mockStartApprovedAnimation,
            }),
        );
    });

    it('keeps the approval handler when violations demote Approve to secondary', () => {
        // Given a report whose visible violations promote View
        mockReportPreviewAction = CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE_WITH_VIOLATIONS;

        // When the secondary approval action is confirmed
        render(<ApproveActionButton />);
        act(() => mockApprovalButtonProps.current?.onApprove(true));

        // Then approval still uses the existing report and animation
        expect(mockApprovalButtonProps.current?.isSecondary).toBe(true);
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReport: iouReport, full: true, onApproved: mockStartApprovedAnimation}));
    });

    it('approves only the non-held amount when a partial approval is confirmed', () => {
        render(<ApproveActionButton />);

        act(() => {
            mockApprovalButtonProps.current?.onApprove(false);
        });

        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({full: false}));
    });

    it('forwards the transaction violations collection to approveMoneyRequest', () => {
        // Given the full transaction violations collection is loaded, which approveMoneyRequest needs to evaluate sibling reports in the chat
        const allTransactionViolations: OnyxCollection<TransactionViolations> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}],
        };
        mockedUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_IOU_REPORT_ID}`) {
                return createOnyxResult<Report>(iouReport);
            }
            if (key === ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS) {
                return createOnyxResult(allTransactionViolations);
            }
            return createOnyxResult(undefined);
        });
        render(<ApproveActionButton />);

        // When the user approves the report
        act(() => {
            mockApprovalButtonProps.current?.onApprove(true);
        });

        // Then the collection read by the hook is passed through, so the action no longer reads violations from Onyx itself
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({allTransactionViolations}));
    });

    it('surfaces held expenses to the approval button so it shows the approval options instead of approving directly', () => {
        mockedHasHeldExpenses.mockReturnValue(true);
        render(<ApproveActionButton />);

        expect(mockApprovalButtonProps.current?.isAnyTransactionOnHold).toBe(true);
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
    });

    it('shows the delegate no-access modal instead of approving when delegate access is restricted', () => {
        mockIsDelegateAccessRestricted = true;
        render(<ApproveActionButton />);

        act(() => {
            mockApprovalButtonProps.current?.onApprove(true);
        });

        expect(mockShowDelegateNoAccessModal).toHaveBeenCalled();
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
    });

    it.each([
        ['opens the violation modal directly from the plain Approve button', false, 0],
        ['waits for the approve menu to close before the violation modal opens when the report has held expenses', true, 1],
    ])('%s', (_case, hasHeldExpenses, expectedMenuWaits) => {
        // Given a report with a visible warning, whose Approve button only opens a menu when it has held expenses
        const transaction = createMock<Transaction>({transactionID: '1', reportID: TEST_IOU_REPORT_ID, merchant: 'Merchant', amount: 1000, currency: 'USD'});
        mockedUseTransactionsAndViolationsForReport.mockReturnValue({
            transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: transaction},
            violations: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}],
            },
            isLoaded: true,
        });
        mockedHasHeldExpenses.mockReturnValue(hasHeldExpenses);
        render(<ApproveActionButton />);

        // When approval is requested
        act(() => mockApprovalButtonProps.current?.onApprove(true));

        // Then the modal opens once
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        // And only a menu makes it wait
        expect(showConfirmModalAfterMoreMenuDismiss).toHaveBeenCalledTimes(expectedMenuWaits);
    });

    it.each([ModalActions.CLOSE, ModalActions.CONFIRM])('waits for the violation modal and handles %s without bypassing confirmation', async (action) => {
        // Given a report with a visible warning and a modal that has not been answered yet
        const transaction = createMock<Transaction>({transactionID: '1', reportID: TEST_IOU_REPORT_ID, merchant: 'Merchant', amount: 1000, currency: 'USD'});
        mockedUseTransactionsAndViolationsForReport.mockReturnValue({
            transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: transaction},
            violations: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}],
            },
            isLoaded: true,
        });
        let resolveModal: ((result: ModalResult) => void) | undefined;
        mockShowConfirmModal.mockReturnValue(
            new Promise<ModalResult>((resolve) => {
                resolveModal = resolve;
            }),
        );
        render(<ApproveActionButton />);

        // When approval is requested, it must wait for the user's response
        act(() => mockApprovalButtonProps.current?.onApprove(true));
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({confirmText: 'common.approveAnyway'}));
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
        await act(async () => {
            resolveModal?.({action});
        });

        // Then closing the warning cancels approval, and explicit confirmation approves exactly once
        if (action === ModalActions.CONFIRM) {
            expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(1);
            expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReport: iouReport, full: true, onApproved: mockStartApprovedAnimation}));
        } else {
            expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
            expect(mockStartApprovedAnimation).not.toHaveBeenCalled();
        }
    });
});
