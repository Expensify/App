import {getPreexistingReportIDsFromUpdates, isUpdateOfReports, registerMovedReportID, replaceReportIDsInUpdate} from '@libs/PreexistingReportIDMapping';
import {getAllReportActions, isCreatedAction, isMoneyRequestAction, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {getReportOrDraftReport, isMoneyRequestReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/** The server replaces an optimistic expense report together with its preview in the parent chat, so both are removed instead of moved. */
function isOptimisticExpenseReportWithPreview(report: OnyxEntry<Report>): boolean {
    return isMoneyRequestReport(report) && !!report?.parentReportID && !!report.parentReportActionID;
}

/** Whether the preexisting report already has its own version of the action, so moving this one would show it twice. */
function hasPreexistingVersion(action: ReportAction, preexistingReportIDs: ReadonlyMap<string, string>): boolean {
    if (isCreatedAction(action)) {
        return true;
    }
    const isChildReportReplaced = !!action.childReportID && preexistingReportIDs.has(action.childReportID);
    return isChildReportReplaced && (isReportPreviewAction(action) || (isMoneyRequestAction(action) && !!action.isOptimisticAction));
}

/**
 * Moves the actions of the reports that the updates replace, together with the updates themselves. Both have to land in one write:
 * an update merged into an action that has moved already, or has not moved yet, leaves that action pending forever.
 *
 * Registered at startup, because the queue can drain before replaceOptimisticReportWithActualReport loads after the splash screen.
 */
function moveToPreexistingReports(updates: AnyOnyxUpdate[], rollbackUpdates: ReadonlySet<AnyOnyxUpdate>): AnyOnyxUpdate[] {
    const preexistingReportIDs = getPreexistingReportIDsFromUpdates(updates);
    if (preexistingReportIDs.size === 0) {
        return updates;
    }

    const reportIDsToMove = new Map<string, string>();
    const movedActions: AnyOnyxUpdate[] = [];
    for (const [reportID, preexistingReportID] of preexistingReportIDs) {
        const report = getReportOrDraftReport({reportID, reportDraft: {}});
        // Moving a deleted report would bring it back as the preexisting one. Without an ID, it is already deleted on this device.
        const isDeleted = !report?.reportID || updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${reportID}` && !update.value && !rollbackUpdates.has(update));
        if (isDeleted) {
            continue;
        }
        registerMovedReportID(reportID, preexistingReportID);
        if (isOptimisticExpenseReportWithPreview(report)) {
            continue;
        }
        reportIDsToMove.set(reportID, preexistingReportID);
        movedActions.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: getAllReportActions(reportID)});
    }

    return [...movedActions, ...updates].flatMap((update) => {
        const value: unknown = update.value;
        // A rejected creation must not remove the report before it is replaced
        if (isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT, reportIDsToMove)) {
            return value ? update : [];
        }
        // The messages of the preexisting report may not be loaded yet
        if (isUpdateOfReports(update, ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE, reportIDsToMove)) {
            return update;
        }
        if (!value || typeof value !== 'object' || !isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_ACTIONS, reportIDsToMove)) {
            return replaceReportIDsInUpdate(update, reportIDsToMove);
        }
        const storedActions = getAllReportActions(String(update.key).slice(ONYXKEYS.COLLECTION.REPORT_ACTIONS.length));
        const actionsToMove = Object.entries(value).filter(([reportActionID, updatedAction]: [string, OnyxEntry<ReportAction>]) => {
            const action = storedActions[reportActionID] ?? updatedAction;
            // Merging a partial update of an action that is no longer stored would add an entry without a name
            return !!action?.actionName && !hasPreexistingVersion(action, preexistingReportIDs);
        });
        // Saving an empty list would make the messages of the preexisting report look loaded
        return actionsToMove.length > 0 ? replaceReportIDsInUpdate({...update, value: Object.fromEntries(actionsToMove)}, reportIDsToMove) : [];
    });
}

export default moveToPreexistingReports;
