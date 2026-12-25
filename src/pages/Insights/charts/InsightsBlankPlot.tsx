/** Takes the height of a chart's plot without drawing it. */
import {getBarChartLoadingHeight, getCartesianChartHeight, getPieChartLoadingHeight} from '@components/Charts/utils/chartHeights';
import type {ChartView} from '@components/Search/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type InsightsBlankPlotProps = {
    view: ChartView;

    /** Whether the chart labels its groups, which takes space below the plot */
    shouldShowGroupLabels: boolean;
};

function InsightsBlankPlot({view, shouldShowGroupLabels}: InsightsBlankPlotProps) {
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // Mirrors the label props `SearchChartView` passes to each chart and the `getLoadingHeight` of the charts, so keep them in sync.
    // Insights doesn't use responsive labels. If it starts to, pass them here too, or the card changes height when its chart shows.
    const plotHeights: Record<ChartView, number> = {
        [CONST.SEARCH.VIEW.BAR]: getBarChartLoadingHeight(shouldShowGroupLabels),
        [CONST.SEARCH.VIEW.LINE]: getCartesianChartHeight(),
        [CONST.SEARCH.VIEW.PIE]: getPieChartLoadingHeight(null, shouldUseNarrowLayout, shouldShowGroupLabels),
    };

    return <View style={StyleUtils.getHeight(plotHeights[view])} />;
}

export default InsightsBlankPlot;
