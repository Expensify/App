import {isAnonymousUser} from '@libs/actions/Session';
import * as API from '@libs/API';
import type {MarkAllMessagesAsReadParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getDBTimeWithSkew, getIsOffline} from '@libs/NetworkState';
import {getOneTransactionThreadReportID} from '@libs/ReportActionsUtils';
import {isArchivedReport, isUnread} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions, ReportAttributesDerivedValue, Session as SessionType} from '@src/types/onyx';

import type {ReportNameValuePairsArchivedState} from '@selectors/ReportNameValuePairs';
import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';

/**
 * The newest time the user has read a report up to once it is marked read: its last read time or its newest visible
 * message, and for a single-expense report also the newest message of its transaction thread, whose comments show
 * inline. Based on the messages themselves, not the device clock, so a clock that runs ahead can't hide the "New" line
 * of a later message.
 */
function getReadUpToTime(report: Report, oneTransactionThreadReport: OnyxEntry<Report>): string {
    return [report.lastReadTime, report.lastVisibleActionCreated, oneTransactionThreadReport?.lastVisibleActionCreated].reduce<string>(
        (latest, time) => (time && time > latest ? time : latest),
        '',
    );
}

// The archived state is passed in by the caller (read via useOnyx with reportNameValuePairsArchivedSelector) rather
// than subscribed to here, so this action stays a plain function and callers only re-render when the archived flags
// actually change.
/**
 * Marks every unread report as read. Pass `reportIDs` to limit it to a subset, e.g. only the reports listed under one
 * Inbox tab; when omitted, every unread report is marked read.
 */
function markAllMessagesAsRead(
    reportNameValuePairs: OnyxCollection<ReportNameValuePairsArchivedState>,
    reportIDs: string[] | undefined,
    reportAttributesDerived: ReportAttributesDerivedValue['reports'] | undefined,
    session: OnyxEntry<SessionType>,
    allReports: OnyxCollection<Report>,
    allReportActions: OnyxCollection<ReportActions>,
) {
    if (isAnonymousUser(session)) {
        return;
    }

    const newLastReadTime = getDBTimeWithSkew();
    // Read the in-memory offline state directly since this is an imperative one-shot action (reactivity is not needed here).
    const isOffline = getIsOffline();

    type PartialReport = {
        lastReadTime: Report['lastReadTime'] | null;
    };
    const optimisticReports: Record<string, PartialReport> = {};
    const failureReports: Record<string, PartialReport> = {};
    const reportIDList: string[] = [];
    // Chats the user marked unread, whose manual "New" line anchor this mark-all clears.
    const reportKeysWithManualUnreadAnchor: Array<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`> = [];
    // Tells open chats how far they are read now, so their "New" line goes away (see useUnreadMarker).
    const readUpToTimes: Record<string, string> = {};
    const reportsToMark = reportIDs ? reportIDs.map((reportID) => allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]) : Object.values(allReports ?? {});
    for (const report of reportsToMark) {
        if (!report) {
            continue;
        }

        const chatReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`];
        const oneTransactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`], isOffline);
        const oneTransactionThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`];
        const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
        const readUpToTime = getReadUpToTime(report, oneTransactionThreadReport);
        if (!isUnread(report, oneTransactionThreadReport, isReportArchived, reportAttributesDerived?.[report.reportID]?.isEmpty)) {
            // Already read, e.g. the chat that is open right now. Nothing to write, but its "New" line can still be
            // showing, so pass the time it's read up to without adding a new client time.
            if (readUpToTime) {
                readUpToTimes[report.reportID] = readUpToTime;
            }
            // A chat auto-read after the user marked it unread still keeps that manual "New" line.
            if (report.manuallyMarkedUnreadReportActionID) {
                reportKeysWithManualUnreadAnchor.push(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
            }
            continue;
        }

        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
        optimisticReports[reportKey] = {lastReadTime: newLastReadTime};
        failureReports[reportKey] = {lastReadTime: report.lastReadTime ?? null};
        if (report.manuallyMarkedUnreadReportActionID) {
            reportKeysWithManualUnreadAnchor.push(reportKey);
        }
        reportIDList.push(report.reportID);
        if (readUpToTime) {
            readUpToTimes[report.reportID] = readUpToTime;
        }
    }

    DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, readUpToTimes);

    // A chat the user marked unread keeps its "New" line on that action until the anchor is cleared, and mark all
    // reads it. Like openReport, the anchor is not restored on failure, which would resurrect a marker the user
    // moved past.
    const clearManualUnreadAnchors: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = reportKeysWithManualUnreadAnchor.map((key) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key,
        value: {manuallyMarkedUnreadReportActionID: null},
    }));

    if (reportIDList.length === 0) {
        if (clearManualUnreadAnchors.length > 0) {
            Onyx.update(clearManualUnreadAnchors);
        }
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.REPORT,
            value: optimisticReports,
        },
        ...clearManualUnreadAnchors,
    ];

    const failureData = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.REPORT,
            value: failureReports,
        },
    ];

    const parameters: MarkAllMessagesAsReadParams = {
        reportIDList,
        lastReadTime: newLastReadTime,
    };

    API.write(WRITE_COMMANDS.MARK_ALL_MESSAGES_AS_READ, parameters, {optimisticData, failureData});
}

export default markAllMessagesAsRead;
