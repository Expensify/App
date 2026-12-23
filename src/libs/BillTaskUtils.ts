/** Counts the bills that wait for the current user to approve or pay, for the bill tasks in Home > For You. */

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import {isBillReport} from './BillUtils';
import {canApproveBill, canPayBill, isApproverAllowedToApprove, isDesignatedBillPayer, isProcessingReport} from './ReportUtils';

type BillTaskCounts = {
    /** Number of bills that wait for the user to approve them */
    billsToApprove: number;

    /** Number of bills that wait for the user to pay them */
    billsToPay: number;
};

const NO_BILL_TASKS: BillTaskCounts = {billsToApprove: 0, billsToPay: 0};

/** Returns no bill tasks, for users without the newDotBillPay beta. */
function getNoBillTaskCounts(): BillTaskCounts {
    return NO_BILL_TASKS;
}

/**
 * Returns how many bills the user can approve and pay. It matches Search and the bill report header through
 * canApproveBill, isApproverAllowedToApprove, canPayBill, and isDesignatedBillPayer. The transactions are only read
 * when a bill waits on the user and the policy allows the user to approve it, because approving needs them.
 */
function getBillTaskCounts(state: OnyxStateView): BillTaskCounts {
    const session = state[ONYXKEYS.SESSION];
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const login = session?.email ?? '';
    let billsToApprove = 0;
    let billsToPay = 0;
    let transactionsByReportID: ReturnType<typeof getReportTransactionsAndViolationsIndex>;
    let didReadTransactions = false;

    for (const report of Object.values(state[ONYXKEYS.COLLECTION.REPORT] ?? {})) {
        if (!report || !isBillReport(report)) {
            continue;
        }
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];

        if (report.managerID === accountID && isProcessingReport(report) && isApproverAllowedToApprove(policy, report.ownerAccountID === accountID)) {
            if (!didReadTransactions) {
                transactionsByReportID = getReportTransactionsAndViolationsIndex(state[ONYXKEYS.COLLECTION.TRANSACTION], undefined);
                didReadTransactions = true;
            }
            const reportMetadata = state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`];
            const reportTransactions = Object.values(transactionsByReportID?.[report.reportID]?.transactions ?? {});
            if (canApproveBill(report, policy, reportMetadata, accountID, reportTransactions)) {
                billsToApprove++;
            }
        }
        if (canPayBill(report, policy, login) && isDesignatedBillPayer(policy, login)) {
            billsToPay++;
        }
    }

    return billsToApprove === 0 && billsToPay === 0 ? NO_BILL_TASKS : {billsToApprove, billsToPay};
}

export {getBillTaskCounts, getNoBillTaskCounts};
export type {BillTaskCounts};
