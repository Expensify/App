/** Hooks that read the attention part of the report attributes: what a report needs from the user, and its errors. */
import {getReportAttention} from '@libs/ReportAttributes/ReportAttentionCache';

import type {ReportAttentionDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/**
 * Returns the attention of every report. The map is compared by reference and keeps it until a report's attention changes.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on attention changes.
 */
function useReportAttention(enabled = true): ReportAttentionDerivedValue | undefined {
    return useOnyxState((state) => (enabled ? getReportAttention(state) : undefined), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

/** Returns one report's attention. The component re-renders only when it changes. */
function useReportAttentionByID(reportID: string | undefined) {
    return useOnyxState((state) => (reportID ? getReportAttention(state)[reportID] : undefined), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

export default useReportAttention;
export {useReportAttentionByID};
