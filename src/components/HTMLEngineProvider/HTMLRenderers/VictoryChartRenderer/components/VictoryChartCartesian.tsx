import CARTESIAN_CANVAS_CONTEXTS from '@components/Charts/CARTESIAN_CANVAS_CONTEXTS';
import ChartFontsLoaderProvider from '@components/Charts/context/ChartFontsLoaderProvider';
import {ORIENTATION} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/constants';
import {useVictoryChartContext} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartContext';
import {VictoryChartRenderArgsProvider} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartRenderArgsContext';
import type {CartesianChartData, YKey} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import getChartDesignWidth from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getChartDesignWidth';
import getChartLayoutModeProps from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getChartLayoutModeProps';
import getHierarchyID from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getHierarchyID';
import resolveChartThemeColor from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/resolveChartThemeColor';

import useCurrentTimezone from '@hooks/useCurrentTimezone';
import useTheme from '@hooks/useTheme';

import ThemeContext from '@styles/theme/context/ThemeContext';

import type {CartesianChartRenderArg} from 'victory-native';

import React from 'react';
import {CartesianChart} from 'victory-native';

import VictoryChartLabel from './VictoryChartLabel';
import VictoryChartLegend from './VictoryChartLegend';
import VictoryChartSeries from './VictoryChartSeries';

type VictoryChartCartesianProps = {
    /** Explicit width/height when chart is rendered outside auto-layout */
    explicitSize?: {width: number; height: number};

    /** When true, renders without visible chrome (used for snapshots/tests) */
    headless?: boolean;

    onRenderArgs?: (renderArgs: CartesianChartRenderArg<CartesianChartData, YKey>) => void;
};

/**
 * Renders the CartesianChart with data, axes, and domain config drawn from context.
 * Labels and legend overlays are handled internally via `renderOutside`.
 */
function VictoryChartCartesian({explicitSize, headless, onRenderArgs}: VictoryChartCartesianProps) {
    const {tnode, data, xKey, yKeys, xAxis, yAxis, domain, domainPadding, padding, isHorizontal, labelItems, legendItems, chartContentStyles, pixelScale} = useVictoryChartContext();
    const theme = useTheme();
    const timezone = useCurrentTimezone();
    const designWidth = getChartDesignWidth(explicitSize, chartContentStyles.width);

    const resolvedXAxis = xAxis
        ? {
              ...xAxis,
              lineColor: typeof xAxis.lineColor === 'string' ? resolveChartThemeColor(xAxis.lineColor, theme) : xAxis.lineColor,
              labelColor: typeof xAxis.labelColor === 'string' ? resolveChartThemeColor(xAxis.labelColor, theme) : xAxis.labelColor,
          }
        : xAxis;
    const resolvedYAxis = yAxis?.map((axis) => ({
        ...axis,
        lineColor: typeof axis.lineColor === 'string' ? resolveChartThemeColor(axis.lineColor, theme) : axis.lineColor,
        labelColor: typeof axis.labelColor === 'string' ? resolveChartThemeColor(axis.labelColor, theme) : axis.labelColor,
    }));

    return (
        <CartesianChart
            contexts={CARTESIAN_CANVAS_CONTEXTS}
            data={isHorizontal ? Object.values(data).reverse() : Object.values(data)}
            orientation={isHorizontal ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL}
            xKey={xKey}
            yKeys={yKeys}
            xAxis={resolvedXAxis}
            yAxis={resolvedYAxis}
            domain={domain}
            domainPadding={domainPadding}
            padding={padding}
            {...getChartLayoutModeProps(explicitSize, headless)}
            renderOutside={(renderArgs) => {
                const overlayContent = (
                    <VictoryChartRenderArgsProvider value={{...renderArgs, pixelScale}}>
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
                    </VictoryChartRenderArgsProvider>
                );

                if (headless) {
                    return <ThemeContext.Provider value={theme}>{overlayContent}</ThemeContext.Provider>;
                }

                // React context does not propagate across the Skia renderOutside boundary.
                return (
                    <ThemeContext.Provider value={theme}>
                        <ChartFontsLoaderProvider>{overlayContent}</ChartFontsLoaderProvider>
                    </ThemeContext.Provider>
                );
            }}
        >
            {(renderArgs) => {
                onRenderArgs?.(renderArgs);

                return (
                    <VictoryChartRenderArgsProvider value={{...renderArgs, pixelScale}}>
                        {tnode.children.map((child) => (
                            <VictoryChartSeries
                                key={`${child.tagName ?? 'node'}-${getHierarchyID(child)}`}
                                tnode={child}
                                isHorizontal={isHorizontal}
                            />
                        ))}
                    </VictoryChartRenderArgsProvider>
                );
            }}
        </CartesianChart>
    );
}

export default VictoryChartCartesian;
