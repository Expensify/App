import {useChartParagraphs} from '@components/Charts/hooks';
import type {LabelRotation, WrappedLabelConfig} from '@components/Charts/types';
import {getFontLineMetrics, rotatedLabelCenterCorrection, rotatedLabelYOffset, truncateLabel} from '@components/Charts/utils';
import VictoryTheme, {GLYPH_PADDING, MAX_X_AXIS_LABEL_WIDTH} from '@components/Charts/VictoryTheme';

import type {SkTypefaceFontProvider} from 'react-native-skia';

import React from 'react';
import {Group, Paragraph, vec} from 'react-native-skia';

type ChartXAxisLabelsProps = {
    /** Original (non-truncated) label strings from the data. */
    labels: string[];

    /** Pre-measured pixel width of each original label (from useChartLabelMeasurements). */
    labelWidths: number[];

    /** Maximum pixel width for inner tick labels (not first/last). From useChartLabelLayout (`tickMaxWidth`). */
    regularLabelMaxWidth: number;

    /** Maximum pixel width for the first label (edge + tick constraints). */
    firstLabelMaxWidth: number;

    /** Maximum pixel width for the last label (edge + tick constraints). */
    lastLabelMaxWidth: number;

    /** Pixel width of the ellipsis character (from useChartLabelMeasurements). */
    ellipsisWidth: number;

    /** Label rotation in degrees (e.g. 0, 45, 90). */
    labelRotation: LabelRotation;

    /** Show every Nth label (1 = all, 2 = every other, etc.). */
    labelSkipInterval: number;

    /** Font size used for rendering labels. */
    fontSize: number;

    /** Font manager for Paragraph API rendering with multi-font fallback. */
    fontManager: SkTypefaceFontProvider;

    /** Fill color for the label text. */
    labelColor: string;

    /** Maps a data-point index to its x-pixel position on the chart. */
    xScale: (value: number) => number;

    /** Y-pixel coordinate of the bottom edge of the chart plot area. */
    chartBoundsBottom: number;

    /** Width of the whole canvas, which horizontal labels are kept inside */
    canvasWidth: number;

    /** When set, labels wrap at word breaks across the full column, centered on the bar, never rotated or skipped. Used for bar-name labels. */
    wrapConfig?: WrappedLabelConfig;
};

function ChartXAxisLabels({
    labels,
    labelWidths,
    regularLabelMaxWidth,
    firstLabelMaxWidth,
    lastLabelMaxWidth,
    ellipsisWidth,
    labelRotation,
    labelSkipInterval,
    fontSize,
    fontManager,
    labelColor,
    xScale,
    chartBoundsBottom,
    canvasWidth,
    wrapConfig,
}: ChartXAxisLabelsProps) {
    const angleRad = (Math.abs(labelRotation) * Math.PI) / 180;
    const truncatedLabels = (() => {
        const lastIndex = labels.length - 1;
        return labels.map((label, i) => {
            // Leave skipped indices empty so useChartParagraphs avoids allocating paragraphs that will never be drawn.
            if (i % labelSkipInterval !== 0) {
                return '';
            }
            let maxWidth = regularLabelMaxWidth;
            if (i === 0) {
                maxWidth = firstLabelMaxWidth;
            } else if (i === lastIndex) {
                maxWidth = lastLabelMaxWidth;
            }
            return truncateLabel(label, labelWidths.at(i) ?? 0, maxWidth, ellipsisWidth);
        });
    })();

    // Wrapped bar labels render from the full label text and let Skia wrap or ellipsize. Single-line axis labels render from the pre-truncated text.
    const paragraphLabels = wrapConfig ? labels : truncatedLabels;
    const paragraphLayoutWidth = wrapConfig ? wrapConfig.columnWidth : MAX_X_AXIS_LABEL_WIDTH;
    const paragraphs = useChartParagraphs(paragraphLabels, fontManager, fontSize, labelColor, paragraphLayoutWidth, wrapConfig?.maxLines);

    // Derive ascent/descent from the first available paragraph's line metrics.
    const {ascent, descent} = getFontLineMetrics(fontManager, fontSize);
    const edgeMargin = VictoryTheme.axis.padding.left;

    if (wrapConfig) {
        const {columnWidth} = wrapConfig;
        const wrapTop = chartBoundsBottom + VictoryTheme.axis.xAxisLabelGap;
        return paragraphLabels.map((label, i) => {
            if (label.length === 0) {
                return null;
            }
            const para = paragraphs?.at(i)?.para ?? null;
            if (!para) {
                return null;
            }
            const tickX = xScale(i);

            // Center the column on the bar, then nudge the first/last label inward just enough that its widest
            // line stays on-canvas. Edge bars sit close to the canvas edge, so a label as wide as its slot would
            // otherwise clip its outer glyph (e.g. "No merchant" rendering as "Vo merchant").
            const halfLine = para.getLongestLine() / 2;
            let boxX = tickX - columnWidth / 2;
            if (tickX - halfLine < edgeMargin) {
                boxX += edgeMargin - (tickX - halfLine);
            } else if (tickX + halfLine > canvasWidth - edgeMargin) {
                boxX -= tickX + halfLine - (canvasWidth - edgeMargin);
            }
            return (
                <Paragraph
                    key={`x-label-${label}-${tickX}`}
                    paragraph={para}
                    x={boxX}
                    y={wrapTop}
                    width={columnWidth}
                />
            );
        });
    }

    const correction = rotatedLabelCenterCorrection(ascent, descent, angleRad);
    const labelY = chartBoundsBottom + VictoryTheme.axis.xAxisLabelGap + rotatedLabelYOffset(ascent, descent, angleRad);

    return truncatedLabels.map((label, i) => {
        if (i % labelSkipInterval !== 0 || label.length === 0) {
            return null;
        }

        const tickX = xScale(i);
        const paraData = paragraphs?.at(i) ?? null;
        if (!paraData) {
            return null;
        }

        const renderWidth = paraData.width;

        if (angleRad === 0) {
            // Stepped labels are never truncated, so one centered under a bar near the canvas edge is moved inward instead of being clipped. Truncated labels already fit and stay centered.
            const labelX = Math.max(edgeMargin, Math.min(tickX - renderWidth / 2, canvasWidth - edgeMargin - renderWidth));
            return (
                <Paragraph
                    key={`x-label-${label}-${tickX}`}
                    paragraph={paraData.para}
                    x={labelX}
                    y={labelY - ascent}
                    width={renderWidth + GLYPH_PADDING}
                />
            );
        }

        const textX = tickX - renderWidth;
        const origin = vec(tickX, labelY);

        return (
            <Group
                key={`x-label-${label}-${tickX}`}
                origin={origin}
                transform={[{translateX: correction}, {rotate: -angleRad}]}
            >
                <Paragraph
                    paragraph={paraData.para}
                    x={textX}
                    y={labelY - ascent}
                    width={renderWidth + GLYPH_PADDING}
                />
            </Group>
        );
    });
}

export default ChartXAxisLabels;
