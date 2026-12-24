import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useOpenReportSubmitToPopover} from '@components/ReportSubmitToPopoverAnchor';

import useConfirmModal from '@hooks/useConfirmModal';
import useLifecycleActions from '@hooks/useLifecycleActions';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {cancelPayment} from '@libs/actions/IOU/PayMoneyRequest';
import {approveMoneyRequest, retractReport, submitReport, unapproveExpenseReport} from '@libs/actions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 12345;
const REPORT_ID = '1';
const STORED_DELEGATE_EMAIL = 'copilot@expensify.com';
const STORED_DELEGATE_ACCOUNT_ID = 777;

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
        jest.mocked(useTransactionsAndViolationsForReport).mockReturnValue({transactions: {}, violations: {}, isLoaded: true});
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
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        await act(async () => {
            result.current.confirmApproval();
            await waitForBatchedUpdates();
        });
        expect(approveMoneyRequest).toHaveBeenCalledTimes(1);

        const onApproved = jest.mocked(approveMoneyRequest).mock.calls.at(0)?.at(0)?.onApproved;
        expect(startApprovedAnimation).not.toHaveBeenCalled();
        onApproved?.({reportActionID: 'attempt', requiresServerValidation: false});
        return startApprovedAnimation;
    }

    it('starts the approved animation for an expense report', async () => {
        // Given an expense report waiting on the current user's approval
        // When the user approves it from the More menu
        const startApprovedAnimation = await approveReport(CONST.REPORT.TYPE.EXPENSE);

        // Then feedback starts exactly once after workflow guards pass
        expect(startApprovedAnimation).toHaveBeenCalledTimes(1);
    });

    it.each([
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE,
            reportAction: unapproveExpenseReport,
            getRecordedDelegateAccountID: () => jest.mocked(unapproveExpenseReport).mock.lastCall?.at(0)?.delegateAccountID,
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.RETRACT,
            reportAction: retractReport,
            getRecordedDelegateAccountID: () => jest.mocked(retractReport).mock.lastCall?.at(0)?.delegateAccountID,
        },
    ] as const)("passes the copilot's accountID to $action", async ({action, reportAction, getRecordedDelegateAccountID}) => {
        // Given a report and a copilot whose personal details give the accountID the action records
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, managerID: ACCOUNT_ID},
            [ONYXKEYS.ACCOUNT]: {delegatedAccess: {delegate: STORED_DELEGATE_EMAIL}},
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[STORED_DELEGATE_ACCOUNT_ID]: {accountID: STORED_DELEGATE_ACCOUNT_ID, login: STORED_DELEGATE_EMAIL}},
        });
        await waitForBatchedUpdates();
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        // When the user picks the action from the More menu
        await act(async () => {
            await result.current.actions[action].onSelected?.();
        });

        // Then the copilot's accountID reaches the action
        expect(reportAction).toHaveBeenCalledTimes(1);
        expect(getRecordedDelegateAccountID()).toBe(STORED_DELEGATE_ACCOUNT_ID);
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
        {action: CONST.REPORT.SECONDARY_ACTIONS.SUBMIT, read: 'multiGet', reportAction: submitReport, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.APPROVE,
            read: 'multiGet',
            reportAction: approveMoneyRequest,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        },
    ] as const)('reads Onyx at the press of More > $action, and acts only once the menu has hidden', async ({action, read, reportAction, stateNum, statusNum}) => {
        // Given a report, and the More menu still on screen
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, managerID: ACCOUNT_ID, stateNum, statusNum});
        await waitForBatchedUpdates();
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();
        const readSpy = jest.spyOn(Onyx, read);
        let finishHidingMenu = () => {};
        const menuHidden = new Promise<void>((resolve) => {
            finishHidingMenu = resolve;
        });

        // When the user picks the action, and the menu runs it at the press with its hide promise
        expect(result.current.actions[action].shouldPassMenuHidden).toBe(true);
        let selection: Promise<void> | void | undefined;
        act(() => {
            selection = result.current.actions[action].onSelected?.(menuHidden);
        });
        await act(waitForBatchedUpdates);

        // Then Onyx is read from the press, since a menu that runs the action after hiding does so from inside an effect on web
        expect(readSpy).toHaveBeenCalled();
        // And nothing runs while the menu is still on screen, so a modal the action opens can't stack on top of it
        expect(reportAction).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            finishHidingMenu();
            await selection;
        });

        // Then the action runs
        expect(reportAction).toHaveBeenCalledTimes(1);
        readSpy.mockRestore();
    });

    it.each([
        {action: CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE, reportAction: unapproveExpenseReport, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
        {action: CONST.REPORT.SECONDARY_ACTIONS.RETRACT, reportAction: retractReport, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
    ] as const)('acts on More > $action only once the menu has hidden', async ({action, reportAction, stateNum, statusNum}) => {
        // Given a report, and the More menu still on screen
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, managerID: ACCOUNT_ID, stateNum, statusNum});
        await waitForBatchedUpdates();
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();
        let finishHidingMenu = () => {};
        const menuHidden = new Promise<void>((resolve) => {
            finishHidingMenu = resolve;
        });

        // When the user picks the action, and the menu runs it at the press with its hide promise
        expect(result.current.actions[action].shouldPassMenuHidden).toBe(true);
        let selection: Promise<void> | void | undefined;
        act(() => {
            selection = result.current.actions[action].onSelected?.(menuHidden);
        });
        await act(waitForBatchedUpdates);

        // Then nothing runs while the menu is still on screen, so a modal the action opens can't stack on top of it
        expect(reportAction).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            finishHidingMenu();
            await selection;
        });

        // Then the action runs
        expect(reportAction).toHaveBeenCalledTimes(1);
    });

    it('runs the Approve only and Approve all sub-options at the press, since they read Onyx like Approve', async () => {
        // Given a submitted report with a held expense, so Approve offers a choice between approving only the expenses that aren't held and approving all
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        jest.mocked(useTransactionsAndViolationsForReport).mockReturnValue({
            transactions: {held: {transactionID: 'held', reportID: REPORT_ID, amount: -100, currency: CONST.CURRENCY.USD, created: '2026-12-01', merchant: 'Merchant', comment: {hold: '1'}}},
            violations: {},
            isLoaded: true,
        });

        // When the More menu and the selection dropdown build those sub-options
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();
        const subOptions = [...(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.APPROVE].subMenuItems ?? []), ...(result.current.approveSubMenuItems ?? [])];

        // Then every one of them runs at the press, since a menu that runs it after hiding does so from inside an effect on web
        expect(subOptions.length).toBeGreaterThan(0);
        for (const subOption of subOptions) {
            expect(subOption.shouldPassMenuHidden).toBe(true);
        }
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
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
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
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        // Then Cancel payment is disabled until the pending request settles, only for the bill
        expect(!!result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT].disabled).toBe(shouldBeDisabled);
    });

    it.each([
        {name: 'opens the picker on a Submit workspace', type: CONST.POLICY.TYPE.SUBMIT, expectedPickers: 1},
        {name: 'does nothing once the workspace is on another plan', type: CONST.POLICY.TYPE.TEAM, expectedPickers: 0},
    ])('$name when only the approver is asked for', async ({type, expectedPickers}) => {
        // Given an open report on the workspace
        const openPicker = jest.fn();
        jest.mocked(useOpenReportSubmitToPopover).mockReturnValue(openPicker);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, {...createRandomPolicy(1, type), id: '1'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            policyID: '1',
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await waitForBatchedUpdates();
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();

        // When something other than the Submit button asks for the approver
        await act(async () => {
            result.current.openSubmitToPicker();
            await waitForBatchedUpdates();
        });

        // Then the report is never submitted to a default approver, because the user hasn't chosen one
        expect(openPicker).toHaveBeenCalledTimes(expectedPickers);
        expect(submitReport).not.toHaveBeenCalled();
    });
});
