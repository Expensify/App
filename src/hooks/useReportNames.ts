/**
 * Hooks that read report names from the names part of the report attributes. A name is computed the first time it is
 * read, so a component that names a few reports pays only for those.
 */
import {getReportNames} from '@libs/ReportAttributes/ReportNamesCache';

import type {ReportNamesDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** Returns a `{reportID: reportName}` map for the given reportIDs, re-rendering only when one of those names changes. */
function useReportNames(reportIDs: Array<string | undefined>) {
    return useOnyxState(
        (state) => {
            const reportNames = getReportNames(state);
            const names: Record<string, string | undefined> = {};
            for (const reportID of reportIDs) {
                if (reportID) {
                    names[reportID] = reportNames[reportID]?.reportName;
                }
            }
            return names;
        },
        {shouldUseLiveData: true},
    );
}

/** Returns one report's name. The component re-renders only when that name changes. */
function useReportName(reportID: string | undefined) {
    return useOnyxState((state) => (reportID ? getReportNames(state)[reportID]?.reportName : undefined), {shouldUseLiveData: true});
}

/**
 * Returns `{reportID: {reportName, rawReportName}}` for the given reportIDs, the shape the LHN option builders take,
 * re-rendering only when one of those names changes.
 */
function useReportNameEntries(reportIDs: Array<string | undefined>) {
    return useOnyxState(
        (state) => {
            const reportNames = getReportNames(state);
            const entries: ReportNamesDerivedValue = {};
            for (const reportID of reportIDs) {
                const name = reportID ? reportNames[reportID] : undefined;
                if (reportID && name) {
                    entries[reportID] = {reportName: name.reportName, rawReportName: name.rawReportName};
                }
            }
            return entries;
        },
        {shouldUseLiveData: true},
    );
}

/**
 * Returns the names of every report, for code that looks names up by ID. A name is computed the first time it is
 * read. The map is compared by reference and keeps it until a name someone read changes.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on name changes.
 */
function useAllReportNames(enabled = true): ReportNamesDerivedValue | undefined {
    return useOnyxState((state) => (enabled ? getReportNames(state) : undefined), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

export default useReportNames;
export {useAllReportNames, useReportName, useReportNameEntries, useReportNames};
