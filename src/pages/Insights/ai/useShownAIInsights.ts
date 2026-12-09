import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';
import {getQueryGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {AIInsight, InsightsDashboard, InsightsDashboardID, InsightsScope} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import {useState} from 'react';

/** Builds the filters for the AI cards */
function buildInsightsScope(dashboardID: InsightsDashboardID, filters: InsightsFilters): InsightsScope {
    return {
        searchKey: INSIGHTS_DASHBOARD_SPECS[dashboardID].searchKey,
        policyIDs: filters.policyIDs,
        date: filters.date,
        groupCurrency: filters.groupCurrency,
        ...(dashboardID === CONST.INSIGHTS.DASHBOARD.SPEND && {tagLevel: filters.tagLevel}),
    };
}

/** Shown AI insights, with the scope and date grouping they were written for */
type ShownAIInsights = {
    /** Filters the cards were written for, sent to Concierge when the user asks to explain */
    scope: InsightsScope;

    /** Card's insights to show, undefined while the first entry of the scope is still loading */
    insights: AIInsight[] | undefined;

    /** Date grouping the cards were written for, since a new one brings new cards */
    groupBy: InsightsTimeGroupBy;

    /** Backend's identifier of the scope the cards were written for, which also covers the exclusions */
    scopeHash?: string;
};

/** Cards of a dashboard entry, left out while they were written for another scope than the one requested, such as before the exclusions changed */
function getCurrentEntryInsights(dashboard: OnyxEntry<InsightsDashboard>): AIInsight[] | undefined {
    return dashboard?.aiInsightsResultScopeHash === dashboard?.aiInsightsScopeHash ? dashboard?.aiInsights : undefined;
}

function useShownAIInsights(dashboardID: InsightsDashboardID, filters: InsightsFilters, dashboard: OnyxEntry<InsightsDashboard>): ShownAIInsights {
    const scope = buildInsightsScope(dashboardID, filters);
    const groupBy = getQueryGroupBy(filters);
    const scopeHash = dashboard?.aiInsightsScopeHash;
    const currentEntryInsights = getCurrentEntryInsights(dashboard);
    const [shownInsights, setShownInsights] = useState<ShownAIInsights>();
    // The cards are not written for the violation stage
    // An entry that hasn't loaded yet names no scope, so the shown cards stay until it tells whether they still apply
    const isSameScope = !!shownInsights && shownInsights.groupBy === groupBy && deepEqual(shownInsights.scope, scope) && (scopeHash === undefined || shownInsights.scopeHash === scopeHash);

    if (currentEntryInsights === undefined) {
        return isSameScope ? shownInsights : {scope, insights: undefined, groupBy, scopeHash};
    }

    if (isSameScope && deepEqual(shownInsights.insights, currentEntryInsights)) {
        return shownInsights;
    }

    const currentInsights = {scope: isSameScope ? shownInsights.scope : scope, insights: currentEntryInsights, groupBy, scopeHash: scopeHash ?? shownInsights?.scopeHash};
    setShownInsights(currentInsights);
    return currentInsights;
}

export default useShownAIInsights;
