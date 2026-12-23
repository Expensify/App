import {isBillReport} from '@libs/BillUtils';
import {navigationRef} from '@libs/Navigation/Navigation';
import getReportPreviewAction from '@libs/ReportPreviewActionUtils';
import {getReportPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {getSecondaryReportActions, getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';
import {
    canAddTransaction,
    canApproveBill,
    canApproveExpenseReport,
    canDeleteMoneyRequestReport,
    canDeleteTransaction,
    canEditFieldOfMoneyRequest,
    canHoldUnholdReportAction,
    canIOUBePaid,
    canPayBill,
    canRejectReportAction,
    canEditReportTitle,
    getApprovalChain,
    getMoneyRequestSpendBreakdown,
    getNextApproverAccountID,
    isAllowedToApproveExpenseReport,
    isExpenseOrBillReport,
    isGroupPolicyExpenseOrBillReport,
    isExpenseReport,
    isMoneyRequestReport,
    isReportOutstanding,
    shouldBlockSubmitDueToPreventSelfApproval,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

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

function getPrimaryAction(report: Report, reportPolicy: Policy = policy, currentUserLogin: string = email) {
    return getReportPrimaryAction({
        report,
        currentUserAccountID: accountID,
        currentUserLogin,
        policy: reportPolicy,
        ownerLogin: email,
        reportTransactions: [createTransaction(report)],
        violations: {},
        bankAccountList: {},
        chatReport: undefined,
        isChatReportArchived: false,
        rules: undefined,
    });
}

function getSecondaryActions(report: Report, reportPolicy: Policy = policy, violations: OnyxCollection<TransactionViolation[]> = {}) {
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
        violations,
        bankAccountList: {},
        policy: reportPolicy,
        reportActions: [createIOUAction(report)],
        policies: {[`${ONYXKEYS.COLLECTION.POLICY}${reportPolicy.id}`]: reportPolicy},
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

    it('shows Pay on an approved bill', () => {
        // Given an approved bill that the current user can pay
        const transactions = [createTransaction(approvedBill)];

        // When the header, the settlement check and an older report preview look for Pay
        // Then the header and the settlement check offer Pay, but the preview doesn't, because only BillPaymentButton pays a bill
        expect(getPrimaryAction(approvedBill)).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(canIOUBePaid(approvedBill, undefined, policy, {}, email, accountID, transactions, false, false)).toBe(true);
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

        // And the owner can't mark it as a received payment, because the owner pays the vendor
        expect(getSecondaryActions(approvedBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT);
    });

    it('keeps Pay as the primary action on a bill whose expenses are on hold', () => {
        // Given an approved bill whose only expense was put on hold, for example in Classic, and an expense report in the same state
        const heldBillTransaction: Transaction = {...createTransaction(approvedBill), comment: {hold: '999'}};
        const heldExpenseTransaction: Transaction = {...createTransaction(approvedExpenseReport), comment: {hold: '998'}};
        const getHeldPrimaryAction = (report: Report, transaction: Transaction) =>
            getReportPrimaryAction({
                report,
                currentUserAccountID: accountID,
                currentUserLogin: email,
                policy,
                ownerLogin: email,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                chatReport: undefined,
                isChatReportArchived: false,
                rules: undefined,
            });

        // When the header resolves its primary action
        // Then the bill still offers Pay, because the More menu has no Pay on bills and Auth pays a bill in full
        expect(getHeldPrimaryAction(approvedBill, heldBillTransaction)).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(getHeldPrimaryAction(approvedExpenseReport, heldExpenseTransaction)).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(getSecondaryActions(approvedBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.PAY);
    });

    it('moves a bill from approval to payment only after final approval', () => {
        // Given a submitted bill
        // When it moves through approval and payment
        // Then the payer can pay it only after final approval, and not after it's paid or while a payment waits for a bank account. It also
        // can't pay a bill with nothing reimbursable on it, because the payment sends only the reimbursable total
        expect(canPayBill(bill, policy, email)).toBe(false);
        expect(canPayBill(approvedBill, policy, email)).toBe(true);
        expect(canPayBill({...approvedBill, statusNum: CONST.REPORT.STATUS_NUM.CLOSED}, policy, email)).toBe(true);
        expect(canPayBill({...approvedBill, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED}, policy, email)).toBe(false);
        expect(canPayBill({...approvedBill, isWaitingOnBankAccount: true}, policy, email)).toBe(false);
        expect(canPayBill({...approvedBill, total: 0}, policy, email)).toBe(false);
        expect(canPayBill({...approvedBill, reimbursableTotal: 0}, policy, email)).toBe(false);
        expect(canPayBill(approvedExpenseReport, policy, email)).toBe(false);
    });

    it('lets the payer pay a bill again after its payment is canceled on a policy with approvals turned off', () => {
        // Given a bill that a canceled payment left submitted and closed
        const canceledBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED};

        // When the payer checks whether they can pay it
        // Then they can when approvals are turned off, but not when the policy requires approval
        expect(canPayBill(canceledBill, {...policy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL}, email)).toBe(true);
        expect(canPayBill(canceledBill, policy, email)).toBe(false);
    });

    it('lets the payer pay a submitted bill and hides Approve when approvals are turned off on the policy', () => {
        // Given a submitted bill on a policy with approvals turned off, and an open bill on the same policy
        const optionalApprovalPolicy: Policy = {...policy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL};
        const nonPayerManagerPolicy: Policy = {...optionalApprovalPolicy, role: CONST.POLICY.ROLE.USER, reimburser: 'reimburser@example.com'};
        const openBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN};
        const transaction = createTransaction(bill);
        const transactions = [transaction];
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                createMock<TransactionViolation>({
                    name: CONST.VIOLATIONS.RTER,
                    data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION},
                }),
            ],
        };

        // When bill payment, approval, header, More menu, and preview action checks run
        const previewAction = getReportPreviewAction({
            isReportArchived: false,
            currentUserAccountID: accountID,
            currentUserLogin: email,
            report: bill,
            policy: optionalApprovalPolicy,
            transactions,
            bankAccountList: {},
            reportMetadata: undefined,
            ownerLogin: email,
            rules: undefined,
        });

        // Then the payer can pay the submitted bill directly, while open bills and members without payment permissions cannot pay
        expect(canPayBill(bill, optionalApprovalPolicy, email)).toBe(true);
        expect(canIOUBePaid(bill, undefined, optionalApprovalPolicy, {}, email, accountID, transactions, false, false)).toBe(true);
        expect(canPayBill(openBill, optionalApprovalPolicy, email)).toBe(false);
        expect(canPayBill(bill, nonPayerManagerPolicy, email)).toBe(false);

        // And Approve is hidden everywhere while Pay is the primary action for the payer
        expect(canApproveBill(bill, optionalApprovalPolicy, undefined, accountID, transactions)).toBe(false);
        expect(getPrimaryAction(bill, optionalApprovalPolicy)).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(getPrimaryAction(bill, nonPayerManagerPolicy)).toBe('');
        expect(getSecondaryActions(bill, optionalApprovalPolicy, violations)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
        expect(getSecondaryActions(bill, optionalApprovalPolicy, violations)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.PAY);
        expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
        expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it.each([CONST.POLICY.APPROVAL_MODE.BASIC, CONST.POLICY.APPROVAL_MODE.ADVANCED])(
        'requires approval before payment on a submitted bill when policy approval mode is %s',
        (approvalMode) => {
            // Given a submitted bill on a policy with approvals turned on
            const approvalPolicy: Policy = {...policy, approvalMode};
            const transaction = createTransaction(bill);
            const transactions = [transaction];
            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                    createMock<TransactionViolation>({
                        name: CONST.VIOLATIONS.RTER,
                        data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION},
                    }),
                ],
            };

            // When bill payment, approval, header, More menu, and preview action checks run
            const previewAction = getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: accountID,
                currentUserLogin: email,
                report: bill,
                policy: approvalPolicy,
                transactions,
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: email,
                rules: undefined,
            });

            // Then the bill awaits approval and cannot be paid yet
            expect(canPayBill(bill, approvalPolicy, email)).toBe(false);
            expect(canIOUBePaid(bill, undefined, approvalPolicy, {}, email, accountID, transactions, false, false)).toBe(false);
            expect(canApproveBill(bill, approvalPolicy, undefined, accountID, transactions)).toBe(true);
            expect(getPrimaryAction(bill, approvalPolicy)).toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
            expect(getSecondaryActions(bill, approvalPolicy, violations)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
            expect(getSecondaryActions(bill, approvalPolicy, violations)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.PAY);
            expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
            expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
        },
    );

    it('lets the reimburser and the policy and payments admins pay the bill', () => {
        // Given an approved bill that its owner received, on a policy whose reimburser is another user
        const memberPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER, reimburser: 'reimburser@example.com'};

        // When each user checks whether they can pay the bill
        // Then the reimburser, a policy admin and a payments admin can pay it, as Auth's PayMoneyRequest allows
        expect(canPayBill(approvedBill, memberPolicy, 'reimburser@example.com')).toBe(true);
        expect(canPayBill(approvedBill, {...memberPolicy, role: CONST.POLICY.ROLE.ADMIN}, 'admin@example.com')).toBe(true);
        expect(canPayBill(approvedBill, {...memberPolicy, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN}, 'payments@example.com')).toBe(true);

        // And the bill owner and other members of the policy can't, because Auth rejects their payment
        expect(canPayBill(approvedBill, memberPolicy, email)).toBe(false);
        expect(canPayBill(approvedBill, memberPolicy, 'member@example.com')).toBe(false);
    });

    it('follows the payer saved on the bank account when the payer moves from one member to another', () => {
        // Given a policy whose payer moved to another non admin member. The bank account has the new payer, while policy.reimburser keeps the old one until Search loads.
        const movedPayerPolicy: Policy = {
            ...policy,
            role: CONST.POLICY.ROLE.USER,
            reimburser: 'old.payer@example.com',
            achAccount: createMock<NonNullable<Policy['achAccount']>>({bankAccountID: 1, reimburser: 'new.payer@example.com'}),
        };

        // When each member checks whether they can pay the bill
        // Then only the new payer can
        expect(canPayBill(approvedBill, movedPayerPolicy, 'new.payer@example.com')).toBe(true);
        expect(canPayBill(approvedBill, movedPayerPolicy, 'old.payer@example.com')).toBe(false);
    });

    it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO])(
        'hides Pay on a bill when the policy disables payments with %s',
        (reimbursementChoice) => {
            // Given an approved bill on a policy that disables payments with its current or its Classic setting
            const disabledPolicy: Policy = {...policy, reimbursementChoice};

            // When the payer checks whether they can pay the bill
            // Then they can't
            expect(canPayBill(approvedBill, disabledPolicy, email)).toBe(false);
        },
    );

    it('hides Pay on a bill of a policy that is being deleted', () => {
        // Given an approved bill on a policy that is being deleted
        // When the payer checks whether they can pay the bill
        // Then they can't, because payments can't go out from a deleted policy
        expect(canPayBill(approvedBill, {...policy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, email)).toBe(false);
    });

    it('keeps Unapprove on an approved bill', () => {
        // Given an approved bill
        // When its approver opens the More menu
        // Then they can still send it back with Unapprove
        expect(getSecondaryActions(approvedBill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);
    });

    it('shows Cancel payment on a bill marked as paid', () => {
        // Given a bill that its payer marked as paid
        const paidBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};

        // When the payer opens the More menu
        // Then they can cancel the payment, like on an expense report
        expect(getSecondaryActions(paidBill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('shows Cancel payment on a bill paid by bank only when Auth allows it', async () => {
        // Given a bill paid from a bank account
        const paidBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.BILLING, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const bankPayAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
            reportActionID: '1004',
            reportID: paidBill.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2026-11-02 00:00:00.000',
            message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, amount: 125, currency: CONST.CURRENCY.USD},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${paidBill.reportID}`, {[bankPayAction.reportActionID]: bankPayAction});
        await waitForBatchedUpdates();

        // When the payer opens the More menu, before and after Auth says the payment can be canceled
        // Then Cancel payment shows only when Auth allows it, because only Auth knows whether the bank payment went out
        expect(getSecondaryActions(paidBill)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
        expect(getSecondaryActions({...paidBill, canCancelReimbursement: true})).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('shows Cancel payment on a bill marked as paid in Classic after its ACH payment was canceled', async () => {
        // Given a bill whose ACH payment was canceled and which someone then marked as paid in Classic
        const paidBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const bankPayAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
            reportActionID: '1005',
            reportID: paidBill.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2026-11-02 00:00:00.000',
            message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, amount: 125, currency: CONST.CURRENCY.USD},
        });
        const cancelAction = createMock<ReportAction>({
            reportActionID: '1006',
            reportID: paidBill.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
            created: '2026-11-03 00:00:00.000',
        });
        const markedPaidAction = createMock<ReportAction>({
            reportActionID: '1007',
            reportID: paidBill.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
            created: '2026-11-04 00:00:00.000',
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${paidBill.reportID}`, {
            [bankPayAction.reportActionID]: bankPayAction,
            [cancelAction.reportActionID]: cancelAction,
            [markedPaidAction.reportActionID]: markedPaidAction,
        });
        await waitForBatchedUpdates();

        // When the payer opens the More menu
        // Then they can cancel the current payment, because the canceled ACH payment no longer describes it
        expect(getSecondaryActions(paidBill)).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('hides Cancel payment on a paid bill from users who cannot pay it', () => {
        // Given a bill marked as paid, and a member of the policy who isn't its owner, reimburser or admin
        const paidBill: Report = {...bill, ownerAccountID: 456, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const memberPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER, reimburser: 'reimburser@example.com'};

        // When the member opens the More menu
        const actions = getSecondaryReportActions({
            currentUserLogin: email,
            currentUserAccountID: accountID,
            submitterLogin: 'owner@example.com',
            managerLogin: undefined,
            report: paidBill,
            chatReport: undefined,
            reportTransactions: [createTransaction(paidBill)],
            originalTransaction: undefined,
            violations: {},
            bankAccountList: {},
            policy: memberPolicy,
            reportActions: [createIOUAction(paidBill)],
            policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: memberPolicy},
            policyApprovalRules: undefined,
            rules: undefined,
            cardList: undefined,
        });

        // Then they can't cancel the payment, because they couldn't have paid the bill
        expect(actions).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('uses canCancelReimbursement directly when a bill waits on the vendor bank account', () => {
        // Given a bill waiting on the vendor bank account after Auth cleared the optimistic Pay action, viewed by a bill owner who is not a policy payer
        const waitingBill: Report = {
            ...approvedBill,
            ownerAccountID: accountID,
            isWaitingOnBankAccount: true,
        };
        const memberPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER, reimburser: 'reimburser@example.com'};
        const getMemberActions = (report: Report) =>
            getSecondaryReportActions({
                currentUserLogin: email,
                currentUserAccountID: accountID,
                submitterLogin: email,
                managerLogin: undefined,
                report,
                chatReport: undefined,
                reportTransactions: [createTransaction(report)],
                originalTransaction: undefined,
                violations: {},
                bankAccountList: {},
                policy: memberPolicy,
                reportActions: [createIOUAction(report)],
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: memberPolicy},
                policyApprovalRules: undefined,
                rules: undefined,
                cardList: undefined,
            });

        // When the bill owner opens the More menu before and after Auth allows cancellation
        // Then Cancel payment follows Auth canCancelReimbursement directly
        expect(getMemberActions({...waitingBill, canCancelReimbursement: true})).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
        expect(getMemberActions({...waitingBill, canCancelReimbursement: false})).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
    });

    it('hides Cancel payment on a bill marked as paid when its policy turns payments off', () => {
        // Given a bill marked as paid, on a policy that turned payments off afterward
        const paidBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
        const paymentsOffPolicy: Policy = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO};
        const getActions = (currentPolicy: Policy) =>
            getSecondaryReportActions({
                currentUserLogin: email,
                currentUserAccountID: accountID,
                submitterLogin: email,
                managerLogin: undefined,
                report: paidBill,
                chatReport: undefined,
                reportTransactions: [createTransaction(paidBill)],
                originalTransaction: undefined,
                violations: {},
                bankAccountList: {},
                policy: currentPolicy,
                reportActions: [createIOUAction(paidBill)],
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: currentPolicy},
                policyApprovalRules: undefined,
                rules: undefined,
                cardList: undefined,
            });

        // When the payer opens the More menu, with payments on and off
        // Then they can cancel the payment only while payments are on, because Auth rejects the cancellation otherwise
        expect(getActions(policy)).toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
        expect(getActions(paymentsOffPolicy)).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT);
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
        expect(isReportOutstanding(expenseReport, policy.id, undefined, undefined, undefined, undefined)).toBe(true);
        expect(isReportOutstanding(bill, policy.id, undefined, undefined, undefined, undefined)).toBe(false);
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

    describe('preventSelfApproval on bill reports', () => {
        const vendorAccountID = 456;
        const vendorEmail = 'vendor@supplier.com';
        const preventSelfApprovalPolicy: Policy = {
            ...policy,
            preventSelfApproval: true,
        };

        it('allows the bill receiver to approve when preventSelfApproval is enabled and the vendor is another user', async () => {
            // Given a submitted bill where the bill receiver is also the approver, and the vendor is another user, on a policy with preventSelfApproval enabled
            const billFromVendor: Report = {...bill, billSenderAccountID: vendorAccountID};
            const billWithoutSender: Report = {...bill, billSenderAccountID: undefined};
            const transactions = [createTransaction(billFromVendor)];
            const receiverPersonalDetails = {accountID, login: email};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, preventSelfApprovalPolicy);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [accountID]: receiverPersonalDetails,
                [vendorAccountID]: {accountID: vendorAccountID, login: vendorEmail},
            });
            await waitForBatchedUpdates();

            // When the app runs approval permission, next step, and approval chain checks for the bill receiver
            // Then approval is allowed, the submitting to self next step is not triggered, and the receiver stays in the approval chain
            expect(canApproveBill(billFromVendor, preventSelfApprovalPolicy, undefined, accountID, transactions)).toBe(true);
            expect(isAllowedToApproveExpenseReport(billFromVendor, accountID, preventSelfApprovalPolicy)).toBe(true);
            expect(shouldBlockSubmitDueToPreventSelfApproval(billFromVendor, preventSelfApprovalPolicy, undefined, receiverPersonalDetails)).toBe(false);
            expect(getApprovalChain(preventSelfApprovalPolicy, billFromVendor, email, undefined)).toEqual([email]);
            expect(getNextApproverAccountID(billFromVendor, undefined, {[email]: receiverPersonalDetails}, false, email)).toBeUndefined();

            // And a bill without billSenderAccountID also never falsely blocks the receiver
            expect(canApproveBill(billWithoutSender, preventSelfApprovalPolicy, undefined, accountID, transactions)).toBe(true);
            expect(isAllowedToApproveExpenseReport(billWithoutSender, accountID, preventSelfApprovalPolicy)).toBe(true);
            expect(shouldBlockSubmitDueToPreventSelfApproval(billWithoutSender, preventSelfApprovalPolicy, undefined, receiverPersonalDetails)).toBe(false);

            // While a normal expense report owned by the approver stays blocked under preventSelfApproval
            expect(isAllowedToApproveExpenseReport(expenseReport, accountID, preventSelfApprovalPolicy)).toBe(false);
            expect(shouldBlockSubmitDueToPreventSelfApproval(expenseReport, preventSelfApprovalPolicy, undefined, receiverPersonalDetails)).toBe(true);
            expect(getApprovalChain(preventSelfApprovalPolicy, expenseReport, email, undefined)).toEqual([]);
        });

        it('blocks approval when the approver is the bill vendor and preventSelfApproval is enabled', async () => {
            // Given a submitted bill routed to its own vendor on a policy with preventSelfApproval enabled
            const vendorApprovedPolicy: Policy = {
                ...preventSelfApprovalPolicy,
                approver: vendorEmail,
            };
            const billManagedByVendor: Report = {
                ...bill,
                managerID: vendorAccountID,
                billSenderAccountID: vendorAccountID,
            };
            const transactions = [createTransaction(billManagedByVendor)];

            await Onyx.set(ONYXKEYS.SESSION, {accountID: vendorAccountID, email: vendorEmail});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, vendorApprovedPolicy);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [accountID]: {accountID, login: email},
                [vendorAccountID]: {accountID: vendorAccountID, login: vendorEmail},
            });
            await waitForBatchedUpdates();

            // When the app runs approval permission, next step, and approval chain checks for the vendor
            // Then every check blocks self-approval
            expect(canApproveBill(billManagedByVendor, vendorApprovedPolicy, undefined, vendorAccountID, transactions)).toBe(false);
            expect(isAllowedToApproveExpenseReport(billManagedByVendor, vendorAccountID, vendorApprovedPolicy)).toBe(false);
            expect(shouldBlockSubmitDueToPreventSelfApproval(billManagedByVendor, vendorApprovedPolicy, undefined, {accountID, login: email})).toBe(true);
            expect(getApprovalChain(vendorApprovedPolicy, billManagedByVendor, email, undefined)).toEqual([]);

            // And when the bill is currently managed by the receiver while the next approver in the workflow is the vendor, next step still blocks self-approval for the vendor
            const billManagedByReceiverNextVendor: Report = {
                ...bill,
                managerID: accountID,
                billSenderAccountID: vendorAccountID,
            };
            expect(shouldBlockSubmitDueToPreventSelfApproval(billManagedByReceiverNextVendor, vendorApprovedPolicy, undefined, {accountID, login: email})).toBe(true);
        });

        it('uses billSenderAccountID on a Submit policy when checking whether approval is blocked', () => {
            // Given a Submit policy and bills where the receiver or the vendor is the manager
            const submitPolicy: Policy = {
                ...policy,
                type: CONST.POLICY.TYPE.SUBMIT,
                preventSelfApproval: false,
            };
            const billFromVendor: Report = {...bill, billSenderAccountID: vendorAccountID};
            const billManagedByVendor: Report = {...bill, managerID: vendorAccountID, billSenderAccountID: vendorAccountID};
            const transactions = [createTransaction(billFromVendor)];

            // When the app checks whether the bill receiver or the bill vendor can approve on the Submit policy
            // Then the bill receiver is allowed and the bill vendor is blocked
            expect(canApproveExpenseReport(billFromVendor, transactions, accountID, undefined, submitPolicy)).toBe(true);
            expect(canApproveExpenseReport(billManagedByVendor, transactions, vendorAccountID, undefined, submitPolicy)).toBe(false);
        });

        it('keeps the bill receiver as a rule approver while excluding the vendor', async () => {
            // Given a policy with a category approval rule naming the bill receiver and another rule naming the vendor
            const secondApproverEmail = 'manager@example.com';
            const rulePolicy: Policy = {
                ...preventSelfApprovalPolicy,
                approver: secondApproverEmail,
                rules: {
                    approvalRules: [
                        createMock<NonNullable<NonNullable<Policy['rules']>['approvalRules']>[number]>({
                            id: 'rule-receiver',
                            applyWhen: [{field: CONST.POLICY.FIELDS.CATEGORY, condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, value: 'Office'}],
                            approver: email,
                        }),
                        createMock<NonNullable<NonNullable<Policy['rules']>['approvalRules']>[number]>({
                            id: 'rule-vendor',
                            applyWhen: [{field: CONST.POLICY.FIELDS.CATEGORY, condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, value: 'Travel'}],
                            approver: vendorEmail,
                        }),
                    ],
                },
            };
            const billFromVendor: Report = {...bill, billSenderAccountID: vendorAccountID};
            const officeTransaction = {...createTransaction(billFromVendor), category: 'Office'};
            const travelTransaction = {...createTransaction(billFromVendor), transactionID: '1002', category: 'Travel'};

            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [accountID]: {accountID, login: email},
                [vendorAccountID]: {accountID: vendorAccountID, login: vendorEmail},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${officeTransaction.transactionID}`, officeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${travelTransaction.transactionID}`, travelTransaction);
            await waitForBatchedUpdates();

            // When the app builds the approval chain for the bill
            const chain = getApprovalChain(rulePolicy, billFromVendor, email, undefined);

            // Then the bill receiver stays in the chain as a rule approver, and the vendor is excluded
            expect(chain).toEqual([email, secondApproverEmail]);
        });

        it('allows secondary Approve for the bill receiver and blocks it for the vendor when preventSelfApproval is enabled', () => {
            // Given a submitted bill with a pending RTER violation so secondary Approve is eligible
            const billFromVendor: Report = {...bill, billSenderAccountID: vendorAccountID};
            const billManagedByVendor: Report = {...bill, managerID: vendorAccountID, billSenderAccountID: vendorAccountID};
            const rterTransaction = createTransaction(billFromVendor);
            const rterViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${rterTransaction.transactionID}`]: [
                    {name: CONST.VIOLATIONS.RTER, type: CONST.VIOLATION_TYPES.VIOLATION, data: {pendingPattern: true}},
                ],
            };

            // When the bill receiver and the bill vendor each resolve secondary actions on the policy with preventSelfApproval enabled
            const receiverActions = getSecondaryReportActions({
                currentUserLogin: email,
                currentUserAccountID: accountID,
                submitterLogin: email,
                managerLogin: email,
                report: billFromVendor,
                chatReport: undefined,
                reportTransactions: [rterTransaction],
                originalTransaction: undefined,
                violations: rterViolations,
                bankAccountList: {},
                policy: preventSelfApprovalPolicy,
                reportActions: [createIOUAction(billFromVendor)],
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: preventSelfApprovalPolicy},
                policyApprovalRules: undefined,
                rules: undefined,
                cardList: undefined,
            });
            const vendorActions = getSecondaryReportActions({
                currentUserLogin: vendorEmail,
                currentUserAccountID: vendorAccountID,
                submitterLogin: email,
                managerLogin: vendorEmail,
                report: billManagedByVendor,
                chatReport: undefined,
                reportTransactions: [rterTransaction],
                originalTransaction: undefined,
                violations: rterViolations,
                bankAccountList: {},
                policy: preventSelfApprovalPolicy,
                reportActions: [createIOUAction(billManagedByVendor)],
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: preventSelfApprovalPolicy},
                policyApprovalRules: undefined,
                rules: undefined,
                cardList: undefined,
            });

            // Then secondary Approve is offered to the bill receiver and hidden from the vendor
            expect(receiverActions).toContain(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
            expect(vendorActions).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
        });
    });
});
