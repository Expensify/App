import type {LABEL_ROTATIONS} from '@components/Charts/VictoryTheme';
import type {SearchChartCountDimension} from '@components/Search/types';

import type {ReactNode} from 'react';
import type {SkParagraph} from 'react-native-skia';
import type {NonEmptyTuple, ValueOf} from 'type-fest';

/** One plotted dataset: a line, or one bar of every group. */
type ChartSeries = {
    /** Identifies this series' amount in every point's `values` */
    key: string;

    /** Color of the series' line. Left out, the chart's default color. */
    color?: string;

    /** Names the series in the tooltip, like "Monthly average" */
    label?: string;

    /** Whether the series holds an average, drawn as one horizontal dashed line across the plot */
    isAverage?: boolean;

    /** Writes the label of an average's value pill from its formatted amount, like "$61k daily avg". Left out, "$61k avg". */
    formatAverageLabel?: (formattedValue: string) => string;

    /** Set on a stacked bar chart's series: the stack the series is a segment of. Series sharing it are stacked in drawing order, bottom first. */
    stackIndex?: number;

    /** Groups the stack's swatches under one legend label instead of naming each segment. */
    stackLabel?: string;
};

type ChartDataPoint = {
    /** Full label for the data point (e.g., "Amazon", "November 2025") */
    label: string;

    /** Compact label for the x-axis (e.g., "Nov ’25"). Defaults to `label`. */
    shortLabel?: string;

    /** One amount per series (pre-formatted, e.g., dollars not cents), keyed by that series' key */
    values: Partial<Record<string, number>>;

    /** The point's signed share of total spend, in percentage points */
    percentOfTotal?: number;

    /** Each series' name for the dates this point covers in its period, which names its row in the tooltip */
    seriesLabels?: Partial<Record<string, string>>;

    /** Each series' share of its own period's total spend, in percentage points, set when several series are compared */
    seriesPercentOfTotal?: Partial<Record<string, number>>;

    /** Color of the point's bar or slice. Left out, the chart's default color. */
    color?: string;

    /** Color of each series' bar at the point, keyed by the series' key. Left out, `color` for the first series and each other series' own color. */
    seriesColors?: Partial<Record<string, string>>;

    /** Number of expenses or reports in this point, whichever the chart's `countDimension` names */
    count?: number;

    /** The money each series' expenses total at this point, written out. Set when the plotted value isn't money, so the tooltip can name the spend behind it. */
    seriesTotals?: Partial<Record<string, string>>;

    /** Keys of the series the point has no value for although its group exists, like a stage none of its reports completed, which the tooltip names as unavailable */
    unavailableSeriesKeys?: string[];

    /** Marks a time-based point whose period hasn't ended yet, the current one or a later one, so its total is still changing. A line chart draws these points dashed. */
    isInProgress?: boolean;
};

/**
 * Unit with font fallback support.
 * The chart checks if the font can render `value` and uses `fallback` if not.
 */
type UnitWithFallback = {value: string; fallback: string};

/** Position of the unit symbol relative to the formatted value. */
type UnitPosition = 'left' | 'right';

/** Formats a plotted value for display, in place of the chart's own number-and-unit formatting */
type ChartValueFormatter = (value: number, options?: {shouldUseCompactNotation?: boolean}) => string;

/** A fixed Y-axis tick step, or one picked from the largest plotted value */
type YAxisTickStep = number | ((maxValue: number) => number);

type ChartProps = {
    data: ChartDataPoint[];

    /** The datasets plotted, in drawing order. The first one is the chart's primary series. */
    series: NonEmptyTuple<ChartSeries>;

    /** Formats every plotted value the chart writes out. Left out, values are numbers carrying the chart's unit. */
    formatValue?: ChartValueFormatter;

    /** What each point's `count` counts, which names it in the tooltip. Defaults to expenses. */
    countDimension?: SearchChartCountDimension;

    isLoading?: boolean;

    /** Called with the data point of a tooltip opened by a touch tap when that tooltip is pressed */
    onTooltipPress?: (dataPoint: ChartDataPoint, index: number) => void;

    /** Shown at the end of a tooltip opened by a touch tap */
    tooltipFooter?: ReactNode;
};

type CartesianChartProps = ChartProps & {
    /** Symbol/unit for Y-axis labels with font fallback support. */
    yAxisUnit?: UnitWithFallback;

    /** Position of the unit symbol relative to the value. Defaults to 'left'. */
    yAxisUnitPosition?: UnitPosition;

    /** Keeps the Y-axis ticks on whole multiples of this step, in plotted units, e.g. 1 for a count of expenses. A function picks the step from the largest plotted value. */
    yAxisTickStep?: YAxisTickStep;

    /** Steps the x-axis may label points at, ascending. When set, labels stay horizontal and only every Nth point is labeled. */
    labelSteps?: readonly number[];
};

type PieSlice = {
    /** Display label for this slice */
    label: string;

    /** Absolute value used for slice sizing */
    value: number;

    /** Hex color assigned based on sorted rank */
    color: string;

    /** Percentage of the drawn donut this slice represents */
    percentage: number;

    /** Starting angle in degrees (0 = 3 o'clock) */
    startAngle: number;

    /** Ending angle in degrees */
    endAngle: number;

    /** Index in the original unsorted data array, used to map back for tooltips */
    originalIndex: number;

    /** Ordinal position in the processed slice list (0 = largest slice). */
    ordinalIndex: number;

    /** Position of the tooltip on label hover. */
    tooltipPosition: {x: number; y: number};
};

type LabelRotation = ValueOf<typeof LABEL_ROTATIONS>;

type ParagraphWithWidth = {para: SkParagraph | null; width: number};

/** Layout for wrapped (multi-line, centered, horizontal) bar labels. Absent means single-line axis-style labels. */
type WrappedLabelConfig = {
    /** Pixel width of a bar's column; a wrapped label fills it, centered on the bar. */
    columnWidth: number;

    /** Maximum lines a wrapped label uses before it is truncated with an ellipsis. */
    maxLines: number;

    /** Pixel line height reserved per label line, shared so the hit box matches the painted lines. */
    lineHeight: number;

    /** Whether each label has text, so empty labels stay non-interactive in hit testing. */
    hasLabel: boolean[];
};

export type {
    CartesianChartProps,
    ChartDataPoint,
    ChartProps,
    ChartSeries,
    ChartValueFormatter,
    LabelRotation,
    ParagraphWithWidth,
    PieSlice,
    UnitPosition,
    UnitWithFallback,
    WrappedLabelConfig,
    YAxisTickStep,
};
