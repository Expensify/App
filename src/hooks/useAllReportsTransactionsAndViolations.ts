import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportTransactionsAndViolationsByReportID} from '@src/types/onyx';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import useOnyxState from './useOnyxState';

/**
 * Returns the transactions and violations of every report, keyed by reportID, or undefined before `Onyx.init`.
 * Reads live data, also inside the Search scope. The map keeps its reference until a report's bucket changes, so it is
 * compared by reference: a deep compare would walk every transaction. Prefer `useReportTransactionsAndViolations` when one report is enough.
 */
function useAllReportsTransactionsAndViolations(): ReportTransactionsAndViolationsByReportID | undefined {
    return useOnyxState((state) => getReportTransactionsAndViolationsIndex(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS]), {
        shouldUseLiveData: true,
        selectorEquality: Object.is,
    });
}

export default useAllReportsTransactionsAndViolations;
