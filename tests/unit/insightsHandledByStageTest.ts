import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import {applyHandledByStage, getHandledByStage, getHandledByStageOptions} from '@pages/Insights/insightsHandledByStage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import createRandomPolicy from '../utils/collections/policies';

const {headlineChart: HEADLINE_CHART, supportingCharts: SUPPORTING_CHARTS} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY];
const HANDLED_BY_CHART = SUPPORTING_CHARTS.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.HANDLED_BY);
if (!HANDLED_BY_CHART) {
    throw new Error('The Efficiency dashboard has no Handled by chart');
}
const {APPROVE, SUBMIT} = CONST.INSIGHTS.HANDLED_BY_STAGE;
const LOGIN = 'admin@company.com';

function buildPolicy(id: string, approvalMode: ValueOf<typeof CONST.POLICY.APPROVAL_MODE>): Policy {
    return {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id, approvalMode};
}

describe('getHandledByStageOptions', () => {
    it('offers Submit first, then Approve, when a workspace in scope has approvals on', () => {
        // Given one workspace with approvals on and one with them off
        const policies = [buildPolicy('A1', CONST.POLICY.APPROVAL_MODE.BASIC), buildPolicy('B2', CONST.POLICY.APPROVAL_MODE.OPTIONAL)];

        // When the stages the table can show are worked out
        const options = getHandledByStageOptions(policies, LOGIN);

        // Then both stages are offered, with Submit first since it's the default
        expect(options).toEqual([SUBMIT, APPROVE]);
    });

    it('offers only Submit when no workspace the dashboard reports on has approvals on', () => {
        // Given a workspace with approvals off, and one with approvals on that the dashboard doesn't report on for this user
        const withoutApprovals = [buildPolicy('B2', CONST.POLICY.APPROVAL_MODE.OPTIONAL)];
        const ineligible = [buildPolicy('A1', CONST.POLICY.APPROVAL_MODE.BASIC)];

        // When the stages the table can show are worked out
        const optionsWithoutApprovals = getHandledByStageOptions(withoutApprovals, LOGIN);
        const optionsWhenIneligible = getHandledByStageOptions(ineligible, LOGIN, () => false);

        // Then Approve isn't offered, since no report in the table's data can have an approve stage
        expect(optionsWithoutApprovals).toEqual([SUBMIT]);
        expect(optionsWhenIneligible).toEqual([SUBMIT]);
    });
});

describe('getHandledByStage', () => {
    it("keeps the user's pick while the workspaces in scope offer it", () => {
        // Given a user who picked Approve on a dashboard that offers both stages
        // When the table's stage is worked out
        const stage = getHandledByStage(HANDLED_BY_CHART, {[CONST.INSIGHTS.GRAPH.HANDLED_BY]: APPROVE}, [SUBMIT, APPROVE]);

        // Then the pick is shown rather than the default
        expect(stage).toBe(APPROVE);
    });

    it('falls back to the first offered stage when the pick is no longer offered or nothing is picked', () => {
        // Given a user who picked Approve and then filtered to workspaces without approvals, and a user who picked nothing
        // When the table's stage is worked out
        const afterFiltering = getHandledByStage(HANDLED_BY_CHART, {[CONST.INSIGHTS.GRAPH.HANDLED_BY]: APPROVE}, [SUBMIT]);
        const withoutPick = getHandledByStage(HANDLED_BY_CHART, {}, [SUBMIT, APPROVE]);

        // Then the table shows a stage it has data for, rather than requesting one the workspaces can't have
        expect(afterFiltering).toBe(SUBMIT);
        expect(withoutPick).toBe(SUBMIT);
    });

    it('gives a chart that is not grouped by Handled by no stage', () => {
        // Given the dashboard's headline chart, which has no stage control
        // When its stage is worked out
        const stage = getHandledByStage(HEADLINE_CHART, {[HEADLINE_CHART.graphKey]: APPROVE}, [SUBMIT, APPROVE]);

        // Then it has none, so no stage is sent to the backend for it
        expect(stage).toBeUndefined();
    });
});

describe('applyHandledByStage', () => {
    it('points the Handled by chart at the approve stage', () => {
        // Given the Handled by chart, which is declared at the submit stage
        // When it is pointed at the approve stage
        const chart = applyHandledByStage(HANDLED_BY_CHART, APPROVE);

        // Then its query counts approvals by their approval date, and its empty state names approved reports
        expect(chart).toMatchObject({
            workflowStage: CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED,
            dateFilterKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
            emptyTitleKey: 'insightsPage.chartEmptyState.noApprovedReports',
        });
    });

    it('keeps other charts, and a chart without a stage, as declared', () => {
        // Given a chart that isn't grouped by Handled by, and the Handled by chart before a stage is known
        // When a stage is applied to each
        const otherChart = applyHandledByStage(HEADLINE_CHART, SUBMIT);
        const chartWithoutStage = applyHandledByStage(HANDLED_BY_CHART, undefined);

        // Then both come back untouched, so their queries stay the ones the spec declares
        expect(otherChart).toBe(HEADLINE_CHART);
        expect(chartWithoutStage).toBe(HANDLED_BY_CHART);
    });
});
