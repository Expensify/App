import {canIOUBePaid} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const accountID = 123;
const email = 'payer@example.com';
const policy: Policy = {
    id: 'payAtEndPolicy',
    name: 'Pay at end',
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
const approvedExpenseReport: Report = {
    reportID: '200',
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: policy.id,
    ownerAccountID: accountID,
    managerID: accountID,
    total: -125,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
    transactionCount: 1,
};

function createTransaction(transactionID: string, paymentType?: string): Transaction {
    return createMock<Transaction>({
        transactionID,
        reportID: approvedExpenseReport.reportID,
        amount: -125,
        currency: CONST.CURRENCY.USD,
        merchant: 'Vendor',
        created: '2026-11-01',
        reimbursable: true,
        ...(paymentType ? {receipt: {reservationList: [{paymentType}]}} : {}),
    });
}

function canPay(transactions: Transaction[]) {
    return canIOUBePaid(approvedExpenseReport, undefined, policy, {}, email, accountID, transactions, false, false, false);
}

describe('canIOUBePaid pay-at-end expenses', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('offers Pay for a single-expense report when the expense is paid up front', () => {
        // Given an approved single-expense report the admin can pay, with an expense that has no pay-later reservation
        const transactions = [createTransaction('1')];

        // When Pay eligibility is checked with that transaction
        // Then Pay is offered, because the expense isn't paid later
        expect(canPay(transactions)).toBe(true);
    });

    it.each(['PAY_AT_HOTEL', 'PAY_AT_VENDOR'])('hides Pay for a single-expense report whose expense is %s', (paymentType) => {
        // Given an approved single-expense report whose only expense is paid later at the hotel or vendor
        const transactions = [createTransaction('1', paymentType)];

        // When Pay eligibility is checked with that transaction
        // Then Pay is hidden, because the traveler settles the expense directly
        expect(canPay(transactions)).toBe(false);
    });

    it('does not treat a multi-expense report as pay-at-end', () => {
        // Given an approved report with two expenses, one of them paid later, while the report counter says there is one
        const transactions = [createTransaction('1', 'PAY_AT_HOTEL'), createTransaction('2')];

        // When Pay eligibility is checked with both transactions
        // Then Pay is offered, since pay-at-end only applies when the report holds exactly one expense
        expect(canPay(transactions)).toBe(true);
    });

    it('relies on the passed transactions instead of reading the report expenses from Onyx', async () => {
        // Given a pay-later expense stored in Onyx for the report, but an empty list passed by the caller
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, createTransaction('1', 'PAY_AT_HOTEL'));
        await waitForBatchedUpdates();

        // When Pay eligibility is checked with the empty list
        // Then the Onyx copy is ignored, which is why every caller has to pass the report's transactions
        expect(canPay([])).toBe(true);
    });
});
