import {act, renderHook} from '@testing-library/react-native';

import useBillTaskCounts from '@hooks/useBillTaskCounts';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePermissions', () => jest.fn());

const mockUsePermissions = jest.mocked(usePermissions);

const accountID = 123;
const email = 'payer@example.com';
const policy: Policy = createMock<Policy>({
    id: 'billPolicy',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: email,
    ownerAccountID: accountID,
    approver: email,
    reimburser: email,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    outputCurrency: CONST.CURRENCY.USD,
});
const billToApprove: Report = {
    reportID: '100',
    type: CONST.REPORT.TYPE.BILL,
    policyID: policy.id,
    ownerAccountID: accountID + 1,
    managerID: accountID,
    total: -125,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
};
const billToPay: Report = {...billToApprove, reportID: '101', managerID: accountID + 2, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
const expenseReportToApprove: Report = {...billToApprove, reportID: '102', type: CONST.REPORT.TYPE.EXPENSE};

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
        reportCollection[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
        transactionCollection[`${ONYXKEYS.COLLECTION.TRANSACTION}${report.reportID}1`] = createMock<Transaction>({
            transactionID: `${report.reportID}1`,
            reportID: report.reportID,
            amount: -125,
            currency: CONST.CURRENCY.USD,
            merchant: 'Vendor',
            created: '2026-11-01',
            reimbursable: true,
        });
    }
    await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reportCollection);
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.TRANSACTION, transactionCollection);
    await waitForBatchedUpdatesWithAct();
}

describe('useBillTaskCounts', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('counts the bills the user can approve and the bills the user can pay, and ignores expense reports', async () => {
        // Given the beta is on, one bill waits for the user's approval, one approved bill is payable, and an expense report waits for approval
        mockBillPayBeta(true);
        await setReports([billToApprove, billToPay, expenseReportToApprove]);

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then only the two bills count, one to approve and one to pay
        expect(result.current).toEqual({billsToApprove: 1, billsToPay: 1});
    });

    it('does not count a bill the receiver cannot approve when the policy prevents self approval', async () => {
        // Given a policy with preventSelfApproval enabled, one bill owned by the approver, and one bill owned by another user
        mockBillPayBeta(true);
        const selfOwnedBill: Report = {...billToApprove, reportID: '103', ownerAccountID: accountID, managerID: accountID};
        const otherOwnedBill: Report = {...billToApprove, reportID: '104', ownerAccountID: accountID + 1, managerID: accountID};
        await setReports([selfOwnedBill, otherOwnedBill]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {preventSelfApproval: true});
        await waitForBatchedUpdatesWithAct();

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then only the bill owned by another user counts, matching Search which hides Approve on self owned bills
        expect(result.current).toEqual({billsToApprove: 1, billsToPay: 0});
    });

    it('does not count a bill to pay for a policy admin when another user is the policy reimburser', async () => {
        // Given an approved bill on a policy where the current user is an admin, but another user is the reimburser
        mockBillPayBeta(true);
        await setReports([billToPay]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {reimburser: 'other-reimburser@example.com'});
        await waitForBatchedUpdatesWithAct();

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the bill is not counted, matching the Ready to pay search that lists the bill only for the reimburser
        expect(result.current).toEqual({billsToApprove: 0, billsToPay: 0});
    });

    it('counts a bill to pay for a policy admin when no policy reimburser is set', async () => {
        // Given an approved bill on a policy where the current user is an admin and no reimburser is set
        mockBillPayBeta(true);
        await setReports([billToPay]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {reimburser: null});
        await waitForBatchedUpdatesWithAct();

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the bill counts for the admin because Ready to pay lists it when no reimburser is set
        expect(result.current).toEqual({billsToApprove: 0, billsToPay: 1});
    });

    it('does not count a bill to pay for a payments admin when no policy reimburser is set', async () => {
        // Given an approved bill on a policy where the current user is a payments admin and no reimburser is set
        mockBillPayBeta(true);
        await setReports([billToPay]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {role: CONST.POLICY.ROLE.PAYMENTS_ADMIN, reimburser: null});
        await waitForBatchedUpdatesWithAct();

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the bill is not counted because Ready to pay lists it only for policy admins when no reimburser is set
        expect(result.current).toEqual({billsToApprove: 0, billsToPay: 0});
    });

    it('returns no counts without the newDotBillPay beta', async () => {
        // Given bills that wait for the user, but no newDotBillPay beta
        mockBillPayBeta(false);
        await setReports([billToApprove, billToPay]);

        // When Home reads the bill task counts
        const {result} = renderHook(() => useBillTaskCounts());
        await waitForBatchedUpdatesWithAct();

        // Then the user has no bill tasks, because bills stay hidden without the beta
        expect(result.current).toEqual({billsToApprove: 0, billsToPay: 0});
    });
});
