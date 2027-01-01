import {isNewerReportAction, isReportActionVisibleAsLastAction} from '@libs/ReportActionsUtils';
import {buildReportIDToNameMap, getMentionedReportIDs, getMentionedReportIDsInReportActions} from '@libs/ReportIDToNameMapUtils';
import type {ReportIDToNameMap} from '@libs/ReportIDToNameMapUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';

const EMPTY_REPORT_ID_TO_NAME_MAP: ReportIDToNameMap = {};

/**
 * Passed as the write permission when picking a report's recent messages, which hides actionable whispers (and join requests and card fraud alerts).
 * Those never mention a room, and deleting a comment hides its unresolved whispers with it, so leaving them out keeps the message that takes
 * the deleted comment's place in the pair. It also avoids the permission helpers, which read policies and the anonymous user flag from
 * module-level data a selector can't subscribe to. Passing the real permission instead brings back #Hidden for that deleted comment.
 */
const SHOULD_SHOW_ACTIONABLE_WHISPERS = false;

/** Returns a map of reportID to report name built from COLLECTION.REPORT. */
function useReportIDToNameMap(): ReportIDToNameMap {
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    return buildReportIDToNameMap(reports);
}

/**
 * Same as useReportIDToNameMap, but only maps the given reports.
 * The selector reads each report by its own key, so it subscribes to those reports only, not to the whole collection,
 * and re-renders the caller only when their names change.
 */
function useReportIDToNameMapForReportIDs(reportIDs: string[]): ReportIDToNameMap {
    return useOnyxState((state) => {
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
    });
}

/** Same as useReportIDToNameMapForReportIDs, for the reports mentioned in the given HTML string. */
function useMentionedReportIDToNameMap(htmlString: string | undefined): ReportIDToNameMap {
    return useReportIDToNameMapForReportIDs(getMentionedReportIDs(htmlString));
}

/**
 * Maps the rooms mentioned by each report's two most recent visible actions, actionable whispers left out, from live data.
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
                // Picks the two newest actions the way getLastVisibleAction does, in one pass so rows that mount this hook don't merge the whole report.
                // isNewerReportAction orders every pair of actions, so the result doesn't depend on the order they are read in. Reading from the end,
                // where Onyx usually keeps the newest actions, lets the older ones be skipped before their visibility is checked.
                // visibleReportActions isn't passed, so isReportActionVisible still reads whether the report is a support ticket from module-level reports, as the actions do
                let lastAction: ReportAction | undefined;
                let previousAction: ReportAction | undefined;
                const actions = Object.values(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
                for (let index = actions.length - 1; index >= 0; index--) {
                    const action = actions.at(index);
                    if (!action || (previousAction && !isNewerReportAction(action, previousAction))) {
                        continue;
                    }
                    if (!isReportActionVisibleAsLastAction(action, SHOULD_SHOW_ACTIONABLE_WHISPERS, undefined, reportID, currentUserAccountID)) {
                        continue;
                    }
                    if (!lastAction || isNewerReportAction(action, lastAction)) {
                        previousAction = lastAction;
                        lastAction = action;
                    } else {
                        previousAction = action;
                    }
                }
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
export {useMentionedReportIDToNameMap, useReportIDToNameMapForRecentMessages, useReportIDToNameMapForReportIDs};
