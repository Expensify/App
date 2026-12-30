/** Stands in for the plot of a chart that is still to be built, and keeps the card's height by laying out a blank one. */
import StackedBarChartLegend from '@components/Charts/BarChart/StackedBarChartLegend';
import {getBarChartLoadingHeight, getCartesianChartHeight, getPieChartLoadingHeight} from '@components/Charts/utils/chartHeights';
import {getStackSeriesKey, STACK_INDEX} from '@components/Search/buildStackedSeries';
import CHART_GROUP_BY_CONFIG from '@components/Search/chartGroupByConfig';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React, {useContext} from 'react';
import {View} from 'react-native';

import InsightsChartPlotContext from './InsightsChartPlotContext';
import InsightsDataTableSkeleton from './InsightsDataTableSkeleton';

function InsightsBlankChart() {
    const {translate} = useLocalize();
    const StyleUtils = useStyleUtils();
    const {cardPaddingHorizontal, cardPaddingBottom} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const plot = useContext(InsightsChartPlotContext);
    if (!plot) {
        return null;
    }

    const {view, groupBy, compare, table, stackStages, shouldShowTable, skeletonRowCount} = plot;
    if (view === CONST.SEARCH.VIEW.TABLE) {
        return table;
    }

    // Mirrors the label props `SearchChartView` passes to each chart and the `getLoadingHeight` of the charts, so keep them in sync.
    // Insights doesn't use responsive labels. If it starts to, pass them here too, or the card changes height when its chart shows.
    const hasGroupLabels = !!CHART_GROUP_BY_CONFIG[groupBy].getDateRange;
    const plotHeights = {
        [CONST.SEARCH.VIEW.BAR]: getBarChartLoadingHeight(hasGroupLabels),
        [CONST.SEARCH.VIEW.LINE]: getCartesianChartHeight(),
        [CONST.SEARCH.VIEW.PIE]: getPieChartLoadingHeight(null, shouldUseNarrowLayout, hasGroupLabels),
    };
    const previousPeriodLabel = translate('insightsPage.compare.previousPeriod');
    // The legend can wrap to several lines, so this lays out the same labels to keep the card's height
    const legendStacks = stackStages && [
        stackStages,
        ...(compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD
            ? [stackStages.map((stage) => ({...stage, key: getStackSeriesKey(STACK_INDEX.COMPARISON, stage.key), stackLabel: previousPeriodLabel}))]
            : []),
    ];

    return (
        <View style={cardPaddingBottom}>
            {!!legendStacks && (
                <View style={cardPaddingHorizontal}>
                    <StackedBarChartLegend stacks={legendStacks} />
                </View>
            )}
            <View style={StyleUtils.getHeight(plotHeights[view])} />
            {shouldShowTable && <InsightsDataTableSkeleton fixedNumItems={skeletonRowCount} />}
        </View>
    );
}

function InsightsPendingPlot() {
    const styles = useThemeStyles();

    return (
        <View
            style={styles.opacity0}
            aria-hidden
            testID="InsightsPendingPlot"
        >
            <InsightsBlankChart />
        </View>
    );
}

export default InsightsPendingPlot;
