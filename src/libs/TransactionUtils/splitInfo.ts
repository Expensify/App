/** Tells whether a transaction is part of a split expense or a split bill. */
import {getReportOrDraftReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isExpenseUnreported, isPerDiemRequest} from './fields';

function isExpenseSplit(transaction: OnyxEntry<Transaction>, originalTransaction?: OnyxEntry<Transaction>): boolean {
    const isAddedToReport = !!transaction?.reportID && transaction.reportID !== CONST.REPORT.SPLIT_REPORT_ID && transaction.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID;
    if (isAddedToReport) {
        const report = getReportOrDraftReport({reportID: transaction.reportID, reportDraft: {}});
        if (report && report.type !== CONST.REPORT.TYPE.EXPENSE) {
            return false;
        }
    }
    if (!originalTransaction) {
        return !!transaction?.comment?.originalTransactionID && transaction?.comment?.source === 'split';
    }

    const {originalTransactionID, source, splits} = transaction?.comment ?? {};

    if ((splits && splits.length > 0) || !originalTransactionID || source !== CONST.IOU.TYPE.SPLIT) {
        return false;
    }

    return !originalTransaction?.comment?.splits;
}

const getOriginalTransactionWithSplitInfo = (transaction: OnyxEntry<Transaction>, originalTransaction: OnyxEntry<Transaction>) => {
    const {originalTransactionID, source, splits} = transaction?.comment ?? {};

    if (splits && splits.length > 0) {
        return {isBillSplit: true, isExpenseSplit: false, originalTransaction: originalTransaction ?? transaction};
    }

    if (!originalTransactionID || source !== CONST.IOU.TYPE.SPLIT) {
        return {isBillSplit: false, isExpenseSplit: false, originalTransaction: transaction};
    }

    // To determine if it’s a split bill or a split expense, we check for the presence of `comment.splits` on the original transaction.
    // Since both splits use `comment.originalTransaction`, but split expenses won’t have `comment.splits`.
    return {isBillSplit: !!originalTransaction?.comment?.splits, isExpenseSplit: isExpenseSplit(transaction, originalTransaction), originalTransaction: originalTransaction ?? transaction};
};

function shouldRedirectDeleteToSplitExpenseEdit(transaction: OnyxEntry<Transaction>, originalTransaction: OnyxEntry<Transaction>, isSelfDMSplit?: boolean): boolean {
    const {isExpenseSplit: isExpenseSplitTransaction, originalTransaction: sourceTransaction} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);

    if (!isExpenseSplitTransaction || !isPerDiemRequest(sourceTransaction)) {
        return false;
    }

    if (isSelfDMSplit) {
        return true;
    }

    return !isExpenseUnreported(transaction ?? undefined) && !isExpenseUnreported(originalTransaction ?? undefined);
}

export {getOriginalTransactionWithSplitInfo, isExpenseSplit, shouldRedirectDeleteToSplitExpenseEdit};
