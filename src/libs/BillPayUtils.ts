/** Counts the bills that Spend > Bills and Home show to the current user. */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportTransactionsAndViolationsByReportID} from '@src/types/onyx';

import type {OnyxStateView} from 'react-native-onyx';

import {getReportTransactionsAndViolations, getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import {isBillReport} from './BillUtils';
import {canApproveBill, canPayBill} from './ReportUtils';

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
 * Returns whether the user has bills and how many of them the user can approve or pay.
 * Report writes rerun it, and once the user has a bill, transaction and violation writes rerun it too.
 * It reads the policy and metadata of each bill by key, so writes to other policies and other report metadata do not rerun it.
 */
function getBillPayCounts(state: OnyxStateView): BillPayCounts {
    const session = state[ONYXKEYS.SESSION];
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const login = session?.email ?? '';
    let hasBills = false;
    let billsToApprove = 0;
    let billsToPay = 0;

    // Built on the first bill, so users without bills never read the transactions.
    let transactionsIndex: ReportTransactionsAndViolationsByReportID | undefined;
    for (const report of Object.values(state[ONYXKEYS.COLLECTION.REPORT] ?? {})) {
        if (!report || !isBillReport(report)) {
            continue;
        }
        hasBills = true;
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        const reportMetadata = state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`];
        transactionsIndex ??= getReportTransactionsAndViolationsIndex(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS]);
        const reportTransactions = Object.values(getReportTransactionsAndViolations(transactionsIndex, report.reportID)?.transactions ?? {});
        if (canApproveBill(report, policy, reportMetadata, accountID, reportTransactions)) {
            billsToApprove++;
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
