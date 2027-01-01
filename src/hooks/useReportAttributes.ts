import {getReportAttributes} from '@libs/ReportAttributesCache';

import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/**
 * Returns the attributes of every report, computed from the live Onyx state. The map keeps its reference until a
 * change touches one of its reports, so it is compared by reference: a deep compare would walk every report.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on report changes.
 */
function useReportAttributes(enabled = true): ReportAttributesDerivedValue['reports'] | undefined {
    return useOnyxState((state) => (enabled ? getReportAttributes(state).reports : undefined), {
        selectorEquality: (a, b) => a === b,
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

export default useReportAttributes;
export {useReportAttributesSelector, useReportAttributesByID};
