import useIsTransactionThreadMissingOffline from '@hooks/useIsTransactionThreadMissingOffline';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import {getAllNonDeletedTransactions, shouldDisplayReportTableView} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getOneTransactionThreadReportID, isSentMoneyReportAction} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type ComposerReportData = {
    report: OnyxEntry<Report>;
    filteredReportActions: ReportAction[];
    effectiveTransactionThreadReportID: string | undefined;
};

function useComposerReportData(reportID: string): ComposerReportData {
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`);
    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(report?.reportID);
    const filteredReportActions = getFilteredReportActionsForReportView(unfilteredReportActions);
    const allReportTransactions = useReportTransactionsCollection(reportID);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, filteredReportActions, isOffline, true);
    const visibleTransactions = isOffline ? reportTransactions : reportTransactions?.filter((t) => t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const reportTransactionIDs = visibleTransactions?.map((t) => t.transactionID);
    const isSentMoneyReport = filteredReportActions.some((action) => isSentMoneyReportAction(action));
    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, filteredReportActions, isOffline, reportTransactionIDs);
    const isTransactionThreadMissingOffline = useIsTransactionThreadMissingOffline(transactionThreadReportID);
    const isTableView = shouldDisplayReportTableView(report, visibleTransactions, shouldUseSingleExpenseTableView, filteredReportActions, isTransactionThreadMissingOffline);
    const effectiveTransactionThreadReportID = isSentMoneyReport || isTableView ? undefined : transactionThreadReportID;

    return {report, filteredReportActions, effectiveTransactionThreadReportID};
}

export default useComposerReportData;
