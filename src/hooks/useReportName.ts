import {selectReportName} from '@libs/selectReportAttributeValues';

import type {ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import {useReportTransactionsIndex} from './useReportRelationshipIndexes';

/** Returns one report's name. The component re-renders only when that name changes. */
function useReportName(reportID: string | undefined) {
    return useReportTransactionsIndex((getIndex, state) => selectReportName(state, reportID, getIndex)?.reportName);
}

/** Returns a `{reportID: reportName}` map for the given reportIDs, re-rendering only when one of those names changes. */
function useDerivedReportNamesByReportIDs(reportIDs: Array<string | undefined>) {
    return useReportTransactionsIndex((getIndex, state) => {
        const reportNames: Record<string, string | undefined> = {};
        for (const reportID of reportIDs) {
            if (reportID) {
                reportNames[reportID] = selectReportName(state, reportID, getIndex)?.reportName;
            }
        }
        return reportNames;
    });
}

/** Returns the display and raw names that the LHN option builders need. */
function useReportNameEntries(reportIDs: Array<string | undefined>) {
    return useReportTransactionsIndex((getIndex, state) => {
        const entries: ReportNamesDerivedValue = {};
        for (const reportID of reportIDs) {
            if (!reportID) {
                continue;
            }
            const name = selectReportName(state, reportID, getIndex);
            if (name) {
                entries[reportID] = name;
            }
        }
        return entries;
    });
}

export default useReportName;
export {useDerivedReportNamesByReportIDs, useReportNameEntries};
