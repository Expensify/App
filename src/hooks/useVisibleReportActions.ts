import ONYXKEYS from '@src/ONYXKEYS';
import type {VisibleReportActions} from '@src/types/onyx';

import type {ReportVisibilitySources} from '@selectors/VisibleReportActions';

import {areVisibleReportActionsEqual, getReportVisibility} from '@selectors/VisibleReportActions';

import useOnyxState from './useOnyxState';

/**
 * The visibility of one report's actions, plus a second report's when given (such as its transaction thread), in the `{[reportID]: visibility}`
 * shape `isReportActionVisible` expects. Undefined while none of them has actions. It reads only those reports' keys,
 * their policies, the reports their previews link to and the session, so writes to other reports don't rerun it.
 */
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
