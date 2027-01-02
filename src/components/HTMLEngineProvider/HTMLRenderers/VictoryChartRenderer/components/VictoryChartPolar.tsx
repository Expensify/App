import CARTESIAN_CANVAS_CONTEXTS from '@components/Charts/CARTESIAN_CANVAS_CONTEXTS';
import ChartFontsLoaderProvider from '@components/Charts/context/ChartFontsLoaderProvider';
import {COLOR_KEY, LABEL_KEY, VALUE_KEY} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/constants';
import {useVictoryChartContext, VictoryChartContext} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartContext';
import getChartDesignWidth from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getChartDesignWidth';
import getChartLayoutModeProps from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getChartLayoutModeProps';
import getHierarchyID from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getHierarchyID';

import useCurrentTimezone from '@hooks/useCurrentTimezone';
import useTheme from '@hooks/useTheme';

import ThemeContext from '@styles/theme/context/ThemeContext';

import {useAmbientTRenderEngine} from '@native-html/render';
import React from 'react';
import {PolarChart} from 'victory-native';

import VictoryChartCategories from './VictoryChartCategories';
import VictoryChartLabel from './VictoryChartLabel';
import VictoryChartLegend from './VictoryChartLegend';

type VictoryChartPolarProps = {
    explicitSize?: {width: number; height: number};
    headless?: boolean;
};

// victory-native renders the canvas with its own React renderer, so the app's contexts only reach the pie if they are listed here
const POLAR_CANVAS_CONTEXTS = [...CARTESIAN_CANVAS_CONTEXTS, VictoryChartContext];

/**
 * Renders the PolarChart with data drawn from context.
 */
function VictoryChartPolar({explicitSize, headless}: VictoryChartPolarProps) {
    const {tnode, data, labelItems, legendItems, chartContentStyles} = useVictoryChartContext();
    const theme = useTheme();
    const timezone = useCurrentTimezone();
    const renderEngine = useAmbientTRenderEngine();
    const designWidth = getChartDesignWidth(explicitSize, chartContentStyles.width);

    const chartContent = (
        <>
            {tnode.children.map((child) => (
                <VictoryChartCategories
                    key={`${child.tagName ?? 'node'}-${getHierarchyID(child)}`}
                    tnode={child}
                    renderEngine={renderEngine}
                />
            ))}
            {labelItems.map((labelItem) => (
                <VictoryChartLabel
                    key={`label-${labelItem.x}-${labelItem.y}-${timezone}`}
                    {...labelItem}
                    timezone={timezone}
                />
            ))}
            {legendItems.map((legendItem) => (
                <VictoryChartLegend
                    key={`legend-${legendItem.x}-${legendItem.y}`}
                    {...legendItem}
                    chartWidth={designWidth}
                />
            ))}
        </>
    );

    return (
        <PolarChart
            data={Object.values(data)}
            labelKey={LABEL_KEY}
            valueKey={VALUE_KEY}
            colorKey={COLOR_KEY}
            {...getChartLayoutModeProps(explicitSize, headless)}
            contexts={POLAR_CANVAS_CONTEXTS}
        >
            {headless ? (
                <ThemeContext.Provider value={theme}>{chartContent}</ThemeContext.Provider>
            ) : (
                <ThemeContext.Provider value={theme}>
                    <ChartFontsLoaderProvider>{chartContent}</ChartFontsLoaderProvider>
                </ThemeContext.Provider>
            )}
        </PolarChart>
    );
}

export default VictoryChartPolar;
