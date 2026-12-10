import {buildAccountIDToNameMap, getMentionedAccountIDs} from '@hooks/useAccountIDToNameMap';

import Parser from '@libs/Parser';
import type {ConciergeDraftEvent} from '@libs/Pusher/types';
import {buildMentionedRoomPlaceholderMap} from '@libs/ReportIDToNameMapUtils';

import CONST from '@src/CONST';
import type {PersonalDetailsList, ReportAction} from '@src/types/onyx';

type ConciergeDraft = {
    /** Current server-rendered HTML snapshot held by the Pusher pacer so remounts can resume revealing banked text. */
    pusherTargetFinalRenderedHTML?: string;
    /** Whether that HTML snapshot is a streamed draft update rather than the finished reply. */
    isPusherTargetDraftUpdate?: boolean;
    /** Server event sequence for the current Pusher target snapshot. */
    pusherTargetSequence?: number;
    /** Terminal lifecycle event used to reject stale chunks after a content-free completion. */
    pusherTerminalEvent?: ConciergeDraftEvent;
    reportAction: ReportAction;
    sequence: number;
    status: ConciergeDraftEvent['status'];
    streamSessionID: string;
    terminalReason?: string;
};

type BuildConciergeDraftReportActionParams = {
    actorAccountID?: number;
    personalDetailsList?: PersonalDetailsList;
    created: string;
    finalRenderedHTML?: string;
    reportActionID: string;
    reportID: string;
};

const CONCIERGE_DRAFT_STATUS = {
    STARTED: 'started',
    UPDATED: 'updated',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CLEARED: 'cleared',
} as const satisfies Record<string, ConciergeDraftEvent['status']>;

function buildConciergeDraftReportAction({
    actorAccountID,
    personalDetailsList,
    created,
    finalRenderedHTML: html,
    reportActionID,
    reportID,
}: BuildConciergeDraftReportActionParams): ReportAction | null {
    if (!html) {
        return null;
    }

    const accountIDToName = personalDetailsList ? buildAccountIDToNameMap(personalDetailsList, getMentionedAccountIDs(html)) : undefined;

    // Default to Concierge so existing call sites that don't pass an actor stay byte-identical.
    const resolvedActorAccountID = actorAccountID ?? CONST.ACCOUNT_ID.CONCIERGE;

    // The draft renders from its HTML, and its text is never shown, so mentioned rooms get a placeholder name
    // instead of making the draft subscribe to every report.
    const text = Parser.htmlToText(html, {accountIDToName, reportIDToName: buildMentionedRoomPlaceholderMap(html)});

    return {
        reportActionID,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: resolvedActorAccountID,
        person: [{style: 'strong', text: CONST.CONCIERGE_DISPLAY_NAME, type: 'TEXT'}],
        created,
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html, text}],
        originalMessage: {html, whisperedTo: []},
        shouldShow: true,
    } as ReportAction;
}

// Module-level cache so a chat re-mount (ReportScreen unmount/remount on chat
// switch) preserves the in-progress draft. Without this the gate's local state
// resets to null on every revisit and the synthetic bubble disappears for the
// remount + Onyx-hydration window. Keyed by reportID; entries are evicted by
// `setCachedDraft(reportID, null)` when the reducer returns null
// (completed/failed/cleared).
const draftCache = new Map<string, ConciergeDraft>();

function getCachedDraft(reportID: string): ConciergeDraft | null {
    return draftCache.get(reportID) ?? null;
}

function setCachedDraft(reportID: string, draft: ConciergeDraft | null): void {
    if (draft) {
        draftCache.set(reportID, draft);
    } else {
        draftCache.delete(reportID);
    }
}

function applyConciergeDraftEvent(currentDraft: ConciergeDraft | null, event: ConciergeDraftEvent, reportID: string, personalDetailsList?: PersonalDetailsList): ConciergeDraft | null {
    if (event.reportID !== reportID) {
        return currentDraft;
    }

    const isSameStreamSession = currentDraft?.streamSessionID === event.streamSessionID;

    if (isSameStreamSession && event.sequence <= currentDraft.sequence) {
        return currentDraft;
    }

    if (!isSameStreamSession && currentDraft && event.status !== CONCIERGE_DRAFT_STATUS.STARTED && event.status !== CONCIERGE_DRAFT_STATUS.UPDATED) {
        return currentDraft;
    }

    if (event.status === CONCIERGE_DRAFT_STATUS.FAILED || event.status === CONCIERGE_DRAFT_STATUS.CLEARED) {
        return isSameStreamSession ? null : currentDraft;
    }

    const nextReportAction =
        buildConciergeDraftReportAction({
            actorAccountID: event.actorAccountID,
            personalDetailsList,
            created: event.created,
            finalRenderedHTML: event.finalRenderedHTML,
            reportActionID: event.reportActionID,
            reportID: event.reportID,
        }) ?? currentDraft?.reportAction;

    if (!nextReportAction) {
        return currentDraft;
    }

    return {
        reportAction: nextReportAction,
        sequence: event.sequence,
        status: event.status,
        streamSessionID: event.streamSessionID,
        terminalReason: event.terminalReason,
    };
}

export {applyConciergeDraftEvent, CONCIERGE_DRAFT_STATUS, getCachedDraft, setCachedDraft};
export type {ConciergeDraft};
