import {BarChart, LineChart, PieChart} from '@components/Charts';
import type {ChartDataPoint, ChartValueFormatter, YAxisTickStep} from '@components/Charts/types';
import formatChartCount, {MAX_COUNT_FRACTION_DIGITS} from '@components/Charts/utils/formatChartCount';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';

import {sanitizeCurrencyCode} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import getSearchTimeGroupingDateKey from '@libs/getSearchTimeGroupingDateKey';
import Navigation from '@libs/Navigation/Navigation';
import {formatToParts} from '@libs/NumberFormatUtils';
import {getDateFilterRange} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';
import type {NonEmptyTuple} from 'type-fest';

import {format} from 'date-fns';
import React from 'react';
import {View} from 'react-native';

import type {ChartComparison, SearchChartModel} from './buildChartSeries';
import type {ChartStackStage} from './buildStackedSeries';
import type {ChartView, GroupedItem, SearchChartCountDimension, SearchChartMetric, SearchDateFilterKeys, SearchGroupBy, SearchQueryJSON} from './types';

import {buildChartSeries, isChartAverage} from './buildChartSeries';
import buildStackedSeries from './buildStackedSeries';
import {buildChartDrillDownQuery} from './chartDrillDown';
import CHART_GROUP_BY_CONFIG from './chartGroupByConfig';
import getInProgressBucketLabel from './getInProgressBucketLabel';
import isPeriodAfterToday, {isEmptyPeriodAfterToday} from './isPeriodAfterToday';
import applyRunningTotal from './runningTotal';
import {useSearchQueryActions} from './SearchContext';

/** What the chart hands to the details drawn below it, so they read the values the chart plotted */
type SearchChartDetails = SearchChartModel & {
    /** The metric the chart plotted */
    metric: SearchChartMetric;

    /** Formats a plotted value the way the chart labels it, left out while the chart labels amounts in each group's own currency */
    formatValue?: ChartValueFormatter;
};

/** Keeps a metric's Y-axis ticks on values its labels write differently, so no two ticks repeat a label like half an expense rounded to a whole one */
const Y_AXIS_TICK_STEPS: Partial<Record<SearchChartMetric, YAxisTickStep>> = {
    [CONST.SEARCH.CHART_METRIC.COUNT]: 1,
    [CONST.SEARCH.CHART_METRIC.DURATION]: DateUtils.getAverageDurationTickStep,
};

type SearchChartViewProps = {
    queryJSON: Readonly<SearchQueryJSON> | undefined;

    /** The view type (bar, etc.) */
    view: ChartView;

    /** The groupBy parameter */
    groupBy: SearchGroupBy;

    /** Grouped transaction data from search results */
    data: GroupedItem[];

    /** What the chart plots for each group: the money it totals, how many expenses it holds, or how long its reports took. Defaults to the amount. */
    metric?: SearchChartMetric;

    /** What a group's count counts, which names it in the tooltip. Defaults to expenses. */
    countDimension?: SearchChartCountDimension;

    isLoading?: boolean;

    /** Whether a bar chart labels its bars and a donut chart shows its legend. Line chart labels always show. */
    shouldShowGroupLabels?: boolean;

    /** Whether labels adapt to a constrained width: bar labels wrap to two centered lines and the donut legend uses the responsive side-by-side/stacked layout. Used by the Home widget. */
    shouldUseResponsiveLabels?: boolean;

    /** Whether pressing a bar, point or slice opens Search filtered to it */
    shouldDrillDownOnPress?: boolean;

    /** Query a pressed group is narrowed from instead of `queryJSON`, for charts whose data stops short of their date range, so Search lists only what the point plots */
    drillDownQueryJSON?: Readonly<SearchQueryJSON>;

    /** Called with the group whose bar, point, slice or touch-opened tooltip is pressed. Takes precedence over `shouldDrillDownOnPress`. */
    onGroupPress?: (item: GroupedItem) => void;

    /** Shown at the end of a tooltip opened by a touch tap */
    tooltipFooter?: React.ReactNode;

    /** Whether line and pie charts with a single point are drawn as a bar */
    shouldShowSinglePointAsBar?: boolean;

    /** Whether a duration chart writes all its values in one unit picked from the longest one: hours under a day, days otherwise. Left out, each value picks its own unit, minutes included. */
    shouldWriteDurationsInHoursOrDays?: boolean;

    /** What the chart is compared against, drawn as a second series */
    comparison?: ChartComparison;

    /** Plots each point as the spend accumulated from the start of the range, instead of each period's own total. Applies to time-grouped line charts. */
    shouldShowRunningTotal?: boolean;

    /** Stacks these stages in each time bucket's bar, in place of one value per group. Applies to time-grouped bar charts. */
    stages?: NonEmptyTuple<ChartStackStage>;

    /** Renders the details of the plotted groups below the chart */
    renderDetails?: (details: SearchChartDetails) => React.ReactNode;

    /** Style of the view around the chart, which the details below it don't share */
    chartContainerStyle?: StyleProp<ViewStyle>;

    /** The date `queryJSON` narrows the period by, which time buckets cover and drill into. Defaults to the date the query's filters bucket by. */
    dateFilterKey?: SearchDateFilterKeys;

    /** First day the data was recorded, as a yyyy-MM-dd string, so compared buckets before it plot nothing instead of 0 */
    trackedFrom?: string;

    /** Names the period in the value pill of a time-grouped chart's average, like "$61k daily avg". Defaults to false, so the pill reads "$61k avg". */
    shouldNameAveragePeriod?: boolean;

    /** Day the data was counted through, as a yyyy-MM-dd string, which decides where the line ends and which period is in progress. Defaults to the device's today. */
    today?: string;
};

/**
 * Layer 3 component - dispatches to the appropriate chart type based on view parameter
 * and handles navigation/drill-down logic
 */
function SearchChartView({
    queryJSON,
    view,
    groupBy,
    data,
    metric = CONST.SEARCH.CHART_METRIC.AMOUNT,
    countDimension = CONST.SEARCH.CHART_COUNT_DIMENSION.EXPENSE,
    isLoading,
    shouldShowGroupLabels = true,
    shouldUseResponsiveLabels = false,
    shouldDrillDownOnPress = true,
    drillDownQueryJSON,
    onGroupPress,
    tooltipFooter,
    shouldShowSinglePointAsBar = false,
    shouldWriteDurationsInHoursOrDays = false,
    comparison,
    shouldShowRunningTotal = false,
    stages,
    renderDetails,
    chartContainerStyle,
    dateFilterKey,
    trackedFrom,
    shouldNameAveragePeriod = false,
    today = format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
}: SearchChartViewProps) {
    const theme = useTheme();
    const {preferredLocale, translate, dateFnsLocale, numberFormat} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {getCurrencySymbol, getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {getCurrentSearchKey} = useSearchQueryActions();

    const {getLabel, getShortLabel, getLineChartLabel, getFilterQuery, getDateRange, axisLabelSteps} = CHART_GROUP_BY_CONFIG[groupBy];

    const bucketDateFilterKey = dateFilterKey ?? getSearchTimeGroupingDateKey(queryJSON);
    const dateFilterRange = queryJSON ? getDateFilterRange(queryJSON, bucketDateFilterKey) : {};
    const isCountMetric = metric === CONST.SEARCH.CHART_METRIC.COUNT;
    // Only an amount is money, so other metrics drop the currency symbol from the axis
    const isAmountMetric = metric === CONST.SEARCH.CHART_METRIC.AMOUNT;

    // A count names what it counts, since nothing else in a tooltip or a donut's centre says the number is expenses rather than money.
    // Axis ticks take the bare number instead, to stay short, and `yAxisTickStep` keeps them off fractions of an expense.
    const formatCount: ChartValueFormatter = (value, options) =>
        options?.shouldUseCompactNotation
            ? numberFormat(value, {notation: 'compact', maximumFractionDigits: MAX_COUNT_FRACTION_DIGITS}).replace('K', 'k')
            : formatChartCount(value, countDimension, translate, numberFormat);

    // A count says nothing about the money behind it, so a count chart names each group's spend alongside it, in that group's own currency.
    const formatTotal = isCountMetric ? convertToDisplayString : undefined;

    const emptyLaterKeys = new Set(data.filter((item) => isEmptyPeriodAfterToday(item, groupBy, today, dateFilterRange.start)).map((item) => item.keyForList));
    const {data: chartData, comparison: chartComparison} = shouldShowRunningTotal ? applyRunningTotal({data, comparison, groupBy}) : {data, comparison};

    const getInProgressLabel = (item: GroupedItem) => getInProgressBucketLabel({groupBy, item, today, dateFnsLocale, dateFilterRange, translate});
    const isLaterPeriod = (item: GroupedItem) => {
        const range = getDateRange?.(item);
        return !!range && isPeriodAfterToday(range.start, today, dateFilterRange.start);
    };
    const buildSeries = (): SearchChartModel => {
        if (stages && view === CONST.SEARCH.VIEW.BAR && getDateRange) {
            return buildStackedSeries({data, stages, comparison, groupBy, getLabel, getShortLabel, getInProgressLabel, isLaterPeriod, translate, dateFnsLocale});
        }
        return buildChartSeries({
            data: chartData,
            comparison: chartComparison,
            groupBy,
            view,
            metric,
            getLabel,
            getShortLabel: view === CONST.SEARCH.VIEW.LINE ? (getLineChartLabel ?? getShortLabel) : getShortLabel,
            getCurrencyDecimals,
            formatTotal,
            getInProgressLabel,
            isLaterPeriod,
            isEmptyLaterPeriod: (item) => emptyLaterKeys.has(item.keyForList),
            trackedFrom,
            shouldNameAveragePeriod,
            translate,
            dateFnsLocale,
            colorScheme: theme.colorScheme,
        });
    };
    const {series, rows} = buildSeries();
    const points = rows.map((row) => row.point);

    // The unit is picked from the longest value plotted, the compared period included, so every bar and axis tick reads in the same unit
    const maxPlottedValue = points.flatMap((point) => Object.values(point.values)).reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
    const formatDuration: ChartValueFormatter = (value, options) =>
        shouldWriteDurationsInHoursOrDays
            ? DateUtils.formatDurationInHoursOrDays(value, maxPlottedValue, translate, numberFormat, options?.shouldUseCompactNotation)
            : DateUtils.formatAverageDuration(value, translate, numberFormat, options?.shouldUseCompactNotation);
    const valueFormatters: Partial<Record<SearchChartMetric, ChartValueFormatter>> = {
        [CONST.SEARCH.CHART_METRIC.COUNT]: formatCount,
        [CONST.SEARCH.CHART_METRIC.DURATION]: formatDuration,
    };
    const formatValue = valueFormatters[metric];
    const isHoursOrDaysDuration = shouldWriteDurationsInHoursOrDays && metric === CONST.SEARCH.CHART_METRIC.DURATION;
    const yAxisTickStep = isHoursOrDaysDuration ? DateUtils.getHoursOrDaysTickStep : Y_AXIS_TICK_STEPS[metric];
    const renderedView = view === CONST.SEARCH.VIEW.PIE && shouldShowSinglePointAsBar && points.length === 1 ? CONST.SEARCH.VIEW.BAR : view;

    // On narrow layout, a single step spanning the whole axis labels only the first and last points
    const labelSteps = shouldUseNarrowLayout && axisLabelSteps ? [Math.max(1, points.length - 1)] : axisLabelSteps;

    const handleItemPress = (dataPoint: ChartDataPoint, index: number) => {
        const item = rows.at(index)?.item;
        if (!item) {
            return;
        }

        if (onGroupPress) {
            onGroupPress(item);
            return;
        }

        const pressedQueryJSON = drillDownQueryJSON ?? queryJSON;
        if (!pressedQueryJSON) {
            return;
        }

        const query = buildChartDrillDownQuery(pressedQueryJSON, getFilterQuery(item, bucketDateFilterKey));

        if (!query) {
            return;
        }
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey: getCurrentSearchKey()}));
    };

    const onItemPress = shouldDrillDownOnPress ? handleItemPress : undefined;
    const onTooltipPress = onGroupPress ? handleItemPress : undefined;

    const firstItem = data.at(0);
    const currency = sanitizeCurrencyCode(firstItem?.currency ?? CONST.CURRENCY.USD);
    const parts = formatToParts(preferredLocale, 0, {style: 'currency', currency});
    const currencyIndex = parts.findIndex((p) => p.type === 'currency');
    const integerIndex = parts.findIndex((p) => p.type === 'integer');
    const intlSymbol = parts.find((p) => p.type === 'currency')?.value;
    const unit = isAmountMetric ? {value: getCurrencySymbol(currency) ?? intlSymbol ?? currency, fallback: intlSymbol ?? currency} : undefined;
    const unitPosition = currencyIndex < integerIndex ? 'left' : 'right';

    const CHART_VIEW_TO_CHART: Record<ChartView, React.ReactNode> = {
        [CONST.SEARCH.VIEW.BAR]: (
            <BarChart
                data={points}
                series={series}
                isLoading={isLoading}
                onBarPress={onItemPress}
                onTooltipPress={onTooltipPress}
                tooltipFooter={tooltipFooter}
                yAxisUnit={unit}
                yAxisUnitPosition={unitPosition}
                formatValue={formatValue}
                countDimension={countDimension}
                yAxisTickStep={yAxisTickStep}
                shouldShowLabels={shouldShowGroupLabels}
                shouldWrapLabels={shouldUseResponsiveLabels}
                labelSteps={labelSteps}
            />
        ),
        [CONST.SEARCH.VIEW.LINE]:
            shouldShowSinglePointAsBar && points.length === 1 ? (
                <BarChart
                    data={points}
                    series={series}
                    isLoading={isLoading}
                    onBarPress={onItemPress}
                    onTooltipPress={onTooltipPress}
                    tooltipFooter={tooltipFooter}
                    yAxisUnit={unit}
                    yAxisUnitPosition={unitPosition}
                    formatValue={formatValue}
                    countDimension={countDimension}
                    yAxisTickStep={yAxisTickStep}
                />
            ) : (
                <LineChart
                    data={points}
                    series={series}
                    isLoading={isLoading}
                    onPointPress={onItemPress}
                    onTooltipPress={onTooltipPress}
                    tooltipFooter={tooltipFooter}
                    labelSteps={labelSteps}
                    shouldShowTooltipChange={!shouldShowRunningTotal || !isChartAverage(comparison)}
                    yAxisUnit={unit}
                    yAxisUnitPosition={unitPosition}
                    formatValue={formatValue}
                    countDimension={countDimension}
                    yAxisTickStep={yAxisTickStep}
                />
            ),
        [CONST.SEARCH.VIEW.PIE]: (
            <PieChart
                data={points}
                series={series}
                isLoading={isLoading}
                onSlicePress={onItemPress}
                onTooltipPress={onTooltipPress}
                tooltipFooter={tooltipFooter}
                valueUnit={unit?.value}
                valueUnitPosition={unitPosition}
                valueDecimals={getCurrencyDecimals(currency)}
                formatValue={formatValue}
                countDimension={countDimension}
                shouldShowLegend={shouldShowGroupLabels}
                shouldUseResponsiveLegend={shouldUseResponsiveLabels}
            />
        ),
    };

    return (
        <>
            <View style={chartContainerStyle}>{CHART_VIEW_TO_CHART[renderedView]}</View>
            {renderDetails?.({series, rows, metric, formatValue})}
        </>
    );
}

export default SearchChartView;
