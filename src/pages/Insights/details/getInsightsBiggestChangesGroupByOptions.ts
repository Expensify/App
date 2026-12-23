/** Returns the options Biggest changes can group by on a dashboard, the default first, with the chart whose panel its rows open. */
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsBiggestChangesGroupBy, InsightsDashboardID, InsightsGraphKey} from '@src/types/onyx';

type InsightsBiggestChangesGroupByOption = {
    groupBy: InsightsBiggestChangesGroupBy;

    /** The chart whose panel a row opens */
    graphKey: InsightsGraphKey;

    labelKey: TranslationPaths;
};

type InsightsBiggestChangesGroupByOptions = [InsightsBiggestChangesGroupByOption, ...InsightsBiggestChangesGroupByOption[]];

const SPEND_GROUP_BY_OPTIONS: InsightsBiggestChangesGroupByOptions = [
    {groupBy: CONST.SEARCH.GROUP_BY.CATEGORY, graphKey: CONST.INSIGHTS.GRAPH.TOP_CATEGORIES, labelKey: 'workspace.common.categories'},
    {groupBy: CONST.SEARCH.GROUP_BY.MERCHANT, graphKey: CONST.INSIGHTS.GRAPH.TOP_MERCHANTS, labelKey: 'common.merchants'},
    {groupBy: CONST.SEARCH.GROUP_BY.FROM, graphKey: CONST.INSIGHTS.GRAPH.TOP_SPENDERS, labelKey: 'common.spenders'},
];

const COMPLIANCE_GROUP_BY_OPTIONS: InsightsBiggestChangesGroupByOptions = [
    {groupBy: CONST.SEARCH.GROUP_BY.VIOLATION, graphKey: CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS, labelKey: 'insightsPage.violationTypes'},
    {groupBy: CONST.SEARCH.GROUP_BY.FROM, graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER, labelKey: `insightsPage.violationStage.${CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED}`},
    {groupBy: CONST.SEARCH.GROUP_BY.APPROVER, graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_APPROVER, labelKey: `insightsPage.violationStage.${CONST.INSIGHTS.VIOLATION_STAGE.APPROVED}`},
];

const EFFICIENCY_GROUP_BY_OPTIONS: InsightsBiggestChangesGroupByOptions = [
    {groupBy: CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.STAGES, graphKey: CONST.INSIGHTS.GRAPH.AVERAGE_PROCESSING_TIME, labelKey: 'insightsPage.efficiencyDetails.stages'},
    {groupBy: CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.SUBMITTERS, graphKey: CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT, labelKey: 'insightsPage.efficiencyDetails.submitters'},
    {groupBy: CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.APPROVERS, graphKey: CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE, labelKey: 'insightsPage.efficiencyDetails.approvers'},
    {groupBy: CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.PAYERS, graphKey: CONST.INSIGHTS.GRAPH.MOST_TIME_TO_PAY, labelKey: 'insightsPage.efficiencyDetails.payers'},
];

const GROUP_BY_OPTIONS: Record<InsightsDashboardID, InsightsBiggestChangesGroupByOptions> = {
    [CONST.INSIGHTS.DASHBOARD.SPEND]: SPEND_GROUP_BY_OPTIONS,
    [CONST.INSIGHTS.DASHBOARD.EFFICIENCY]: EFFICIENCY_GROUP_BY_OPTIONS,
    [CONST.INSIGHTS.DASHBOARD.COMPLIANCE]: COMPLIANCE_GROUP_BY_OPTIONS,
};

function getInsightsBiggestChangesGroupByOptions(dashboardID: InsightsDashboardID): InsightsBiggestChangesGroupByOptions {
    return GROUP_BY_OPTIONS[dashboardID];
}

export default getInsightsBiggestChangesGroupByOptions;
export type {InsightsBiggestChangesGroupByOption};
