/** Resolves the chart item a Details panel's URL names: the chart it was clicked on, its title and Spend filter, and the color the chart draws it in. */
import VictoryTheme from '@components/Charts/VictoryTheme';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import type {InsightsDetailsParamList} from '@libs/Navigation/types';

import type {InsightsChartSpec, InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS, {getChartSpec} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {getQueryGroupBy} from '@pages/Insights/insightsGroupByUtils';
import {buildChartSnapshotQueryJSON} from '@pages/Insights/insightsQueries';
import useInsightsExclusions from '@pages/Insights/useInsightsExclusions';
import useInsightsFilters from '@pages/Insights/useInsightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {InsightsDashboardID} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import type {InsightsDetailsItem} from './insightsDetailsItem';

import getInsightsItemColor from './getInsightsItemColor';
import {getWorkflowStage, resolveInsightsDetailsItem} from './insightsDetailsItem';

type InsightsDetailsItemData = {
    dashboardID: InsightsDashboardID | undefined;
    chartSpec: InsightsChartSpec | undefined;
    chartTitle: string | undefined;
    filters: InsightsFilters;
    item: InsightsDetailsItem | undefined;
    itemColor: string;
    violationStage: InsightsViolationStage | undefined;

    /** The stage an Efficiency item's time covers: the clicked stage, or the stage a person's chart times */
    workflowStage: ValueOf<typeof CONST.SEARCH.WORKFLOW_STAGES> | undefined;
};

function useInsightsDetailsItem(params: InsightsDetailsParamList[typeof SCREENS.INSIGHTS_DETAILS]): InsightsDetailsItemData {
    const {translate, dateFnsLocale} = useLocalize();

    // The dashboard and chart the URL names
    const {graphKey, item: itemKey, end: periodEnd, level, parent: parentTagPath, stage} = params;
    const dashboardID = Object.values(CONST.INSIGHTS.DASHBOARD).find((id) => id === params.dashboardID && INSIGHTS_DASHBOARD_SPECS[id].hasDetailsPanel);
    const {filters} = useInsightsFilters(dashboardID ?? CONST.INSIGHTS.DASHBOARD.SPEND);
    const pickedViolationStage = Object.values(CONST.INSIGHTS.VIOLATION_STAGE).find((value) => value === stage);
    const chartSpec = dashboardID ? getChartSpec(dashboardID, graphKey, pickedViolationStage) : undefined;
    const violationStage = chartSpec?.violationStage ?? (chartSpec?.hasViolationStageControl ? (pickedViolationStage ?? CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED) : undefined);
    const chartTitle = chartSpec?.hasViolationStageControl
        ? translate(
              'insightsPage.violationStage.chartTitle',
              translate(chartSpec.titleKey),
              translate(`insightsPage.violationStage.${violationStage ?? CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED}`),
          )
        : chartSpec && translate(chartSpec.titleKey);

    // A member's name, from the chart's snapshot or else the stored personal details
    const isMemberItem = chartSpec?.groupBy === CONST.SEARCH.GROUP_BY.FROM || chartSpec?.groupBy === CONST.SEARCH.GROUP_BY.APPROVER || chartSpec?.groupBy === CONST.SEARCH.GROUP_BY.PAID_BY;
    const memberAccountID = isMemberItem ? Number(itemKey) : undefined;
    const [storedMember] = usePersonalDetail(memberAccountID);
    const excludedItemKeys = useInsightsExclusions(chartSpec?.rankedItems ? chartSpec.graphKey : undefined);
    const chartQueryJSON = dashboardID && chartSpec ? buildChartSnapshotQueryJSON(dashboardID, chartSpec, filters, undefined, excludedItemKeys) : undefined;
    const [chartMember] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${chartQueryJSON?.hash}`, {
        selector: (snapshot) => (memberAccountID === undefined ? undefined : snapshot?.data?.personalDetailsList?.[memberAccountID]),
    });

    // The item's color on the chart. A comparison draws the donut as bars, which are colored by a different ranking
    const shownView = filters.compare && chartSpec?.view === CONST.SEARCH.VIEW.PIE ? CONST.SEARCH.VIEW.BAR : chartSpec?.view;
    const [itemColor = VictoryTheme.colors.default] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${chartQueryJSON?.hash}`, {
        selector: (snapshot) => getInsightsItemColor(snapshot?.data, chartSpec?.groupBy, shownView, chartSpec?.limit, itemKey, chartSpec?.metric),
    });

    // The item's title, and the search filter that narrows the chart's query to it
    const item = chartSpec
        ? resolveInsightsDetailsItem({
              groupBy: chartSpec.groupBy ?? getQueryGroupBy(filters),
              itemKey,
              periodEnd,
              parentTagPath,
              tagLevel: level ? Number(level) : undefined,
              dateFilterKey: chartSpec.dateFilterKey,
              member: chartMember ?? storedMember,
              dateFnsLocale,
              translate,
          })
        : undefined;

    const workflowStage = chartSpec?.groupBy === CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE ? getWorkflowStage(itemKey) : chartSpec?.workflowStage;

    return {dashboardID, chartSpec, chartTitle, filters, item, itemColor, violationStage, workflowStage};
}

export default useInsightsDetailsItem;
