import type {ReportTransactionsAndViolations} from '@src/types/onyx';

import {getLiveReportTransactionsAndViolationsIndex, getReportTransactionsAndViolations} from '@selectors/ReportTransactionsAndViolations';

import useOnyxState from './useOnyxState';

/**
 * Returns one report's transactions and violations, an empty bucket when it has none, or undefined before `Onyx.init`.
 * Reads live data, also inside the Search scope. The component re-renders only when that report's bucket changes.
 */
function useReportTransactionsAndViolations(reportID: string | undefined): ReportTransactionsAndViolations | undefined {
    return useOnyxState((state) => getReportTransactionsAndViolations(getLiveReportTransactionsAndViolationsIndex(state), reportID), {shouldUseLiveData: true, selectorEquality: Object.is});
}

export default useReportTransactionsAndViolations;
