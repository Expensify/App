import ActivityIndicator from '@components/ActivityIndicator';
import BlockingView from '@components/BlockingViews/BlockingView';
import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import ChartTooltipPortalHost from '@components/Charts/components/ChartTooltipPortalHost';
import {ChartCaptureContext} from '@components/Charts/context/ChartCaptureContext';
import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import TabRootScrollViewMarker from '@components/Navigation/TabBarBottomContent/TabRootScrollViewMarker';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import TopBar from '@components/Navigation/TopBar';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import type {SortOrder} from '@components/Search/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useShowSearchSnapshots from '@hooks/useShowSearchSnapshots';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {getInsights, saveInsightsSortOrder, saveInsightsViolationStage} from '@libs/actions/Insights';
import {rand64} from '@libs/NumberUtils';
import {isPolicyEligibleForTopTags} from '@libs/SearchUIUtils';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AIInsight, InsightsDashboard as InsightsDashboardRecord, InsightsDashboardID, InsightsGraphKey, InsightsScope, Policy} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import viewRef from '@src/types/utils/viewRef';

import type {ComponentRef} from 'react';
import type {OnyxCollection} from 'react-native-onyx';

import React, {useDeferredValue, useLayoutEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeOut, LinearTransition} from 'react-native-reanimated';

import type {InsightsChartWidgetProps} from './charts/InsightsChartWidget';
import type {InsightsPageControlsProps} from './controls/InsightsPageControls';
import type {InsightsViolationStage, InsightsViolationStages} from './dashboardSpecs';
import type {InsightsCaptureRef} from './exportInsightsDashboard/types';
import type {InsightsFilters} from './insightsFilters';
import type {InsightsHandledByStage, InsightsHandledByStages} from './insightsHandledByStage';
import type {InsightsDashboardChart, InsightsDashboardState} from './resolveDashboardState';

import getInsightsAICardRowContent from './ai/getInsightsAICardRowContent';
import InsightsAICardRow from './ai/InsightsAICardRow';
import useIsAIRowShown from './ai/useIsAIRowShown';
import useShownAIInsights from './ai/useShownAIInsights';
import InsightsChartWidget from './charts/InsightsChartWidget';
import InsightsFutureExpensesNote from './charts/InsightsFutureExpensesNote';
import shouldShowInsightsFutureExpensesNote from './charts/shouldShowInsightsFutureExpensesNote';
import InsightsFlatNavControls from './controls/InsightsFlatNavControls';
import InsightsHandledByStageControl from './controls/InsightsHandledByStageControl';
import InsightsMobileControls from './controls/InsightsMobileControls';
import InsightsPageControls from './controls/InsightsPageControls';
import InsightsSortOrderControl from './controls/InsightsSortOrderControl';
import InsightsTagLevelControl from './controls/InsightsTagLevelControl';
import useShouldShowInsightsWorkspaceControl from './controls/useShouldShowInsightsWorkspaceControl';
import INSIGHTS_DASHBOARD_SPECS, {getControlPlanCoverage, getPoliciesInScope, getScopeEligibility, getViolationStage, isPolicyIDInScope, shouldUpsellControlPlan} from './dashboardSpecs';
import InsightsDashboardVisibilityTracker from './InsightsDashboardVisibilityTracker';
import {getExclusionsByGraph} from './insightsExclusions';
import {getQueryGroupBy, getShownGroupBy} from './insightsGroupByUtils';
import {resolveHandledByStages} from './insightsHandledByStage';
import buildInsightsJsonQuery from './insightsQueries';
import {getSelectedSortOrders, getSortOrderSearchKey} from './insightsSortOrders';
import InsightsTabSelector from './InsightsTabSelector';
import {isTagLevelFallbackPending} from './insightsTagLevels';
import {getSavedViolationStages, getViolationStageSearchKey} from './insightsViolationStages';
import QuickSpendInsights from './QuickSpendInsights';
import {getDashboardState, hasDashboardResponse, hasSnapshotExpenses, INSIGHTS_DASHBOARD_STATE, isDashboardContentVisible} from './resolveDashboardState';
import InsightsEmptyState from './states/InsightsEmptyState';
import InsightsNoExpensesState from './states/InsightsNoExpensesState';
import InsightsUpsellState from './states/InsightsUpsellState';
import useInsightsDashboardCharts from './useInsightsDashboardCharts';
import useInsightsDashboardQuery from './useInsightsDashboardQuery';
import {getInsightsLoadKey} from './useInsightsDashboardSpans';
import useInsightsExport from './useInsightsExport';
import useInsightsFilters from './useInsightsFilters';
import useInsightsLastDay from './useInsightsLastDay';
import useInsightsTagLevelOptions from './useInsightsTagLevelOptions';
import useReusableAverageGraph from './useReusableAverageGraph';
import useShouldUseInsightsChipControls from './useShouldUseInsightsChipControls';

const INSIGHTS_ROW_LAYOUT_TRANSITION = LinearTransition.duration(CONST.ANIMATED_TRANSITION);
// Fades in while the charts slide down, so they don't cover the row as it appears.
const INSIGHTS_ROW_ENTERING = FadeIn.duration(CONST.ANIMATED_TRANSITION);
const LOADING_CONTENT_KEY = 'loading';
const HIDDEN_CONTENT_KEY = 'hidden';

/** Stages shown until Onyx reads the saved ones. With getEmptyObject() as the default here, the React Compiler check reported lost caching. */
const NO_VIOLATION_STAGES: InsightsViolationStages = {};

type InsightsDashboardContentProps = {
    dashboardID: InsightsDashboardID;
    loadKey: string;
    state: InsightsDashboardState;
    aiInsights: AIInsight[] | undefined;
    insightsScope: InsightsScope;

    /** Whether the last request for the dashboard failed */
    hasFailedToLoad: boolean;

    /** Data of every chart, which decides whether the AI row shows. The chart cards themselves are children. */
    charts: InsightsDashboardChart[];

    /** Page-level filters every chart on the dashboard is narrowed by */
    filters: InsightsFilters;

    /** Workspaces in scope the upsell's CTA can start the upgrade flow on */
    upgradeablePolicyIDs: string[];

    /** Called by the retry button to request the dashboard again */
    onRetry: () => void;

    /** Ref on the scrolling dashboard content so the export includes cards below the fold */
    captureRef: InsightsCaptureRef;

    /** Chart sections and any controls that scroll with the dashboard on narrow layouts. */
    children?: React.ReactNode;
};

/** Marks the controls that can appear even when the dashboard has no charts to show. */
function InsightsDashboardContentControls({children}: React.PropsWithChildren) {
    return children;
}

/** Splits the charts into sections: a full-width chart on its own, or the charts between two full-width ones, which share a two-column grid */
function getDashboardSections(charts: InsightsDashboardChart[], shouldUseNarrowLayout: boolean): Array<InsightsDashboardChart | InsightsDashboardChart[]> {
    const isGridChart = (chart: InsightsDashboardChart | undefined) => !!chart && !chart.chart.isFullWidth;
    const isAloneInGrid = (index: number) => isGridChart(charts.at(index)) && (index === 0 || !isGridChart(charts.at(index - 1))) && !isGridChart(charts.at(index + 1));
    // A two-column grid with one chart leaves half a row empty, so on wide layouts that chart moves to the bottom, where the gap ends the page
    const orderedCharts = shouldUseNarrowLayout ? charts : [...charts.filter((chart, index) => !isAloneInGrid(index)), ...charts.filter((chart, index) => isAloneInGrid(index))];

    const sections: Array<InsightsDashboardChart | InsightsDashboardChart[]> = [];
    for (const chart of orderedCharts) {
        const lastSection = sections.at(-1);
        if (!chart.chart.isFullWidth && Array.isArray(lastSection)) {
            lastSection.push(chart);
        } else {
            sections.push(chart.chart.isFullWidth ? chart : [chart]);
        }
    }
    return sections;
}

function InsightsDashboardContent({
    dashboardID,
    loadKey,
    state,
    aiInsights,
    insightsScope,
    hasFailedToLoad,
    charts,
    filters,
    upgradeablePolicyIDs,
    onRetry,
    captureRef,
    children,
}: InsightsDashboardContentProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isOffline} = useNetwork();
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    const aiRowContent = getInsightsAICardRowContent(aiInsights, hasFailedToLoad, isOffline);
    const isAIRowShown = useIsAIRowShown(charts, filters, aiRowContent);
    const aiRowContentKey = isAIRowShown ? (aiRowContent?.map(({id}) => id).join(',') ?? LOADING_CONTENT_KEY) : HIDDEN_CONTENT_KEY;
    const previousAIRowContentKey = usePrevious(aiRowContentKey);
    const previousLoadKey = usePrevious(loadKey);
    // Only animate AI-row updates within the same load, not dashboard switches, filter changes or resizes.
    const layoutTransition = !isReducedMotionEnabled && previousLoadKey === loadKey && previousAIRowContentKey !== aiRowContentKey ? INSIGHTS_ROW_LAYOUT_TRANSITION : undefined;
    const icons = useMemoizedLazyExpensifyIcons(['OfflineCloud']);
    const triggerScrollEvent = useScrollEventEmitter();
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    // Switching tabs doesn't remount the ScrollView, so it keeps the old scroll offset. Reset it on dashboardID change; a `key` would replay the fade animation.
    useLayoutEffect(() => {
        scrollViewRef.current?.scrollTo({y: 0, animated: false});
    }, [dashboardID]);
    const shouldShowStandInView = state === INSIGHTS_DASHBOARD_STATE.NO_EXPENSES || state === INSIGHTS_DASHBOARD_STATE.EMPTY || state === INSIGHTS_DASHBOARD_STATE.UPSELL;
    const scrollProps = useTabRootScrollProps(shouldShowStandInView ? [styles.flexGrow1, styles.flexShrink0] : [styles.flexGrow1, !shouldUseNarrowLayout && pageGutter, styles.pb5], {
        hasBottomSafeAreaPadding: true,
        hasOfflineIndicatorPadding: true,
        fillsVisibleArea: shouldShowStandInView,
    });

    const controls: React.ReactNode[] = [];
    const chartSections: React.ReactNode[] = [];
    for (const child of React.Children.toArray(children)) {
        if (React.isValidElement(child) && child.type === InsightsDashboardContentControls) {
            controls.push(child);
        } else {
            chartSections.push(child);
        }
    }

    const didRequestFail = state === INSIGHTS_DASHBOARD_STATE.ERROR || state === INSIGHTS_DASHBOARD_STATE.STALE;

    if (didRequestFail) {
        const failureViewByState = {
            [INSIGHTS_DASHBOARD_STATE.STALE]: {
                title: translate('search.searchResults.staleResults.title'),
                subtitle: translate('search.searchResults.staleResults.subtitle'),
                illustration: 'ChartSync',
                illustrationWidth: variables.iconSizeUltraLarge,
                illustrationHeight: variables.iconSizeUltraLarge,
                buttonTranslationKey: 'search.searchResults.staleResults.buttonText',
            },
            [INSIGHTS_DASHBOARD_STATE.ERROR]: {
                title: translate('errorPage.title', {
                    isBreakLine: shouldUseNarrowLayout,
                }),
                subtitle: translate('errorPage.subtitle'),
                buttonTranslationKey: 'common.tryAgain',
            },
        } as const;
        return (
            <>
                {controls}
                <View
                    ref={viewRef(captureRef)}
                    collapsable={false}
                    style={styles.flex1}
                >
                    <FullPageErrorView
                        shouldShow
                        onButtonPress={onRetry}
                        {...failureViewByState[state]}
                    />
                </View>
            </>
        );
    }

    if (state === INSIGHTS_DASHBOARD_STATE.OFFLINE) {
        return (
            <>
                {controls}
                <View
                    ref={viewRef(captureRef)}
                    collapsable={false}
                    style={styles.flex1}
                >
                    <BlockingView
                        icon={icons.OfflineCloud}
                        iconColor={theme.offline}
                        title={translate('common.youAppearToBeOffline')}
                        titleStyles={[styles.mt0, styles.mb2]}
                        subtitle={translate('common.thisFeatureRequiresInternet')}
                        subtitleStyle={styles.textSupporting}
                        containerStyle={styles.gap5}
                        addBottomSafeAreaPadding
                        addOfflineIndicatorBottomSafeAreaPadding
                    />
                </View>
            </>
        );
    }

    if (state === INSIGHTS_DASHBOARD_STATE.LOADING) {
        return (
            <>
                {controls}
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator size="large" />
                </View>
            </>
        );
    }

    if (shouldShowStandInView) {
        return (
            <TabRootScrollViewMarker>
                <ScrollView
                    ref={scrollViewRef}
                    {...scrollProps}
                    addBottomSafeAreaPadding
                >
                    {controls}
                    <View
                        ref={viewRef(captureRef)}
                        collapsable={false}
                        style={styles.flexGrow1}
                    >
                        {state === INSIGHTS_DASHBOARD_STATE.UPSELL && <InsightsUpsellState upgradeablePolicyIDs={upgradeablePolicyIDs} />}
                        {state === INSIGHTS_DASHBOARD_STATE.NO_EXPENSES && <InsightsNoExpensesState />}
                        {state === INSIGHTS_DASHBOARD_STATE.EMPTY && <InsightsEmptyState />}
                    </View>
                </ScrollView>
            </TabRootScrollViewMarker>
        );
    }

    return (
        <TabRootScrollViewMarker>
            <ScrollView
                ref={scrollViewRef}
                style={styles.insightsDashboardScrollView}
                onScroll={triggerScrollEvent}
                scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                {...scrollProps}
                addBottomSafeAreaPadding
                removeClippedSubviews={false}
            >
                {controls}
                <View
                    ref={viewRef(captureRef)}
                    collapsable={false}
                    style={[styles.insightsDashboardLayout(shouldUseNarrowLayout), shouldUseNarrowLayout && pageGutter]}
                >
                    {isAIRowShown && (
                        <Animated.View
                            layout={layoutTransition}
                            entering={layoutTransition ? INSIGHTS_ROW_ENTERING : undefined}
                        >
                            <InsightsAICardRow
                                insights={aiInsights}
                                insightsScope={insightsScope}
                                hasFailedToLoad={hasFailedToLoad}
                            />
                        </Animated.View>
                    )}
                    {/* Web layout transitions move each view visually, so the charts need their own transition when the row resizes. */}
                    <Animated.View
                        layout={layoutTransition}
                        style={styles.insightsDashboardLayout(shouldUseNarrowLayout)}
                    >
                        {chartSections}
                    </Animated.View>
                </View>
            </ScrollView>
        </TabRootScrollViewMarker>
    );
}

/** Checks whether GetInsights has responded for any dashboard or filters. */
function hasStoredDashboardResponse(dashboards: OnyxCollection<InsightsDashboardRecord>): boolean {
    return Object.values(dashboards ?? {}).some(hasDashboardResponse);
}

function useInsightsDashboardPageControls(
    state: InsightsDashboardState,
    {filters, defaultFilters, onChange, isPolicyAvailable, captureRef, onExport, isExporting, isExportDisabled, shouldShowWorkspaceControl}: InsightsPageControlsProps,
) {
    // Flat navigation already lists the dashboards, while mobile keeps the tabs and uses filter chips.
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();
    const shouldUseChipControls = useShouldUseInsightsChipControls();
    const shouldShowPageControls = state !== INSIGHTS_DASHBOARD_STATE.NO_EXPENSES && state !== INSIGHTS_DASHBOARD_STATE.LOADING;
    const pageControlsProps = {filters, defaultFilters, onChange, isPolicyAvailable, captureRef, onExport, isExporting, isExportDisabled};
    let pageControls: React.ReactNode = null;
    if (shouldShowPageControls && shouldUseFlatNavigationBar) {
        pageControls = <InsightsFlatNavControls {...pageControlsProps} />;
    } else if (shouldShowPageControls && shouldUseChipControls) {
        pageControls = (
            <InsightsMobileControls
                filters={filters}
                defaultFilters={defaultFilters}
                onChange={onChange}
                isPolicyAvailable={isPolicyAvailable}
            />
        );
    } else if (shouldShowPageControls) {
        pageControls = (
            <InsightsPageControls
                {...pageControlsProps}
                shouldShowWorkspaceControl={shouldShowWorkspaceControl}
            />
        );
    }
    return {pageControls, shouldUseFlatNavigationBar};
}

function InsightsDashboard({dashboardID, accessibleDashboards}: {dashboardID: InsightsDashboardID; accessibleDashboards: InsightsDashboardID[]}) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {translate, numberFormat} = useLocalize();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.INSIGHTS);
    const {isOffline} = useNetwork();
    const {login} = useCurrentUserPersonalDetails();
    // Building the charts takes most of a dashboard switch, so the tab, the controls and the cards render first and the charts follow in a render React can interrupt
    // Defers a new object per switch and not the ID, because going back to a dashboard before the other one's charts are built would find its own ID there and build its charts right away
    const [dashboardVisit, setDashboardVisit] = useState({dashboardID});
    if (dashboardVisit.dashboardID !== dashboardID) {
        setDashboardVisit({dashboardID});
    }
    const isChartBuildPending = useDeferredValue(dashboardVisit, null) !== dashboardVisit;
    const isSpendDashboard = dashboardID === CONST.INSIGHTS.DASHBOARD.SPEND;
    // Both policy selectors return IDs and chart keys rather than policies, so a policy write that changes none of them doesn't render the dashboard
    const [policyIndex] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) =>
            policies && {
                controlPlanCoverage: getControlPlanCoverage(dashboardID, policies, login),
                tagEligiblePolicyIDs: isSpendDashboard
                    ? getPoliciesInScope(policies, [])
                          .filter(isPolicyEligibleForTopTags)
                          .map(({id}) => id)
                    : [],
            },
    });
    const arePoliciesLoaded = policyIndex !== undefined;
    // Checked against the next filters, because a workspace change can turn the upsell on or off
    const {filters, defaultFilters, setFilters} = useInsightsFilters(dashboardID, (next) => arePoliciesLoaded && shouldUpsellControlPlan(policyIndex.controlPlanCoverage, next.policyIDs));
    const [selectedScopeEligibility] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => getScopeEligibility(dashboardID, policies, filters.policyIDs, login),
    });
    // Until Onyx reads the policies, only the charts and stages that need no eligible workspace are shown
    const scopeEligibility = selectedScopeEligibility ?? getScopeEligibility(dashboardID, undefined, filters.policyIDs, login);
    const {headerRef, controlsRef, contentRef, isExporting, isLoading: isChartLoading, exportDashboard, copyChartImage, captureContext} = useInsightsExport(dashboardID, filters);
    // Kept on screen only. The pick is resolved against the stages the workspaces in scope offer before it reaches the query.
    const [pickedHandledByStages, setPickedHandledByStages] = useState<InsightsHandledByStages>({});
    const {
        headlineChart: headlineSpec,
        supportingCharts: supportingSpecs,
        isPolicyEligible: isDashboardPolicyEligible,
        queryType,
        countDimension,
        supportsDrillIn,
    } = INSIGHTS_DASHBOARD_SPECS[dashboardID];
    // Covers every ranking chart of the dashboard, even one hidden for the workspaces in scope, because the backend skips AI cards about any excluded item
    const rankingGraphKeys = [headlineSpec, ...supportingSpecs].filter((chart) => !!chart.rankedItems).map((chart) => chart.graphKey);
    const [exclusions] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getExclusionsByGraph(searchFilters, rankingGraphKeys)});
    const violationStageGraphKeys = [headlineSpec, ...supportingSpecs].filter((chart) => chart.hasViolationStageControl).map((chart) => chart.graphKey);
    // Each chart's violation stage is saved apart from the dashboard's filters, because GetInsights doesn't save it. The dashboard's hash includes the stage, so each stage keeps its own entry.
    const [violationStages = NO_VIOLATION_STAGES] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {
        selector: (searchFilters) => getSavedViolationStages(searchFilters, violationStageGraphKeys),
    });
    const isPolicyAvailable = isDashboardPolicyEligible ? (policy: Policy) => isDashboardPolicyEligible(policy, login) : undefined;
    const shouldShowWorkspaceControl = useShouldShowInsightsWorkspaceControl(isPolicyAvailable);
    const {handledByStageOptions} = scopeEligibility;
    // Settled from the policies already in Onyx, so the charts are never requested for a dashboard the upsell stands in for
    const shouldUpsell = arePoliciesLoaded && shouldUpsellControlPlan(policyIndex.controlPlanCoverage, filters.policyIDs);
    const upgradeablePolicyIDs = shouldUpsell ? scopeEligibility.upgradeablePolicyIDs : [];
    const {visibleGraphKeys} = scopeEligibility;
    const [sortOrders] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {
        selector: (searchFilters) =>
            getSelectedSortOrders(
                searchFilters,
                supportingSpecs.filter(({graphKey}) => visibleGraphKeys.includes(graphKey)),
            ),
    });
    const lastDay = useInsightsLastDay();
    const {
        eligibleCharts,
        handledByStages,
        query,
        snapshotHashesKey: snapshotHashes,
    } = useInsightsDashboardQuery({
        dashboardID,
        shouldBuildQuery: arePoliciesLoaded && !shouldUpsell,
        filters,
        visibleGraphKeys,
        violationStages,
        exclusions,
        pickedHandledByStages,
        handledByStageOptions,
        lastDay,
        sortOrders,
    });
    const hash = query?.hash;
    const [dashboard] = useOnyx(`${ONYXKEYS.COLLECTION.INSIGHTS}${dashboardID}_${hash}`);
    const loadKey = getInsightsLoadKey(dashboardID, filters, violationStages, exclusions, pickedHandledByStages, sortOrders);
    // A dashboard shows several snapshots at once, which must stay cached even when they outnumber the cap
    useShowSearchSnapshots(query?.snapshotHashes);
    // The bucket actually queried, which Running total resolves to a real day/month bucket. Toggling Running total alone leaves this unchanged, so it stays a client-side transform with no refetch.
    const queryGroupBy = getQueryGroupBy(filters);

    const [lastRequest, setLastRequest] = useState<{hash: number; requestID: string}>();
    // Counts the requests sent while a failure was stored, so the spans can tell that earlier failure from the failure of the request itself
    const failureRetryCountRef = useRef(0);

    const requestDashboard = (isQuickSpendHistoryRefresh = false) => {
        if (!query || hash === undefined || isOffline) {
            return;
        }
        const requestID = rand64();
        if (!isQuickSpendHistoryRefresh) {
            if (!isEmptyObject(dashboard?.errors)) {
                failureRetryCountRef.current += 1;
            }
            setLastRequest({hash, requestID});
        }
        getInsights(dashboardID, hash, query.jsonQuery, query.snapshotHashes, queryType, requestID, query.inputQuery, {isQuickSpendHistoryRefresh});
    };
    const retryDashboard = () => requestDashboard();
    // Include the snapshot hashes because the dashboard hash does not cover the effective bucket or eligible charts.
    const requestKey = [dashboardID, hash, queryGroupBy, snapshotHashes, isOffline].join(':');

    const [responseTagLevels] = useOnyx(`${ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS}${dashboardID}_${hash}`);
    // A stored response can predate a workspace's new tag levels, so the selected level is only checked against the levels the response to the latest request for these filters listed.
    const hasLatestResponse = !!lastRequest && lastRequest.hash === hash && responseTagLevels?.requestID === lastRequest.requestID;
    const [hasLoadedBefore = false] = useOnyx(ONYXKEYS.COLLECTION.INSIGHTS, {
        selector: hasStoredDashboardResponse,
    });
    const isCurrentDashboardLoaded = hasDashboardResponse(dashboard);
    const {getReusableAverageGraph, reusableAsOfDate} = useReusableAverageGraph({dashboardID, hash, isCurrentDashboardLoaded, filters, violationStages, exclusions});
    const shownAIInsights = useShownAIInsights(dashboardID, filters, dashboard);
    const {options: tagLevelOptions, knownTagLevels} = useInsightsTagLevelOptions({
        respondedTagLevels: hasLatestResponse ? responseTagLevels.tagLevels : undefined,
        policyIDs: filters.policyIDs,
        tagPolicyIDs: (policyIndex?.tagEligiblePolicyIDs ?? []).filter((policyID) => isPolicyIDInScope(policyID, filters.policyIDs)),
        selectedTagLevel: filters.tagLevel,
        canChangeFilters: !isExporting,
        setFilters,
    });
    const canWaitForDashboard = !isOffline && isEmptyObject(dashboard?.errors) && !dashboard?.responseJsonCode;
    // The response for a level no workspace in scope has holds no tagged expenses, so Top tags shows its loading state instead of an empty chart until the level falls back and its data arrives. A stored response can be older than the chart's cached data, so data the chart already has stays on screen.
    // Until the response to the latest request arrives, the levels known for these workspaces decide it, since Top tags can show data cached under other filters, such as another headline grouping.
    const isTopTagsWaitingForLevel = isTagLevelFallbackPending(
        hasLatestResponse ? responseTagLevels.tagLevels : (knownTagLevels ?? dashboard?.tagLevels),
        filters.tagLevel,
        canWaitForDashboard,
    );
    // A cached chart can appear before its summary arrives. Don't keep the skeleton up offline or after a failed request.
    const shouldWaitForSummary = canWaitForDashboard && !isCurrentDashboardLoaded;
    const charts = useInsightsDashboardCharts({
        dashboardID,
        query,
        eligibleCharts,
        filters,
        violationStages,
        handledByStages,
        exclusions,
        sortOrders,
        lastDay,
        graphs: dashboard?.graphs,
        insightsResponseID: dashboard?.insightsResponseID,
        isCurrentDashboardLoaded,
        getReusableAverageGraph,
        scopeEligibility,
        shouldWaitForSummary,
        isTopTagsWaitingForLevel,
    });
    const [headlineChart, ...supportingCharts] = charts;
    const currentPeriodHasResponseID = !!headlineChart.snapshot?.insightsResponseID;
    const previousPeriodHasResponseID = !!headlineChart.previousPeriodSnapshot?.insightsResponseID;
    const hadCurrentPeriodResponseID = usePrevious(currentPeriodHasResponseID);
    const hadPreviousPeriodResponseID = usePrevious(previousPeriodHasResponseID);
    const previousHash = usePrevious(hash);
    const didLoseCurrentPeriodResponseID = hadCurrentPeriodResponseID && !currentPeriodHasResponseID && !!headlineChart.snapshot?.data;
    const didLosePreviousPeriodResponseID =
        hadPreviousPeriodResponseID && !previousPeriodHasResponseID && !!headlineChart.previousPeriodSnapshot?.data && filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD;
    // Search can replace rows without an Insights response ID. Refresh once when that happens to the chart on screen.
    const shouldRefreshHeadline = previousHash === hash && (didLoseCurrentPeriodResponseID || didLosePreviousPeriodResponseID);
    const quickSpendInsights = dashboard?.quickSpendInsights;
    // Let the current totals finish loading before refreshing solely for Average.
    const shouldLoadQuickSpendHistory =
        filters.compare === CONST.SEARCH.COMPARE.AVERAGE && !!quickSpendInsights && !quickSpendInsights.totals.history && (lastRequest?.hash !== hash || hasLatestResponse);
    const state = getDashboardState(dashboard, isOffline, charts, shouldUpsell, hasLoadedBefore);

    // A selection that leaves the dashboard as it is renders nothing new, so a span started for it would have no load to end on.
    const startContentLoadSpan = (nextFilters: InsightsFilters, nextViolationStages: InsightsViolationStages, nextPickedHandledByStages: InsightsHandledByStages) => {
        // The shown grouping can differ from the stored one
        const shownLoadKey = getInsightsLoadKey(dashboardID, {...filters, groupBy: getShownGroupBy(filters)}, violationStages, exclusions, pickedHandledByStages, sortOrders);
        const nextShownLoadKey = getInsightsLoadKey(
            dashboardID,
            {...nextFilters, groupBy: getShownGroupBy(nextFilters)},
            nextViolationStages,
            exclusions,
            nextPickedHandledByStages,
            sortOrders,
        );
        if (nextShownLoadKey === shownLoadKey) {
            return;
        }
        // Without a request, a selection made before the charts show is part of the load still running, and a new span would cancel the span of that load
        if (isChartBuildPending || !isDashboardContentVisible(state, charts, filters)) {
            const nextQuery = buildInsightsJsonQuery(
                dashboardID,
                nextFilters,
                eligibleCharts,
                nextViolationStages,
                exclusions,
                resolveHandledByStages(supportingSpecs, nextPickedHandledByStages, handledByStageOptions),
                lastDay,
                sortOrders,
            );
            const needsRequest = nextQuery?.hash !== hash || nextQuery?.snapshotHashes.join(',') !== snapshotHashes || getQueryGroupBy(nextFilters) !== queryGroupBy;
            if (!needsRequest) {
                return;
            }
        }
        startInsightsDashboardContentLoadSpan();
    };
    const updateFilters = (update: Partial<InsightsFilters>) => {
        if (captureContext.isCapturing) {
            return;
        }
        startContentLoadSpan({...filters, ...update}, violationStages, pickedHandledByStages);
        setFilters(update);
    };
    const updateViolationStage = (graphKey: InsightsGraphKey, stage: InsightsViolationStage) => {
        const chartSpec = [headlineSpec, ...supportingSpecs].find((spec) => spec.graphKey === graphKey);
        const isStageAlreadyShown = !!chartSpec && getViolationStage(chartSpec, violationStages) === stage;
        if (captureContext.isCapturing || isStageAlreadyShown) {
            return;
        }
        startContentLoadSpan(filters, {...violationStages, [graphKey]: stage}, pickedHandledByStages);
        saveInsightsViolationStage(getViolationStageSearchKey(graphKey), stage);
    };
    const updateHandledByStage = (graphKey: InsightsGraphKey, stage: InsightsHandledByStage) => {
        const isStageAlreadyShown = handledByStages[graphKey] === stage;
        if (captureContext.isCapturing || isStageAlreadyShown) {
            return;
        }
        startContentLoadSpan(filters, violationStages, {...pickedHandledByStages, [graphKey]: stage});
        setPickedHandledByStages((currentStages) => ({...currentStages, [graphKey]: stage}));
    };

    const updateSortOrder = (graphKey: InsightsGraphKey, sortOrder: SortOrder) => {
        const isSortOrderAlreadyShown = charts.some(({chart}) => chart.graphKey === graphKey && chart.sortOrder === sortOrder);
        if (isExporting || isSortOrderAlreadyShown) {
            return;
        }
        startInsightsDashboardContentLoadSpan();
        saveInsightsSortOrder(getSortOrderSearchKey(graphKey), sortOrder);
    };

    const {pageControls, shouldUseFlatNavigationBar} = useInsightsDashboardPageControls(state, {
        filters,
        defaultFilters,
        onChange: updateFilters,
        isPolicyAvailable,
        captureRef: controlsRef,
        onExport: exportDashboard,
        isExporting,
        isExportDisabled: isChartBuildPending || isChartLoading || captureContext.isCapturing,
        shouldShowWorkspaceControl,
    });

    const tabSelector =
        !shouldUseFlatNavigationBar && accessibleDashboards.length > 1 ? (
            <InsightsTabSelector
                activeDashboardID={dashboardID}
                dashboardIDs={accessibleDashboards}
            />
        ) : null;

    const dashboardControls = shouldUseNarrowLayout ? (
        <>
            {!!tabSelector && <View style={[pageGutter, styles.pb3]}>{tabSelector}</View>}
            {pageControls}
        </>
    ) : (
        (!!tabSelector || !!pageControls) && (
            <View style={[pageGutter, styles.pb5, styles.insightsPageControlsContainer]}>
                <View
                    style={[
                        styles.centeredContentWidthLimiter,
                        styles.flexRow,
                        styles.flexWrap,
                        styles.alignItemsCenter,
                        tabSelector ? styles.justifyContentBetween : styles.justifyContentEnd,
                        styles.gap2,
                    ]}
                >
                    {tabSelector}
                    {pageControls}
                </View>
            </View>
        )
    );

    const asOfDate = isCurrentDashboardLoaded ? dashboard?.asOfDate : reusableAsOfDate;
    const futureExpenses = dashboard?.futureExpenses;
    const tagLevel = filters.tagLevel ?? CONST.INSIGHTS.DEFAULT_TAG_LEVEL;
    const tagLevelName = tagLevelOptions.find(({value}) => value === tagLevel)?.label ?? translate('insightsPage.tagLevel', numberFormat(tagLevel));
    const renderChart = ({shouldShowSortOrderControl, ...chartData}: InsightsDashboardChart, isHeadline = false) => {
        const {chart, snapshot, headlineSummary, previousPeriodQueryJSON, previousPeriodSnapshot, average, isAverageLoaded} = chartData;
        const {graphKey} = chart;
        const chartChildren = [
            graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS && tagLevelOptions.length > 1 && (
                <InsightsChartWidget.Controls key="tag-level">
                    <InsightsTagLevelControl
                        tagLevel={tagLevel}
                        label={tagLevelName}
                        options={tagLevelOptions}
                        onChange={updateFilters}
                    />
                </InsightsChartWidget.Controls>
            ),
            chart.groupBy === CONST.SEARCH.GROUP_BY.HANDLED_BY && handledByStageOptions.length > 1 && (
                <InsightsChartWidget.Controls key="handled-by-stage">
                    <InsightsHandledByStageControl
                        stage={handledByStages[graphKey] ?? CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT}
                        options={handledByStageOptions}
                        onChange={(stage) => updateHandledByStage(graphKey, stage)}
                    />
                </InsightsChartWidget.Controls>
            ),
            shouldShowSortOrderControl && !!chart.sortOrder && (
                <InsightsChartWidget.Controls key="sort-order">
                    <InsightsSortOrderControl
                        sortOrder={chart.sortOrder}
                        onChange={(sortOrder) => updateSortOrder(graphKey, sortOrder)}
                    />
                </InsightsChartWidget.Controls>
            ),
            isHeadline && !!asOfDate && !!futureExpenses && shouldShowInsightsFutureExpensesNote(futureExpenses, headlineSummary) && (
                <InsightsFutureExpensesNote
                    key="future-expenses"
                    futureExpenses={futureExpenses}
                    asOfDate={asOfDate}
                    filters={filters}
                />
            ),
        ];
        const widgetProps: InsightsChartWidgetProps = {
            ...chartData,
            dashboardID,
            // Optional in the chart data but required by the widget, so the spread alone doesn't satisfy its type
            previousPeriodQueryJSON,
            previousPeriodSnapshot,
            average,
            isAverageLoaded,
            isHeadline,
            filters,
            insightsScope: shownAIInsights.scope,
            countDimension,
            supportsDrillIn,
            onRetry: retryDashboard,
            onGroupByChange: isHeadline ? updateFilters : undefined,
            violationStage: getViolationStage(chart, violationStages),
            onViolationStageChange: (stage) => updateViolationStage(graphKey, stage),
            handledByStage: handledByStages[graphKey],
            asOfDate,
            isWorkspaceControlShown: shouldShowWorkspaceControl,
            onCopyChartImage: copyChartImage,
        };

        return (
            <InsightsChartWidget
                key={graphKey}
                {...widgetProps}
            >
                {chartChildren}
                {/* Only a chart with data takes long to build, so the others show their loading, empty or error state right away */}
                {isChartBuildPending && hasSnapshotExpenses(snapshot) && <InsightsChartWidget.PendingPlot />}
            </InsightsChartWidget>
        );
    };

    const renderGrid = (gridCharts: InsightsDashboardChart[]) => {
        // Wide layout stacks the cards in two independent columns, so a short card doesn't leave a gap under it
        const columns = shouldUseNarrowLayout ? [gridCharts] : [gridCharts.filter((chart, index) => index % 2 === 0), gridCharts.filter((chart, index) => index % 2 === 1)];
        return (
            <View
                key={gridCharts.at(0)?.chart.graphKey}
                style={styles.insightsChartGrid(shouldUseNarrowLayout)}
            >
                {columns.map((columnCharts, columnIndex) => (
                    <View
                        // eslint-disable-next-line react/no-array-index-key -- columns are fixed positions
                        key={columnIndex}
                        style={[styles.flex1, styles.insightsChartColumn(shouldUseNarrowLayout)]}
                    >
                        {columnCharts.map((chart) => renderChart(chart))}
                    </View>
                ))}
            </View>
        );
    };

    return (
        <ChartCaptureContext.Provider value={captureContext}>
            <ScreenWrapper
                shouldShowOfflineIndicatorInWideScreen
                enableEdgeToEdgeBottomSafeAreaPadding={false}
                {...tabRootScreenWrapperProps}
                testID="InsightsPage"
            >
                <View
                    ref={viewRef(headerRef)}
                    collapsable={false}
                >
                    <TopBar
                        breadcrumbLabel={translate(shouldUseFlatNavigationBar ? INSIGHTS_DASHBOARD_SPECS[dashboardID].labelKey : 'common.insights')}
                        shouldDisplayHelpButton
                    />
                </View>
                {!shouldUseNarrowLayout && dashboardControls}
                <ChartTooltipPortalHost style={styles.flex1}>
                    <Animated.View
                        key={state}
                        entering={FadeIn.duration(CONST.SEARCH.ANIMATION.FADE_DURATION)}
                        exiting={FadeOut.duration(CONST.SEARCH.ANIMATION.FADE_DURATION)}
                        style={StyleSheet.absoluteFill}
                    >
                        <InsightsDashboardContent
                            dashboardID={dashboardID}
                            loadKey={loadKey}
                            state={state}
                            aiInsights={shownAIInsights.insights}
                            insightsScope={shownAIInsights.scope}
                            hasFailedToLoad={!!dashboard?.errors}
                            charts={charts}
                            filters={filters}
                            upgradeablePolicyIDs={upgradeablePolicyIDs}
                            onRetry={retryDashboard}
                            captureRef={contentRef}
                        >
                            {shouldUseNarrowLayout && <InsightsDashboardContentControls>{dashboardControls}</InsightsDashboardContentControls>}
                            {state === INSIGHTS_DASHBOARD_STATE.READY && (
                                <>
                                    {renderChart(headlineChart, true)}
                                    {isSpendDashboard && !!quickSpendInsights && (
                                        <QuickSpendInsights
                                            data={quickSpendInsights}
                                            filters={filters}
                                        />
                                    )}
                                    {getDashboardSections(supportingCharts, shouldUseNarrowLayout).map((section) => (Array.isArray(section) ? renderGrid(section) : renderChart(section)))}
                                </>
                            )}
                        </InsightsDashboardContent>
                    </Animated.View>
                </ChartTooltipPortalHost>
            </ScreenWrapper>
            <InsightsDashboardVisibilityTracker
                dashboardID={dashboardID}
                requestKey={requestKey}
                isOffline={isOffline}
                isChartBuildPending={isChartBuildPending}
                shouldRefreshHeadline={shouldRefreshHeadline}
                shouldLoadQuickSpendHistory={shouldLoadQuickSpendHistory}
                requestDashboard={requestDashboard}
                loadKey={loadKey}
                state={state}
                charts={charts}
                filters={filters}
                failureRetryCountRef={failureRetryCountRef}
            />
        </ChartCaptureContext.Provider>
    );
}

export default InsightsDashboard;
