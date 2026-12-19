import {getSavedViolationStage, getSavedViolationStages, getViolationStageSearchKey} from '@pages/Insights/insightsViolationStages';

import CONST from '@src/CONST';

describe('insightsViolationStages', () => {
    it('reads the stage saved for one chart', () => {
        // Given Top violations saved on the approvers' stage
        const searchFilters = {
            [getViolationStageSearchKey(CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS)]: {query: CONST.INSIGHTS.VIOLATION_STAGE.APPROVED, timestamp: ''},
        };

        // When the Exclude panel of Top violations reads its stage
        const stage = getSavedViolationStage(searchFilters, CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS);

        // Then it gets the approvers' stage, so after a reload it lists what the table shows
        expect(stage).toBe(CONST.INSIGHTS.VIOLATION_STAGE.APPROVED);
    });

    it('ignores a saved value that is not a stage', () => {
        // Given a value no stage matches, e.g. one saved by a newer client
        const searchFilters = {
            [getViolationStageSearchKey(CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS)]: {query: 'unknown', timestamp: ''},
        };

        // When the chart reads its stage
        const stage = getSavedViolationStage(searchFilters, CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS);

        // Then there is none, so the chart falls back to its default stage
        expect(stage).toBeUndefined();
    });

    it('collects the stages of the given charts, leaving out charts with none', () => {
        // Given a stage saved for Top violations only
        const searchFilters = {
            [getViolationStageSearchKey(CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS)]: {query: CONST.INSIGHTS.VIOLATION_STAGE.APPROVED, timestamp: ''},
        };

        // When the dashboard collects the stages of Top violations and Violations by submitter
        const stages = getSavedViolationStages(searchFilters, [CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS, CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER]);

        // Then only Top violations has one, so the other chart keeps its default
        expect(stages).toEqual({[CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS]: CONST.INSIGHTS.VIOLATION_STAGE.APPROVED});
    });
});
