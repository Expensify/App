/**
 * Finds which expense thread of a report holds a comment linked on the report's route (see navigateToLinkedReportAction).
 * It looks through the expenses' IOU actions, so it still works after more expenses join the report.
 */
import {isMoneyRequestAction} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';

/**
 * @returns the ID of the expense thread holding the comment, or undefined when the comment is the report's own or not found
 */
function useLinkedCommentTransactionThreadReportID(reportID: string | undefined, reportActionID: string | undefined): string | undefined {
    return useOnyxState((state) => {
        if (!reportID || !reportActionID) {
            return undefined;
        }

        const reportActions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
        // The report's own comments don't need the threads to be read
        if (!reportActions || reportActions[reportActionID]) {
            return undefined;
        }

        return Object.values(reportActions).find(
            (action) => isMoneyRequestAction(action) && !!action.childReportID && !!state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${action.childReportID}`]?.[reportActionID],
        )?.childReportID;
    });
}

export default useLinkedCommentTransactionThreadReportID;
