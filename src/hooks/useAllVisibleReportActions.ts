import ONYXKEYS from '@src/ONYXKEYS';
import type {VisibleReportActions} from '@src/types/onyx';

import {getAllVisibleReportActions} from '@selectors/VisibleReportActions';

import useOnyxState from './useOnyxState';

/**
 * The visibility of every report's actions, keyed by reportID, for consumers that build options across all reports.
 * The map keeps its reference until one report's visibility changes, so it is compared by reference: a deep compare
 * would walk every report.
 */
function useAllVisibleReportActions(): VisibleReportActions {
    return useOnyxState(
        (state) => {
            const session = state[ONYXKEYS.SESSION];
            return getAllVisibleReportActions(
                state[ONYXKEYS.COLLECTION.REPORT_ACTIONS],
                state[ONYXKEYS.COLLECTION.REPORT],
                state[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS],
                state[ONYXKEYS.COLLECTION.POLICY],
                session?.accountID,
                session?.email,
            );
        },
        // Visibility must match on every screen, so read live data instead of the Search snapshot
        {selectorEquality: Object.is, shouldUseLiveData: true},
    );
}

export default useAllVisibleReportActions;
