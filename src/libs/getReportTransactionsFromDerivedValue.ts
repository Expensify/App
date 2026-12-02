import type {Transaction} from '@src/types/onyx';
import type {ReportTransactionsAndViolationsDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Picks the transactions of one report out of the REPORT_TRANSACTIONS_AND_VIOLATIONS derived value, which is already grouped by reportID.
 * Callers read the derived value once at event time (inside `Onyx.multiGet`), so they don't have to subscribe to it.
 */
function getReportTransactionsFromDerivedValue(reportTransactionsAndViolations: OnyxEntry<ReportTransactionsAndViolationsDerivedValue>, reportID: string | undefined): Transaction[] {
    if (!reportID) {
        return [];
    }
    return Object.values(reportTransactionsAndViolations?.[reportID]?.transactions ?? {}).filter((transaction): transaction is Transaction => !!transaction);
}

export default getReportTransactionsFromDerivedValue;
