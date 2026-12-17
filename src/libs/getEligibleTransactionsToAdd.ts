// Picks the transactions that can be added to a report. It lives outside TransactionUtils because it needs
// getTransactionDetails from ReportUtils, and ReportUtils imports TransactionUtils.
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Policy, Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {canSubmitPerDiemExpenseFromWorkspace, getPerDiemCustomUnit, isTimeTrackingEnabled} from './PolicyUtils';
import {isIOUReport} from './ReportTypeAndStatus';
import {getTransactionDetails} from './ReportUtils';
import {getOriginalTransactionWithSplitInfo, isPerDiemRequest, isTimeRequest, isUnreportedTransaction} from './TransactionUtils';
import hasCreateFailed from './TransactionUtils/hasCreateFailed';

type GetEligibleTransactionsToAddParams = {
    transactions: OnyxCollection<Transaction>;
    report: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    cardList: OnyxEntry<CardList>;
    currentUserAccountID: number | undefined;
    reportID: string;
    allOpenReports: Record<string, true> | undefined;
    openReportDrafts: Record<string, true> | undefined;
};

/**
 * Returns the transactions that can be added to the given expense or IOU report.
 */
function getEligibleTransactionsToAdd({
    transactions,
    report,
    policy,
    cardList,
    currentUserAccountID,
    reportID,
    allOpenReports,
    openReportDrafts,
}: GetEligibleTransactionsToAddParams): Transaction[] {
    if (!transactions) {
        return [];
    }

    const isIOU = isIOUReport(report);
    const canSubmitPerDiemExpense = canSubmitPerDiemExpenseFromWorkspace(policy);
    const workspacePerDiemUnitID = getPerDiemCustomUnit(policy)?.customUnitID;
    const canSubmitTimeExpense = isTimeTrackingEnabled(policy);

    return Object.values(transactions).filter((transaction): transaction is Transaction => {
        if (!transaction) {
            return false;
        }

        const isUnreported = isUnreportedTransaction(transaction);
        if (isIOU && !isUnreported) {
            return false;
        }

        // Split expenses can't be moved to a 1:1 DM chat, so they must not be offered when adding to an IOU report
        if (isIOU) {
            const originalTransaction = transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.comment?.originalTransactionID}`];
            const {isExpenseSplit: isExpenseSplitTransaction} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);
            if (isExpenseSplitTransaction) {
                return false;
            }
        }

        const isOnOpenExpenseReport = !!(transaction.reportID && (allOpenReports?.[transaction.reportID] ?? openReportDrafts?.[transaction.reportID]));
        if (!isUnreported && !isOnOpenExpenseReport) {
            return false;
        }

        // Don't show expenses that are already on the current report
        if (transaction.reportID === reportID) {
            return false;
        }

        // The server has no such expense until its create goes through, so adding it to a report would only fail
        if (hasCreateFailed(transaction)) {
            return false;
        }

        // Check if the transaction belongs to the current user by verifying card ownership
        if (transaction.cardID) {
            const card = cardList?.[transaction.cardID];
            if (card?.accountID !== currentUserAccountID) {
                return false;
            }
        }

        const transactionAmount = getTransactionDetails(transaction)?.amount ?? 0;
        if (isIOU && transactionAmount <= 0) {
            return false;
        }

        if (isPerDiemRequest(transaction)) {
            // Only show per diem expenses if the target workspace has per diem enabled and the per diem expense was created in the same workspace
            const perDiemCustomUnitID = transaction.comment?.customUnit?.customUnitID;

            return canSubmitPerDiemExpense && (!perDiemCustomUnitID || perDiemCustomUnitID === workspacePerDiemUnitID);
        }

        // Only show time expenses if the target workspace has time tracking enabled
        if (isTimeRequest(transaction)) {
            return canSubmitTimeExpense;
        }

        return true;
    });
}

export default getEligibleTransactionsToAdd;
