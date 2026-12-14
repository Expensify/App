import {getReportAttributes} from '@libs/ReportAttributesCache';
import type {ReportDetails} from '@libs/selectReportAttributeValues';
import {selectIsEmptyReport, selectReportDetails, selectReportName, selectReportStatus} from '@libs/selectReportAttributeValues';

import type {ReportAttributesDerivedValue} from '@src/types/onyx';
import type {ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import useOnyxValue from './useOnyxValue';
import {useReportRelationships, useReportTransactionsIndex} from './useReportRelationshipIndexes';

const isSameReference = <T>(a: T, b: T) => a === b;

/**
 * Returns the attributes of every report, computed from the live Onyx state. The map keeps its reference until a
 * change touches one of its reports, so it is compared by reference: a deep compare would walk every report.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on report changes.
 */
function useReportAttributes(enabled = true): ReportAttributesDerivedValue['reports'] | undefined {
    return useOnyxValue((state) => (enabled ? getReportAttributes(state).reports : undefined), isSameReference);
}

/**
 * Returns what `selector` picks from the report attributes. The output is compared deeply, so keep it small: the
 * component re-renders only when it changes.
 */
function useReportAttributesSelector<TOutput>(selector: (attributes: ReportAttributesDerivedValue) => TOutput): TOutput {
    return useOnyxValue((state) => selector(getReportAttributes(state)));
}

/** The sidebar already maintains the bulk map, so its rows can share that result. */
function useReportAttributesByID(reportID: string | undefined) {
    return useOnyxValue((state) => (reportID ? getReportAttributes(state).reports[reportID] : undefined));
}

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useReportRelationships((getIndex, state) => {
        const status = selectReportStatus(state, reportID, getIndex);
        if (!status) {
            return undefined;
        }
        return {
            actionBadge: status.actionBadge,
            actionTargetReportActionID: status.actionTargetReportActionID,
            brickRoadStatus: status.brickRoadStatus,
        };
    });
}

/** Returns one report's name. The component re-renders only when that name changes. */
function useReportName(reportID: string | undefined) {
    return useReportTransactionsIndex((getIndex, state) => selectReportName(state, reportID, getIndex)?.reportName);
}

function useReportDetails<TValue>(reportID: string | undefined, selector: (details: ReportDetails | undefined) => TValue): TValue {
    return useOnyxValue((state) => selector(selectReportDetails(state, reportID)));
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

/**
 * Returns `{reportID: {reportName, rawReportName}}` for the given reportIDs, the shape the LHN option builders take,
 * re-rendering only when one of those names changes.
 */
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

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useDerivedIsEmptyReport(reportID: string | undefined): boolean | undefined {
    return useOnyxValue((state) => selectIsEmptyReport(state, reportID));
}

export default useReportAttributes;
export {
    useReportAttributesSelector,
    useReportAttributesByID,
    useReportStatus,
    useReportName as useDerivedReportNameByReportID,
    useReportName,
    useDerivedReportNamesByReportIDs,
    useReportNameEntries,
    useDerivedIsEmptyReport,
    useReportDetails,
};
