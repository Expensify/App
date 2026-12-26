import AlwaysPaintedView from '@components/AlwaysPaintedView';
import StackedBarChartLegend from '@components/Charts/BarChart/StackedBarChartLegend';
import {ChartCaptureContext, useReportChartCaptureLoading} from '@components/Charts/context/ChartCaptureContext';
import type {ChartAverage} from '@components/Search/buildChartSeries';
import type {ChartStackStage} from '@components/Search/buildStackedSeries';
import {getStackSeriesKey, STACK_INDEX} from '@components/Search/buildStackedSeries';
import {buildViewOnSpendQuery} from '@components/Search/chartDrillDown';
import ChartEmptyState from '@components/Search/ChartEmptyState';
import ChartErrorState from '@components/Search/ChartErrorState';
import CHART_GROUP_BY_CONFIG from '@components/Search/chartGroupByConfig';
import {getStageDuration} from '@components/Search/chartMetricValue';
import ChartOfflineState from '@components/Search/ChartOfflineState';
import SearchChartView from '@components/Search/SearchChartView';
import type {GroupedItem, SearchChartCountDimension, SearchQueryJSON} from '@components/Search/types';
import Text from '@components/Text';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';
import WidgetContainer from '@components/WidgetContainer';
import WidgetHeaderMenu from '@components/WidgetHeaderMenu';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getSearchTimeGroupingDateKey from '@libs/getSearchTimeGroupingDateKey';
import localFileDownload from '@libs/localFileDownload';
import Navigation from '@libs/Navigation/Navigation';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';
import {buildSearchQueryJSON, getDateFilterRange} from '@libs/SearchQueryUtils';

import InsightsExplainButton from '@pages/Insights/ai/InsightsExplainButton';
import buildInsightsChartCSV from '@pages/Insights/buildInsightsChartCSV';
import InsightsGroupByDropdown from '@pages/Insights/controls/InsightsGroupByDropdown';
import type {InsightsChartSpec, InsightsChartStage, InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS, {getChartViewForComparison, isStackedChart} from '@pages/Insights/dashboardSpecs';
import {getInsightsDetailsItemParams} from '@pages/Insights/details/insightsDetailsItem';
import type {CopyInsightsChart, InsightsChartImageSource} from '@pages/Insights/exportInsightsDashboard/types';
import getInsightsLastDay from '@pages/Insights/getInsightsLastDay';
import {buildExclusionsFilterQuery} from '@pages/Insights/insightsExclusions';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import {getInsightsGroupByOptions, getQueryGroupBy, getShownGroupBy, isRunningTotalAvailable, isShowingRunningTotal} from '@pages/Insights/insightsGroupByUtils';
import type {InsightsHandledByStage} from '@pages/Insights/insightsHandledByStage';
import {applyInsightsFilters, scopeInsightsDrillDownQuery} from '@pages/Insights/insightsQueries';
import {doesRangeStartBeforeTracking, getTrackedFrom} from '@pages/Insights/insightsTrackedFrom';
import {hasSnapshotExpenses} from '@pages/Insights/resolveDashboardState';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';
import useInsightsExclusions from '@pages/Insights/useInsightsExclusions';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID, InsightsScope, SearchResults} from '@src/types/onyx';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';
import type {NonEmptyTuple} from 'type-fest';

import React, {useContext, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';

import InsightsAllExcludedState from './InsightsAllExcludedState';
import InsightsBlankPlot from './InsightsBlankPlot';
import InsightsChartMenu from './InsightsChartMenu';
import InsightsChartSummary, {InsightsChartSummarySkeleton} from './InsightsChartSummary';
import InsightsDataTable, {SKELETON_ROW_COUNT} from './InsightsDataTable';
import InsightsDataTableSkeleton from './InsightsDataTableSkeleton';
import InsightsExclusionsNote from './InsightsExclusionsNote';
import InsightsFullyAutomatedState from './InsightsFullyAutomatedState';
import InsightsHandledByTable from './InsightsHandledByTable';
import {getEfficiencyHeadlineAverage, getEfficiencyHeadlineStages} from './insightsHeadlineValues';
import InsightsPendingPlot from './InsightsPendingPlot';
import InsightsRankingTable from './InsightsRankingTable';
import InsightsTrackedFromNote from './InsightsTrackedFromNote';

type InsightsChartWidgetProps = {
    dashboardID: InsightsDashboardID;

    chart: InsightsChartSpec;

    /** The chart's own query, with the page's filters applied */
    queryJSON: Readonly<SearchQueryJSON> | undefined;

    /** The snapshot stored under the chart's own query */
    snapshot: OnyxEntry<SearchResults>;

    /** The chart's query for the previous period */
    previousPeriodQueryJSON: Readonly<SearchQueryJSON> | undefined;

    /** The snapshot stored under the chart's query for the previous period */
    previousPeriodSnapshot: OnyxEntry<SearchResults>;
    averageQueryJSON?: Readonly<SearchQueryJSON>;
    averageSnapshot?: OnyxEntry<SearchResults>;

    /** Average the backend returned for the chart's metric, drawn in the Average compare mode */
    average: ChartAverage | undefined;

    headlineSummary?: InsightsHeadlineSummary;

    isHeadline?: boolean;

    /** Keeps the summary skeleton visible when cached chart data is ready but the dashboard response is pending. */
    shouldWaitForSummary?: boolean;

    /** Whether the GetInsights response the chart's average comes from has loaded, from the current GetInsights response or the last loaded one */
    isAverageLoaded: boolean | undefined;

    /** Workspaces the chart counts, which its Spend link is limited to so it lists the same expenses */
    eligiblePolicyIDs?: string[];

    /** The chart's stages some workspace in scope is eligible for, set when the chart declares stages */
    stages?: InsightsChartStage[];

    /** Whether new data is on its way, so an empty chart shows its loading state instead */
    isAwaitingData?: boolean;

    /** Whether the latest response says rules or an AI agent handled every report of the chart's stage, which an empty member ranking shows in place of its empty state */
    isFullyAutomated?: boolean;

    /** Whether the dashboard still defers building its charts, so a chart with data shows its card with a blank plot */
    isBuildPending?: boolean;

    /** Page-level filters every chart on the dashboard is narrowed by */
    filters: InsightsFilters;

    /** Dashboard filters sent to Concierge when the user asks to explain the chart */
    insightsScope: InsightsScope;

    /** What the chart's counts are counts of, which names them in the tooltip */
    countDimension?: SearchChartCountDimension;

    /** Whether the chart links to the Spend page, from its menu and from a pressed point that has no Details panel to open. Defaults to true. */
    supportsDrillIn?: boolean;

    /** Called by the retry button to request the dashboard again */
    onRetry: () => void;

    /** Shows a group-by control in the chart's header when set. Stores the time bucket or Running total the control picks. */
    onGroupByChange?: (update: Partial<InsightsFilters>) => void;

    /** Violation stage a chart that offers one counts, left out by other charts */
    violationStage?: InsightsViolationStage;

    /** Shows the violation stage control in the header of a chart that offers one */
    onViolationStageChange?: (stage: InsightsViolationStage) => void;

    /** Stage a Handled by chart counts, left out by other charts */
    handledByStage?: InsightsHandledByStage;

    /** Last day GetInsights counted expenses through, as a yyyy-MM-dd string, which the chart and its Details panel treat as today so they stop where the data stops */
    asOfDate?: string;

    /** Whether the page controls above the dashboard show Workspace, so an empty chart suggests picking another workspace */
    isWorkspaceControlShown: boolean;

    /** Must start the clipboard write during the menu click so Safari allows it. */
    onCopyChartImage?: CopyInsightsChart;

    /** Controls children stay in the header; other children appear below the plot after loading, including empty charts. */
    children?: React.ReactNode;
};

type ResolveChartImage = (image: InsightsChartImageSource) => void;

type InsightsChartCardProps = Omit<InsightsChartWidgetProps, 'onCopyChartImage'> & {
    onCopyChart?: () => void;

    /** Receives the offscreen light-mode card once it can be captured. */
    onImageReady?: ResolveChartImage;
};

const CHART_IMAGE_READY_TIMEOUT_MS = 10_000;

/** Marks header controls so chart notes can remain below the plot. */
function InsightsChartControls({children}: React.PropsWithChildren) {
    return children;
}

function InsightsChartCard({
    dashboardID,
    chart,
    queryJSON,
    snapshot,
    previousPeriodQueryJSON,
    previousPeriodSnapshot,
    averageQueryJSON,
    averageSnapshot,
    average,
    headlineSummary,
    isHeadline = false,
    shouldWaitForSummary = false,
    isAverageLoaded,
    eligiblePolicyIDs,
    stages,
    isAwaitingData,
    isFullyAutomated,
    isBuildPending = false,
    filters,
    insightsScope,
    countDimension,
    supportsDrillIn = true,
    onRetry,
    onGroupByChange,
    violationStage,
    onViolationStageChange,
    handledByStage,
    asOfDate,
    isWorkspaceControlShown,
    onCopyChart,
    onImageReady,
    children,
}: InsightsChartCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {cardPaddingHorizontal, cardPaddingBottom} = useLayoutSpacing();
    const icons = useMemoizedLazyExpensifyIcons(['Expand', 'Table', 'EyeDisabled', 'Copy']);
    const [chartElement, setChartElement] = useState<ComponentRef<typeof View> | null>(null);
    const captureContext = useContext(ChartCaptureContext);
    const reportDashboardLoading = onImageReady ? undefined : captureContext?.reportLoading;
    const [isPlotLoading, setIsPlotLoading] = useState(false);
    const reportPlotLoading = (id: string, isLoading: boolean) => {
        reportDashboardLoading?.(id, isLoading);
        setIsPlotLoading(isLoading);
    };
    const {getCurrencyDecimals} = useCurrencyListActions();
    const controls: React.ReactNode[] = [];
    const notes: React.ReactNode[] = [];
    for (const child of React.Children.toArray(children)) {
        if (React.isValidElement(child) && child.type === InsightsChartControls) {
            controls.push(child);
        } else {
            notes.push(child);
        }
    }

    const savedExcludedItemKeys = useInsightsExclusions(chart.graphKey);
    const rankedItems = chart.rankedItems;
    const excludedItemKeys = rankedItems ? savedExcludedItemKeys : getEmptyArray<string>();
    const efficiencyAverage = getEfficiencyHeadlineAverage(getEfficiencyHeadlineStages(headlineSummary?.current, stages));
    const chartAverage = efficiencyAverage === undefined ? average : {...average, [CONST.SEARCH.CHART_METRIC.DURATION]: efficiencyAverage};
    // Only a chart with data takes long to build, so the others show their loading, empty or error state right away
    const isPlotPending = isBuildPending && hasSnapshotExpenses(snapshot);
    const {
        data,
        state: resolvedState,
        comparison,
        isEveryItemExcluded,
        isFullyAutomated: isShowingFullyAutomated,
    } = useInsightsChartData(
        {
            chart,
            queryJSON,
            // Grouping the rows is part of the build, so the hook gets none to group until then
            snapshot: isPlotPending ? undefined : snapshot,
            previousPeriodQueryJSON,
            previousPeriodSnapshot: isPlotPending ? undefined : previousPeriodSnapshot,
            averageQueryJSON,
            averageSnapshot: isPlotPending ? undefined : averageSnapshot,
            average: chartAverage,
            isAverageLoaded,
            stages,
            isAwaitingData,
            isFullyAutomated,
        },
        filters,
    );
    const fullyAutomatedDescriptionKey = isShowingFullyAutomated ? chart.fullyAutomatedDescriptionKey : undefined;
    const sortOrder = chart.hasSortOrderControl ? chart.sortOrder : undefined;
    const shownSortOrder = sortOrder && (queryJSON?.sortOrder ?? sortOrder);
    const openExcludePanel = () => Navigation.navigate(ROUTES.INSIGHTS_EXCLUDE.getRoute({dashboardID, graphKey: chart.graphKey}));
    const groupBy = chart.groupBy ?? getQueryGroupBy(filters);
    // The header keeps the actions of a loading chart while the build is pending, but the card shows no loading indicators
    const state = isPlotPending ? INSIGHTS_CHART_STATE.LOADING : resolvedState;
    const isLoading = state === INSIGHTS_CHART_STATE.LOADING;
    const isSummaryReady = state === INSIGHTS_CHART_STATE.READY || isPlotPending;
    const isSummaryLoading = isHeadline && (isSummaryReady ? shouldWaitForSummary : isLoading);
    // The dashboard already disables its export while the build is pending, and a report here would render the whole dashboard again before the tab responds
    useReportChartCaptureLoading(!onImageReady && !isPlotPending && (isLoading || isSummaryLoading));
    const view = getChartViewForComparison(chart, !!comparison || (isPlotPending && !!filters.compare));
    const isTableView = view === CONST.SEARCH.VIEW.TABLE;
    const isChartReady = state === INSIGHTS_CHART_STATE.READY && !isSummaryLoading && !isPlotLoading;
    // Chart data can be ready before Skia paints the plot.
    useLayoutEffect(() => {
        if (!chartElement || !isChartReady) {
            return;
        }
        onImageReady?.({element: chartElement, backgroundColor: theme.appBG, requiresCanvas: !isTableView});
    }, [chartElement, isChartReady, isTableView, onImageReady, theme.appBG]);
    const isTimeGrouped = !!CHART_GROUP_BY_CONFIG[groupBy].getDateRange;
    const shouldShowTable = !isTimeGrouped && (view === CONST.SEARCH.VIEW.BAR || view === CONST.SEARCH.VIEW.PIE);
    const skeletonRowCount = groupBy === CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE ? Object.keys(CONST.SEARCH.WORKFLOW_STAGES).length : SKELETON_ROW_COUNT;
    const [firstStackStage, ...otherStackStages] = isStackedChart(chart)
        ? (stages ?? []).map(({workflowStage, durationField, color, comparisonColor}): ChartStackStage => ({
              key: workflowStage,
              label: translate(`search.workflowStages.${workflowStage}`),
              color,
              comparisonColor,
              getValue: (item) => getStageDuration(item, durationField),
          }))
        : [];
    const stackStages: NonEmptyTuple<ChartStackStage> | undefined = firstStackStage ? [firstStackStage, ...otherStackStages] : undefined;
    // The legend can wrap to several lines, so the pending plot lays out the same labels to keep the card's height
    const pendingLegendStacks = stackStages && [
        stackStages,
        ...(filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD
            ? [stackStages.map((stage) => ({...stage, key: getStackSeriesKey(STACK_INDEX.COMPARISON, stage.key), stackLabel: translate('insightsPage.compare.previousPeriod')}))]
            : []),
    ];

    const groupByOptions = getInsightsGroupByOptions(filters.date);
    // Only line charts plot a running total
    const canRunningTotal = view === CONST.SEARCH.VIEW.LINE && isRunningTotalAvailable(filters.date);
    const shouldShowRunningTotal = isShowingRunningTotal(filters) && view === CONST.SEARCH.VIEW.LINE;
    const today = getInsightsLastDay(asOfDate);
    const trackedFrom = getTrackedFrom(snapshot);

    const downloadCSV = () => {
        if (!queryJSON || state !== INSIGHTS_CHART_STATE.READY) {
            return;
        }

        const content = buildInsightsChartCSV({
            data,
            groupBy,
            dateFilterStart: getDateFilterRange(queryJSON, chart.dateFilterKey ?? getSearchTimeGroupingDateKey(queryJSON)).start,
            currency: filters.groupCurrency,
            getCurrencyDecimals,
            translate,
            today,
            shouldShowRunningTotal,
            countDimension,
            metric: chart.metric,
            stages: stackStages,
        });
        localFileDownload(`Expensify-${chart.graphKey}.csv`, content, translate);
    };

    const openDetails =
        INSIGHTS_DASHBOARD_SPECS[dashboardID].hasDetailsPanel && queryJSON
            ? (item: GroupedItem) => {
                  const itemParams = getInsightsDetailsItemParams(item, queryJSON, chart.dateFilterKey);
                  if (!itemParams) {
                      return;
                  }
                  const detailsAsOfDate = asOfDate !== getInsightsLastDay(undefined) ? asOfDate : undefined;
                  Navigation.navigate(ROUTES.INSIGHTS_DETAILS.getRoute({dashboardID, graphKey: chart.graphKey, ...itemParams, asOfDate: detailsAsOfDate, violationStage}));
              }
            : undefined;

    const groupByControl =
        onGroupByChange && (groupByOptions.length > 1 || canRunningTotal) ? (
            <InsightsGroupByDropdown
                groupBy={getShownGroupBy(filters)}
                options={groupByOptions}
                defaultGroupBy={DEFAULT_INSIGHTS_FILTERS[dashboardID].groupBy}
                shouldShowRunningTotalOption={canRunningTotal}
                onChange={onGroupByChange}
            />
        ) : null;

    const explainViolationStage = violationStage ?? chart.violationStage;
    const chartMenuAccessibilityLabel = translate('insightsPage.moreForChart', translate(chart.titleKey));
    const explainButton =
        state === INSIGHTS_CHART_STATE.READY || isLoading || !!fullyAutomatedDescriptionKey ? (
            <InsightsExplainButton
                explainPrompt={translate('insightsPage.explainChartPrompt', translate(chart.titleKey))}
                accessibilityLabel={translate('insightsPage.explainChart', translate(chart.titleKey))}
                insightsScope={{
                    ...insightsScope,
                    ...(explainViolationStage && {violationStage: explainViolationStage}),
                    ...(handledByStage && {handledByStage}),
                    ...(excludedItemKeys.length > 0 && {exclusions: {[chart.graphKey]: excludedItemKeys}}),
                    ...(shownSortOrder && {graphKey: chart.graphKey, sortOrder: shownSortOrder}),
                }}
            />
        ) : null;

    // The Spend page leaves out the excluded items too, so it lists what the chart plots
    const exclusionsFilterQuery = buildExclusionsFilterQuery(groupBy, excludedItemKeys);
    const searchQuery = applyInsightsFilters(chart, filters, undefined, today, trackedFrom);
    const unscopedQueryJSONForSearch = buildSearchQueryJSON(exclusionsFilterQuery ? `${searchQuery} ${exclusionsFilterQuery}` : searchQuery) ?? queryJSON;
    const isWorkspaceScoped = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE || chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS;
    const queryJSONForSearch = isWorkspaceScoped ? scopeInsightsDrillDownQuery(unscopedQueryJSONForSearch, eligiblePolicyIDs) : unscopedQueryJSONForSearch;
    const canOpenOnSpend = supportsDrillIn && !!queryJSONForSearch;
    const openOnSpend = () => {
        if (!queryJSONForSearch) {
            return;
        }
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildViewOnSpendQuery(queryJSONForSearch)}));
    };

    const canUseMenuActions = !!queryJSON && (state === INSIGHTS_CHART_STATE.READY || (isLoading && canOpenOnSpend));
    const viewOnSpendAction =
        canUseMenuActions && canOpenOnSpend
            ? {
                  text: translate('insightsPage.viewOnSpend'),
                  sentryLabel: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_VIEW_ON_SPEND,
                  icon: icons.Expand,
                  onSelected: openOnSpend,
              }
            : undefined;
    const downloadCSVAction =
        canUseMenuActions && state === INSIGHTS_CHART_STATE.READY
            ? {
                  text: translate('spreadsheet.downloadCSV'),
                  sentryLabel: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_DOWNLOAD_CSV,
                  icon: icons.Table,
                  onSelected: downloadCSV,
              }
            : undefined;
    const copyChartAction =
        canUseMenuActions && onCopyChart && isChartReady && !captureContext?.isCapturing
            ? {
                  text: translate('insightsPage.copyChartImage'),
                  sentryLabel: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_COPY_IMAGE,
                  icon: icons.Copy,
                  onSelected: onCopyChart,
                  // The clipboard write must begin before the popover finishes closing.
                  shouldCallAfterModalHide: false,
              }
            : undefined;
    // Exclude stays reachable while the chart has exclusions, even when they leave nothing to show, so they can be removed
    const excludeAction =
        rankedItems && (state === INSIGHTS_CHART_STATE.READY || excludedItemKeys.length > 0)
            ? {
                  text: excludedItemKeys.length > 0 ? translate('insightsPage.exclude.titleWithCount', excludedItemKeys.length) : translate('insightsPage.exclude.title'),
                  sentryLabel: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_EXCLUDE,
                  icon: icons.EyeDisabled,
                  onSelected: openExcludePanel,
              }
            : undefined;
    const shownMenuActions = [viewOnSpendAction, downloadCSVAction, copyChartAction].filter((action) => action !== undefined);
    const shownViolationStage = chart.hasViolationStageControl ? violationStage : undefined;
    const violationStageLabel = shownViolationStage ? translate(`insightsPage.violationStage.${shownViolationStage}`) : undefined;
    const handledByStageLabel = onImageReady && handledByStage ? translate(`insightsPage.handledBy.stage.${handledByStage}`) : undefined;
    const subtitleLabels = Object.entries({
        subtitle: chart.subtitleKey ? translate(chart.subtitleKey) : undefined,
        stage: violationStageLabel ?? handledByStageLabel,
        runningTotal: onImageReady && shouldShowRunningTotal ? translate('insightsPage.runningTotal') : undefined,
    }).filter(([, label]) => label !== undefined);
    let headerMenu: React.ReactNode = null;
    // The stage row stays reachable while the picked stage is empty or failed, so the user can switch back
    if (shownViolationStage && onViolationStageChange) {
        headerMenu = (
            <InsightsChartMenu
                graphKey={chart.graphKey}
                violationStage={shownViolationStage}
                onViolationStageChange={onViolationStageChange}
                accessibilityLabel={chartMenuAccessibilityLabel}
            >
                {excludeAction && <InsightsChartMenu.Action {...excludeAction} />}
                <InsightsChartMenu.StageSelector />
                {shownMenuActions.length > 0 && <View style={[styles.sectionDividerLine, styles.mh4, styles.mv2]} />}
                {viewOnSpendAction && <InsightsChartMenu.Action {...viewOnSpendAction} />}
                {downloadCSVAction && <InsightsChartMenu.Action {...downloadCSVAction} />}
                {copyChartAction && <InsightsChartMenu.Action {...copyChartAction} />}
            </InsightsChartMenu>
        );
    } else if (excludeAction || shownMenuActions.length > 0) {
        headerMenu = (
            <WidgetHeaderMenu
                size={CONST.BUTTON_SIZE.SMALL}
                testID={`insightsChartMenu-${chart.graphKey}`}
                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU}
                menuItems={[...(excludeAction ? [excludeAction] : []), ...shownMenuActions].map((action) => ({key: action.sentryLabel, shouldCallAfterModalHide: true, ...action}))}
                accessibilityLabel={chartMenuAccessibilityLabel}
            />
        );
    }
    const tableSpec = chart.table;
    const exclusionsNote =
        rankedItems && excludedItemKeys.length > 0 ? (
            <InsightsExclusionsNote
                rankedItems={rankedItems}
                count={excludedItemKeys.length}
                onPress={openExcludePanel}
            />
        ) : null;

    // While the build is pending, the table lays out its own loading rows in the hidden placeholder
    const table =
        !!tableSpec &&
        (handledByStage ? (
            <InsightsHandledByTable
                title={translate(chart.titleKey)}
                data={data}
                tableSpec={tableSpec}
                countDimension={countDimension}
                comparison={comparison}
                isComparingPreviousPeriod={filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}
                stage={handledByStage}
                policyIDs={filters.policyIDs}
                isLoading={isLoading}
            />
        ) : (
            <InsightsRankingTable
                title={translate(chart.titleKey)}
                data={data}
                groupBy={groupBy}
                tableSpec={tableSpec}
                countDimension={countDimension}
                rowLimit={chart.limit}
                comparison={comparison}
                isComparingPreviousPeriod={filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}
                queryJSON={queryJSONForSearch}
                isLoading={isLoading}
                onRowPress={openDetails}
            />
        ));

    return (
        <WidgetContainer
            ref={onImageReady ? setChartElement : undefined}
            title={translate(chart.titleKey)}
            titleContent={
                subtitleLabels.length > 0 || exclusionsNote ? (
                    <>
                        <Text style={styles.getWidgetContainerTitleStyle(theme.text)}>{translate(chart.titleKey)}</Text>
                        {subtitleLabels.map(([key, label]) => (
                            <Text
                                key={key}
                                variant="label"
                                style={styles.textSupporting}
                                numberOfLines={1}
                            >
                                {label}
                            </Text>
                        ))}
                        {exclusionsNote}
                    </>
                ) : undefined
            }
            titleRightContent={
                !onImageReady && (controls.length > 0 || !!groupByControl || !!explainButton || !!headerMenu) ? (
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.flexShrink1]}>
                        {controls}
                        {groupByControl}
                        {explainButton}
                        {headerMenu}
                    </View>
                ) : null
            }
        >
            {/* Loading and ready share a key, so data landing doesn't replay the fade over the skeleton */}
            <Animated.View
                key={isLoading ? INSIGHTS_CHART_STATE.READY : state}
                entering={onImageReady ? undefined : FadeIn.duration(CONST.SEARCH.ANIMATION.FADE_DURATION)}
            >
                {state === INSIGHTS_CHART_STATE.OFFLINE && <ChartOfflineState />}
                {state === INSIGHTS_CHART_STATE.ERROR && <ChartErrorState onRetry={onRetry} />}
                {state === INSIGHTS_CHART_STATE.EMPTY && !!rankedItems && isEveryItemExcluded && (
                    <InsightsAllExcludedState
                        rankedItems={rankedItems}
                        onEditExclusions={openExcludePanel}
                    />
                )}
                {!!fullyAutomatedDescriptionKey && (
                    <InsightsFullyAutomatedState
                        testID={`insightsChartFullyAutomatedState-${chart.graphKey}`}
                        description={translate(fullyAutomatedDescriptionKey)}
                    />
                )}
                {state === INSIGHTS_CHART_STATE.EMPTY && !isEveryItemExcluded && !fullyAutomatedDescriptionKey && (
                    <ChartEmptyState
                        testID={`insightsChartEmptyState-${chart.graphKey}`}
                        title={translate(chart.emptyTitleKey)}
                        description={translate(
                            chart.emptyDescriptionKey ??
                                (isWorkspaceControlShown ? 'insightsPage.chartEmptyState.tryDifferentDateOrWorkspace' : 'insightsPage.chartEmptyState.tryDifferentDate'),
                        )}
                    />
                )}
                {isSummaryLoading && <InsightsChartSummarySkeleton />}
                {isHeadline && isSummaryReady && headlineSummary && (
                    <InsightsChartSummary
                        summary={headlineSummary}
                        stages={stages}
                        currency={filters.groupCurrency}
                        shouldShowChange={filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD && (!!comparison || isPlotPending)}
                    />
                )}
                {isPlotPending && (
                    <InsightsPendingPlot>
                        {isTableView ? (
                            table
                        ) : (
                            <View style={cardPaddingBottom}>
                                {!!pendingLegendStacks && (
                                    <View style={cardPaddingHorizontal}>
                                        <StackedBarChartLegend stacks={pendingLegendStacks} />
                                    </View>
                                )}
                                <InsightsBlankPlot
                                    view={view}
                                    shouldShowGroupLabels={isTimeGrouped}
                                />
                                {shouldShowTable && <InsightsDataTableSkeleton fixedNumItems={skeletonRowCount} />}
                            </View>
                        )}
                    </InsightsPendingPlot>
                )}
                {!isPlotPending &&
                    (state === INSIGHTS_CHART_STATE.LOADING || state === INSIGHTS_CHART_STATE.READY) &&
                    (isTableView ? (
                        table
                    ) : (
                        <ChartCaptureContext.Provider value={captureContext && {...captureContext, reportLoading: reportPlotLoading}}>
                            <View style={cardPaddingBottom}>
                                <SearchChartView
                                    queryJSON={queryJSON}
                                    view={view}
                                    groupBy={groupBy}
                                    data={data}
                                    metric={chart.metric}
                                    countDimension={countDimension}
                                    isLoading={isLoading}
                                    shouldDrillDownOnPress={supportsDrillIn && (!!openDetails || !!queryJSONForSearch)}
                                    drillDownQueryJSON={queryJSONForSearch}
                                    comparison={comparison}
                                    shouldShowRunningTotal={shouldShowRunningTotal}
                                    stages={stackStages}
                                    chartContainerStyle={cardPaddingHorizontal}
                                    dateFilterKey={chart.dateFilterKey}
                                    trackedFrom={trackedFrom}
                                    shouldNameAveragePeriod={chart.shouldNameAveragePeriod}
                                    today={today}
                                    shouldShowSinglePointAsBar
                                    shouldWriteDurationsInHoursOrDays={chart.shouldWriteDurationsInHoursOrDays}
                                    shouldShowGroupLabels={isTimeGrouped}
                                    onGroupPress={openDetails}
                                    tooltipFooter={openDetails ? <Text style={[styles.chartTooltipText, styles.link, styles.mt2]}>{translate('insightsPage.viewDetails')}</Text> : undefined}
                                    renderDetails={
                                        shouldShowTable
                                            ? ({rows, formatValue}) => (
                                                  <InsightsDataTable
                                                      rows={rows}
                                                      formatValue={formatValue}
                                                      isLoading={isLoading}
                                                      skeletonRowCount={skeletonRowCount}
                                                      onRowPress={openDetails}
                                                  />
                                              )
                                            : undefined
                                    }
                                />
                            </View>
                        </ChartCaptureContext.Provider>
                    ))}
            </Animated.View>
            {(isPlotPending || state === INSIGHTS_CHART_STATE.READY || state === INSIGHTS_CHART_STATE.EMPTY) && (
                <>
                    {isTimeGrouped && !!trackedFrom && doesRangeStartBeforeTracking(filters, trackedFrom) && <InsightsTrackedFromNote trackedFrom={trackedFrom} />}
                    {notes}
                </>
            )}
        </WidgetContainer>
    );
}

function InsightsChartWidget({onCopyChartImage, ...chartProps}: InsightsChartWidgetProps) {
    const styles = useThemeStyles();
    const [resolveChartImage, setResolveChartImage] = useState<ResolveChartImage | null>(null);
    const pendingImage = useRef<PromiseWithResolvers<InsightsChartImageSource> | null>(null);

    useLayoutEffect(
        () => () => {
            pendingImage.current?.reject(new Error('Insights chart was closed before it rendered for copy'));
            pendingImage.current = null;
        },
        [],
    );

    const copyChart = () => {
        let request: PromiseWithResolvers<InsightsChartImageSource> | undefined;
        onCopyChartImage?.(() => {
            const image = Promise.withResolvers<InsightsChartImageSource>();
            pendingImage.current = image;
            request = image;
            const readyTimeout = setTimeout(() => image.reject(new Error('Insights chart did not finish rendering for copy')), CHART_IMAGE_READY_TIMEOUT_MS);
            setResolveChartImage(() => image.resolve);
            return image.promise.finally(() => clearTimeout(readyTimeout));
        }).finally(() => {
            if (!request || pendingImage.current !== request) {
                return;
            }
            pendingImage.current = null;
            setResolveChartImage(null);
        });
    };

    return (
        <>
            <InsightsChartCard
                {...chartProps}
                onCopyChart={onCopyChartImage ? copyChart : undefined}
            />
            {!!resolveChartImage && (
                <AlwaysPaintedView inert>
                    {/* Clip the light copy without hiding its contents from the capture. */}
                    <View style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.h0, styles.overflowHidden]}>
                        <ThemeProvider theme={CONST.THEME.LIGHT}>
                            <ThemeStylesProvider>
                                <InsightsChartCard
                                    {...chartProps}
                                    isBuildPending={false}
                                    onImageReady={resolveChartImage}
                                />
                            </ThemeStylesProvider>
                        </ThemeProvider>
                    </View>
                </AlwaysPaintedView>
            )}
        </>
    );
}

InsightsChartWidget.Controls = InsightsChartControls;

export default InsightsChartWidget;
