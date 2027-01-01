import {useChartFallbackTypefaces, useChartTypefaces} from '@components/Charts/context/ChartFontsContext';
import getChartSkiaTypeface from '@components/Charts/utils/getChartSkiaTypeface';
import type {LabelItem} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import computeTextAnchorPosition from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/computeTextAnchorPosition';
import getSkiaLineMetrics from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getSkiaLineMetrics';
import getVictoryChartTextRuns from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getVictoryChartTextRuns';
import {getLocalizedVictoryChartLabelText} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/localizeVictoryChartLabelText';
import resolveChartThemeColor from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/resolveChartThemeColor';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';

import type {Color} from 'react-native-skia';

import React from 'react';
import {Text as SkText} from 'react-native-skia';

type VictoryChartLabelsProps = LabelItem & {
    timezone?: SelectedTimezone;
};

type ProcessedLine = {
    lineX: number;
    lineY: number;
    runs: ReturnType<typeof getVictoryChartTextRuns>;
    lineColor: Color | undefined;
    lineWidth: number;
};

/**
 * Renders floating Skia text labels (from `<victorylabel>` nodes) over the chart canvas.
 * Intended for use inside CartesianChart's `renderOutside` callback.
 */
function VictoryChartLabel({x, y, text, color, fontSize, fontWeight, fontFamily, fontStyle, lineHeight, textAnchor = 'start', verticalAnchor = 'middle', timezone}: VictoryChartLabelsProps) {
    const typefaces = useChartTypefaces();
    const fallbackTypefaces = useChartFallbackTypefaces();
    const theme = useTheme();
    const {dateFnsLocale, translate} = useLocalize();
    const displayText = getLocalizedVictoryChartLabelText(text, timezone, dateFnsLocale, translate);
    const processedLines = displayText.split('\n').reduce(
        (acc, line, index) => {
            const lineColor = resolveChartThemeColor(color?.[index], theme);
            const lineFontSize = fontSize?.[index];
            const lineFontWeight = fontWeight?.[index];
            const lineFontFamily = fontFamily?.[index];
            const lineFontStyle = fontStyle?.[index];
            const lineLineHeight = lineHeight?.[index];
            const typeface = getChartSkiaTypeface(
                typefaces,
                {
                    fontFamily: lineFontFamily,
                    fontStyle: lineFontStyle,
                    fontWeight: lineFontWeight,
                },
                line,
            );
            const runs = getVictoryChartTextRuns(line, typeface, lineFontSize, fallbackTypefaces);
            const metrics = runs.map((run) => getSkiaLineMetrics(run.font));
            const ascent = Math.max(0, ...metrics.map((metric) => metric.ascent));
            const metricsLineHeight = Math.max(0, ...metrics.map((metric) => metric.lineHeight));
            const lineWidth = runs.reduce((width, run) => width + run.width, 0);
            const customLineHeight = lineLineHeight ? lineLineHeight * (lineFontSize ?? 0) : 0;
            const lineX = x;
            const lineY = acc.y + ascent;
            acc.y += customLineHeight || metricsLineHeight;

            acc.lines.push({
                lineX,
                lineY,
                runs,
                lineColor,
                lineWidth,
            });
            return acc;
        },
        {lines: [] as ProcessedLine[], y},
    );
    return processedLines.lines.flatMap(({lineX, lineY, runs, lineColor, lineWidth}) => {
        return runs.map((run) => (
            <SkText
                key={`text-${lineX}-${lineY}-${run.offset}`}
                x={computeTextAnchorPosition(lineX, lineWidth, textAnchor) + run.offset}
                y={computeTextAnchorPosition(lineY, processedLines.y - y, verticalAnchor)}
                text={run.text}
                font={run.font}
                color={lineColor}
            />
        ));
    });
}

export default VictoryChartLabel;
