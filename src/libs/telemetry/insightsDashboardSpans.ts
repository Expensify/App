/** Ends and cancels Insights spans, and starts the one a dashboard or filter selection opens. The tab span starts in startTabNavigationSpans. */
import CONST from '@src/CONST';
import type {InsightsDashboardID} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import {cancelSpan, endSpanWithAttributes, startSpan} from './activeSpans';

type InsightsTabStartType = ValueOf<typeof CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE>;
type InsightsCacheState = ValueOf<typeof CONST.TELEMETRY.INSIGHTS_CACHE_STATE>;

/** Call it at the selection, before the dashboard or its filters change, so the span covers the request, the Onyx update and the render. */
function startInsightsDashboardContentLoadSpan() {
    cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB);
    startSpan(CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD, {
        name: CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD,
        op: CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD,
        forceTransaction: true,
    });
}

function endNavigateToInsightsTabSpan(dashboardID: InsightsDashboardID, startType: InsightsTabStartType) {
    endSpanWithAttributes(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB, {
        [CONST.TELEMETRY.ATTRIBUTE_DASHBOARD]: dashboardID,
        [CONST.TELEMETRY.ATTRIBUTE_START_TYPE]: startType,
    });
}

function endInsightsDashboardContentLoadSpan(dashboardID: InsightsDashboardID, cacheState: InsightsCacheState) {
    endSpanWithAttributes(CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD, {
        [CONST.TELEMETRY.ATTRIBUTE_DASHBOARD]: dashboardID,
        [CONST.TELEMETRY.ATTRIBUTE_CACHE_STATE]: cacheState,
    });
}

function cancelNavigateToInsightsTabSpan() {
    cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB);
}

function cancelInsightsDashboardContentLoadSpan() {
    cancelSpan(CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD);
}

export {startInsightsDashboardContentLoadSpan, endNavigateToInsightsTabSpan, endInsightsDashboardContentLoadSpan, cancelNavigateToInsightsTabSpan, cancelInsightsDashboardContentLoadSpan};
export type {InsightsTabStartType, InsightsCacheState};
