/**
 * The status part of the report attributes: each report's red or green dot and the action badge that replaces it, with
 * the red dots of child reports shown on their parent chat. A status is computed the first time someone reads it, so
 * only the reports on screen pay for the red dot checks.
 */
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getOriginalMessage, isDeletedAction, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {hasViolations, hasVisibleReportFieldViolations, isArchivedReport, isOpenReport, isProcessingReport, isSupportTicket, isValidReport} from '@libs/ReportUtils';
import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportActions, ReportAttentionDerivedValue, ReportStatus, ReportStatusDerivedValue, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry, OnyxStateView} from 'react-native-onyx';

import type {DependencyValues} from './createReportPartCache';

import createLazyReportMap from './createLazyReportMap';
import createReportChangeTracker from './createReportChangeTracker';
import createReportPartCache from './createReportPartCache';
import getReportIDFromKey from './getReportIDFromKey';
import isChildOfAccessiblePolicyExpenseChat from './isChildOfAccessiblePolicyExpenseChat';
import {getReportAttention} from './ReportAttentionCache';

const REPORT_STATUS_DEPENDENCIES = [
    ONYXKEYS.COLLECTION.REPORT,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    ONYXKEYS.COLLECTION.TRANSACTION,
    ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
    ONYXKEYS.COLLECTION.POLICY,
    ONYXKEYS.COLLECTION.RULE,
    // eslint-disable-next-line rulesdir/no-direct-personal-details-list -- a part's dependency list must name the key its useOnyxState readers subscribe to
    ONYXKEYS.PERSONAL_DETAILS_LIST,
    ONYXKEYS.SESSION,
] as const;

type ReportStatusInputs = DependencyValues<typeof REPORT_STATUS_DEPENDENCIES>;

const EMPTY_REPORT_STATUS: ReportStatusDerivedValue = {};

const changeTracker = createReportChangeTracker();

// Each report's own status, before the red dots of its children are added. `null` marks a report that isn't valid.
let ownStatuses = new Map<string, ReportStatus | null>();
// Each report's status with the red dots of its children, the value readers get.
let statuses = new Map<string, ReportStatus | null>();
let latestInputs: ReportStatusInputs | undefined;
let latestAttention: ReportAttentionDerivedValue = {};
// The child reports of each chat, built the first time a status needs them and then kept up to date.
let childReportIDsByChat: Map<string, Set<string>> | undefined;
let chatReportIDByChildReportID = new Map<string, string>();
// A chat can show the red dot of a child that is itself a chat, so this guards against reports that are each other's child.
const reportIDsBeingResolved = new Set<string>();
// While the compute resolves the statuses it already gave out, a throw must reach the cache so the whole write is retried.
let isResolvingChanges = false;

// A chat's actions keep the same object until they change, so each chat's index is reused across computes.
const previewActionsByChatReportActions = new WeakMap<ReportActions, Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>>();

// Keeps the first preview action for each child report, the one getReportPreviewReportAction finds.
const getPreviewActionsByChildReportID = (chatReportActions: ReportActions) => {
    const cachedPreviewActions = previewActionsByChatReportActions.get(chatReportActions);
    if (cachedPreviewActions) {
        return cachedPreviewActions;
    }
    const previewActions = new Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>();
    for (const reportAction of Object.values(chatReportActions)) {
        if (!reportAction || !isReportPreviewAction(reportAction)) {
            continue;
        }
        const linkedReportID = getOriginalMessage(reportAction)?.linkedReportID;
        if (linkedReportID && !previewActions.has(linkedReportID)) {
            previewActions.set(linkedReportID, reportAction);
        }
    }
    previewActionsByChatReportActions.set(chatReportActions, previewActions);
    return previewActions;
};

// Returns the report-preview action ID of the oldest child in `reportIDs` matching `predicate`
// (oldest by preview-action creation time), or undefined when none match.
const getOldestPreviewActionID = (
    reportIDs: Iterable<string> | undefined,
    reports: OnyxCollection<Report>,
    chatReportActions: OnyxEntry<ReportActions>,
    predicate?: (childReport: OnyxEntry<Report>) => boolean,
) => {
    if (!chatReportActions) {
        return undefined;
    }
    // A busy chat has thousands of actions, so they're indexed once instead of searched again for every child.
    const previewActionsByChildReportID = getPreviewActionsByChildReportID(chatReportActions);
    let oldestCreated: string | undefined;
    let targetReportActionID: string | undefined;
    for (const childReportID of reportIDs ?? []) {
        if (predicate && !predicate(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`])) {
            continue;
        }
        const reportPreviewAction = previewActionsByChildReportID.get(childReportID);
        if (!reportPreviewAction) {
            continue;
        }
        // Ties go to the lower reportActionID, so the pick doesn't depend on the order reports were stored in.
        const isOlder = oldestCreated === undefined || reportPreviewAction.created < oldestCreated;
        const isSameAgeWithLowerID = !!targetReportActionID && reportPreviewAction.created === oldestCreated && reportPreviewAction.reportActionID < targetReportActionID;
        if (isOlder || isSameAgeWithLowerID) {
            oldestCreated = reportPreviewAction.created;
            targetReportActionID = reportPreviewAction.reportActionID;
        }
    }
    return targetReportActionID;
};

const getParentChatReportID = (report: OnyxEntry<Report>) => (report?.reportID && report.chatReportID && report.reportID !== report.chatReportID ? report.chatReportID : undefined);

// The child's own brickRoadStatus is hidden when its workspace chat is accessible, so needsParentChatErrorPropagation is read too.
const needsErrorOnParentChat = (report: OnyxEntry<Report>, status: ReportStatus | undefined) =>
    !!getParentChatReportID(report) && (!!status?.needsParentChatErrorPropagation || status?.brickRoadStatus === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

const isActionable = (childReport: OnyxEntry<Report>) => isOpenReport(childReport) || isProcessingReport(childReport);

// Open/processing and the user still needs to fix a violation on it. Violations are read directly from
// transactionViolations so this works even when owner data is absent (e.g. masked Onyx exports).
const needsViolationFix = (
    childReport: OnyxEntry<Report>,
    childReportOwnerLogin: string | undefined,
    policies: OnyxCollection<Policy>,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountID: number,
    currentUserEmail: string,
) => {
    if (!childReport || !isActionable(childReport)) {
        return false;
    }
    const childPolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${childReport.policyID}`];
    return hasViolations(childReport.reportID, transactionViolations, currentUserAccountID, currentUserEmail, true, undefined, childReport, childReportOwnerLogin, childPolicy);
};

function setParentChat(reportID: string, chatReportID: string | undefined) {
    if (!childReportIDsByChat) {
        return;
    }
    const previousChatReportID = chatReportIDByChildReportID.get(reportID);
    if (previousChatReportID === chatReportID) {
        return;
    }
    if (previousChatReportID) {
        childReportIDsByChat.get(previousChatReportID)?.delete(reportID);
    }
    if (!chatReportID) {
        chatReportIDByChildReportID.delete(reportID);
        return;
    }
    chatReportIDByChildReportID.set(reportID, chatReportID);
    const childReportIDs = childReportIDsByChat.get(chatReportID) ?? new Set<string>();
    childReportIDs.add(reportID);
    childReportIDsByChat.set(chatReportID, childReportIDs);
}

function getChildReportIDs(chatReportID: string): Set<string> | undefined {
    if (!childReportIDsByChat) {
        childReportIDsByChat = new Map();
        chatReportIDByChildReportID = new Map();
        for (const report of Object.values(latestInputs?.[0] ?? {})) {
            if (report?.reportID) {
                setParentChat(report.reportID, getParentChatReportID(report));
            }
        }
    }
    return childReportIDsByChat.get(chatReportID);
}

function computeOwnStatus(report: Report, inputs: ReportStatusInputs): ReportStatus | null {
    const [reports, reportActions, reportNameValuePairs, transactions, transactionViolations, policies, rules, personalDetails, session] = inputs;
    const attention = latestAttention[report.reportID];
    if (!attention) {
        return null;
    }
    const chatReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`];
    const reportNameValuePair = reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    const reportActionsList = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    const isReportArchived = isArchivedReport(reportNameValuePair);
    const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
    const hasFieldViolations = hasVisibleReportFieldViolations(
        report,
        policy,
        session?.accountID,
        rules,
        getLoginByAccountID(report.ownerAccountID, personalDetails),
        getLoginByAccountID(report.managerID, personalDetails),
        reportNameValuePair,
        reportActionsList ?? {},
    );
    const reasonAndReportAction = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
        report,
        policy,
        chatReport,
        reportActions: reportActionsList,
        hasViolations: attention.hasViolationsToDisplayInLHN || hasFieldViolations,
        reportErrors: attention.reportErrors,
        transactions,
        isOffline: getIsOffline(),
        currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        transactionViolations,
        isReportArchived: !!isReportArchived,
        reports,
    });

    // When the report is ready to submit, always show the green Submit badge regardless of violations, since the user
    // can submit without a fix.
    const willShowGreenSubmit = attention.requiresAttention && attention.actionBadge === CONST.REPORT.ACTION_BADGE.SUBMIT;
    const status: ReportStatus = {brickRoadStatus: undefined, needsParentChatErrorPropagation: false};
    if (!isSupportTicket(report) && reasonAndReportAction && !willShowGreenSubmit) {
        status.needsParentChatErrorPropagation = true;

        // RBR/Fix mirrors GBR's access rule: only show on the child when the user can't already see it on the parent
        // workspace chat. The parent still gets ERROR/FIX when its status is resolved, so the actionable indicator
        // surfaces on the workspace chat row.
        if (!isChildOfAccessiblePolicyExpenseChat(chatReport, policies)) {
            status.brickRoadStatus = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
            status.actionBadge = CONST.REPORT.ACTION_BADGE.FIX;
            status.actionTargetReportActionID = reasonAndReportAction.reportAction?.reportActionID;
        }
    }
    if (status.brickRoadStatus !== CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR && attention.requiresAttention) {
        status.brickRoadStatus = CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
        status.actionBadge = attention.actionBadge;
        status.actionTargetReportActionID = attention.actionTargetReportActionID;
    }
    return status;
}

function readOwnStatus(report: Report, inputs: ReportStatusInputs): ReportStatus | null {
    let ownStatus = ownStatuses.get(report.reportID);
    if (ownStatus === undefined) {
        ownStatus = computeOwnStatus(report, inputs);
        ownStatuses.set(report.reportID, ownStatus);
    }
    return ownStatus;
}

/** Adds the red dots of the chat's children that it shows, the ones whose expense still has its preview in the chat. */
function resolveStatus(report: Report, inputs: ReportStatusInputs): ReportStatus | null {
    const ownStatus = readOwnStatus(report, inputs);
    if (!ownStatus) {
        return null;
    }
    const [reports, reportActions, , , transactionViolations, policies, , personalDetails, session] = inputs;
    const childReportIDs = getChildReportIDs(report.reportID);
    const erroredChildReportIDs: string[] = [];
    for (const childReportID of childReportIDs ?? []) {
        const childReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`];
        if (!childReport) {
            continue;
        }
        // When the child IOU's parent action in the chat is deleted (e.g. another user deleted the request while an
        // optimistic pay was queued offline), the chat has no actionable surface for the error.
        const parentReportAction = childReport.parentReportActionID
            ? reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReport.parentReportID}`]?.[childReport.parentReportActionID]
            : undefined;
        if (isDeletedAction(parentReportAction)) {
            continue;
        }
        if (needsErrorOnParentChat(childReport, readStatus(childReportID) ?? undefined)) {
            erroredChildReportIDs.push(childReportID);
        }
    }
    if (erroredChildReportIDs.length === 0) {
        return ownStatus;
    }

    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const currentUserEmail = session?.email ?? '';
    const chatReportActions = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    const actionTargetReportActionID =
        getOldestPreviewActionID(erroredChildReportIDs, reports, chatReportActions, isActionable) ??
        getOldestPreviewActionID(childReportIDs, reports, chatReportActions, (childReport) =>
            needsViolationFix(childReport, getLoginByAccountID(childReport?.ownerAccountID, personalDetails), policies, transactionViolations, currentUserAccountID, currentUserEmail),
        ) ??
        getOldestPreviewActionID(erroredChildReportIDs, reports, chatReportActions) ??
        ownStatus.actionTargetReportActionID;

    return {
        ...ownStatus,
        brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
        actionBadge: CONST.REPORT.ACTION_BADGE.FIX,
        actionTargetReportActionID,
    };
}

function readStatus(reportID: string): ReportStatus | undefined {
    const cachedStatus = statuses.get(reportID);
    if (cachedStatus !== undefined) {
        return cachedStatus ?? undefined;
    }
    const inputs = latestInputs;
    const report = inputs?.[0]?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!inputs || !report || reportIDsBeingResolved.has(reportID)) {
        return undefined;
    }
    if (!isValidReport(report)) {
        statuses.set(reportID, null);
        return undefined;
    }
    reportIDsBeingResolved.add(reportID);
    try {
        const status = resolveStatus(report, inputs);
        statuses.set(reportID, status);
        return status ?? undefined;
    } catch (error) {
        if (isResolvingChanges) {
            throw error;
        }
        // A status is read during render, so a throw shows no dot until a change to this report resolves it again
        Log.alert('[ReportAttributes] status compute threw for a report, showing no status', {error, reportID});
        statuses.set(reportID, null);
        return undefined;
    } finally {
        reportIDsBeingResolved.delete(reportID);
    }
}

function createReportStatusView(): ReportStatusDerivedValue {
    return createLazyReportMap(readStatus, (reportID) => statuses.has(reportID));
}

const areStatusesEqual = (previous: ReportStatus | null | undefined, next: ReportStatus | null | undefined) =>
    previous?.brickRoadStatus === next?.brickRoadStatus &&
    previous?.actionBadge === next?.actionBadge &&
    previous?.actionTargetReportActionID === next?.actionTargetReportActionID &&
    previous?.needsParentChatErrorPropagation === next?.needsParentChatErrorPropagation;

const reportStatusCache = createReportPartCache({
    name: 'status',
    dependencies: REPORT_STATUS_DEPENDENCIES,
    emptyValue: EMPTY_REPORT_STATUS,
    readExtra: getReportAttention,
    compute: (inputs, {sourceValues, triggeredKeys, isFullCompute}, previousView, attention, previousAttention) => {
        latestInputs = inputs;
        latestAttention = attention ?? {};
        const [reports, reportActions, , transactions, , policies, , personalDetails] = inputs;
        if (isFullCompute || !previousView || !previousAttention) {
            changeTracker.seedBaselines({personalDetails, policies});
            ownStatuses = new Map();
            statuses = new Map();
            childReportIDsByChat = undefined;
            return createReportStatusView();
        }

        const changes = changeTracker.getChanges({triggeredKeys, sourceValues, reports, reportActions, transactions, policies, personalDetails});
        if (changes.shouldRecomputeAll) {
            ownStatuses = new Map();
            statuses = new Map();
            return createReportStatusView();
        }
        const changedReportIDs = new Set<string>();
        for (const reportKey of changes.reportKeys.keys()) {
            changedReportIDs.add(getReportIDFromKey(reportKey));
        }
        if (latestAttention !== previousAttention) {
            for (const reportID of Object.keys(latestAttention)) {
                if (latestAttention[reportID] !== previousAttention[reportID]) {
                    changedReportIDs.add(reportID);
                }
            }
            for (const reportID of Object.keys(previousAttention)) {
                if (!(reportID in latestAttention)) {
                    changedReportIDs.add(reportID);
                }
            }
        }

        // A report's status shows on its parent chats, so they are resolved again too, from their old and new parent.
        const reportIDsToResolve = new Set<string>();
        for (const reportID of changedReportIDs) {
            ownStatuses.delete(reportID);
            const previousChatReportID = chatReportIDByChildReportID.get(reportID);
            setParentChat(reportID, getParentChatReportID(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]));
            for (const startReportID of [reportID, previousChatReportID]) {
                let ancestorReportID = startReportID;
                while (ancestorReportID && !reportIDsToResolve.has(ancestorReportID)) {
                    reportIDsToResolve.add(ancestorReportID);
                    ancestorReportID = getParentChatReportID(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${ancestorReportID}`]);
                }
            }
        }

        const previousStatuses = new Map<string, ReportStatus | null>();
        for (const reportID of reportIDsToResolve) {
            if (statuses.has(reportID)) {
                previousStatuses.set(reportID, statuses.get(reportID) ?? null);
                statuses.delete(reportID);
            }
        }
        // Only statuses someone already read are resolved again: the rest are computed when first read.
        let hasChangedStatus = false;
        isResolvingChanges = true;
        try {
            for (const [reportID, previousStatus] of previousStatuses) {
                const nextStatus = readStatus(reportID);
                if (!areStatusesEqual(previousStatus, nextStatus)) {
                    hasChangedStatus = true;
                } else if (previousStatus) {
                    // The same status keeps its object, so a reader that compares statuses by reference doesn't re-render
                    statuses.set(reportID, previousStatus);
                }
            }
        } finally {
            isResolvingChanges = false;
        }
        // A view keeps its reference while no status it already gave out changed, so whole-map readers don't re-render
        return hasChangedStatus ? createReportStatusView() : previousView;
    },
    saveComputeState: () => changeTracker.saveBaselines(),
    resetComputeState: () => {
        changeTracker.reset();
        ownStatuses = new Map();
        statuses = new Map();
        childReportIDsByChat = undefined;
        chatReportIDByChildReportID = new Map();
        latestInputs = undefined;
        latestAttention = {};
    },
});

/** Returns every report's status, computing each the first time it is read. Keeps its reference until a status changes. */
function getReportStatuses(state: OnyxStateView): ReportStatusDerivedValue {
    return reportStatusCache.get(state);
}

/** Returns the statuses last computed, for an event handler that reads them once. */
function getLastComputedReportStatuses(): ReportStatusDerivedValue {
    return reportStatusCache.getLastComputed();
}

const resetReportStatusCache = reportStatusCache.reset;

export {getLastComputedReportStatuses, getOldestPreviewActionID, getReportStatuses, resetReportStatusCache};
