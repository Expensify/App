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
    const plotHeights: Record<ChartView, number> = {
        [CONST.SEARCH.VIEW.BAR]: getBarChartLoadingHeight(shouldShowGroupLabels),
        [CONST.SEARCH.VIEW.LINE]: getCartesianChartHeight(),
        [CONST.SEARCH.VIEW.PIE]: getPieChartLoadingHeight(null, shouldUseNarrowLayout, shouldShowGroupLabels),
    };

    return <View style={StyleUtils.getHeight(plotHeights[view])} />;
}

export default InsightsBlankPlot;
