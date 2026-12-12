import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLifecycleActions from '@hooks/useLifecycleActions';

import {cancelPayment} from '@libs/actions/IOU/PayMoneyRequest';
import {approveMoneyRequest} from '@libs/actions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 12345;
const REPORT_ID = '1';

jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({
    approveMoneyRequest: jest.fn(),
    reopenReport: jest.fn(),
    retractReport: jest.fn(),
    submitReport: jest.fn(),
    unapproveExpenseReport: jest.fn(),
}));

jest.mock('@libs/actions/IOU/PayMoneyRequest', () => ({
    cancelPayment: jest.fn(),
    markReportPaymentReceived: jest.fn(),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        accountID: 12345,
        email: 'approver@expensify.com',
        login: 'approver@expensify.com',
    })),
}));

jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({
    __esModule: true,
    default: jest.fn(() => ({transactions: {}, violations: {}})),
}));

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: jest.fn(() => ({
        isDelegateAccessRestricted: false,
    })),
    useDelegateNoAccessActions: jest.fn(() => ({
        showDelegateNoAccessModal: jest.fn(),
    })),
}));

jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    useOpenReportSubmitToPopover: jest.fn(() => jest.fn()),
}));

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: jest.fn(() => ({currentSearchQueryJSON: undefined, currentSearchKey: undefined})),
    useSearchResultsContext: jest.fn(() => ({currentSearchResults: undefined})),
    useSearchSelectionContext: jest.fn(() => ({selectedTransactionIDs: []})),
    useSearchSelectionActions: jest.fn(() => ({clearSelectedTransactions: jest.fn()})),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({showConfirmModal: jest.fn()})),
}));

describe('useLifecycleActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    async function approveReport(type: string) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            type,
            managerID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        await waitForBatchedUpdates();

        const startApprovedAnimation = jest.fn();
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation,
                startAnimation: jest.fn(),
                startSubmittingAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        act(() => {
            result.current.confirmApproval();
        });

        const onApproved = jest.mocked(approveMoneyRequest).mock.calls.at(0)?.at(0)?.onApproved;
        expect(startApprovedAnimation).not.toHaveBeenCalled();
        onApproved?.({reportID: REPORT_ID, reportActionID: 'attempt', requiresServerValidation: false, previousFailureActionIDs: []});
        return startApprovedAnimation;
    }

    it('starts the approved animation for an expense report', async () => {
        // Given an expense report waiting on the current user's approval
        // When the user approves it from the More menu
        const startApprovedAnimation = await approveReport(CONST.REPORT.TYPE.EXPENSE);

        // Then feedback starts exactly once after workflow guards pass
        expect(startApprovedAnimation).toHaveBeenCalledTimes(1);
    });

    it('starts header-owned approval feedback for a bill without Pay support', async () => {
        // Given a bill waiting on the current user's approval
        // When the user approves it from the More menu
        const startApprovedAnimation = await approveReport(CONST.REPORT.TYPE.BILL);

        // Then the header owns dismissal even though there is no Pay button
        expect(jest.mocked(approveMoneyRequest)).toHaveBeenCalled();
        expect(startApprovedAnimation).toHaveBeenCalledTimes(1);
    });

    it.each([
        {type: CONST.REPORT.TYPE.BILL, modalAction: ModalActions.CONFIRM, shouldCancel: true},
        {type: CONST.REPORT.TYPE.BILL, modalAction: ModalActions.DISMISS, shouldCancel: false},
        {type: CONST.REPORT.TYPE.EXPENSE, modalAction: ModalActions.CONFIRM, shouldCancel: true},
    ])('handles $modalAction for a paid $type without a chat report', async ({type, modalAction, shouldCancel}) => {
        // Given a paid report with no parent chat in Onyx.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            type,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
        });
        await waitForBatchedUpdates();
        jest.mocked(useConfirmModal).mockReturnValue(createMock<ReturnType<typeof useConfirmModal>>({showConfirmModal: jest.fn(() => Promise.resolve({action: modalAction}))}));
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startAnimation: jest.fn(),
                startSubmittingAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        // When the payer responds to the Cancel payment prompt.
        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT].onSelected?.();
        });

        // Then confirming passes the report to cancelPayment even without a chat report.
        expect(cancelPayment).toHaveBeenCalledTimes(shouldCancel ? 1 : 0);
        if (shouldCancel) {
            expect(jest.mocked(cancelPayment).mock.lastCall?.[1]).toBeUndefined();
        }
    });

    it.each([
        ['a bill', CONST.REPORT.TYPE.BILL, true],
        ['an expense report', CONST.REPORT.TYPE.EXPENSE, false],
    ])('disables Cancel payment of %s with a pending payment request only for a bill', async (_, type, shouldBeDisabled) => {
        // Given a paid report with a pending reimbursement request. Only bills clear the flag when their request fails.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            type,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        await waitForBatchedUpdates();

        // When the lifecycle actions are built
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startAnimation: jest.fn(),
                startSubmittingAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        // Then Cancel payment is disabled until the pending request settles, only for the bill
        expect(!!result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT].disabled).toBe(shouldBeDisabled);
    });
});
