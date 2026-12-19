import type {ReportTransactionsAndViolationsByReportID, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Picks the transactions of one report out of the report transactions and violations index, which is already grouped by reportID.
 * Callers read the transaction and violation collections once at event time (inside `Onyx.multiGet`) and build the index with
 * `getReportTransactionsAndViolationsIndex`, so they don't have to subscribe to either.
 */
function getReportTransactionsFromIndex(reportTransactionsAndViolations: OnyxEntry<ReportTransactionsAndViolationsByReportID>, reportID: string | undefined): Transaction[] {
    if (!reportID) {
        return [];
    }
    return Object.values(reportTransactionsAndViolations?.[reportID]?.transactions ?? {}).filter((transaction): transaction is Transaction => !!transaction);
}

export default getReportTransactionsFromIndex;
