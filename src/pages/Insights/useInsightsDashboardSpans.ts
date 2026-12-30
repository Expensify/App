/** Ends or cancels the Insights spans from what the dashboard has on screen. They start at a tap on the Insights tab or at a dashboard or filter selection. */
import {getSpan} from '@libs/telemetry/activeSpans';
import type {InsightsTabStartType} from '@libs/telemetry/insightsDashboardSpans';
import {
    cancelInsightsDashboardContentLoadSpan,
    cancelNavigateToInsightsTabSpan,
    endInsightsDashboardContentLoadSpan,
    endNavigateToInsightsTabSpan,
} from '@libs/telemetry/insightsDashboardSpans';

import CONST from '@src/CONST';
import type {InsightsDashboardID, InsightsExclusions, InsightsSortOrders} from '@src/types/onyx';

import type {Span} from '@sentry/core';
import type {RefObject} from 'react';

import {useEffect, useRef} from 'react';

import type {InsightsViolationStages} from './dashboardSpecs';
import type {InsightsFilters} from './insightsFilters';
import type {InsightsHandledByStages} from './insightsHandledByStage';
import type {InsightsDashboardChart, InsightsDashboardState} from './resolveDashboardState';

import {INSIGHTS_DASHBOARD_STATE, isDashboardContentVisible} from './resolveDashboardState';

const STATES_WITHOUT_CONTENT = new Set<InsightsDashboardState>([
    INSIGHTS_DASHBOARD_STATE.ERROR,
    INSIGHTS_DASHBOARD_STATE.STALE,
    INSIGHTS_DASHBOARD_STATE.OFFLINE,
    INSIGHTS_DASHBOARD_STATE.UPSELL,
]);

type UseInsightsDashboardSpansParams = {
    dashboardID: InsightsDashboardID;

    /** Result of `getInsightsLoadKey` for what the dashboard currently renders */
    loadKey: string;
    state: InsightsDashboardState;
    charts: InsightsDashboardChart[];

    /** Filters the dashboard renders, whose compare mode decides what data a chart waits for */
    filters: InsightsFilters;

    /** Whether the dashboard is on screen, since a load cannot finish in front of the user while it is hidden */
    isDashboardVisible: boolean;
    isOffline: boolean;

    /** Whether the charts still have to be built, so the spans run on although the data or an earlier failure is there */
    isChartBuildPending: boolean;

    /** Counts the requests the dashboard sent while a failure was stored. */
    failureRetryCountRef: RefObject<number>;
};

type TrackedLoad = {
    loadKey: string;

    /** Dashboard the load belongs to, since a span only carries over to another load of the same dashboard */
    dashboardID: InsightsDashboardID;

    /** Content load span that measures this load, undefined when no selection started one */
    span: Span | undefined;

    /** Whether the dashboard already had its data when the user made the selection */
    isCached: boolean;
};

type TrackedTabVisit = {
    span: Span;

    /** Settled right after the tap, before a response makes a cold start look warm */
    startType: InsightsTabStartType;
};

/** Builds a key that changes with every dashboard, filter, stage, exclusion and sort order selection, so a span can be matched to its load. Exclusions are undefined until Onyx reads them, which the key treats as none. */
function getInsightsLoadKey(
    dashboardID: InsightsDashboardID,
    filters: InsightsFilters,
    violationStages: InsightsViolationStages,
    exclusions: InsightsExclusions | undefined,
    pickedHandledByStages: InsightsHandledByStages,
    sortOrders: InsightsSortOrders = {},
): string {
    return JSON.stringify([dashboardID, filters, violationStages, exclusions ?? {}, pickedHandledByStages, sortOrders]);
}

function getTabStartType(isContentVisible: boolean, hasShownContent: boolean): InsightsTabStartType {
    if (!isContentVisible) {
        return CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.COLD;
    }
    return hasShownContent ? CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_SUBSEQUENT : CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_FIRST;
}

function useInsightsDashboardSpans({
    dashboardID,
    loadKey,
    state,
    charts,
    filters,
    isDashboardVisible,
    isOffline,
    isChartBuildPending,
    failureRetryCountRef,
}: UseInsightsDashboardSpansParams) {
    const isContentVisible = isDashboardContentVisible(state, charts, filters);
    const isContentUnavailable = STATES_WITHOUT_CONTENT.has(state) || (isOffline && !isContentVisible);
    const isRequestFailed = state === INSIGHTS_DASHBOARD_STATE.ERROR || state === INSIGHTS_DASHBOARD_STATE.STALE;
    const hasShownContentRef = useRef(false);
    const loadRef = useRef<TrackedLoad | undefined>(undefined);
    const tabVisitRef = useRef<TrackedTabVisit | undefined>(undefined);
    const settledFailureRetryCountRef = useRef(0);

    useEffect(() => {
        if (!isDashboardVisible) {
            return;
        }
        // No failure is on screen, so one that shows up from here on comes from the latest request
        if (!isRequestFailed) {
            settledFailureRetryCountRef.current = failureRetryCountRef.current;
        }
        const tabSpan = getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB);
        const activeContentLoadSpan = getSpan(CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD);

        const previousLoad = loadRef.current;
        const isSpanOfPreviousLoad = !!activeContentLoadSpan && activeContentLoadSpan === previousLoad?.span;
        // Another dashboard opened without a selection, such as from a link, so the span would end on a load it did not measure
        const isSelectionAbandoned = isSpanOfPreviousLoad && previousLoad.dashboardID !== dashboardID;
        if (isSelectionAbandoned) {
            cancelInsightsDashboardContentLoadSpan();
        }
        const contentLoadSpan = isSelectionAbandoned ? undefined : activeContentLoadSpan;

        // The span is tied to its load when the new key first renders
        const isSameSelection = isSpanOfPreviousLoad && !isSelectionAbandoned;
        const load = previousLoad?.loadKey === loadKey ? previousLoad : {loadKey, dashboardID, span: contentLoadSpan, isCached: isSameSelection ? previousLoad.isCached : isContentVisible};
        loadRef.current = load;
        const isContentLoadSpanForThisLoad = !!contentLoadSpan && contentLoadSpan === load.span;

        const previousTabVisit = tabVisitRef.current;
        const tabVisit = tabSpan && tabSpan !== previousTabVisit?.span ? {span: tabSpan, startType: getTabStartType(isContentVisible, hasShownContentRef.current)} : previousTabVisit;
        tabVisitRef.current = tabVisit;

        // The cache state and start type above depend only on the data, so a load that has its data but waits for the build still counts as warm.
        // The request also waits for the build, so a failure on screen until then is an earlier one that the request can still replace.
        if (isChartBuildPending) {
            return;
        }
        if (isContentVisible) {
            hasShownContentRef.current = true;
            if (tabSpan && tabVisit) {
                endNavigateToInsightsTabSpan(dashboardID, tabVisit.startType);
            }
            if (isContentLoadSpanForThisLoad) {
                endInsightsDashboardContentLoadSpan(dashboardID, load.isCached ? CONST.TELEMETRY.INSIGHTS_CACHE_STATE.WARM : CONST.TELEMETRY.INSIGHTS_CACHE_STATE.COLD);
            }
            return;
        }
        // A failure from an earlier request is still on screen while the request that replaces it runs, so the spans wait for that request
        const isWaitingForRetry = isRequestFailed && failureRetryCountRef.current !== settledFailureRetryCountRef.current;
        if (!isContentUnavailable || isWaitingForRetry) {
            return;
        }
        cancelNavigateToInsightsTabSpan();
        if (isContentLoadSpanForThisLoad) {
            cancelInsightsDashboardContentLoadSpan();
        }
    }, [dashboardID, loadKey, isContentVisible, isChartBuildPending, isContentUnavailable, isRequestFailed, isDashboardVisible, failureRetryCountRef]);

    // Hiding or unmounting the dashboard cancels its spans. A tab span from a new tap is kept.
    useEffect(() => {
        if (!isDashboardVisible) {
            return;
        }
        return () => {
            const tabSpan = getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB);
            if (tabSpan && tabSpan === tabVisitRef.current?.span) {
                cancelNavigateToInsightsTabSpan();
            }
            cancelInsightsDashboardContentLoadSpan();
        };
    }, [isDashboardVisible]);
}

export default useInsightsDashboardSpans;
export {getInsightsLoadKey};
