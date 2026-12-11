import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllNonDeletedTransactions, isSingleTransactionReport, shouldDisplayReportTableView} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getOneTransactionThreadReportID, isSentMoneyReportAction} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useIsTransactionThreadMissingOffline from './useIsTransactionThreadMissingOffline';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePaginatedReportActions from './usePaginatedReportActions';
import useReportTransactionsCollection from './useReportTransactionsCollection';
import useSingleExpenseReportView from './useSingleExpenseReportView';

/**
 * Derives the single-transaction thread report IDs and filtered actions for a money request report.
 */
function useTransactionThreadReportID(reportID: string | undefined) {
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(moneyRequestReport?.reportID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const allReportTransactions = useReportTransactionsCollection(reportID);
    const nonDeletedTransactions = getAllNonDeletedTransactions(allReportTransactions, reportActions, isOffline, true);
    const visibleTransactions = nonDeletedTransactions?.filter((t) => isOffline || t.pendingAction !== 'delete');
    const reportTransactionIDs = visibleTransactions?.map((t) => t.transactionID);

    const transactionThreadReportID = getOneTransactionThreadReportID(moneyRequestReport, chatReport, reportActions ?? [], isOffline, reportTransactionIDs);
    const isSentMoneyReport = reportActions.some((action) => isSentMoneyReportAction(action));
    const isTransactionThreadMissingOffline = useIsTransactionThreadMissingOffline(transactionThreadReportID);
    const isTableView = shouldDisplayReportTableView(moneyRequestReport, visibleTransactions, shouldUseSingleExpenseTableView, reportActions, isTransactionThreadMissingOffline);
    const isSingleExpenseTableView = isTableView && isSingleTransactionReport(moneyRequestReport, visibleTransactions);
    const effectiveTransactionThreadReportID = isSentMoneyReport || isTableView ? undefined : transactionThreadReportID;

    return {
        transactionThreadReportID,
        effectiveTransactionThreadReportID,
        isSingleExpenseTableView,
        reportActions,
    };
}

export default useTransactionThreadReportID;
