import {reportNamesByIDsSelector, reportNameSelector} from '@selectors/ReportAttributes';

import {useReportAttributesSelector} from './useReportAttributes';

/** Returns a `{reportID: reportName}` map for the given reportIDs, re-rendering only when one of those names changes. */
function useReportNames(reportIDs: Array<string | undefined>) {
    return useReportAttributesSelector((attributes) => {
        const reportNames: Record<string, string | undefined> = {};
        for (const reportID of reportIDs) {
            if (reportID) {
                reportNames[reportID] = reportNameSelector(attributes, reportID);
            }
        }
        return reportNames;
    });
}

/** Returns one report's name. The component re-renders only when that name changes. */
function useReportName(reportID: string | undefined) {
    const reportNames = useReportNames([reportID]);
    return reportID ? reportNames[reportID] : undefined;
}

/**
 * Returns `{reportID: {reportName, rawReportName}}` for the given reportIDs, the shape the LHN option builders take,
 * re-rendering only when one of those names changes.
 */
function useReportNameEntries(reportIDs: Array<string | undefined>) {
    return useReportAttributesSelector((attributes) => reportNamesByIDsSelector(attributes, reportIDs));
}

export default useReportNames;
export {useReportName, useReportNameEntries, useReportNames};
