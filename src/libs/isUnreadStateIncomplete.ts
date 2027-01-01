/**
 * Tells whether the stored data of a report can hide something the user has not read. A report can be shown from stored data before
 * OpenReport answers, but its "New" line can only be placed when the read time and all actions after it are stored.
 */
import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isCreatedAction} from './ReportActionsUtils';

/** A report the user just created on this device has nothing on the server that could be missing here */
function isLocallyCreatedReport(reportActions: ReportAction[]): boolean {
    return reportActions.some((action) => isCreatedAction(action) && action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
}

/**
 * @param expenseReport - The report that shows the comments of this thread, when it has one expense. Reading it moves only its own read time.
 */
function isUnreadStateIncomplete(report: OnyxEntry<Report>, reportActions: ReportAction[], expenseReport?: OnyxEntry<Report>): boolean {
    if (isLocallyCreatedReport(reportActions)) {
        return false;
    }
    const ownReadTime = report?.lastReadTime ?? '';
    // A thread without a read time and actions was never loaded, so its last action time doesn't cover the comments on the server
    if (!report || (!ownReadTime && !reportActions.length)) {
        return true;
    }
    const expenseReportReadTime = expenseReport?.lastReadTime ?? '';
    const lastReadTime = ownReadTime > expenseReportReadTime ? ownReadTime : expenseReportReadTime;
    if (!lastReadTime) {
        return true;
    }
    const lastVisibleActionCreated = report.lastVisibleActionCreated ?? '';
    if (lastVisibleActionCreated <= lastReadTime) {
        return false;
    }
    const isNewestActionStored = reportActions.some((action) => action.created >= lastVisibleActionCreated);
    // Without an action from before the read time, older unread actions can be missing, unless the first action of the report is stored
    const isFirstUnreadActionStored = reportActions.some((action) => action.created <= lastReadTime || isCreatedAction(action));
    return !isNewestActionStored || !isFirstUnreadActionStored;
}

export default isUnreadStateIncomplete;
export {isLocallyCreatedReport};
