import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';

import useOnyx from '@hooks/useOnyx';

import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS, {getPoliciesInScope, getVisibleCharts} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import useInsightsFilters from '@pages/Insights/useInsightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsGraphKey} from '@src/types/onyx';
import type {SentryLabel, WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import {emailSelector} from '@selectors/Session';

type HomeInsightGraphKey = Extract<
    InsightsGraphKey,
    | typeof CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME
    | typeof CONST.INSIGHTS.GRAPH.TOP_SPENDERS
    | typeof CONST.INSIGHTS.GRAPH.TOP_MERCHANTS
    | typeof CONST.INSIGHTS.GRAPH.TOP_CATEGORIES
    | typeof CONST.INSIGHTS.GRAPH.TOP_TAGS
>;

type HomeInsightChartSpec = InsightsChartSpec & {graphKey: HomeInsightGraphKey};

/** A chart Home can show, with the icon of its item in the title dropdown. */
type HomeInsightConfig = WithRequiredSentryLabel & {
    chart: HomeInsightChartSpec;
    icon: ExpensifyIconName;
};

const HOME_INSIGHT_ICONS: Record<HomeInsightGraphKey, ExpensifyIconName> = {
    [CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: 'CalendarSolid',
    [CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: 'User',
    [CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]: 'Basket',
    [CONST.INSIGHTS.GRAPH.TOP_CATEGORIES]: 'Folder',
    [CONST.INSIGHTS.GRAPH.TOP_TAGS]: 'Tag',
};

const HOME_INSIGHT_SENTRY_LABELS: Record<HomeInsightGraphKey, SentryLabel> = {
    [CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.SPEND_OVER_TIME,
    [CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_SPENDERS,
    [CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_MERCHANTS,
    [CONST.INSIGHTS.GRAPH.TOP_CATEGORIES]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_CATEGORIES,
    [CONST.INSIGHTS.GRAPH.TOP_TAGS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_TAGS,
};

const {headlineChart, supportingCharts} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

/** The Spend dashboard's charts, in display order. They are static, so React Compiler can cache the work that reads them. */
const SPEND_CHARTS = [headlineChart, ...supportingCharts];

/** Whether the chart is one Home can show. */
function isHomeInsightChart(chart: InsightsChartSpec): chart is HomeInsightChartSpec {
    return chart.graphKey in HOME_INSIGHT_ICONS;
}

type HomeInsightConfigs = {
    /** The insights the user can pick from, in display order */
    configs: HomeInsightConfig[];

    /** Filters saved on the Spend dashboard, which Home draws its charts with */
    filters: InsightsFilters;
};

/** Builds the Home insights the current user should see, from the Spend dashboard's filters and chart visibility. */
function useHomeInsightConfigs(): HomeInsightConfigs {
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    // Home has no tag level picker, so it leaves out the workspaces that would make the filters load and check tag lists.
    // That takes one request per workspace, which large accounts cannot afford on every Home load. Home uses the saved
    // tag level as is, and the Insights page corrects a level that no longer exists.
    const {filters} = useInsightsFilters(CONST.INSIGHTS.DASHBOARD.SPEND);

    // The selector returns the visible charts, which come from the static specs, so Home doesn't re-render on workspace updates that leave them the same
    const [selectedVisibleCharts] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => getVisibleCharts(SPEND_CHARTS, getPoliciesInScope(policies, filters.policyIDs), email).filter(isHomeInsightChart),
    });
    // Until Onyx reads the policies, only the charts that need no eligible workspace are shown
    const visibleCharts = selectedVisibleCharts ?? getVisibleCharts(SPEND_CHARTS, [], email).filter(isHomeInsightChart);
    const configs = visibleCharts.map((chart): HomeInsightConfig => ({
        chart,
        icon: HOME_INSIGHT_ICONS[chart.graphKey],
        sentryLabel: HOME_INSIGHT_SENTRY_LABELS[chart.graphKey],
    }));
    return {configs, filters};
}

export default useHomeInsightConfigs;
export type {HomeInsightConfig};
