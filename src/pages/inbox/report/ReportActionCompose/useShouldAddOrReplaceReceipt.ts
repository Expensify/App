import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canUseSingleExpenseTableView, getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getIOUActionForTransactionID, getLinkedTransactionID, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {canEditFieldOfMoneyRequest, canUserPerformWriteAction as canUserPerformWriteActionReportUtils, getReportNameValuePairsCollection, isReportTransactionThread} from '@libs/ReportUtils';
import {getTransactionID} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getParentReportActionSelector} from '@selectors/ReportAction';

/** Keeps receipt-target derivation behind a cacheable call instead of merging the hook's compiler scopes. */
function getReceiptReportData(
    report: OnyxEntry<Report>,
    rawReportActions: OnyxEntry<ReportActions>,
    allReportTransactions: Record<string, Transaction>,
    isOffline: boolean,
    shouldUseSingleExpenseTableView: boolean,
) {
    const reportActionValues = rawReportActions ? Object.values(rawReportActions) : [];
    const filteredReportActions = getFilteredReportActionsForReportView(reportActionValues);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, filteredReportActions, isOffline, true);
    const isSingleExpenseTableView = shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(report, reportTransactions, filteredReportActions);
    const isExpensesReport = (!!reportTransactions && reportTransactions.length > 1) || isSingleExpenseTableView;
    const singleTransactionID = !isExpensesReport && reportTransactions.length === 1 ? reportTransactions.at(0)?.transactionID : undefined;
    const matchingIOUAction = singleTransactionID ? getIOUActionForTransactionID(reportActionValues, singleTransactionID, true) : undefined;
    const iouAction = isMoneyRequestAction(matchingIOUAction) ? matchingIOUAction : undefined;

    return {iouAction, linkedTransactionID: getLinkedTransactionID(iouAction), hasSingleTransaction: reportTransactions.length === 1};
}

function useShouldAddOrReplaceReceipt(reportID: string) {
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const allReportTransactions = useReportTransactionsCollection(reportID);
    const [rawReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`);
    const isTransactionThreadView = isReportTransactionThread(report);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(isTransactionThreadView ? report?.parentReportID : undefined)}`);

    const {iouAction, linkedTransactionID, hasSingleTransaction} = getReceiptReportData(report, rawReportActions, allReportTransactions, isOffline, shouldUseSingleExpenseTableView);
    const transactionID = getTransactionID(report) ?? linkedTransactionID;

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const isSingleTransactionView = !!transaction && hasSingleTransaction;
    const parentReportAction = getParentReportActionSelector(parentReportActions, report?.parentReportActionID);
    const effectiveParentReportAction = isSingleTransactionView ? iouAction : parentReportAction;
    const moneyRequestReportID = effectiveParentReportAction?.reportID;
    const canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(report, isReportArchived);
    const canEditReceipt = useOnyxState((state) => {
        if (!canUserPerformWriteAction || transaction?.receipt?.isTestDriveReceipt) {
            return false;
        }
        const nameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(moneyRequestReportID)}` as const;
        const moneyRequestReport = state[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReportID)}`];
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`];
        return canEditFieldOfMoneyRequest({
            report: moneyRequestReport,
            policy,
            reportAction: effectiveParentReportAction,
            fieldToEdit: CONST.EDIT_REQUEST_FIELD.RECEIPT,
            transaction,
            rules: state[ONYXKEYS.COLLECTION.RULE],
            reportNameValuePairs: getReportNameValuePairsCollection(moneyRequestReportID, state[nameValuePairsKey]),
            reportActions: isSingleTransactionView ? rawReportActions : parentReportActions,
            // Only a report move reads moveExpenseParams, and this checks the receipt
            moveExpenseParams: undefined,
        });
    });
    const shouldAddOrReplaceReceipt = (isTransactionThreadView || isSingleTransactionView) && canEditReceipt;

    return {shouldAddOrReplaceReceipt, transactionID};
}

export default useShouldAddOrReplaceReceipt;
