/**
 * Requests the Insights dashboard and ends its spans when the dashboard comes on screen. It is a separate component so a
 * focus change re-renders only this component and not the whole dashboard, which re-renders all of its charts.
 */
import useIsTabVisible from '@hooks/useIsTabVisible';

import SCREENS from '@src/SCREENS';
import type {InsightsDashboardID} from '@src/types/onyx';

import type {RefObject} from 'react';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

import type {InsightsFilters} from './insightsFilters';
import type {InsightsDashboardChart, InsightsDashboardState} from './resolveDashboardState';

import useInsightsDashboardSpans from './useInsightsDashboardSpans';

type InsightsDashboardVisibilityTrackerProps = {
    dashboardID: InsightsDashboardID;

    /** Changes whenever the dashboard needs a new request: the dashboard, its query hash, bucket, snapshot hashes or the network state */
    requestKey: string;
    isOffline: boolean;

    /** Whether the dashboard still has to build its charts, which the request and the end of the spans wait for */
    isChartBuildPending: boolean;

    /** Whether Search replaced the rows of the headline chart, so it needs a refresh */
    shouldRefreshHeadline: boolean;

    shouldLoadQuickSpendHistory: boolean;

    /** Sends GetInsights for the dashboard on screen */
    requestDashboard: (isQuickSpendHistoryRefresh?: boolean) => void;

    /** Result of `getInsightsLoadKey` for what the dashboard currently renders */
    loadKey: string;
    state: InsightsDashboardState;
    charts: InsightsDashboardChart[];
    filters: InsightsFilters;

    /** Counts the requests the dashboard sent while a failure was stored */
    failureRetryCountRef: RefObject<number>;
};

function InsightsDashboardVisibilityTracker({
    dashboardID,
    requestKey,
    isOffline,
    isChartBuildPending,
    shouldRefreshHeadline,
    shouldLoadQuickSpendHistory,
    requestDashboard,
    loadKey,
    state,
    charts,
    filters,
    failureRetryCountRef,
}: InsightsDashboardVisibilityTrackerProps) {
    const isFocused = useIsFocused();
    const isDashboardVisible = useIsTabVisible(SCREENS.INSIGHTS);
    const previousRequestConditionsRef = useRef<{key: string; isFocused: boolean} | undefined>(undefined);

    const onRequestConditionsChanged = useEffectEvent((isQuickSpendHistoryRefresh: boolean) => {
        requestDashboard(isQuickSpendHistoryRefresh);
    });

    const requestConditionsKey = [requestKey, isDashboardVisible, isFocused].join(':');
    useEffect(() => {
        // The Onyx updates of a request would interrupt the deferred chart build and start it over
        if (isChartBuildPending) {
            return;
        }
        const previous = previousRequestConditionsRef.current;
        previousRequestConditionsRef.current = {key: requestConditionsKey, isFocused};
        // Opening a side panel can leave the dashboard visible. Refetch on close, since the panel may have changed expenses.
        if (!isDashboardVisible || (previous?.isFocused && !isFocused)) {
            return;
        }
        if (previous?.key !== requestConditionsKey || (isFocused && shouldRefreshHeadline)) {
            onRequestConditionsChanged(false);
            return;
        }
        if (isFocused && shouldLoadQuickSpendHistory) {
            onRequestConditionsChanged(true);
        }
    }, [requestConditionsKey, isChartBuildPending, shouldRefreshHeadline, shouldLoadQuickSpendHistory, isDashboardVisible, isFocused]);

    // Kept below the request effect, so the effect in here sees a request sent in the same commit
    useInsightsDashboardSpans({dashboardID, loadKey, state, charts, filters, isDashboardVisible, isOffline, isChartBuildPending, failureRetryCountRef});

    return null;
}

export default InsightsDashboardVisibilityTracker;
