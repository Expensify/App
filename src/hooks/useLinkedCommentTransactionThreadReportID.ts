/**
 * Finds which expense thread of a report holds a comment linked on the report's route. Pressing the parent comment in a
 * reply thread can reuse the screen of a one-expense report and link a comment of its transaction thread there (see
 * navigateToLinkedReportAction). The thread is found through the expense's IOU action, so the link still leads to it after
 * more expenses join the report.
 */
import {isMoneyRequestAction} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';

/**
 * @returns the ID of the expense thread that holds the comment, or undefined when nothing is linked, the comment is one of
 * the report's own actions, or it isn't loaded in any of the report's expense threads.
 */
function useLinkedCommentTransactionThreadReportID(reportID: string | undefined, reportActionID: string | undefined): string | undefined {
    return useOnyxState((state) => {
        // Nothing is read, so nothing is subscribed to, while no comment is linked
        if (!reportID || !reportActionID) {
            return undefined;
        }

        const reportActions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
        // Most linked comments are the report's own, and those don't need the expense threads to be read
        if (!reportActions || reportActions[reportActionID]) {
            return undefined;
        }

        return Object.values(reportActions).find(
            (action) => isMoneyRequestAction(action) && !!action.childReportID && !!state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${action.childReportID}`]?.[reportActionID],
        )?.childReportID;
    });
}

export default useLinkedCommentTransactionThreadReportID;
