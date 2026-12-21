import {act, renderHook} from '@testing-library/react-native';

import useBillPayCounts, {useHasBills} from '@hooks/useBillPayCounts';
import usePermissions from '@hooks/usePermissions';

import {createTypeMenuSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import {resetReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePermissions', () => jest.fn());

const mockUsePermissions = jest.mocked(usePermissions);

const accountID = 123;
const email = 'payer@example.com';
const policy: Policy = createMock<Policy>({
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
});
const billToApprove: Report = {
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
const billToPay: Report = {...billToApprove, reportID: '101', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
const expenseReportToApprove: Report = {...billToApprove, reportID: '102', type: CONST.REPORT.TYPE.EXPENSE};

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

function mockBillPayBeta(isEnabled: boolean) {
    mockUsePermissions.mockReturnValue({
        isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.NEW_DOT_BILL_PAY,
        isBetaEnabledOrUnknown: (beta) => isEnabled && beta === CONST.BETAS.NEW_DOT_BILL_PAY,
    });
}

async function setReports(reports: Report[]) {
    const reportCollection: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {};
    const transactionCollection: Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, Transaction> = {};
    for (const report of reports) {
        const transaction = createTransaction(report);
        reportCollection[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
        transactionCollection[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }
    await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reportCollection);
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.TRANSACTION, transactionCollection);
    await waitForBatchedUpdatesWithAct();
}

function getTypeMenuSections(hasBills: boolean, policies: Record<string, Policy>) {
    return createTypeMenuSections({
        currentUserEmail: email,
        currentUserAccountID: accountID,
        cardFeedsByPolicy: {},
        defaultCardFeed: undefined,
        policies,
        savedSearches: {},
        isOffline: false,
        defaultExpensifyCard: undefined,
        draftTransactionIDs: [],
        isTrackIntentUser: false,
        hasBills,
        session: undefined,
    });
}

describe('useBillPayCounts', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        resetReportTransactionsAndViolationsIndex();
    });

    it('counts the bills the user can approve and pay', async () => {
        // Given a user with the beta, a bill waiting on their approval, an approved bill they can pay, and an expense report to approve
        mockBillPayBeta(true);
        await setReports([billToApprove, billToPay, expenseReportToApprove]);

        // When the hook counts the bills
        const {result} = renderHook(() => useBillPayCounts());
        await waitForBatchedUpdatesWithAct();

        // Then it counts each bill once and leaves out the expense report, because Spend > Bills lists only bills
        expect(result.current).toEqual({hasBills: true, billsToApprove: 1, billsToPay: 1});
        expect(renderHook(() => useHasBills()).result.current).toBe(true);
    });

    it('does not count a bill the user cannot pay', async () => {
        // Given a user with the beta and an approved bill on a policy with payments turned off
        mockBillPayBeta(true);
        await setReports([billToPay]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO});

        // When the hook counts the bills
        const {result} = renderHook(() => useBillPayCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the user still has bills, but none to pay, because main's canPayBill needs payments turned on
        expect(result.current).toEqual({hasBills: true, billsToApprove: 0, billsToPay: 0});
    });

    it('reports no bills when the user has none', async () => {
        // Given a user with the beta who has only an expense report
        mockBillPayBeta(true);
        await setReports([expenseReportToApprove]);

        // When the hook counts the bills
        const {result} = renderHook(() => useBillPayCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the user has no bills, so Spend hides the Bills section
        expect(result.current).toEqual({hasBills: false, billsToApprove: 0, billsToPay: 0});
        expect(renderHook(() => useHasBills()).result.current).toBe(false);
    });

    it('reports no bills without the newDotBillPay beta', async () => {
        // Given a user without the beta who has bills to approve and pay
        mockBillPayBeta(false);
        await setReports([billToApprove, billToPay]);

        // When the hook counts the bills
        const {result} = renderHook(() => useBillPayCounts());
        await waitForBatchedUpdatesWithAct();

        // Then it reports no bills, because bills stay hidden from users without the beta
        expect(result.current).toEqual({hasBills: false, billsToApprove: 0, billsToPay: 0});
        expect(renderHook(() => useHasBills()).result.current).toBe(false);
    });
});

describe('Spend > Bills', () => {
    it('lists Bills, Needs approval and Ready to pay for a payer with bills', () => {
        // Given a user with bills who pays for a policy with payments turned on
        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy}).find((section) => section.translationPath === 'billPay.bills');

        // Then the Bills section lists all three bill searches
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });

    it('leaves out Ready to pay when payments are turned off', () => {
        // Given a user with bills on a policy with payments turned off
        const policyWithoutPayments = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policyWithoutPayments}).find((section) => section.translationPath === 'billPay.bills');

        // Then the Bills section has no Ready to pay, like the Pay item for expense reports
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]);
    });

    it('hides the Bills section from a user without bills', () => {
        // Given a payer who has no bills
        // When the Spend menu builds its sections
        const sections = getTypeMenuSections(false, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy});

        // Then there is no Bills section
        expect(sections.some((section) => section.translationPath === 'billPay.bills')).toBe(false);
    });
});
