/**
 * Tells whether the stored data of a report can hide something the user has not read. A report can be shown from stored data before
 * OpenReport answers, but its "New" line can only be placed when the read time and all actions after it are stored.
 */
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isCreatedAction} from './ReportActionsUtils';

function isUnreadStateIncomplete(report: OnyxEntry<Report>, reportActions: ReportAction[]): boolean {
    if (!report?.lastReadTime) {
        return true;
    }
    const {lastReadTime, lastVisibleActionCreated = ''} = report;
    if (lastVisibleActionCreated <= lastReadTime) {
        return false;
    }
    const isNewestActionStored = reportActions.some((action) => action.created >= lastVisibleActionCreated);
    // Without an action from before the read time, older unread actions can be missing, unless the first action of the report is stored
    const isFirstUnreadActionStored = reportActions.some((action) => action.created <= lastReadTime || isCreatedAction(action));
    return !isNewestActionStored || !isFirstUnreadActionStored;
}

export default isUnreadStateIncomplete;
