/** Finds a report's new expenses in the parent that switches to the table, which stays mounted when the second expense arrives. */
import ONYXKEYS from '@src/ONYXKEYS';
import {pendingNewTransactionsSelector} from '@src/selectors/ReportMetaData';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useIsScreenVisible from './useIsScreenVisible';
import useNewTransactions from './useNewTransactions';
import useOnyx from './useOnyx';

type UseReportNewTransactionsParams = {
    report: OnyxEntry<Pick<Report, 'reportID' | 'transactionCount'>>;

    /** The report's non-deleted transactions, built from the actions the report view shows */
    reportTransactions: Transaction[];

    /** Every transaction stored for the report, counted to tell when the whole list has arrived */
    allReportTransactions: OnyxCollection<Transaction>;

    hasOnceLoadedReportActions: boolean | undefined;

    /** Whether the parent renders the table now, so flags are swept and highlights timed only once the rows can be seen */
    isTableShown: boolean;
};

function useReportNewTransactions({report, reportTransactions, allReportTransactions, hasOnceLoadedReportActions, isTableShown}: UseReportNewTransactionsParams): Transaction[] {
    const isScreenVisible = useIsScreenVisible();
    const reportID = report?.reportID;
    const [pendingNewTransactions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingNewTransactionsSelector});

    return useNewTransactions({
        hasOnceLoadedReportActions,
        transactions: reportTransactions,
        arrivedTransactionCount: Object.keys(allReportTransactions ?? {}).length,
        expectedTransactionCount: report?.transactionCount ?? 0,
        transactionsReportID: reportID,
        pendingNewTransactions,
        railReportID: reportID,
        isReportVisible: isScreenVisible && isTableShown,
    });
}

export default useReportNewTransactions;
