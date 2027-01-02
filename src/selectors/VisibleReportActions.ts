/** Report action visibility for the useOnyxState hooks. Each hook instance runs its own selector, so module caches share the work. */
import {canCreateRoomsOnPolicy} from '@libs/PolicyUtils/permissions';
import {
    getIOUReportIDFromReportActionPreview,
    getLatestExportOutcomeCreated,
    isActionableReportMentionWhisper,
    isActionableWhisperRequiringWritePermission,
    isActionOfType,
    isConciergeCategoryOptions,
    isPaymentRecordedByReimbursedAction,
    shouldReportActionBeVisible,
} from '@libs/ReportActionsUtils';
import {isSupportTicket} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportActions, ReportNameValuePairs, VisibleReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {shallowEqual} from 'fast-equals';

type GetReport = (reportID: string) => OnyxEntry<Report>;

type ReportVisibilitySources = {
    getReportActions: (reportID: string) => OnyxEntry<ReportActions>;
    getReport: GetReport;
    getReportNameValuePairs: (reportID: string) => OnyxEntry<ReportNameValuePairs>;
    getPolicy: (policyID: string) => OnyxEntry<Policy>;
    currentUserAccountID: number | undefined;
    currentUserEmail: string | undefined;
};

/**
 * An invoice preview is hidden from the bill receiver by the invoice's isHiddenForBillReceiver flag. The flag can change
 * without the preview changing, so the preview's visibility is checked when it is shown instead. A preview of a report
 * that isn't loaded yet may be an invoice preview, so it isn't cached either.
 */
function isPreviewOfInvoiceOrUnloadedReport(linkedReport: OnyxEntry<Report>): boolean {
    return !linkedReport || linkedReport.type === CONST.REPORT.TYPE.INVOICE;
}

/**
 * Returns true if the action's visibility depends on runtime context that can't be cached,
 * such as write permissions, policy settings, sibling actions, or the report it links to.
 */
function shouldSkipCachingAction(action: ReportAction, getReport: GetReport): boolean {
    if (isActionableReportMentionWhisper(action)) {
        return false;
    }
    const linkedReportID = getIOUReportIDFromReportActionPreview(action);
    // REIMBURSED and MARKED_REIMBURSED can be hidden by a sibling PAY action, which this per-action cache can't see.
    return (
        isActionableWhisperRequiringWritePermission(action) ||
        isConciergeCategoryOptions(action) ||
        isPaymentRecordedByReimbursedAction(action) ||
        (!!linkedReportID && isPreviewOfInvoiceOrUnloadedReport(getReport(linkedReportID)))
    );
}

/**
 * Builds a report's action-visibility map (keyed by `reportActionID`) from its full set of report
 * actions. Rebuilding the whole map rather than updating individual entries keeps deletions correct:
 * a removed action is absent from `reportActions`, so it drops out of the result.
 */
function computeReportVisibility(
    policy: OnyxEntry<Policy>,
    currentUserEmail: string | undefined,
    reportActions: ReportActions,
    currentUserAccountID: number | undefined,
    isSupportTicketReport: boolean,
    isReplacedSupportTicket: boolean,
    getReport: GetReport,
): Record<string, boolean> {
    const reportVisibility: Record<string, boolean> = {};
    const latestExportOutcomeCreated = getLatestExportOutcomeCreated(reportActions);

    for (const [actionID, action] of Object.entries(reportActions)) {
        if (!action) {
            continue;
        }
        // Skip deprecated keys (e.g. sequenceNumber-keyed duplicates) so they
        // cannot overwrite the canonical entry's visibility with false.
        if (actionID !== action.reportActionID) {
            continue;
        }
        if (shouldSkipCachingAction(action, getReport)) {
            continue;
        }
        if (isActionableReportMentionWhisper(action)) {
            // Write permission is still checked at runtime in isReportActionVisible, so pass true here to run the remaining visibility checks (deleted, resolved, targeted, room-creation permission) against the snapshot.
            reportVisibility[action.reportActionID] = shouldReportActionBeVisible(action, actionID, true, currentUserAccountID, undefined, false, undefined, policy, currentUserEmail);
            continue;
        }
        // A replacement ticket has its own active survey, so the original ticket's survey is stale.
        if (isReplacedSupportTicket && isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY)) {
            reportVisibility[action.reportActionID] = false;
            continue;
        }
        reportVisibility[action.reportActionID] = shouldReportActionBeVisible(
            action,
            actionID,
            undefined,
            currentUserAccountID,
            undefined,
            isSupportTicketReport,
            reportActions,
            undefined,
            undefined,
            latestExportOutcomeCreated,
        );
    }

    return reportVisibility;
}

type ReportVisibilityCacheEntry = {
    // The objects the entry was computed from, so a walk over every report skips the derived checks below when none of them changed
    report: OnyxEntry<Report>;
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>;
    policy: OnyxEntry<Policy>;
    currentUserEmail: string | undefined;
    currentUserAccountID: number | undefined;
    isSupportTicketReport: boolean;
    isReplacedSupportTicket: boolean;
    // The policy only changes a result through the room-creation permission, so other policy writes keep the entry
    canCreateRooms: boolean | undefined;
    // Each previewed report and whether it was skipped, since loading it or turning it into an invoice changes the result
    linkedReports: Array<[reportID: string, isSkipped: boolean]>;
    reportVisibility: Record<string, boolean>;
};

// Keyed on the frozen actions object of each report, so an entry goes away with the actions it was computed from.
const reportVisibilityCache = new WeakMap<ReportActions, ReportVisibilityCacheEntry>();

function getLinkedReports(reportActions: ReportActions, getReport: GetReport): ReportVisibilityCacheEntry['linkedReports'] {
    const linkedReports: ReportVisibilityCacheEntry['linkedReports'] = [];
    for (const action of Object.values(reportActions)) {
        const linkedReportID = getIOUReportIDFromReportActionPreview(action);
        if (linkedReportID) {
            linkedReports.push([linkedReportID, isPreviewOfInvoiceOrUnloadedReport(getReport(linkedReportID))]);
        }
    }
    return linkedReports;
}

function areLinkedReportsUnchanged(linkedReports: ReportVisibilityCacheEntry['linkedReports'], getReport: GetReport): boolean {
    return linkedReports.every(([linkedReportID, isSkipped]) => isPreviewOfInvoiceOrUnloadedReport(getReport(linkedReportID)) === isSkipped);
}

/** A recompute that gives the same visibility returns the cached object, so consumers comparing by reference don't rerender. */
function getReportVisibility(reportID: string, sources: ReportVisibilitySources): Record<string, boolean> | undefined {
    const reportActions = sources.getReportActions(reportID);
    if (!reportActions) {
        return undefined;
    }

    const {currentUserAccountID, currentUserEmail, getReport} = sources;
    const report = getReport(reportID);
    const reportNameValuePairs = sources.getReportNameValuePairs(reportID);
    const policy = report?.policyID ? sources.getPolicy(report.policyID) : undefined;

    const cachedEntry = reportVisibilityCache.get(reportActions);
    if (
        cachedEntry &&
        cachedEntry.report === report &&
        cachedEntry.reportNameValuePairs === reportNameValuePairs &&
        cachedEntry.policy === policy &&
        cachedEntry.currentUserEmail === currentUserEmail &&
        cachedEntry.currentUserAccountID === currentUserAccountID &&
        areLinkedReportsUnchanged(cachedEntry.linkedReports, getReport)
    ) {
        return cachedEntry.reportVisibility;
    }

    const canCreateRooms = policy ? canCreateRoomsOnPolicy(policy, currentUserEmail ?? '') : undefined;
    const isSupportTicketReport = isSupportTicket(report);
    const isReplacedSupportTicket = isSupportTicketReport && !!reportNameValuePairs?.reopenedAsReportID;
    if (
        cachedEntry &&
        cachedEntry.currentUserAccountID === currentUserAccountID &&
        cachedEntry.isSupportTicketReport === isSupportTicketReport &&
        cachedEntry.isReplacedSupportTicket === isReplacedSupportTicket &&
        cachedEntry.canCreateRooms === canCreateRooms &&
        areLinkedReportsUnchanged(cachedEntry.linkedReports, getReport)
    ) {
        reportVisibilityCache.set(reportActions, {...cachedEntry, report, reportNameValuePairs, policy, currentUserEmail});
        return cachedEntry.reportVisibility;
    }

    let reportVisibility = computeReportVisibility(policy, currentUserEmail, reportActions, currentUserAccountID, isSupportTicketReport, isReplacedSupportTicket, getReport);
    if (cachedEntry && shallowEqual(reportVisibility, cachedEntry.reportVisibility)) {
        reportVisibility = cachedEntry.reportVisibility;
    }
    reportVisibilityCache.set(reportActions, {
        report,
        reportNameValuePairs,
        policy,
        currentUserEmail,
        currentUserAccountID,
        isSupportTicketReport,
        isReplacedSupportTicket,
        canCreateRooms,
        linkedReports: getLinkedReports(reportActions, getReport),
        reportVisibility,
    });
    return reportVisibility;
}

type AllVisibleReportActionsCacheEntry = {
    allReports: OnyxCollection<Report>;
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
    allPolicies: OnyxCollection<Policy>;
    currentUserAccountID: number | undefined;
    currentUserEmail: string | undefined;
    data: VisibleReportActions;
};

const EMPTY_VISIBLE_REPORT_ACTIONS: VisibleReportActions = {};

const allVisibleReportActionsCache = new WeakMap<NonNullable<OnyxCollection<ReportActions>>, AllVisibleReportActionsCacheEntry>();

// Lets a walk that finds no changed report return the same map, so consumers comparing by reference keep their work.
let latestAllVisibleReportActions = EMPTY_VISIBLE_REPORT_ACTIONS;

function getAllVisibleReportActions(
    allReportActions: OnyxCollection<ReportActions>,
    allReports: OnyxCollection<Report>,
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    allPolicies: OnyxCollection<Policy>,
    currentUserAccountID: number | undefined,
    currentUserEmail: string | undefined,
): VisibleReportActions {
    if (!allReportActions) {
        latestAllVisibleReportActions = EMPTY_VISIBLE_REPORT_ACTIONS;
        return latestAllVisibleReportActions;
    }

    const cachedEntry = allVisibleReportActionsCache.get(allReportActions);
    if (
        cachedEntry &&
        cachedEntry.allReports === allReports &&
        cachedEntry.allReportNameValuePairs === allReportNameValuePairs &&
        cachedEntry.allPolicies === allPolicies &&
        cachedEntry.currentUserAccountID === currentUserAccountID &&
        cachedEntry.currentUserEmail === currentUserEmail
    ) {
        return cachedEntry.data;
    }

    const sources: ReportVisibilitySources = {
        getReportActions: (reportID) => allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`],
        getReport: (reportID) => allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`],
        getReportNameValuePairs: (reportID) => allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`],
        getPolicy: (policyID) => allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
        currentUserAccountID,
        currentUserEmail,
    };
    const previousData = latestAllVisibleReportActions;
    const data: VisibleReportActions = {};
    let reportCount = 0;
    let hasChangedReport = false;
    for (const key of Object.keys(allReportActions)) {
        const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '');
        const reportVisibility = getReportVisibility(reportID, sources);
        if (!reportVisibility) {
            continue;
        }
        data[reportID] = reportVisibility;
        reportCount++;
        if (previousData[reportID] !== reportVisibility) {
            hasChangedReport = true;
        }
    }

    // With no changed report, an equal count means no report was added or removed either
    if (!hasChangedReport && reportCount === Object.keys(previousData).length) {
        latestAllVisibleReportActions = previousData;
    } else {
        latestAllVisibleReportActions = data;
    }
    allVisibleReportActionsCache.set(allReportActions, {
        allReports,
        allReportNameValuePairs,
        allPolicies,
        currentUserAccountID,
        currentUserEmail,
        data: latestAllVisibleReportActions,
    });
    return latestAllVisibleReportActions;
}

function areVisibleReportActionsEqual(visibleReportActions: VisibleReportActions | undefined, otherVisibleReportActions: VisibleReportActions | undefined): boolean {
    if (visibleReportActions === otherVisibleReportActions) {
        return true;
    }
    return !!visibleReportActions && !!otherVisibleReportActions && shallowEqual(visibleReportActions, otherVisibleReportActions);
}

export {areVisibleReportActionsEqual, getAllVisibleReportActions, getReportVisibility};
export type {ReportVisibilitySources};
