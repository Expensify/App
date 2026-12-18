import {buildReportIDToNameMap, getMentionedReportIDs} from '@libs/ReportIDToNameMapUtils';
import type {ReportIDToNameMap} from '@libs/ReportIDToNameMapUtils';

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

export default useReportIDToNameMap;
export {useMentionedReportIDToNameMap, useReportIDToNameMapForReportIDs};
