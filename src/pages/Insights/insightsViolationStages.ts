/**
 * Violation stages the user picked on the Insights charts that offer one. Each chart keeps its own stage, saved with the user's other Insights filters,
 * so the dashboard and the panels it opens show the same stage after a reload.
 */
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {InsightsGraphKey, InsightsViolationStageSearchKey, SearchFilters} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {InsightsViolationStage, InsightsViolationStages} from './dashboardSpecs';

function getViolationStageSearchKey(graphKey: InsightsGraphKey): InsightsViolationStageSearchKey {
    return `${CONST.INSIGHTS.VIOLATION_STAGE_SEARCH_KEY_PREFIX}${graphKey}`;
}

/** Reads the stage saved for a chart. A missing or unknown value means the user hasn't picked one. */
function getSavedViolationStage(searchFilters: OnyxEntry<SearchFilters>, graphKey: InsightsGraphKey): InsightsViolationStage | undefined {
    const query = getLastSearchQuery(searchFilters, getViolationStageSearchKey(graphKey));
    return Object.values(CONST.INSIGHTS.VIOLATION_STAGE).find((stage) => stage === query);
}

/** Reads the stages saved for the given charts, leaving out the charts with none saved */
function getSavedViolationStages(searchFilters: OnyxEntry<SearchFilters>, graphKeys: InsightsGraphKey[]): InsightsViolationStages {
    const violationStages: InsightsViolationStages = {};
    for (const graphKey of graphKeys) {
        const stage = getSavedViolationStage(searchFilters, graphKey);
        if (stage) {
            violationStages[graphKey] = stage;
        }
    }
    return violationStages;
}

export {getSavedViolationStage, getSavedViolationStages, getViolationStageSearchKey};
