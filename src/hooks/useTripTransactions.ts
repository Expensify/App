import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {getIndexedReportTransactions} from '@selectors/Transaction';

import useOnyxState from './useOnyxState';

/**
 * Hook to fetch transactions associated with a specific `tripRoom` report.
 *
 * Since trip rooms and their transactions lack a direct connection, this hook
 * fetches all child reports and transactions from Onyx and filters them to derive
 * relevant transactions for the given trip room.
 *
 * @param reportID - The trip room's reportID.
 * @returns Transactions linked to the specified trip room.
 */
function useTripTransactions(reportID: string | undefined): Transaction[] {
    const isOnSearch = useIsOnSearch();
    const tripTransactionReportIDs = useOnyxState((state): ReadonlyArray<string | undefined> => {
        // On Search the reports come from the Search snapshot, which the index can't answer for
        if (isOnSearch || !reportID) {
            return Object.values(state[ONYXKEYS.COLLECTION.REPORT] ?? {})
                .filter((report) => report && report.chatReportID === reportID)
                .map((report) => report?.reportID);
        }
        return state[`${ONYXKEYS.INDEXES.REPORT_IDS_BY_CHAT_REPORT_ID}${reportID}`] ?? getEmptyArray<string>();
    });

    return useOnyxState((state): Transaction[] => {
        if (!tripTransactionReportIDs.length) {
            return getEmptyArray<Transaction>();
        }
        // On Search the transactions come from the Search snapshot, which the index can't answer for
        if (isOnSearch) {
            const tripTransactionReportIDsSet = new Set(tripTransactionReportIDs);
            return Object.values(state[ONYXKEYS.COLLECTION.TRANSACTION] ?? {}).filter(
                (transaction): transaction is Transaction => !!transaction && tripTransactionReportIDsSet.has(transaction.reportID),
            );
        }
        return tripTransactionReportIDs.flatMap((tripReportID) => getIndexedReportTransactions(state, tripReportID));
    });
}

export default useTripTransactions;
