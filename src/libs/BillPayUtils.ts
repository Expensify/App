/** Counts the bills that Spend > Bills and Home show to the current user. */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import {isBillReport} from './BillUtils';
import {canApproveBill, canPayBill, isProcessingReport} from './ReportUtils';

type BillPayCounts = {
    /** Whether the user has any bill, which shows the Bills section in the Spend menu */
    hasBills: boolean;

    /** Number of bills that wait for the user to approve them */
    billsToApprove: number;

    /** Number of bills that wait for the user to pay them */
    billsToPay: number;
};

const NO_BILLS: BillPayCounts = {hasBills: false, billsToApprove: 0, billsToPay: 0};

/**
 * Returns whether the user has bills and how many of them the user can approve or pay. It reads the policy and the
 * metadata of each bill by key, so writes to other policies and other report metadata don't run it again.
 */
function getBillPayCounts(state: OnyxStateView): BillPayCounts {
    const session = state[ONYXKEYS.SESSION];
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const login = session?.email ?? '';
    let hasBills = false;
    let billsToApprove = 0;
    let billsToPay = 0;
    let transactionsByReportID: ReturnType<typeof getReportTransactionsAndViolationsIndex>;
    let didReadTransactions = false;
    for (const report of Object.values(state[ONYXKEYS.COLLECTION.REPORT] ?? {})) {
        if (!report || !isBillReport(report)) {
            continue;
        }
        hasBills = true;
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        if (report.managerID === accountID && isProcessingReport(report)) {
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
        if (canPayBill(report, policy, login)) {
            billsToPay++;
        }
    }
    return hasBills ? {hasBills, billsToApprove, billsToPay} : NO_BILLS;
}

/** Returns whether the user has any bill. It reads only the reports, so expense writes don't run it again. */
function hasBillReports(state: OnyxStateView): boolean {
    return Object.values(state[ONYXKEYS.COLLECTION.REPORT] ?? {}).some((report) => isBillReport(report));
}

/** Returns no bills, for users without the newDotBillPay beta. */
function getNoBillPayCounts(): BillPayCounts {
    return NO_BILLS;
}

export {getBillPayCounts, getNoBillPayCounts, hasBillReports};
export type {BillPayCounts};
