import {isBillReport} from '@libs/BillUtils';
import {navigationRef} from '@libs/Navigation/Navigation';
import getReportPreviewAction from '@libs/ReportPreviewActionUtils';
import {getReportPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {getSecondaryReportActions, getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';
import {
    canAddTransaction,
    canApproveBill,
    canDeleteMoneyRequestReport,
    canDeleteTransaction,
    canEditFieldOfMoneyRequest,
    canHoldUnholdReportAction,
    canIOUBePaid,
    canRejectReportAction,
    canEditReportTitle,
    getMoneyRequestSpendBreakdown,
    isExpenseOrBillReport,
    isGroupPolicyExpenseOrBillReport,
    isExpenseReport,
    isMoneyRequestReport,
    isReportOutstanding,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const accountID = 123;
const email = 'payer@example.com';
const policy: Policy = {
    id: 'billPolicy',
    name: 'Bills',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: email,
    ownerAccountID: accountID,
    approver: email,
    reimburser: email,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    outputCurrency: CONST.CURRENCY.USD,
};
const bill: Report = {
    reportID: '100',
    type: CONST.REPORT.TYPE.BILL,
    policyID: policy.id,
    ownerAccountID: accountID,
    managerID: accountID,
    total: -125,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
};
const expenseReport: Report = {...bill, reportID: '200', type: CONST.REPORT.TYPE.EXPENSE};
const approvedBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
const approvedExpenseReport: Report = {...approvedBill, reportID: expenseReport.reportID, type: CONST.REPORT.TYPE.EXPENSE};

function createTransaction(report: Report): Transaction {
    return createMock<Transaction>({
        transactionID: `${report.reportID}1`,
        reportID: report.reportID,
        amount: -125,
        currency: CONST.CURRENCY.USD,
        merchant: 'Vendor',
        created: '2026-11-01',
        reimbursable: true,
    });
}

function createIOUAction(report: Report): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
        reportActionID: `${report.reportID}2`,
        reportID: report.reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: accountID,
        childReportID: `${report.reportID}3`,
        created: '2026-11-01 00:00:00.000',
        message: {
            IOUTransactionID: `${report.reportID}1`,
            IOUReportID: report.reportID,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: 125,
            currency: CONST.CURRENCY.USD,
        },
    });
}

function getPrimaryAction(report: Report) {
    return getReportPrimaryAction({
        report,
        currentUserAccountID: accountID,
        currentUserLogin: email,
        policy,
        ownerLogin: email,
        reportTransactions: [createTransaction(report)],
        violations: {},
        bankAccountList: {},
        chatReport: undefined,
        isChatReportArchived: false,
        rules: undefined,
    });
}

function getSecondaryActions(report: Report) {
    const transaction = createTransaction(report);
    return getSecondaryReportActions({
        currentUserLogin: email,
        currentUserAccountID: accountID,
        submitterLogin: email,
        managerLogin: undefined,
        report,
        chatReport: undefined,
        reportTransactions: [transaction],
        originalTransaction: undefined,
        violations: {},
        bankAccountList: {},
        policy,
        reportActions: [createIOUAction(report)],
        policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy},
        rules: undefined,
        policyApprovalRules: undefined,
        cardList: undefined,
    });
}

function getTransactionThreadActions(report: Report) {
    const iouAction = createIOUAction(report);
    return getSecondaryTransactionThreadActions({
        currentUserLogin: email,
        currentUserAccountID: accountID,
        parentReport: report,
        parentReportOwnerLogin: email,
        parentReportManagerLogin: undefined,
        parentReportActions: {[iouAction.reportActionID]: iouAction},
        reportTransaction: createTransaction(report),
        reportAction: iouAction,
        originalTransaction: undefined,
        policy,
        isChatReportArchived: false,
        rules: undefined,
        cardList: undefined,
    });
}

describe('Bill Pay', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);

        // isReportOutstanding reads the current route, and these tests render no navigation container.
        jest.spyOn(navigationRef, 'getCurrentRoute').mockReturnValue(undefined);
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: {accountID, login: email}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await waitForBatchedUpdates();
    });

    it('opens bills in the expense report view', () => {
        // Given a bill
        // When the app checks its type
        // Then it treats the bill as a money request report, so the expense report view opens it
        expect(isBillReport(bill)).toBe(true);
        expect(isMoneyRequestReport(bill)).toBe(true);
        expect(isExpenseReport(bill)).toBe(false);
        expect(isExpenseOrBillReport(bill)).toBe(true);
        expect(isBillReport(expenseReport)).toBe(false);
    });

    it('shows the total of a bill like the total of an expense report', () => {
        // Given a bill and an expense report that both store their total as a negative amount
        // When the app computes the totals it displays
        // Then both show the same positive total
        expect(getMoneyRequestSpendBreakdown(bill).totalDisplaySpend).toBe(125);
        expect(getMoneyRequestSpendBreakdown(bill).totalDisplaySpend).toBe(getMoneyRequestSpendBreakdown(expenseReport).totalDisplaySpend);
    });

    it('lets the approver rename a bill', () => {
        // Given a submitted bill on a group policy and its approver
        // When the app checks whether the approver can edit the title
        // Then the approver can rename the bill like an expense report
        expect(canEditReportTitle(bill, policy, accountID, undefined, email, email, [])).toBe(canEditReportTitle(expenseReport, policy, accountID, undefined, email, email, []));
        expect(canEditReportTitle(bill, policy, accountID, undefined, email, email, [])).toBe(true);
    });

    it('opens the report history of a bill on a group policy', () => {
        // Given a bill and an expense report on a group policy, and a bill on a personal policy
        // When the app checks whether the report history page can show them
        // Then it shows the bill like the expense report, and only on a group policy
        expect(isGroupPolicyExpenseOrBillReport(bill, CONST.POLICY.TYPE.CORPORATE)).toBe(true);
        expect(isGroupPolicyExpenseOrBillReport(expenseReport, CONST.POLICY.TYPE.CORPORATE)).toBe(true);
        expect(isGroupPolicyExpenseOrBillReport(bill, CONST.POLICY.TYPE.PERSONAL)).toBe(false);
    });

    it('lets only the approver approve a submitted bill', () => {
        // Given a submitted bill waiting on its approver
        // When the approver and another user check whether they can approve it, before and after approval
        // Then only the approver can, and only while the bill is submitted
        const transactions = [createTransaction(bill)];
        expect(canApproveBill(bill, policy, undefined, accountID, transactions)).toBe(true);
        expect(canApproveBill(bill, policy, undefined, 456, transactions)).toBe(false);
        expect(canApproveBill(approvedBill, policy, undefined, accountID, transactions)).toBe(false);
        expect(canApproveBill(expenseReport, policy, undefined, accountID, transactions)).toBe(false);
    });

    it('shows Approve as the primary action of a submitted bill for its approver', () => {
        // Given a submitted bill and the bill's approver
        // When the report header resolves its primary action
        // Then the approver sees Approve
        expect(getPrimaryAction(bill)).toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
    });

    it('hides Pay on an approved bill', () => {
        // Given an approved bill and an approved expense report that the same admin can pay
        const transactions = [createTransaction(approvedBill)];

        // When the header, the report preview and the settlement button check for Pay
        // Then only the expense report offers Pay, because bills can't be paid in NewDot yet
        expect(getPrimaryAction(approvedExpenseReport)).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(getPrimaryAction(approvedBill)).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(canIOUBePaid(approvedExpenseReport, undefined, policy, {}, email, accountID, transactions, false, false)).toBe(true);
        expect(canIOUBePaid(approvedBill, undefined, policy, {}, email, accountID, transactions, false, false)).toBe(false);
        expect(canIOUBePaid(approvedBill, undefined, policy, {}, email, accountID, transactions, true, false)).toBe(false);
        expect(
            getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: accountID,
                currentUserLogin: email,
                report: approvedBill,
                policy,
                transactions,
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: email,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
        expect(getSecondaryActions(approvedBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.PAY);
        expect(getSecondaryActions(approvedBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT);
    });

    it('keeps Unapprove on an approved bill', () => {
        // Given an approved bill
        // When its approver opens the More menu
        // Then they can still send it back with Unapprove
        expect(getSecondaryActions(approvedBill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);
    });

    it('hides Cancel payment on a bill paid in Classic', () => {
        // Given a bill and an expense report that were both marked as paid
        const paidBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const paidExpenseReport: Report = {...paidBill, reportID: expenseReport.reportID, type: CONST.REPORT.TYPE.EXPENSE};

        // When the payer opens the More menu
        // Then only the expense report offers Cancel payment, because bills can't cancel payments in NewDot yet
        expect(getSecondaryActions(paidExpenseReport)).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
        expect(getSecondaryActions(paidBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('shows report-level Reject on submitted and closed bills while keeping expense-level Reject blocked', () => {
        // Given bills at different points in the approval and payment flows
        const closedBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED};
        const billAfterPaymentCancellation: Report = {...closedBill, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED};
        const paidBill: Report = {...approvedBill, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const billForOtherApprover: Report = {...bill, managerID: 456};
        const memberPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER};

        // When report-level and expense-level Reject checks run
        // Then report-level Reject is available on submitted and closed bills for the manager or a policy admin (including the bill owner)
        expect(canRejectReportAction(bill, accountID, policy, true)).toBe(true);
        expect(canRejectReportAction(closedBill, accountID, policy, true)).toBe(true);
        expect(canRejectReportAction(billAfterPaymentCancellation, accountID, policy, true)).toBe(true);
        expect(canRejectReportAction(billForOtherApprover, accountID, policy, true)).toBe(true);
        expect(getSecondaryActions(bill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.REJECT);
        expect(getSecondaryActions(closedBill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.REJECT);

        // And approved or paid bills, non-admin non-managers, and expense-level Reject stay blocked
        expect(canRejectReportAction(approvedBill, accountID, policy, true)).toBe(false);
        expect(canRejectReportAction(paidBill, accountID, policy, true)).toBe(false);
        expect(canRejectReportAction(billForOtherApprover, accountID, memberPolicy, true)).toBe(false);
        expect(canRejectReportAction(bill, accountID, policy)).toBe(false);
        expect(getTransactionThreadActions(bill)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT);
    });

    it('blocks deleting a bill and its expenses', () => {
        // Given a submitted bill and an expense report in the same state, both owned by the current user
        const billTransaction = createTransaction(bill);
        const expenseTransaction = createTransaction(expenseReport);

        // When the owner checks whether they can delete the report or its expenses
        // Then only the expense report allows it, because a bill must keep the expenses of the vendor's invoice
        expect(canDeleteTransaction(expenseReport, undefined)).toBe(true);
        expect(canDeleteTransaction(bill, undefined)).toBe(false);
        expect(
            canDeleteMoneyRequestReport({
                report: expenseReport,
                reportTransactions: [expenseTransaction],
                reportActions: [createIOUAction(expenseReport)],
                currentUserAccountID: accountID,
                rules: undefined,
                reportOwnerLogin: email,
                reportManagerLogin: undefined,
                policy,
                cardList: undefined,
                isReportLevelDelete: true,
            }),
        ).toBe(true);
        expect(
            canDeleteMoneyRequestReport({
                report: bill,
                reportTransactions: [billTransaction],
                reportActions: [createIOUAction(bill)],
                currentUserAccountID: accountID,
                rules: undefined,
                reportOwnerLogin: email,
                reportManagerLogin: undefined,
                policy,
                cardList: undefined,
                isReportLevelDelete: true,
            }),
        ).toBe(false);
        expect(
            canDeleteMoneyRequestReport({
                report: bill,
                reportTransactions: [billTransaction],
                reportActions: [createIOUAction(bill)],
                currentUserAccountID: accountID,
                rules: undefined,
                reportOwnerLogin: email,
                reportManagerLogin: undefined,
                policy,
                cardList: undefined,
                isReportLevelDelete: false,
            }),
        ).toBe(false);
        expect(getSecondaryActions(bill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.DELETE);
        expect(getTransactionThreadActions(bill)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DELETE);
    });

    it('blocks adding expenses to a bill and moving expenses into or out of it', () => {
        // Given a submitted bill and an expense report in the same state
        const billTransaction = createTransaction(bill);

        // When the owner tries to add an expense, move one out, or pick the report as a destination
        // Then the bill allows none of them, because its expenses come only from the vendor's invoice
        expect(canAddTransaction(expenseReport, undefined)).toBe(true);
        expect(canAddTransaction(bill, undefined)).toBe(false);
        expect(isReportOutstanding(expenseReport, policy.id, undefined, undefined)).toBe(true);
        expect(isReportOutstanding(bill, policy.id, undefined, undefined)).toBe(false);
        expect(
            canEditFieldOfMoneyRequest({
                reportAction: createIOUAction(bill),
                fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
                transaction: billTransaction,
                report: bill,
                policy,
                reportNameValuePairs: undefined,
                rules: undefined,
            }),
        ).toBe(false);
        expect(getSecondaryActions(bill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.ADD_EXPENSE);
        expect(getSecondaryActions(bill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE);
        expect(getTransactionThreadActions(bill)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE);
    });

    it('blocks report actions that change a bill or copy its expenses', () => {
        // Given a submitted bill and an expense report in the same state, both owned, approved and administered by the current user
        const billTransaction = createTransaction(bill);
        const reportActionsToBlock = [
            CONST.REPORT.SECONDARY_ACTIONS.RETRACT,
            CONST.REPORT.SECONDARY_ACTIONS.SPLIT,
            CONST.REPORT.SECONDARY_ACTIONS.MERGE,
            CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE,
            CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT,
        ];
        const expenseActionsToBlock = [
            CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD,
            CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT,
            CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE,
            CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE,
        ];

        // When they open the More menu on each report and on its expense
        const expenseReportActions = getSecondaryActions(expenseReport);
        const billActions = getSecondaryActions(bill);
        const expenseReportExpenseActions = getTransactionThreadActions(expenseReport);
        const billExpenseActions = getTransactionThreadActions(bill);

        // Then only the expense report offers them, because they would take the bill out of submitted or change the expenses of the vendor's invoice
        expect(expenseReportActions).toEqual(expect.arrayContaining(reportActionsToBlock));
        expect(expenseReportExpenseActions).toEqual(expect.arrayContaining(expenseActionsToBlock));
        for (const action of [...reportActionsToBlock, CONST.REPORT.SECONDARY_ACTIONS.HOLD, CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE]) {
            expect(billActions).not.toContain(action);
        }
        for (const action of expenseActionsToBlock) {
            expect(billExpenseActions).not.toContain(action);
        }
        expect(canHoldUnholdReportAction(bill, createIOUAction(bill), undefined, billTransaction, policy, accountID, undefined, email, undefined).canHoldRequest).toBe(false);
    });
});
