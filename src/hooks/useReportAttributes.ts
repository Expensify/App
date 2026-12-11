import {getReportAttributes} from '@libs/ReportAttributesCache';

import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import {reportIsEmptySelector, reportNamesByIDsSelector, reportNameSelector} from '@selectors/ReportAttributes';

import useOnyxState from './useOnyxState';

const isSameReference = <T>(a: T, b: T) => a === b;

/**
 * Returns the attributes of every report, computed from the live Onyx state. The map keeps its reference until a
 * change touches one of its reports, so it is compared by reference: a deep compare would walk every report.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on report changes.
 */
function useReportAttributes(enabled = true): ReportAttributesDerivedValue['reports'] | undefined {
    return useOnyxState((state) => (enabled ? getReportAttributes(state).reports : undefined), {
        selectorEquality: isSameReference,
        shouldUseLiveData: true,
    });
}

/**
 * Returns what `selector` picks from the report attributes. The output is compared deeply, so keep it small: the
 * component re-renders only when it changes.
 */
function useReportAttributesSelector<TOutput>(selector: (attributes: ReportAttributesDerivedValue) => TOutput): TOutput {
    return useOnyxState((state) => selector(getReportAttributes(state)), {shouldUseLiveData: true});
}

/** Returns one report's attributes. The component re-renders only when that report's attributes change. */
function useReportAttributesByID(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => (reportID ? attributes.reports[reportID] : undefined));
}

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => {
        const reportAttributes = reportID ? attributes.reports[reportID] : undefined;
        if (!reportAttributes) {
            return undefined;
        }
        return {
            actionBadge: reportAttributes.actionBadge,
            actionTargetReportActionID: reportAttributes.actionTargetReportActionID,
            brickRoadStatus: reportAttributes.brickRoadStatus,
        };
    });
}

/** Returns one report's name. The component re-renders only when that name changes. */
function useDerivedReportNameByReportID(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => reportNameSelector(attributes, reportID));
}

/** Returns a `{reportID: reportName}` map for the given reportIDs, re-rendering only when one of those names changes. */
function useDerivedReportNamesByReportIDs(reportIDs: Array<string | undefined>) {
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

/**
 * Returns `{reportID: {reportName, rawReportName}}` for the given reportIDs, the shape the LHN option builders take,
 * re-rendering only when one of those names changes.
 */
function useReportNameEntries(reportIDs: Array<string | undefined>) {
    return useReportAttributesSelector((attributes) => reportNamesByIDsSelector(attributes, reportIDs));
}

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useDerivedIsEmptyReport(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => reportIsEmptySelector(attributes, reportID));
}

export default useReportAttributes;
export {
    useReportAttributesSelector,
    useReportAttributesByID,
    useReportStatus,
    useDerivedReportNameByReportID,
    useDerivedReportNamesByReportIDs,
    useReportNameEntries,
    useDerivedIsEmptyReport,
};
