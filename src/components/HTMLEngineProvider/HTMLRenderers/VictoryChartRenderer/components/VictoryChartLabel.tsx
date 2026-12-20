import {useChartTypefaces} from '@components/Charts/context/ChartFontsContext';
import getChartSkiaTypeface from '@components/Charts/utils/getChartSkiaTypeface';
import type {LabelItem} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import computeTextAnchorPosition from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/computeTextAnchorPosition';
import createVictoryChartFont from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/createVictoryChartFont';
import getSkiaLineMetrics from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getSkiaLineMetrics';
import {getLocalizedVictoryChartLabelText} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/localizeVictoryChartLabelText';
import resolveChartThemeColor from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/resolveChartThemeColor';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';

import type {Color, SkFont} from 'react-native-skia';

import React from 'react';
import {Text as SkText} from 'react-native-skia';

type VictoryChartLabelsProps = LabelItem & {
    timezone?: SelectedTimezone;
};

type ProcessedLine = {
    lineX: number;
    lineY: number;
    line: string;
    lineFont: SkFont | null;
    lineColor: Color | undefined;
    lineWidth: number;
};

/**
 * Renders floating Skia text labels (from `<victorylabel>` nodes) over the chart canvas.
 * Intended for use inside CartesianChart's `renderOutside` callback.
 */
function VictoryChartLabel({x, y, text, color, fontSize, fontWeight, fontFamily, fontStyle, lineHeight, textAnchor = 'start', verticalAnchor = 'middle', timezone}: VictoryChartLabelsProps) {
    const typefaces = useChartTypefaces();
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
            const lineFont = typeface && lineFontSize ? createVictoryChartFont(typeface, lineFontSize) : null;
            const {ascent, lineHeight: metricsLineHeight} = getSkiaLineMetrics(lineFont);
            const lineWidth = lineFont?.getGlyphWidths(lineFont.getGlyphIDs(line)).reduce((totalWidth, width) => totalWidth + width, 0) ?? 0;
            const customLineHeight = lineLineHeight ? lineLineHeight * (lineFontSize ?? 0) : 0;
            const lineX = x;
            const lineY = acc.y + ascent;
            acc.y += customLineHeight || metricsLineHeight;

            acc.lines.push({
                lineX,
                lineY,
                line,
                lineFont,
                lineColor,
                lineWidth,
            });
            return acc;
        },
        {lines: [] as ProcessedLine[], y},
    );
    return processedLines.lines.map(({lineX, lineY, line, lineFont, lineColor, lineWidth}) => {
        return (
            <SkText
                key={`text-${lineX}-${lineY}`}
                x={computeTextAnchorPosition(lineX, lineWidth, textAnchor)}
                y={computeTextAnchorPosition(lineY, processedLines.y - y, verticalAnchor)}
                text={line}
                font={lineFont}
                color={lineColor}
            />
        );
    });
}

export default VictoryChartLabel;
