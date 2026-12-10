import {ChartFontsContext} from '@components/Charts/context/ChartFontsContext';
import type ChartFontsValue from '@components/Charts/types/chartFontsTypes';
import VictoryChartContainerFixed from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartContainer/VictoryChartContainerFixed';
import VictoryChartContent from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartContent';
import {VictoryChartProvider} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartContext';
import type {ChartType, ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import VICTORY_HTML_ELEMENT_MODELS from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/victoryHtmlElementModels';

import themes from '@styles/theme';
import ThemeContext from '@styles/theme/context/ThemeContext';

import type {TNode} from '@native-html/render';

import {TRenderEngineProvider} from '@native-html/render';
import React from 'react';

type CliVictoryChartProps = {
    tnode: TNode;
    fonts: ChartFontsValue;
    processedResult: ProcessNodeResult;
    type: ChartType;
    width: number;
    height: number;
};

function CliVictoryChart({tnode, fonts, processedResult, type, width, height}: CliVictoryChartProps) {
    const explicitSize = {width, height};
    return (
        <ThemeContext.Provider value={themes.light}>
            <TRenderEngineProvider customHTMLElementModels={VICTORY_HTML_ELEMENT_MODELS}>
                <ChartFontsContext.Provider value={fonts}>
                    <VictoryChartProvider
                        tnode={tnode}
                        processedResult={processedResult}
                        type={type}
                    >
                        <VictoryChartContainerFixed
                            layout={{
                                kind: 'fixed',
                                width: explicitSize.width,
                                height: explicitSize.height,
                            }}
                        >
                            <VictoryChartContent
                                explicitSize={explicitSize}
                                headless
                            />
                        </VictoryChartContainerFixed>
                    </VictoryChartProvider>
                </ChartFontsContext.Provider>
            </TRenderEngineProvider>
        </ThemeContext.Provider>
    );
}

export default CliVictoryChart;
