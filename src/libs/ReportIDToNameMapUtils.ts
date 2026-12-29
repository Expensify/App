/**
 * Builds the maps from reportID to room name that Parser needs to turn `<mention-report reportID="...">` tags into room names.
 * Kept free of hooks so libs and derived values can use it.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';
import type {ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getOriginalMessage} from './ReportActionMessageUtils';
import {isActionOfType} from './ReportActionTypeGuards';

/** Mapping from reportID to report name. */
type ReportIDToNameMap = Record<string, string>;

/** Narrows a map of reportID to name to the rooms whose #name appears in the given markdown, e.g. a draft that will be compared against HTML holding <mention-report reportID=...> */
function getReportIDToNameMapForRoomsInMarkdown(reportIDToName: ReportIDToNameMap | undefined, markdown: string): ReportIDToNameMap | undefined {
    if (!reportIDToName || !markdown.includes(CONST.POLICY.ROOM_PREFIX)) {
        return undefined;
    }
    const map: ReportIDToNameMap = {};
    for (const [reportID, reportName] of Object.entries(reportIDToName)) {
        // Only rooms can be mentioned in markdown, and their names keep the leading #.
        if (reportName.startsWith(CONST.POLICY.ROOM_PREFIX) && markdown.includes(reportName)) {
            map[reportID] = reportName;
        }
    }
    return map;
}

// Same reportID capture and flags as ExpensiMark's reportMentions rule, which accepts the ID with or without quotes and in any case
const MENTION_REPORT_ID_REGEX = /<mention-report reportID="?(\d+)"?/gi;

// Without the global flag, so test() keeps no lastIndex between calls
const MENTION_REPORT_ID_TAG_REGEX = /<mention-report reportID/i;

// Any non-empty room name works as a placeholder, because every room name starts with #
const MENTIONED_ROOM_PLACEHOLDER = '#room';

/** Whether the given HTML has a `<mention-report reportID="...">` tag. The tag survives JSON encoding, which only escapes the quotes around the reportID. */
function hasMentionedReportIDs(html: string | undefined): boolean {
    return !!html && MENTION_REPORT_ID_TAG_REGEX.test(html);
}

/** Returns the unique reportIDs of the `<mention-report reportID="...">` tags in the given HTML. */
function getMentionedReportIDs(html: string | undefined): string[] {
    if (!html || !hasMentionedReportIDs(html)) {
        return [];
    }
    return [...new Set(Array.from(html.matchAll(MENTION_REPORT_ID_REGEX), (match) => match[1]))];
}

/**
 * Returns the descriptions a room or workspace description changelog stores in its original message.
 * The LHN builds the changelog text from them instead of the message HTML, so their room mentions need names too.
 * Callers that only convert the message HTML, such as thread names, just look up a few more rooms.
 */
function getChangeLogDescriptionsHtml(reportAction: OnyxEntry<ReportAction>): Array<string | undefined> {
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION)) {
        return [getOriginalMessage(reportAction)?.description];
    }
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION)) {
        const originalMessage = getOriginalMessage(reportAction);
        return [originalMessage?.oldDescription, originalMessage?.newDescription];
    }
    return [];
}

/** Returns the unique reportIDs that any message fragment of the given report actions, or the descriptions their changelogs store, mention by reportID. */
function getMentionedReportIDsInReportActions(reportActions: Array<OnyxEntry<ReportAction>>): string[] {
    const reportIDs = new Set<string>();
    for (const reportAction of reportActions) {
        const messages = Array.isArray(reportAction?.message) ? reportAction.message : [reportAction?.message];
        // Read the same string the text helpers convert: they fall back to the text when the HTML is empty
        const htmlStrings = [...messages.map((message) => message?.html || message?.text), ...getChangeLogDescriptionsHtml(reportAction)];
        for (const html of htmlStrings) {
            for (const reportID of getMentionedReportIDs(html)) {
                reportIDs.add(reportID);
            }
        }
    }
    return [...reportIDs];
}

/**
 * Maps every room the HTML mentions by reportID to a placeholder name. Use it only when the converted text is never shown,
 * so the conversion doesn't need a subscription to the reports.
 * An empty map isn't enough: Parser sends a "Missing report name" alert to the server for each mention that has no name in the map.
 */
function buildMentionedRoomPlaceholderMap(html: string | undefined): ReportIDToNameMap {
    return buildRoomPlaceholderMap(getMentionedReportIDs(html));
}

/** Same as buildMentionedRoomPlaceholderMap, for reportIDs the caller already collected. */
function buildRoomPlaceholderMap(reportIDs: string[]): ReportIDToNameMap {
    return Object.fromEntries(reportIDs.map((reportID) => [reportID, MENTIONED_ROOM_PLACEHOLDER]));
}

/**
 * Builds a map of reportID to report name from COLLECTION.REPORT.
 * The map is keyed by the reportID taken from the Onyx key, not report.reportID, because a partial update can cache a report without its reportID.
 *
 * @param reportIDs - when passed, only these reports are looked up, so callers that know which rooms their HTML mentions avoid a pass over every report
 */
function buildReportIDToNameMap(reports: OnyxCollection<Report> | undefined, reportIDs?: string[]): ReportIDToNameMap {
    const map: ReportIDToNameMap = {};
    if (reportIDs) {
        for (const reportID of reportIDs) {
            const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            if (report) {
                map[reportID] = report.reportName ?? reportID;
            }
        }
        return map;
    }
    for (const [key, report] of Object.entries(reports ?? {})) {
        if (!report) {
            continue;
        }
        const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT.length);
        map[reportID] = report.reportName ?? reportID;
    }
    return map;
}

/** Builds a map of reportID to name for the rooms among the given reports, the only reports a message can mention by name, which start with #. */
function buildRoomIDToNameMap(reports: OnyxCollection<Report> | undefined): ReportIDToNameMap {
    const map: ReportIDToNameMap = {};
    for (const [key, report] of Object.entries(reports ?? {})) {
        if (!report?.reportName?.startsWith(CONST.POLICY.ROOM_PREFIX)) {
            continue;
        }
        map[key.slice(ONYXKEYS.COLLECTION.REPORT.length)] = report.reportName;
    }
    return map;
}

/**
 * Builds a map of reportID to room name for the given reportIDs, from the raw report names in the REPORT_ATTRIBUTES derived value.
 * It uses the stored room names, not the display names, which mark archived rooms, so the text names rooms the same way the rendered HTML does.
 * LHN rows already read these names through a selector, while a subscription to COLLECTION.REPORT would re-render every row whenever any report changes.
 */
function buildReportIDToNameMapFromReportNames(reportNames: ReportNamesDerivedValue | undefined, reportIDs: string[]): ReportIDToNameMap {
    const map: ReportIDToNameMap = {};
    for (const reportID of reportIDs) {
        // REPORT_ATTRIBUTES is restored from disk on startup, and entries saved by an older version don't have rawReportName until they are recomputed.
        // Falling back to the display name keeps naming the room meanwhile, since a room missing from the map renders as #Hidden.
        const reportName = reportNames?.[reportID]?.rawReportName ?? reportNames?.[reportID]?.reportName;
        if (reportName) {
            map[reportID] = reportName;
        }
    }
    return map;
}

/** Builds a map of reportID to room name for the rooms the given report actions mention, see buildReportIDToNameMapFromReportNames. */
function buildMentionedReportIDToNameMapFromReportNames(reportNames: ReportNamesDerivedValue | undefined, reportActions: Array<OnyxEntry<ReportAction>>): ReportIDToNameMap {
    return buildReportIDToNameMapFromReportNames(reportNames, getMentionedReportIDsInReportActions(reportActions));
}

export type {ReportIDToNameMap};
export {
    buildMentionedReportIDToNameMapFromReportNames,
    buildMentionedRoomPlaceholderMap,
    buildReportIDToNameMap,
    buildReportIDToNameMapFromReportNames,
    buildRoomIDToNameMap,
    buildRoomPlaceholderMap,
    getMentionedReportIDs,
    getMentionedReportIDsInReportActions,
    getReportIDToNameMapForRoomsInMarkdown,
    hasMentionedReportIDs,
};
