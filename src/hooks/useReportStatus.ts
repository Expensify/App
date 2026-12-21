/**
 * Hooks that read the status part of the report attributes: a report's red or green dot and its action badge. A status
 * is computed the first time it is read, so a component that shows a few reports pays only for those.
 */
import {getReportStatuses} from '@libs/ReportAttributes/ReportStatusCache';

import type {ReportStatusDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useOnyxState((state) => (reportID ? getReportStatuses(state)[reportID] : undefined), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

/**
 * Returns the statuses of every report, for code that looks them up by ID. A status is computed the first time it is
 * read. The map is compared by reference and keeps it until a status someone read changes.
 *
 * Pass `enabled: false` to read nothing: the component then doesn't re-render on status changes.
 */
function useReportStatuses(enabled = true): ReportStatusDerivedValue | undefined {
    return useOnyxState((state) => (enabled ? getReportStatuses(state) : undefined), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

export default useReportStatus;
export {useReportStatuses};
