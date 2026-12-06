import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';

import {submittedAndForwardedActionsSelector} from '@selectors/ReportAction';

import useOnyx from './useOnyx';

/**
 * Returns the submit and forward actions of a report, which is all the approval level checks need to tell
 * whether the report was forwarded since it was last submitted. Pass undefined to skip the subscription.
 */
function useSubmittedAndForwardedReportActions(reportID: string | undefined) {
    const [submittedAndForwardedActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: submittedAndForwardedActionsSelector,
    });

    return submittedAndForwardedActions;
}

export default useSubmittedAndForwardedReportActions;
