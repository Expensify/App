import type {ReportHierarchyInfo} from '@libs/actions/ClearReportActionErrors';
import {getOriginalMessage, isClosedAction} from '@libs/ReportActionsUtils';
import {
    canShowReportRecipientLocalTime,
    getPolicyExpenseChat,
    getPolicyIDsWithEmptyReportsForAccount,
    isArchivedReport,
    isChatRoom,
    isClosedReport,
    isExpenseReport,
    isOpenExpenseReport,
    isPolicyExpenseChat,
    isThread,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Report, ReportActions, ReportNameValuePairs, Transaction} from '@src/types/onyx';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion, ValueOf} from 'type-fest';

import {shallowEqual} from 'fast-equals';

import {getLastClosedReportAction} from './ReportAction';

type OpenExpenseReportIDMap = Record<string, true>;

function getArchiveReason(reportActions: OnyxEntry<ReportActions>): ValueOf<typeof CONST.REPORT.ARCHIVE_REASON> | undefined {
    const lastClosedReportAction = getLastClosedReportAction(reportActions);

    if (!lastClosedReportAction) {
        return undefined;
    }

    return isClosedAction(lastClosedReportAction) ? getOriginalMessage(lastClosedReportAction)?.reason : CONST.REPORT.ARCHIVE_REASON.DEFAULT;
}

function getReportChatType(report: OnyxEntry<Report>) {
    return report?.chatType;
}

function getReportType(report: OnyxEntry<Report>) {
    return report?.type;
}

function getReportPolicyID(report: OnyxEntry<Report>) {
    return report?.policyID;
}

function getReportOwnerAccountID(report: OnyxEntry<Report>) {
    return report?.ownerAccountID;
}

function getReportParentReportID(report: OnyxEntry<Report>) {
    return report?.parentReportID;
}

function getReportHasParentAccess(report: OnyxEntry<Report>) {
    return report?.hasParentAccess;
}

/** Which report-type avatar wrapper the `ReportAvatar` dispatcher should render for this report. */
function reportAvatarKindSelector(report: OnyxEntry<Report>): ValueOf<typeof CONST.REPORT_AVATAR_KIND> | undefined {
    if (!report) {
        return undefined;
    }

    switch (report.type) {
        case CONST.REPORT.TYPE.EXPENSE:
            return CONST.REPORT_AVATAR_KIND.EXPENSE;
        case CONST.REPORT.TYPE.IOU:
            return CONST.REPORT_AVATAR_KIND.IOU;
        case CONST.REPORT.TYPE.TASK:
            return CONST.REPORT_AVATAR_KIND.TASK;
        case CONST.REPORT.TYPE.INVOICE:
            return CONST.REPORT_AVATAR_KIND.INVOICE;
        case CONST.REPORT.TYPE.CHAT:
            if (isThread(report)) {
                return CONST.REPORT_AVATAR_KIND.CHAT_THREAD;
            }
            // Only a trip room missing its parent fields gets here. Legacy `isTripRoom` requires type=chat, so one without a type stays DEFAULT.
            if (report.chatType === CONST.REPORT.CHAT_TYPE.TRIP_ROOM) {
                return CONST.REPORT_AVATAR_KIND.TRIP_ROOM;
            }
            break;
        case undefined:
            // Legacy `getIcons` classifies chats purely off chatType, so a chat row whose `type` hasn't populated
            // yet still routes by its chatType. Without either field there is nothing to route on.
            break;
        default:
            return CONST.REPORT_AVATAR_KIND.DEFAULT;
    }

    switch (report.chatType) {
        case CONST.REPORT.CHAT_TYPE.GROUP:
            return CONST.REPORT_AVATAR_KIND.GROUP_CHAT;
        case CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT:
            return CONST.REPORT_AVATAR_KIND.POLICY_EXPENSE_CHAT;
        case CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE:
        case CONST.REPORT.CHAT_TYPE.POLICY_ADMINS:
        case CONST.REPORT.CHAT_TYPE.POLICY_ROOM:
        case CONST.REPORT.CHAT_TYPE.DOMAIN_ALL:
        case CONST.REPORT.CHAT_TYPE.INVOICE:
            return CONST.REPORT_AVATAR_KIND.ROOM;
        default:
            // DM, self-DM, system, a trip room without a type and anything unclassified
            return CONST.REPORT_AVATAR_KIND.DEFAULT;
    }
}

/** The report fields `GroupChatAvatar` renders from: the custom avatar plus what `getGroupChatName` needs for the tooltip name */
type GroupChatAvatarReport = Pick<Report, 'reportID' | 'avatarUrl' | 'reportName' | 'participants'>;

function groupChatAvatarReportSelector(report: OnyxEntry<Report>): GroupChatAvatarReport | undefined {
    if (!report) {
        return undefined;
    }
    return {reportID: report.reportID, avatarUrl: report.avatarUrl, reportName: report.reportName, participants: report.participants};
}

/** The report fields the report-type avatar wrappers render from: the owner, the parent-action link, the chat type and the workspace-icon fallbacks. */
type ReportAvatarFields = Pick<
    Report,
    'ownerAccountID' | 'chatType' | 'policyID' | 'policyAvatar' | 'policyName' | 'oldPolicyName' | 'chatReportID' | 'parentReportID' | 'parentReportActionID'
>;

function reportAvatarFieldsSelector(report: OnyxEntry<Report>): ReportAvatarFields | undefined {
    if (!report) {
        return undefined;
    }
    return {
        ownerAccountID: report.ownerAccountID,
        chatType: report.chatType,
        policyID: report.policyID,
        policyAvatar: report.policyAvatar,
        policyName: report.policyName,
        oldPolicyName: report.oldPolicyName,
        chatReportID: report.chatReportID,
        parentReportID: report.parentReportID,
        parentReportActionID: report.parentReportActionID,
    };
}

/** The fields a room's avatar resolves from. The parent links are left out on purpose: a room's workspace icon comes from the room alone. */
type RoomAvatarFields = Pick<Report, 'chatType' | 'policyID' | 'policyName' | 'oldPolicyName' | 'policyAvatar' | 'reportName' | 'avatarUrl' | 'invoiceReceiver'>;

function roomAvatarFieldsSelector(report: OnyxEntry<Report>): RoomAvatarFields | undefined {
    if (!report) {
        return undefined;
    }
    return {
        chatType: report.chatType,
        policyID: report.policyID,
        policyName: report.policyName,
        oldPolicyName: report.oldPolicyName,
        policyAvatar: report.policyAvatar,
        reportName: report.reportName,
        avatarUrl: report.avatarUrl,
        invoiceReceiver: report.invoiceReceiver,
    };
}

/** Policy fallbacks a child report's workspace icon reads off its parent chat. */
function reportPolicyFieldsSelector(report: OnyxEntry<Report>): Pick<Report, 'policyID' | 'policyName' | 'oldPolicyName' | 'policyAvatar'> | undefined {
    if (!report) {
        return undefined;
    }
    return {policyID: report.policyID, policyName: report.policyName, oldPolicyName: report.oldPolicyName, policyAvatar: report.policyAvatar};
}

function reportTypeAndParentIDsSelector(report: OnyxEntry<Report>): Pick<Report, 'type' | 'chatReportID' | 'parentReportID' | 'transactionCount'> | undefined {
    if (!report) {
        return undefined;
    }
    return {type: report.type, chatReportID: report.chatReportID, parentReportID: report.parentReportID, transactionCount: report.transactionCount};
}

function reportPolicyAndChatReportIDsSelector(report: OnyxEntry<Report>): Pick<Report, 'policyID' | 'chatReportID'> | undefined {
    if (!report) {
        return undefined;
    }
    return {policyID: report.policyID, chatReportID: report.chatReportID};
}

function reportLastVisibleActionCreatedSelector(report: OnyxEntry<Report>): Pick<Report, 'lastVisibleActionCreated'> | undefined {
    if (!report) {
        return undefined;
    }
    return {lastVisibleActionCreated: report.lastVisibleActionCreated};
}

const policyIDsWithEmptyReportsSelector =
    (accountID: number | undefined, transactionsByReportID: Record<string, Transaction[]>, hasDismissedEmptyReportsConfirmation: boolean) => (reports: OnyxCollection<Report>) => {
        if (hasDismissedEmptyReportsConfirmation || !accountID) {
            return {};
        }
        return getPolicyIDsWithEmptyReportsForAccount(reports, accountID, transactionsByReportID);
    };

const policyChatRoomsSelector =
    (policyID: string | undefined, reportNameValuePairs: OnyxCollection<ReportNameValuePairs>) =>
    (reports: OnyxCollection<Report>): Report[] => {
        if (!policyID || !reports) {
            return [];
        }

        const list: Report[] = [];
        for (const report of Object.values(reports)) {
            if (!report || report.policyID !== policyID) {
                continue;
            }
            if (isThread(report)) {
                continue;
            }
            if (!isChatRoom(report) && !isPolicyExpenseChat(report)) {
                continue;
            }
            if (isClosedReport(report)) {
                continue;
            }
            if (isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`])) {
                continue;
            }
            list.push(report);
        }
        return list;
    };

const NO_OUTSTANDING_REPORTS: OutstandingReportsByPolicyID = {};

// Keyed by the report collection, so every mounted consumer shares one pass over the reports per write
const outstandingReportsByReportCollection = new WeakMap<NonNullable<OnyxCollection<Report>>, OutstandingReportsByPolicyID>();
let lastOutstandingReportsByPolicyID = NO_OUTSTANDING_REPORTS;

/** Whether a report can still take expenses: an open or submitted workspace expense report that is not being deleted. */
function isOutstandingPolicyExpenseReport(report: Report): report is Report & {policyID: string} {
    return (
        isExpenseReport(report) &&
        !!report.policyID &&
        report.pendingFields?.preview !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) <= CONST.REPORT.STATE_NUM.SUBMITTED
    );
}

/**
 * Groups the outstanding expense reports by the workspace they belong to. A policy whose reports did not change
 * keeps its previous object, and so does the whole result, so consumers can compare by reference.
 */
function outstandingReportsByPolicyIDSelector(reports: OnyxCollection<Report>): OutstandingReportsByPolicyID {
    if (!reports) {
        return NO_OUTSTANDING_REPORTS;
    }
    const cachedResult = outstandingReportsByReportCollection.get(reports);
    if (cachedResult) {
        return cachedResult;
    }

    const reportsByPolicyID: Record<string, NonNullable<OnyxCollection<Report>>> = {};
    for (const [reportKey, report] of Object.entries(reports)) {
        if (!report || !isOutstandingPolicyExpenseReport(report)) {
            continue;
        }
        const reportsForPolicy = reportsByPolicyID[report.policyID] ?? {};
        reportsForPolicy[reportKey] = report;
        reportsByPolicyID[report.policyID] = reportsForPolicy;
    }

    const previousResult = lastOutstandingReportsByPolicyID;
    let isUnchanged = Object.keys(reportsByPolicyID).length === Object.keys(previousResult).length;
    const result: OutstandingReportsByPolicyID = {};
    for (const [policyID, reportsForPolicy] of Object.entries(reportsByPolicyID)) {
        const previousReportsForPolicy = previousResult[policyID];
        if (previousReportsForPolicy && shallowEqual(previousReportsForPolicy, reportsForPolicy)) {
            result[policyID] = previousReportsForPolicy;
            continue;
        }
        result[policyID] = reportsForPolicy;
        isUnchanged = false;
    }

    const stableResult = isUnchanged ? previousResult : result;
    lastOutstandingReportsByPolicyID = stableResult;
    outstandingReportsByReportCollection.set(reports, stableResult);
    return stableResult;
}

/**
 * Selects archived report NVPs for the current report and possible "Move expense" destination reports.
 * This limits updates to data used to determine whether each destination report is archived.
 */
const createMoveExpenseReportNVPSelector = (outstandingReportsByPolicyID: OnyxEntry<OutstandingReportsByPolicyID>, currentReportID: string | undefined) => {
    const moveExpenseReportIDs = new Set<string>();
    if (currentReportID) {
        moveExpenseReportIDs.add(currentReportID);
    }
    for (const outstandingReports of Object.values(outstandingReportsByPolicyID ?? {})) {
        for (const outstandingReport of Object.values(outstandingReports ?? {})) {
            if (outstandingReport?.reportID) {
                moveExpenseReportIDs.add(outstandingReport.reportID);
            }
        }
    }

    return (reportNameValuePairs: OnyxCollection<ReportNameValuePairs>): OnyxCollection<ReportNameValuePairs> => {
        const moveExpenseReportNVPs: OnyxCollection<ReportNameValuePairs> = {};

        for (const reportID of moveExpenseReportIDs) {
            const key = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}` as const;
            const reportNVP = reportNameValuePairs?.[key];
            if (!isArchivedReport(reportNVP)) {
                continue;
            }

            moveExpenseReportNVPs[key] = {private_isArchived: reportNVP?.private_isArchived};
        }

        return moveExpenseReportNVPs;
    };
};

function openExpenseReportIDsSelector(reports: OnyxCollection<Report>): OpenExpenseReportIDMap {
    if (!reports) {
        return {};
    }

    const openExpenseReportIDMap: OpenExpenseReportIDMap = {};
    for (const currentReport of Object.values(reports)) {
        if (!isOpenExpenseReport(currentReport) || !currentReport?.reportID) {
            continue;
        }

        openExpenseReportIDMap[currentReport.reportID] = true;
    }

    return openExpenseReportIDMap;
}

function canShowReportRecipientLocalTimeSelector(report: OnyxEntry<Report>, accountID: number) {
    return (personalDetailsList: OnyxEntry<PersonalDetailsList>) => canShowReportRecipientLocalTime(personalDetailsList, report, accountID);
}

type ValidReportKeys<T extends ReadonlyArray<keyof Report>> = T;

/**
 * Fields deliberately stripped from the projection. They update on routine activity
 * (incoming/outgoing messages, read receipts) and would invalidate the projection on every
 * chat heartbeat even though no item-subtree consumer reads them.
 */
type ExcludedFields = ValidReportKeys<
    [
        'lastMessageText',
        'lastVisibleActionCreated',
        'lastReadTime',
        'manuallyMarkedUnreadReportActionID',
        'lastReadSequenceNumber',
        'lastMentionedTime',
        'lastVisibleActionLastModified',
        'lastMessageHtml',
        'lastActorAccountID',
        'lastActionType',
    ]
>;

type StableReport = Omit<Report, TupleToUnion<ExcludedFields>>;

/**
 * Stable `Report` projection for components that must not re-render on chat heartbeat
 * fields (`last*` on `Report`). Intended as a bridge until rows subscribe to derived per-row facts.
 *
 * If a consumer needs excluded fields (e.g. ConfirmWhisperContent), subscribe separately to the
 * full report — do not add those fields back into this projection.
 *
 * When adding a new `Report` field: include it in the return object below; only add to
 * `ExcludedFields` if it updates on every message/read and the subtree does not read it.
 *
 * Onyx merge replaces arrays wholesale even when their content is identical (arrays are
 * non-mergeable leaf values compared by reference), so `report.permissions` can arrive with a new
 * reference on every report push. Intern the array by content so the projection keeps a stable
 * reference and downstream shallow-equality (snapshot cache, memoized subtrees) holds.
 * The cache is bounded: values are combinations of the few CONST.REPORT.PERMISSIONS members.
 */
const stablePermissionsByContent = new Map<string, Report['permissions']>();
function getStablePermissions(permissions: Report['permissions']): Report['permissions'] {
    if (!permissions) {
        return permissions;
    }
    const contentKey = permissions.join(',');
    const cached = stablePermissionsByContent.get(contentKey);
    if (cached) {
        return cached;
    }
    stablePermissionsByContent.set(contentKey, permissions);
    return permissions;
}

function getStableReportSelector(report: OnyxEntry<Report>) {
    if (!report?.reportID) {
        return undefined;
    }
    return {
        reportID: report.reportID,
        avatarUrl: report.avatarUrl,
        created: report.created,
        submitted: report.submitted,
        approved: report.approved,
        paid: report.paid,
        submitterUserID: report.submitterUserID,
        submitterPayrollID: report.submitterPayrollID,
        orderDealNumbers: report.orderDealNumbers,
        debitedAmount: report.debitedAmount,
        debitedCurrency: report.debitedCurrency,
        creditedAmount: report.creditedAmount,
        creditedCurrency: report.creditedCurrency,
        withdrawalIDs: report.withdrawalIDs,
        wiseQuote: report.wiseQuote,
        wiseQuoteRequest: report.wiseQuoteRequest,
        wiseQuoteError: report.wiseQuoteError,
        chatType: report.chatType,
        hasOutstandingChildRequest: report.hasOutstandingChildRequest,
        hasOutstandingChildTask: report.hasOutstandingChildTask,
        isOwnPolicyExpenseChat: report.isOwnPolicyExpenseChat,
        isPinned: report.isPinned,
        policyAvatar: report.policyAvatar,
        policyName: report.policyName,
        oldPolicyName: report.oldPolicyName,
        hasParentAccess: report.hasParentAccess,
        description: report.description,
        isDeletedParentAction: report.isDeletedParentAction,
        policyID: report.policyID,
        reportName: report.reportName,
        chatReportID: report.chatReportID,
        stateNum: report.stateNum,
        statusNum: report.statusNum,
        writeCapability: report.writeCapability,
        type: report.type,
        visibility: report.visibility,
        invoiceReceiver: report.invoiceReceiver,
        isHiddenForBillReceiver: report.isHiddenForBillReceiver,
        isAwaitingActionFromCurrentUser: report.isAwaitingActionFromCurrentUser,
        transactionCount: report.transactionCount,
        parentReportID: report.parentReportID,
        parentReportActionID: report.parentReportActionID,
        // Coerce placeholder `0` to `undefined`. The backend ships `managerID: 0` on chat reports
        // without a manager, and a later push removes the key entirely; treating both as
        // `undefined` keeps the projection stable through that reconciliation.
        managerID: report.managerID || undefined,
        supportTicketCalendarLink: report.supportTicketCalendarLink,
        ownerAccountID: report.ownerAccountID,
        billSenderAccountID: report.billSenderAccountID,
        participants: report.participants,
        total: report.total,
        unheldTotal: report.unheldTotal,
        unheldNonReimbursableTotal: report.unheldNonReimbursableTotal,
        reimbursableTotal: report.reimbursableTotal,
        unheldReimbursableTotal: report.unheldReimbursableTotal,
        currency: report.currency,
        errorFields: report.errorFields,
        errors: report.errors,
        isWaitingOnBankAccount: report.isWaitingOnBankAccount,
        canCancelReimbursement: report.canCancelReimbursement,
        isWaitingForCancelledReimbursement: report.isWaitingForCancelledReimbursement,
        isCancelledIOU: report.isCancelledIOU,
        hasReportBeenRetracted: report.hasReportBeenRetracted,
        hasReportBeenReopened: report.hasReportBeenReopened,
        isExportedToIntegration: report.isExportedToIntegration,
        hasExportError: report.hasExportError,
        iouReportID: report.iouReportID,
        preexistingReportID: report.preexistingReportID,
        nonReimbursableTotal: report.nonReimbursableTotal,
        privateNotes: report.privateNotes,
        fieldList: report.fieldList,
        permissions: getStablePermissions(report.permissions),
        welcomeMessage: report.welcomeMessage,
        nextStep: report.nextStep,
        pendingAction: report.pendingAction,
        pendingFields: report.pendingFields,
    } satisfies Record<keyof StableReport, unknown> & StableReport;
}

function isDraftReportSelector(draft: OnyxEntry<Report>): boolean {
    return !!draft;
}

function hasDraftCommentSelector(draftComment: OnyxEntry<string>): boolean {
    return !!draftComment;
}

/**
 * Creates a selector returning the parent links of the given report and each of its ancestors, so a consumer only
 * looks up the reports on that chain instead of iterating the whole collection.
 */
function reportParentChainSelector(reportID: string | undefined) {
    return function selectReportParentChain(reports: OnyxCollection<Report>): OnyxCollection<ReportHierarchyInfo> {
        const result: OnyxCollection<ReportHierarchyInfo> = {};
        let currentReportID = reportID;
        while (currentReportID) {
            const key = `${ONYXKEYS.COLLECTION.REPORT}${currentReportID}` as const;
            const report = reports?.[key];
            // Stop at the top of the chain, and at an already visited report in case the links form a cycle
            if (!report || result[key]) {
                break;
            }
            result[key] = {parentReportID: report.parentReportID, parentReportActionID: report.parentReportActionID};
            currentReportID = report.parentReportID;
        }
        return result;
    };
}

/**
 * Creates a selector telling whether the report sits anywhere below the Concierge chat, so replies nested in a Concierge thread count too.
 */
function isConciergeDescendantSelector(reportID: string | undefined, conciergeReportID: string | undefined) {
    return function selectIsConciergeDescendant(reports: OnyxCollection<Report>): boolean {
        if (!reportID || !conciergeReportID || reportID === conciergeReportID) {
            return false;
        }
        const visitedReportIDs = new Set<string>();
        let currentReportID: string | undefined = reportID;
        // Stop at an already visited report in case the links form a cycle
        while (currentReportID && !visitedReportIDs.has(currentReportID)) {
            visitedReportIDs.add(currentReportID);
            const parentReportID: string | undefined = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${currentReportID}`]?.parentReportID;
            if (parentReportID === conciergeReportID) {
                return true;
            }
            currentReportID = parentReportID;
        }
        return false;
    };
}

const policyExpenseChatSelector = (ownerAccountID: number | undefined, policyID: string | undefined) => (reports: OnyxCollection<Report>) =>
    getPolicyExpenseChat(ownerAccountID, policyID, reports ?? {});

/**
 * Creates a selector returning only the reports for the given IDs, so a consumer that knows the exact
 * reports it needs doesn't re-render when any other report in the account changes.
 */
const reportsByIDsSelector =
    (reportIDs: string[]) =>
    (allReports: OnyxCollection<Report>): OnyxCollection<Report> => {
        const result: OnyxCollection<Report> = {};
        for (const reportID of reportIDs) {
            const key = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
            result[key] = allReports?.[key];
        }
        return result;
    };

export {
    getArchiveReason,
    getReportChatType,
    getReportType,
    groupChatAvatarReportSelector,
    getReportOwnerAccountID,
    getReportParentReportID,
    getReportHasParentAccess,
    getReportPolicyID,
    policyIDsWithEmptyReportsSelector,
    canShowReportRecipientLocalTimeSelector,
    policyChatRoomsSelector,
    reportAvatarFieldsSelector,
    reportAvatarKindSelector,
    reportPolicyAndChatReportIDsSelector,
    reportLastVisibleActionCreatedSelector,
    reportPolicyFieldsSelector,
    reportTypeAndParentIDsSelector,
    roomAvatarFieldsSelector,
    createMoveExpenseReportNVPSelector,
    outstandingReportsByPolicyIDSelector,
    openExpenseReportIDsSelector,
    getStableReportSelector,
    isDraftReportSelector,
    hasDraftCommentSelector,
    reportParentChainSelector,
    isConciergeDescendantSelector,
    policyExpenseChatSelector,
    reportsByIDsSelector,
};

export type {ReportAvatarFields, RoomAvatarFields, StableReport};
