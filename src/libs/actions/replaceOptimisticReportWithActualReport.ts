import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getMovedReportID, getPreexistingReportIDsFromUpdates, isUpdateOfReports, registerMovedReportID, replaceReportIDsInUpdate} from '@libs/PreexistingReportIDMapping';
import {isCreatedAction, isMoneyRequestAction, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {isMoneyRequest, isMoneyRequestReport, isOneTransactionReport, isSelfDM} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction, ReportActions} from '@src/types/onyx';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';

import {registerPreexistingReportsMove} from './QueuedOnyxUpdates';
import {openReport, saveReportDraftComment} from './Report';

/**
 * replaceOptimisticReportWithActualReport
 *
 * This module handles a specific edge case in the Expensify app's offline-first architecture.
 *
 * THE PROBLEM:
 * When a user creates a new DM or group chat, we optimistically create a report with a temporary
 * reportID so they can start using it immediately (offline-first UX). However, when the API request
 * completes, the server might respond that a report already exists for that set of participants
 * (e.g., if the user previously had a DM with that person). In this case, the API returns a
 * `preexistingReportID` indicating which report should be used instead of the optimistic one.
 *
 * THE SOLUTION:
 * This module listens to the REPORT collection in Onyx. When a report comes in with a
 * `preexistingReportID` field set, it means we need to:
 * 1. Delete the optimistically created report (the one with the temporary ID)
 * 2. Redirect the user to the preexisting report (if they're currently viewing the optimistic one)
 * 3. Transfer any draft comment from the optimistic report to the preexisting report
 * 4. Clean up associated data like parent report actions for money request reports
 *
 * The report actions move earlier, together with the updates that carry the `preexistingReportID`, see moveToPreexistingReports.
 */

let allReportDraftComments: Record<string, string | undefined> = {};
// Draft comments are cached only for transferring to the preexisting report; no UI subscribes, so connectWithoutView() is used.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT,
    callback: (value) => (allReportDraftComments = value ?? {}),
});

let allReports: OnyxCollection<Report>;

// Onyx.connectWithoutView is used here only because this value is consumed inside another Onyx.connectWithoutView callback.
// Do not use sessionAccountID for other purposes.
let sessionAccountID: number | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        sessionAccountID = value?.accountID;
    },
});

let allReportActions: OnyxCollection<ReportActions> = {};
// Report actions are cached only to resolve parent actions for IOU cleanup; no UI subscribes, so connectWithoutView() is used.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    callback: (value) => {
        allReportActions = value ?? {};
    },
});

/**
 * Fetches the one-transaction parent report the user is already viewing, after its optimistic child report was replaced.
 * Data refresh only: introSelected is undefined, so no guided setup data is built.
 * The guided setup inputs are passed explicitly so the compiler flags this call once these params become required.
 * Refactor issues: https://github.com/Expensify/App/issues/66424 and https://github.com/Expensify/App/issues/108342
 */
function refetchParentOneTransactionReport(parentReportID: string, hasReportActions: boolean, currentUserAccountID: number) {
    openReport({
        reportID: parentReportID,
        introSelected: undefined,
        conciergeChat: undefined,
        hasCompletedGuidedSetupFlow: undefined,
        // The parent report already exists, so no optimistic report is created and the personal details are never read.
        personalDetails: undefined,
        hasReportActions,
        currentUserAccountID,
    });
}

/**
 * The main pane and Help can both show the optimistic report. Only the focused composer can have text newer than the saved draft,
 * so the saved draft is copied first and the focused composer overwrites it. The callback runs once, after the last composer finishes.
 * Without a composer, for example when the user is blocked from chat, nothing would answer the event, so the saved draft is copied here.
 */
function emitSwitchToPreexistingReport(reportID: string, preexistingReportID: string, reportToCopyDraftTo: string, draftReportComment: string | undefined, callback: () => void) {
    const eventName = `switchToPreExistingReport_${reportID}`;
    let pendingComposerCount = DeviceEventEmitter.listenerCount(eventName);
    if (pendingComposerCount === 0) {
        if (!draftReportComment) {
            callback();
            return;
        }
        saveReportDraftComment(reportToCopyDraftTo, draftReportComment, callback);
        return;
    }
    const isSharedWithOtherComposer = pendingComposerCount > 1;
    if (isSharedWithOtherComposer) {
        saveReportDraftComment(reportToCopyDraftTo, allReportDraftComments[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`] ?? null);
    }
    DeviceEventEmitter.emit(eventName, {
        preexistingReportID,
        reportToCopyDraftTo,
        isSharedWithOtherComposer,
        callback: () => {
            pendingComposerCount -= 1;
            if (pendingComposerCount !== 0) {
                return;
            }
            callback();
        },
    });
}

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
 */
function moveToPreexistingReports(updates: AnyOnyxUpdate[]): AnyOnyxUpdate[] {
    const preexistingReportIDs = getPreexistingReportIDsFromUpdates(updates);
    if (preexistingReportIDs.size === 0) {
        return updates;
    }

    const reportIDsToMove = new Map<string, string>();
    const movedActions: AnyOnyxUpdate[] = [];
    for (const [reportID, preexistingReportID] of preexistingReportIDs) {
        registerMovedReportID(reportID, preexistingReportID);
        if (isOptimisticExpenseReportWithPreview(allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`])) {
            continue;
        }
        reportIDsToMove.set(reportID, preexistingReportID);
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        movedActions.push({onyxMethod: Onyx.METHOD.MERGE, key, value: allReportActions?.[key] ?? {}});
    }

    return [...movedActions, ...updates].flatMap((update) => {
        const value: unknown = update.value;
        // A rejected creation must not remove the report before it is replaced, but one the user deleted is never replaced
        if (isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT, reportIDsToMove)) {
            const isDeleted = !allReports?.[String(update.key)]?.reportID;
            return value || isDeleted ? update : [];
        }
        // The messages of the preexisting report may not be loaded yet
        if (isUpdateOfReports(update, ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE, reportIDsToMove)) {
            return update;
        }
        if (!value || typeof value !== 'object' || !isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_ACTIONS, reportIDsToMove)) {
            return replaceReportIDsInUpdate(update, reportIDsToMove);
        }
        const storedActions = allReportActions?.[String(update.key)];
        const actionsToMove = Object.entries(value).filter(([reportActionID, updatedAction]: [string, OnyxEntry<ReportAction>]) => {
            const action = storedActions?.[reportActionID] ?? updatedAction;
            // Merging a partial update of an action that is no longer stored would add an entry without a name
            return !!action?.actionName && !hasPreexistingVersion(action, preexistingReportIDs);
        });
        // Saving an empty list would make the messages of the preexisting report look loaded
        return actionsToMove.length > 0 ? replaceReportIDsInUpdate({...update, value: Object.fromEntries(actionsToMove)}, reportIDsToMove) : [];
    });
}

/** Points the reports created under the optimistic report, such as the threads of its expenses, to the preexisting report. */
function moveChildReports(reportID: string) {
    for (const childReport of Object.values(allReports ?? {})) {
        // A child that is being replaced too is merged into its own preexisting report
        if (!childReport || childReport.preexistingReportID || (childReport.parentReportID !== reportID && childReport.chatReportID !== reportID)) {
            continue;
        }
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`, {
            parentReportID: getMovedReportID(childReport.parentReportID),
            chatReportID: getMovedReportID(childReport.chatReportID),
        });
    }
}

function replaceOptimisticReportWithActualReport(report: Report, draftReportComment: string | undefined, currentUserAccountID: number) {
    const {reportID, preexistingReportID, parentReportActionID} = report;
    const parentReportID = getMovedReportID(report.parentReportID);

    if (!reportID || !preexistingReportID) {
        return;
    }

    // Requests already sent with the preexisting ID are answered with that same ID, so there is nothing left to replace
    if (reportID === preexistingReportID) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {preexistingReportID: null});
        return;
    }

    // Handle cleanup of stale optimistic IOU report and its report preview separately
    if (isMoneyRequestReport(report) && parentReportID && parentReportActionID) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
            [parentReportActionID]: null,
        });
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, null);
        return;
    }

    // If an optimistic IOU action was created before we knew a preexisting IOU action for the thread existed,
    // remove it to avoid duplicate IOU report actions
    if (isMoneyRequest(report) && parentReportID && parentReportActionID) {
        const parentReportAction = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`]?.[parentReportActionID];
        if (parentReportAction?.isOptimisticAction) {
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                [parentReportActionID]: null,
            });
        }
    }

    TransitionTracker.runAfterTransitions({
        callback: () => {
            // It is possible that we optimistically created a DM/group-DM for a set of users for which a report already exists.
            // Or we optimistically created a transaction thread chat report for an IOU report action that already has an associated child chat report.
            // Or we optimistically created a thread report under a comment that already has an associated child chat report.
            // In this case, the API will let us know by returning a preexistingReportID.
            // We should clear out the optimistically created report and re-route the user to the preexisting report.
            const parentReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`];
            let callback = () => {
                // Read at call time, since this callback can run after the draft is saved
                const existingReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`];
                // Keep the existing report's server fields (e.g. type) and its own errors, so an optimistic "Report not found" error never lands on it
                const mergedReport = {
                    ...existingReport,
                    ...report,
                    reportID: preexistingReportID,
                    preexistingReportID: null,
                    parentReportID: parentReportID ?? existingReport?.parentReportID,
                    chatReportID: getMovedReportID(report.chatReportID) ?? existingReport?.chatReportID,
                    iouReportID: getMovedReportID(report.iouReportID) ?? existingReport?.iouReportID,
                    errors: existingReport?.errors,
                    errorFields: existingReport?.errorFields,
                    pendingFields: existingReport?.pendingFields,
                };
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, null);
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, null);
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`, null);
                // Only the browser tab that moved the messages continues, because another tab could save its older copies of the child reports
                if (getMovedReportID(reportID) === preexistingReportID) {
                    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, null);
                    moveChildReports(reportID);
                }

                if (!parentReportActionID) {
                    // DMs and group-DMs don't have parent actions, so we only need to merge report data and preserve existing participants
                    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, {
                        ...mergedReport,
                        // Replacing the existing report's participants to avoid duplicates
                        participants: existingReport?.participants ?? report.participants,
                    });

                    // Otherwise SELF_DM_REPORT_ID keeps pointing to the deleted optimistic self DM, so later writes create another one.
                    if (isSelfDM(report)) {
                        Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, preexistingReportID);
                    }
                } else {
                    // Thread reports have parent actions that need their childReportID updated to point to the preexisting thread
                    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, mergedReport);
                    // Non-optimistic parent actions already exist, so we update their childReportID;
                    // optimistic actions were already cleaned up above
                    const parentReportAction = parentReportID ? allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`]?.[parentReportActionID] : null;
                    if (parentReportAction && !parentReportAction.isOptimisticAction) {
                        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                            [parentReportActionID]: {childReportID: preexistingReportID},
                        });
                    }
                }
            };

            const isParentOneTransactionReport = isOneTransactionReport(parentReport);

            // One-transaction reports display the expense via the parent IOU report screen, not the thread, so the draft belongs there
            const reportToCopyDraftTo = !!parentReportID && isParentOneTransactionReport ? parentReportID : preexistingReportID;

            if (!navigationRef.isReady()) {
                callback();
                return;
            }

            // Use Navigation.getActiveRoute() instead of navigationRef.getCurrentRoute()?.path because
            // getCurrentRoute().path can be undefined during first navigation.
            // We still need getCurrentRoute() for params and screen name as getActiveRoute() only returns the path string.
            const activeRoute = Navigation.getActiveRoute();
            const currentRouteInfo = navigationRef.getCurrentRoute();
            const currentRouteParams = currentRouteInfo?.params;
            const backTo =
                !!currentRouteParams && typeof currentRouteParams === 'object' && 'backTo' in currentRouteParams && typeof currentRouteParams.backTo === 'string'
                    ? currentRouteParams.backTo
                    : undefined;
            const screenName = currentRouteInfo?.name;

            // Besides the central-pane report route (/r/:reportID), the optimistic report can also be focused
            // in the RHP transaction-thread carousel (search/view/:reportID) used by the "Review X expenses"
            // flow. Matched via route name + reportID param (not a path substring) since the carousel's nested
            // backTo can contain other report IDs. Without this, the report is cleared out from under the user
            // and ReportNavigateAwayHandler treats it as removed, dismissing the RHP and navigating to the parent.
            const isOptimisticReportFocusedInSearchRHP =
                screenName === SCREENS.RIGHT_MODAL.SEARCH_REPORT &&
                !!currentRouteInfo?.params &&
                typeof currentRouteInfo.params === 'object' &&
                'reportID' in currentRouteInfo.params &&
                currentRouteInfo.params.reportID === reportID;
            const isOptimisticReportFocused = activeRoute.includes(`/r/${reportID}`) || isOptimisticReportFocusedInSearchRHP;

            // Fix specific case: https://github.com/Expensify/App/pull/77657#issuecomment-3678696730.
            // When user is editing a money request report (/e/:reportID route) and has
            // an optimistic report in the background that should be replaced with preexisting report
            const isOptimisticReportInBackground = screenName === SCREENS.RIGHT_MODAL.EXPENSE_REPORT && backTo && backTo.includes(`/r/${reportID}`);

            // Only re-route them if they are still looking at the optimistically created report
            if (isOptimisticReportFocused || isOptimisticReportInBackground) {
                const currCallback = callback;
                callback = () => {
                    if (isOptimisticReportFocused) {
                        if (!parentReportActionID || !isParentOneTransactionReport) {
                            // We are either in a DM/group-DM that do not have a parent report,
                            // a thread under any comment,
                            // or transaction thread report under an IOU report action that its parent IOU report is not a one expense report,
                            // we need to navigate to the preexisting report chat
                            // because we will clear the optimistically created report in the currCallback
                            Navigation.setParams({reportID: preexistingReportID.toString()});
                        } else {
                            // We are in a transaction thread report under an IOU report action where the parent IOU report is a one transaction report
                            // We need to navigate to the one expense report screen instead of the preexisting report chat
                            // because we will clear the optimistically created transaction thread report in the currCallback
                            // and the one transaction should be accessed via the one expense report screen and not the preexisting report chat
                            Navigation.setParams({reportID: parentReportID});
                        }
                    } else if (isOptimisticReportInBackground) {
                        // Navigate to the correct backTo route with the preexisting report ID
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- backTo is a route path from the URL with the report ID swapped, and nothing checks a string against Route at runtime
                        Navigation.navigate(backTo.replace(`/r/${reportID}`, `/r/${preexistingReportID}`) as Route);
                    }
                    currCallback();
                };

                // The report screen will listen to this event and transfer the draft comment to the existing report
                // This will allow the newest draft comment to be transferred to the existing report
                emitSwitchToPreexistingReport(reportID, preexistingReportID, reportToCopyDraftTo, draftReportComment, callback);

                return;
            }

            if (
                parentReportID &&
                isParentOneTransactionReport &&
                (activeRoute.includes(ROUTES.REPORT_WITH_ID.getRoute(parentReportID)) || activeRoute.includes(ROUTES.SEARCH_REPORT.getRoute({reportID: parentReportID})))
            ) {
                const hasReportActions = !!allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`];
                if (draftReportComment) {
                    // Draft must be saved first because the callback will clear the optimistic report and its associated draft
                    saveReportDraftComment(parentReportID, draftReportComment, () => {
                        callback();

                        // We are already on the parent one expense report, so just call the API to fetch report data
                        refetchParentOneTransactionReport(parentReportID, hasReportActions, currentUserAccountID);
                    });
                } else {
                    callback();

                    // We are already on the parent one expense report, so just call the API to fetch report data
                    refetchParentOneTransactionReport(parentReportID, hasReportActions, currentUserAccountID);
                }
                return;
            }

            // Help can still show the report with its composer, so that composer saves its live text first
            emitSwitchToPreexistingReport(reportID, preexistingReportID, reportToCopyDraftTo, draftReportComment, callback);
        },
    });
}

registerPreexistingReportsMove(moveToPreexistingReports);

// Reports are observed only to detect preexistingReportID and run replacement; no UI subscribes, so connectWithoutView() is used.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value: OnyxCollection<Report>) => {
        allReports = value;

        if (!value) {
            return;
        }

        for (const report of Object.values(value)) {
            if (!report) {
                continue;
            }

            replaceOptimisticReportWithActualReport(
                report,
                allReportDraftComments?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${report.reportID}`],
                sessionAccountID ?? CONST.DEFAULT_NUMBER_ID,
            );
        }
    },
});

export {replaceOptimisticReportWithActualReport};

export default {};
