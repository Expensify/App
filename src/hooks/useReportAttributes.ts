import {getReportAttributes} from '@libs/ReportAttributesCache';

import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import useOnyxValue from './useOnyxValue';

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

export default useReportAttributes;
export {useReportAttributesSelector, useReportAttributesByID};
