import ONYXKEYS from '@src/ONYXKEYS';
import type {VisibleReportActions} from '@src/types/onyx';

import type {ReportVisibilitySources} from '@selectors/VisibleReportActions';

import {areVisibleReportActionsEqual, getReportVisibility} from '@selectors/VisibleReportActions';

import useOnyxState from './useOnyxState';

/** Reads only these reports' keys, so a write to another report doesn't rerun the selector. */
function useVisibleReportActions(reportID: string | undefined, additionalReportID?: string): VisibleReportActions | undefined {
    return useOnyxState(
        (state) => {
            const session = state[ONYXKEYS.SESSION];
            const sources: ReportVisibilitySources = {
                getReportActions: (id) => state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${id}`],
                getReport: (id) => state[`${ONYXKEYS.COLLECTION.REPORT}${id}`],
                getReportNameValuePairs: (id) => state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${id}`],
                getPolicy: (policyID) => state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
                currentUserAccountID: session?.accountID,
                currentUserEmail: session?.email,
            };

            let visibleReportActions: VisibleReportActions | undefined;
            for (const id of [reportID, additionalReportID]) {
                const reportVisibility = id ? getReportVisibility(id, sources) : undefined;
                if (id && reportVisibility) {
                    visibleReportActions ??= {};
                    visibleReportActions[id] = reportVisibility;
                }
            }
            return visibleReportActions;
        },
        // Visibility must match on every screen, so read live data instead of the Search snapshot
        {selectorEquality: areVisibleReportActionsEqual, shouldUseLiveData: true},
    );
}

export default useVisibleReportActions;
