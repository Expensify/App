/**
 * The conversations listed on the Concierge page. Each one is either a thread under the Concierge DM, or a message
 * Concierge posted in the DM that has no thread yet, which gets one when the user opens it.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ConciergeThreadsDerivedValue, Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import isInConciergeConversation from './isInConciergeConversation';
import {isDeletedAction, isWhisperAction} from './ReportActionsUtils';
import {getReportNotificationPreference, isHiddenForCurrentUser, isTaskReport, isUnread} from './ReportUtils';

type ConciergeConversationBase = {
    /** Unique across both kinds, for list keys */
    key: string;

    /** When the conversation last changed, which orders the list */
    lastActivity: string;
};

type ConciergeThreadConversation = ConciergeConversationBase & {
    reportID: string;
};

type ConciergeMessageConversation = ConciergeConversationBase & {
    /** The Concierge message without a thread */
    reportActionID: string;
};

type ConciergeConversation = ConciergeThreadConversation | ConciergeMessageConversation;

type ConciergeDMConversations = {
    /** The messages Concierge posted in its DM that nobody opened a thread on yet */
    messageConversations: ConciergeMessageConversation[];

    /** The time of the message each thread with no replies was opened on, by the thread's reportID */
    emptyThreadMessageTimes: Record<string, string>;

    /** The threads with no replies whose message was deleted, which leaves nothing to show */
    deletedThreadReportIDs: Set<string>;
};

function buildThreadConversation(reportID: string, lastActivity: string): ConciergeThreadConversation {
    return {key: `thread-${reportID}`, reportID, lastActivity};
}

/**
 * When a thread on the Concierge page last changed, or undefined if the page doesn't list the report.
 * Threads nested under a Concierge thread are listed too, because the Inbox hides them. Tasks start hidden, so they stay listed.
 */
function getConciergeThreadLastActivity(report: OnyxEntry<Report>, conciergeReportID: string | undefined, currentUserAccountID: number, reports: OnyxCollection<Report>): string | undefined {
    if (!report?.reportID || report.reportID === conciergeReportID || !isInConciergeConversation(report.reportID, conciergeReportID, reports)) {
        return undefined;
    }
    if (isHiddenForCurrentUser(getReportNotificationPreference(report, currentUserAccountID)) && !isTaskReport(report)) {
        return undefined;
    }
    return report.lastVisibleActionCreated ?? report.created ?? '';
}

function getConciergeThreadConversations(conciergeThreads: OnyxEntry<ConciergeThreadsDerivedValue>): ConciergeThreadConversation[] {
    return Object.entries(conciergeThreads?.lastActivities ?? {}).map(([reportID, lastActivity]) => buildThreadConversation(reportID, lastActivity));
}

/**
 * The messages Concierge posted in its DM that nobody opened a thread on yet, and the message times of threads with no replies.
 * Opening a message creates its thread with the current time, so a thread with no replies uses the message time.
 * That keeps it in place in the list.
 */
function getConciergeDMConversations(reportActions: OnyxEntry<ReportActions>): ConciergeDMConversations {
    const messageConversations: ConciergeMessageConversation[] = [];
    const emptyThreadMessageTimes: Record<string, string> = {};
    const deletedThreadReportIDs = new Set<string>();
    for (const reportAction of Object.values(reportActions ?? {})) {
        if (reportAction?.childReportID) {
            if (!reportAction.childVisibleActionCount) {
                emptyThreadMessageTimes[reportAction.childReportID] = reportAction.created;
                if (isDeletedAction(reportAction)) {
                    deletedThreadReportIDs.add(reportAction.childReportID);
                }
            }
            continue;
        }
        if (!isConciergeMessageWithoutThread(reportAction)) {
            continue;
        }
        messageConversations.push({
            key: `message-${reportAction.reportActionID}`,
            reportActionID: reportAction.reportActionID,
            lastActivity: reportAction.created,
        });
    }
    return {messageConversations, emptyThreadMessageTimes, deletedThreadReportIDs};
}

/** Whether a Concierge message without a thread was posted after the user last read the DM */
function isUnreadConciergeMessage(reportAction: OnyxEntry<ReportAction>, conciergeLastReadTime: string | undefined): reportAction is ReportAction {
    return isConciergeMessageWithoutThread(reportAction) && reportAction.created > (conciergeLastReadTime ?? '');
}

/** The listed thread with the most recent unread reply */
function getLatestUnreadConciergeThread(reports: OnyxCollection<Report>, conciergeThreads: OnyxEntry<ConciergeThreadsDerivedValue>): ConciergeThreadConversation | undefined {
    let latestThread: ConciergeThreadConversation | undefined;
    for (const [reportID, lastActivity] of Object.entries(conciergeThreads?.lastActivities ?? {})) {
        const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        // Hidden tasks are listed but can't be unread
        if (!report || isHiddenForCurrentUser(report) || !isUnread(report, undefined, false, undefined)) {
            continue;
        }
        if (!latestThread || lastActivity > latestThread.lastActivity) {
            latestThread = buildThreadConversation(reportID, lastActivity);
        }
    }
    return latestThread;
}

/** The most recent Concierge message without a thread that the user hasn't read */
function getLatestUnreadConciergeMessage(reportActions: OnyxEntry<ReportActions>, conciergeLastReadTime: string | undefined): ReportAction | undefined {
    let latestMessage: ReportAction | undefined;
    for (const reportAction of Object.values(reportActions ?? {})) {
        if (!isUnreadConciergeMessage(reportAction, conciergeLastReadTime)) {
            continue;
        }
        if (!latestMessage || reportAction.created > latestMessage.created) {
            latestMessage = reportAction;
        }
    }
    return latestMessage;
}

function isConciergeMessageWithoutThread(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction {
    return (
        !!reportAction &&
        reportAction.actorAccountID === CONST.ACCOUNT_ID.CONCIERGE &&
        reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT &&
        !reportAction.childReportID &&
        !isWhisperAction(reportAction) &&
        !isDeletedAction(reportAction)
    );
}

/** Orders timestamps and IDs, which aren't user-facing text, so they don't need a locale-aware comparison */
function compareDescending(first: string, second: string): number {
    if (first === second) {
        return 0;
    }
    return first < second ? 1 : -1;
}

/** Most recent activity first */
function sortConciergeConversations(conversations: ConciergeConversation[]): ConciergeConversation[] {
    return conversations.sort((first, second) => compareDescending(first.lastActivity, second.lastActivity) || compareDescending(first.key, second.key));
}

export {
    getConciergeDMConversations,
    getConciergeThreadConversations,
    getConciergeThreadLastActivity,
    getLatestUnreadConciergeMessage,
    getLatestUnreadConciergeThread,
    isConciergeMessageWithoutThread,
    isUnreadConciergeMessage,
    sortConciergeConversations,
};
export type {ConciergeConversation};
