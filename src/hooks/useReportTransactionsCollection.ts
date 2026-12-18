import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';

import useOnyxState from './useOnyxState';

/** Returns one report's transactions keyed by their Onyx key. A change to their violations alone doesn't re-render the component. */
function useReportTransactionsCollection(reportID?: string): Record<string, Transaction> {
    const reportTransactions = useOnyxState(
        (state) => {
            if (!reportID) {
                return undefined;
            }
            return getReportTransactionsAndViolationsIndex(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS])?.[reportID]?.transactions;
        },
        {shouldUseLiveData: true, selectorEquality: Object.is},
    );

    return reportTransactions ?? getEmptyObject<Record<string, Transaction>>();
}

export default useReportTransactionsCollection;
