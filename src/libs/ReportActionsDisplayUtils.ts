/** Filters and sorts report actions for display. */
import type {VisibleReportActions} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActions} from '@src/types/onyx/ReportAction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {
    getLoadedEnvironmentURL,
    getSortedReportActions,
    isCreatedAction,
    isReportActionDeprecated,
    isTaskAction,
    replaceBaseURLInPolicyChangeLogAction,
    withDEWRoutedActionsArray,
} from './ReportActionsUtils';
import {getLastVisibleAction, isReportActionVisible, isReportActionVisibleAsLastAction} from './ReportUtils';

/**
 * Gets the last visible action for a report, including checking transaction thread for one-transaction reports.
 * This ensures LHN preview shows the most recent action whether it's on the parent report or transaction thread.
 */
function getLastVisibleActionIncludingTransactionThread(
    reportID: string | undefined,
    canUserPerformWriteAction?: boolean,
    reportActionsParam?: OnyxCollection<ReportActions>,
    visibleReportActionsData?: VisibleReportActions,
    transactionThreadReportID?: string,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
): OnyxEntry<ReportAction> {
    const parentLastAction = getLastVisibleAction(reportID, canUserPerformWriteAction, {}, reportActionsParam, visibleReportActionsData, currentUserAccountID);

    if (!transactionThreadReportID) {
        return parentLastAction;
    }

    const childLastAction = getLastVisibleAction(transactionThreadReportID, canUserPerformWriteAction, {}, reportActionsParam, visibleReportActionsData, currentUserAccountID);

    if (
        childLastAction &&
        !isCreatedAction(childLastAction) &&
        (!parentLastAction ||
            (childLastAction.created && parentLastAction.created && childLastAction.created > parentLastAction.created) ||
            (childLastAction.created && !parentLastAction.created))
    ) {
        return childLastAction;
    }

    return parentLastAction;
}

// Onyx replaces report values on writes. Arrays supplied by callers can be mutable and must bypass this cache.
const sortedReportActionsWithInvisibleCache = new WeakMap<ReportActions, {environmentURL: string; actions: ReportAction[]}>();

/**
 * This method returns the report actions that are ready for display in the ReportActionsList.
 * Unfiltered results for immutable Onyx objects are shared. Callers must not mutate the returned array.
 * The report actions need to be sorted by created timestamp first, and reportActionID second
 * to ensure they will always be displayed in the same order (in case multiple actions have the same timestamp).
 * This is all handled with getSortedReportActions() which is used by several other methods to keep the code DRY.
 */
function getSortedReportActionsForDisplay(
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
    canUserPerformWriteAction?: boolean,
    shouldIncludeInvisibleActions = false,
    visibleReportActionsData?: VisibleReportActions,
    reportID?: string,
    currentUserAccountID?: number,
): ReportAction[] {
    const environmentURL = getLoadedEnvironmentURL();
    const canCache = shouldIncludeInvisibleActions && reportActions && !Array.isArray(reportActions);
    if (canCache) {
        const cached = sortedReportActionsWithInvisibleCache.get(reportActions);
        if (cached && cached.environmentURL === environmentURL) {
            return cached.actions;
        }
    }

    let filteredReportActions: ReportAction[] = [];
    if (!reportActions) {
        return [];
    }

    if (shouldIncludeInvisibleActions) {
        filteredReportActions = Object.values(reportActions).filter(Boolean);
    } else {
        filteredReportActions = getVisibleReportActionsForDisplay(reportActions, canUserPerformWriteAction, visibleReportActionsData, reportID, currentUserAccountID);
    }

    const baseURLAdjustedReportActions = filteredReportActions.map((reportAction) => replaceBaseURLInPolicyChangeLogAction(reportAction));
    const sortedActions = getSortedReportActions(withDEWRoutedActionsArray(baseURLAdjustedReportActions), true);
    // Do not retain placeholder URLs while the asynchronous environment lookup is pending.
    if (canCache && environmentURL) {
        sortedReportActionsWithInvisibleCache.set(reportActions, {environmentURL, actions: sortedActions});
    }
    return sortedActions;
}

/** Returns display-visible stored actions without sorting or adding synthetic workflow actions. */
function getVisibleReportActionsForDisplay(
    reportActions: NonNullable<OnyxEntry<ReportActions>> | ReportAction[],
    canUserPerformWriteAction?: boolean,
    visibleReportActionsData?: VisibleReportActions,
    reportID?: string,
    currentUserAccountID?: number,
): ReportAction[] {
    const visibleReportActions: ReportAction[] = [];

    for (const [collectionKey, reportAction] of Object.entries(reportActions)) {
        if (isReportActionDeprecated(reportAction, collectionKey)) {
            continue;
        }

        const actionReportID = reportAction?.reportID ?? reportID;
        if (!actionReportID) {
            continue;
        }

        if (isReportActionVisible(reportAction, actionReportID, canUserPerformWriteAction, visibleReportActionsData, currentUserAccountID)) {
            visibleReportActions.push(reportAction);
        }
    }

    return visibleReportActions;
}

/**
 * When we delete certain reports, we want to check whether there are any visible actions left to display.
 * If there are no visible actions left (including system messages), we can hide the report from view entirely
 */
function doesReportHaveVisibleActions(reportID: string, reportActionsParam: OnyxEntry<ReportActions>, canUserPerformWriteAction?: boolean): boolean {
    const visibleReportActions = Object.values(reportActionsParam ?? {}).filter((action) => isReportActionVisibleAsLastAction(action, canUserPerformWriteAction, undefined, reportID));

    // Exclude the task system message and the created message
    const visibleReportActionsWithoutTaskSystemMessage = visibleReportActions.filter((action) => !isTaskAction(action) && !isCreatedAction(action));
    return visibleReportActionsWithoutTaskSystemMessage.length > 0;
}

export {doesReportHaveVisibleActions, getLastVisibleActionIncludingTransactionThread, getSortedReportActionsForDisplay, getVisibleReportActionsForDisplay};
