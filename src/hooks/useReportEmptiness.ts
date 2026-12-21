/** Hooks that read whether reports are empty from the emptiness part of the report attributes. */
import {getReportEmptiness} from '@libs/ReportAttributes/ReportEmptinessCache';

import type {ReportEmptinessDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** Returns whether every report is empty. The map is compared by reference and keeps it until a report's emptiness changes. */
function useReportEmptiness(): ReportEmptinessDerivedValue | undefined {
    return useOnyxState((state) => getReportEmptiness(state), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useIsReportEmpty(reportID: string | undefined) {
    return useOnyxState((state) => (reportID ? getReportEmptiness(state)[reportID] : undefined), {shouldUseLiveData: true});
}

export default useReportEmptiness;
export {useIsReportEmpty};
