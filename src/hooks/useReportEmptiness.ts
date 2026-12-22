import {getReportEmptiness} from '@libs/ReportAttributes/ReportEmptinessCache';

import type {ReportEmptinessDerivedValue} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** Returns whether every report is empty. The map is compared by reference and keeps it until a report's emptiness changes. */
function useReportEmptiness(): ReportEmptinessDerivedValue | undefined {
    return useOnyxState((state) => getReportEmptiness(state), {selectorEquality: (a, b) => a === b, shouldUseLiveData: true});
}

export default useReportEmptiness;
