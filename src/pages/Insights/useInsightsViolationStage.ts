/** Reads the violation stage the user picked for one Insights chart, saved with their other Insights filters. */
import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {InsightsViolationStage} from './dashboardSpecs';

import {getSavedViolationStage} from './insightsViolationStages';

/** Returns the stage saved for a chart, or undefined when the user hasn't picked one or the chart is unknown. */
function useInsightsViolationStage(graphKey: string): InsightsViolationStage | undefined {
    const [violationStage] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {
        selector: (searchFilters) => {
            const knownGraphKey = Object.values(CONST.INSIGHTS.GRAPH).find((key) => key === graphKey);
            return knownGraphKey ? getSavedViolationStage(searchFilters, knownGraphKey) : undefined;
        },
    });
    return violationStage;
}

export default useInsightsViolationStage;
