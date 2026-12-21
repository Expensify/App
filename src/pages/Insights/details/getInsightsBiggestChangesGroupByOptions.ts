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

function getInsightsBiggestChangesGroupByOptions(dashboardID: InsightsDashboardID): InsightsBiggestChangesGroupByOptions {
    return dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE ? COMPLIANCE_GROUP_BY_OPTIONS : SPEND_GROUP_BY_OPTIONS;
}

export default getInsightsBiggestChangesGroupByOptions;
export type {InsightsBiggestChangesGroupByOption};
