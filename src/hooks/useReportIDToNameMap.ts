import {getLastVisibleAction} from '@libs/ReportActionsUtils';
import {buildReportIDToNameMap, buildRoomIDToNameMap, getMentionedReportIDs, getMentionedReportIDsInReportActions} from '@libs/ReportIDToNameMapUtils';
import type {ReportIDToNameMap} from '@libs/ReportIDToNameMapUtils';
import {canUserPerformWriteAction, isArchivedReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';

const EMPTY_REPORT_ID_TO_NAME_MAP: ReportIDToNameMap = {};

/** Returns a map of reportID to report name built from COLLECTION.REPORT. */
function useReportIDToNameMap(): ReportIDToNameMap {
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    return buildReportIDToNameMap(reports);
}

/**
 * Same as useReportIDToNameMap, but only maps the given reports.
 * The selector reads each report by its own key, so it subscribes to those reports only, not to the whole collection,
 * and re-renders the caller only when their names change.
 * Pass shouldUseLiveData when the names feed an action that writes live data: in Search, the snapshot rarely holds the mentioned rooms.
 */
function useReportIDToNameMapForReportIDs(reportIDs: string[], shouldUseLiveData = false): ReportIDToNameMap {
    return useOnyxState(
        (state) => {
            if (reportIDs.length === 0) {
                return EMPTY_REPORT_ID_TO_NAME_MAP;
            }
            const map: ReportIDToNameMap = {};
            for (const reportID of reportIDs) {
                const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                if (report) {
                    map[reportID] = report.reportName ?? reportID;
                }
            }
            return map;
        },
        {shouldUseLiveData},
    );
}

/**
 * Maps every room to its name from live data, even in Search, for actions that write live data from a synchronous handler
 * and only learn which reports they change on press, like bulk delete.
 * Only rooms are kept, since a message can mention nothing else by name, so the map stays small
 * and the caller re-renders only when a room's name changes, not on every report write.
 */
function useReportIDToNameMapForLiveRooms(): ReportIDToNameMap {
    return useOnyxState((state) => buildRoomIDToNameMap(state[ONYXKEYS.COLLECTION.REPORT]), {shouldUseLiveData: true});
}

/** Same as useReportIDToNameMapForReportIDs, for the reports mentioned in the given HTML string. */
function useMentionedReportIDToNameMap(htmlString: string | undefined): ReportIDToNameMap {
    return useReportIDToNameMapForReportIDs(getMentionedReportIDs(htmlString));
}

/**
 * Maps the rooms mentioned by each report's two most recent visible actions, from live data.
 * Those are the report's current last message and the one that takes its place when the last is deleted, hidden or resolved,
 * which is what an action's optimistic and failure data write as the report's last message.
 * The selector reads only these reports' actions and the mentioned reports, so pass no reportIDs until the caller can need the names.
 */
function useReportIDToNameMapForRecentMessages(reportIDs: Array<string | undefined>, currentUserAccountID: number): ReportIDToNameMap {
    return useOnyxState(
        (state) => {
            const mentionedReportIDs = new Set<string>();
            for (const reportID of new Set(reportIDs)) {
                if (!reportID) {
                    continue;
                }
                const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
                const reportActions = {[reportActionsKey]: state[reportActionsKey]};
                const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                const isReportArchived = isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]);
                // Picks the actions the same way the actions do, write permission included since it decides whether actionable whispers are visible,
                // so the names match the messages they write. These helpers also read a little module-level data (policies, the anonymous user flag),
                // which the selector doesn't subscribe to; it only matters in edge cases and is fresh again on the next report or action write
                const canWrite = canUserPerformWriteAction(report, isReportArchived);
                const lastAction = getLastVisibleAction(reportID, canWrite, {}, reportActions, undefined, currentUserAccountID, report);
                const previousAction = lastAction
                    ? getLastVisibleAction(reportID, canWrite, {[lastAction.reportActionID]: null}, reportActions, undefined, currentUserAccountID, report)
                    : undefined;
                for (const mentionedReportID of getMentionedReportIDsInReportActions([lastAction, previousAction])) {
                    mentionedReportIDs.add(mentionedReportID);
                }
            }
            if (mentionedReportIDs.size === 0) {
                return EMPTY_REPORT_ID_TO_NAME_MAP;
            }
            const map: ReportIDToNameMap = {};
            for (const mentionedReportID of mentionedReportIDs) {
                const mentionedReport = state[`${ONYXKEYS.COLLECTION.REPORT}${mentionedReportID}`];
                if (mentionedReport) {
                    map[mentionedReportID] = mentionedReport.reportName ?? mentionedReportID;
                }
            }
            return map;
        },
        {shouldUseLiveData: true},
    );
}

export default useReportIDToNameMap;
export {useMentionedReportIDToNameMap, useReportIDToNameMapForLiveRooms, useReportIDToNameMapForRecentMessages, useReportIDToNameMapForReportIDs};
