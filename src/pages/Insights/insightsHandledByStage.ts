/** The stage a Handled by chart counts: the stages the workspaces in scope offer, the one a chart shows, and the chart pointed at it. */
import {areApprovalsEnabled} from '@libs/PolicyUtils/workflows';

import CONST from '@src/CONST';
import type {InsightsGraphKey, Policy} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import type {InsightsChartSpec, PolicyEligibilityCheck} from './dashboardSpecs';

/** The workflow stage a Handled by chart splits between people, AI agents and rules */
type InsightsHandledByStage = ValueOf<typeof CONST.INSIGHTS.HANDLED_BY_STAGE>;

/** Handled by stage the user picked on each Handled by chart */
type InsightsHandledByStages = Partial<Record<InsightsGraphKey, InsightsHandledByStage>>;

/** The workflow stage each Handled by stage counts, the action date that finishes it, so a report counts in the period it finished the stage, and the title shown when the stage has nothing to plot */
const HANDLED_BY_STAGE_FILTERS: Record<InsightsHandledByStage, Required<Pick<InsightsChartSpec, 'workflowStage' | 'dateFilterKey' | 'emptyTitleKey'>>> = {
    [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: {
        workflowStage: CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED,
        dateFilterKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
        emptyTitleKey: 'insightsPage.chartEmptyState.noApprovedReports',
    },
    [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: {
        workflowStage: CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED,
        dateFilterKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
        emptyTitleKey: 'insightsPage.chartEmptyState.noSubmittedReports',
    },
};

/** Returns the Handled by stages the workspaces in scope can show. Submit comes first since it's the default, and Approve needs a workspace the dashboard reports on with approvals on. */
function getHandledByStageOptions(policiesInScope: Policy[], login: string | undefined, isDashboardPolicyEligible?: PolicyEligibilityCheck): InsightsHandledByStage[] {
    const canApprove = policiesInScope.some((policy) => areApprovalsEnabled(policy) && (!isDashboardPolicyEligible || isDashboardPolicyEligible(policy, login)));
    return canApprove ? [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT, CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE] : [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT];
}

/** Returns the stage a Handled by chart counts: the user's pick while the workspaces in scope offer it, otherwise the first stage they offer. Other charts have none. */
function getHandledByStage(chart: InsightsChartSpec, handledByStages: InsightsHandledByStages, stageOptions: InsightsHandledByStage[]): InsightsHandledByStage | undefined {
    if (chart.groupBy !== CONST.SEARCH.GROUP_BY.HANDLED_BY) {
        return undefined;
    }
    const pickedStage = handledByStages[chart.graphKey];
    return pickedStage && stageOptions.includes(pickedStage) ? pickedStage : stageOptions.at(0);
}

/** Returns the stage each Handled by chart among `charts` counts, from the user's picks and the stages the workspaces in scope offer. */
function resolveHandledByStages(charts: InsightsChartSpec[], pickedStages: InsightsHandledByStages, stageOptions: InsightsHandledByStage[]): InsightsHandledByStages {
    return Object.fromEntries(
        charts.flatMap((chart) => {
            const stage = getHandledByStage(chart, pickedStages, stageOptions);
            return stage ? [[chart.graphKey, stage]] : [];
        }),
    );
}

/** Points a Handled by chart at the given stage. Other charts keep the chart as declared. */
function applyHandledByStage(chart: InsightsChartSpec, stage: InsightsHandledByStage | undefined): InsightsChartSpec {
    if (chart.groupBy !== CONST.SEARCH.GROUP_BY.HANDLED_BY || !stage) {
        return chart;
    }
    return {...chart, ...HANDLED_BY_STAGE_FILTERS[stage]};
}

export {applyHandledByStage, getHandledByStage, getHandledByStageOptions, HANDLED_BY_STAGE_FILTERS, resolveHandledByStages};
export type {InsightsHandledByStage, InsightsHandledByStages};
