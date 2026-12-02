import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canUseSingleExpenseTableView, getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getIOUActionForTransactionID, getLinkedTransactionID, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {canEditFieldOfMoneyRequest, canUserPerformWriteAction as canUserPerformWriteActionReportUtils, isReportTransactionThread} from '@libs/ReportUtils';
import {getTransactionID} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {getParentReportActionSelector} from '@selectors/ReportAction';

function useShouldAddOrReplaceReceipt(reportID: string) {
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const allReportTransactions = useReportTransactionsCollection(reportID);
    const [rawReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`);
    const isTransactionThreadView = isReportTransactionThread(report);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(isTransactionThreadView ? report?.parentReportID : undefined)}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const filteredReportActions = getFilteredReportActionsForReportView(rawReportActions ? Object.values(rawReportActions) : []);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, filteredReportActions, isOffline, true);
    const isSingleExpenseTableView = shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(report, reportTransactions, filteredReportActions);
    const isExpensesReport = (!!reportTransactions && reportTransactions.length > 1) || isSingleExpenseTableView;

    const reportActionValues = rawReportActions ? Object.values(rawReportActions) : [];
    const singleTransactionID = !isExpensesReport && reportTransactions.length === 1 ? reportTransactions.at(0)?.transactionID : undefined;
    const matchingIOUAction = singleTransactionID ? getIOUActionForTransactionID(reportActionValues, singleTransactionID, true) : undefined;
    const iouAction = isMoneyRequestAction(matchingIOUAction) ? matchingIOUAction : undefined;
    const linkedTransactionID = getLinkedTransactionID(iouAction);
    const transactionID = getTransactionID(report) ?? linkedTransactionID;

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const isSingleTransactionView = !!transaction && !!reportTransactions && reportTransactions.length === 1;
    const parentReportAction = getParentReportActionSelector(parentReportActions, report?.parentReportActionID);
    const effectiveParentReportAction = isSingleTransactionView ? iouAction : parentReportAction;
    const canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(report, isReportArchived);
    const canEditReceipt =
        canUserPerformWriteAction &&
        canEditFieldOfMoneyRequest({
            reportAction: effectiveParentReportAction,
            fieldToEdit: CONST.EDIT_REQUEST_FIELD.RECEIPT,
            transaction,
            rules,
            reportNameValuePairs: undefined,
            reportActions: isSingleTransactionView ? rawReportActions : parentReportActions,
        }) &&
        !transaction?.receipt?.isTestDriveReceipt;
    const shouldAddOrReplaceReceipt = (isTransactionThreadView || isSingleTransactionView) && canEditReceipt;

    return {shouldAddOrReplaceReceipt, transactionID};
}

export default useShouldAddOrReplaceReceipt;
