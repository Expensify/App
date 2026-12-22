import type {ReportTransactionsAndViolationsByReportID} from '@src/types/onyx';

import {getLiveReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import useOnyxState from './useOnyxState';

/**
 * Returns the transactions and violations of every report, keyed by reportID, or undefined before `Onyx.init`.
 * Reads live data, also inside the Search scope. The map keeps its reference until a report's bucket changes, so it is
 * compared by reference: a deep compare would walk every transaction. Prefer `useReportTransactionsAndViolations` when one report is enough.
 */
function useAllReportsTransactionsAndViolations(): ReportTransactionsAndViolationsByReportID | undefined {
    return useOnyxState(getLiveReportTransactionsAndViolationsIndex, {
        shouldUseLiveData: true,
        selectorEquality: Object.is,
    });
}

export default useAllReportsTransactionsAndViolations;
