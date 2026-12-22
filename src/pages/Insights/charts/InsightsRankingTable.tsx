import formatChartCount from '@components/Charts/utils/formatChartCount';
import type {ChartComparison} from '@components/Search/buildChartSeries';
import {getAverageLabelKey} from '@components/Search/buildChartSeries';
import CHART_GROUP_BY_CONFIG from '@components/Search/chartGroupByConfig';
import type {GroupedItem, SearchChartCountDimension, SearchGroupBy, SearchQueryJSON} from '@components/Search/types';
import Text from '@components/Text';

import useHoveredRowSeparators from '@hooks/useHoveredRowSeparators';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsTableSpec} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import buildRankingTableRows from './buildRankingTableRows';
import InsightsAverageMarker from './InsightsAverageMarker';
import InsightsRankingTableAverageLine from './InsightsRankingTableAverageLine';
import InsightsRankingTableLayout from './InsightsRankingTableLayout';
import InsightsRankingTableRow from './InsightsRankingTableRow';
import InsightsRankingTableSkeleton from './InsightsRankingTableSkeleton';

const AVERAGE_FRACTION_DIGITS = 1;

type InsightsRankingTableProps = {
    /** Names the table to screen readers */
    title: string;

    /** The listed groups, sorted by count, most first */
    data: GroupedItem[];

    /** What the rows are grouped by, which labels each row */
    groupBy: SearchGroupBy;

    /** The chart's table columns */
    tableSpec: InsightsTableSpec;

    /** What each group's count counts. Defaults to expenses. */
    countDimension?: SearchChartCountDimension;

    /** The most rows the table lists, which the loading skeleton shows */
    rowLimit?: number;

    comparison: ChartComparison | undefined;

    /** Whether the page compares against the previous period, which adds the change column */
    isComparingPreviousPeriod: boolean;

    /** The chart's query, which a pressed row opens on Spend */
    queryJSON: Readonly<SearchQueryJSON> | undefined;

    isLoading?: boolean;

    /** Called with the pressed row's group. Without it, a pressed row opens on Spend */
    onRowPress?: (item: GroupedItem) => void;
};

/** Table of the groups with the highest count, with each group's share drawn as a bar, its count, its amount and, when comparing, how it changed. */
function InsightsRankingTable({
    title,
    data,
    groupBy,
    tableSpec,
    countDimension = CONST.SEARCH.CHART_COUNT_DIMENSION.EXPENSE,
    rowLimit,
    comparison,
    isComparingPreviousPeriod,
    queryJSON,
    isLoading,
    onRowPress,
}: InsightsRankingTableProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, numberFormat} = useLocalize();
    const {cardPadding, cardPaddingHorizontal, cardPaddingBottom} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isSeparatorAfterRowHidden, getRowHoverHandlers} = useHoveredRowSeparators();

    if (isLoading) {
        return (
            <View style={!shouldUseNarrowLayout && cardPaddingBottom}>
                <InsightsRankingTableSkeleton rowCount={rowLimit ?? CONST.SEARCH.TOP_SEARCH_LIMIT} />
            </View>
        );
    }

    const {rows, average, averageWidthPercent} = buildRankingTableRows({data, comparison, isComparingPreviousPeriod});
    if (rows.length === 0) {
        return null;
    }

    const {getLabel} = CHART_GROUP_BY_CONFIG[groupBy];
    const formatCount = (count: number) => formatChartCount(count, countDimension, translate, numberFormat);

    const roundedAverage = average === undefined ? undefined : Math.round(average * 10 ** AVERAGE_FRACTION_DIGITS) / 10 ** AVERAGE_FRACTION_DIGITS;
    const formattedAverage = roundedAverage === undefined ? undefined : numberFormat(roundedAverage, {maximumFractionDigits: AVERAGE_FRACTION_DIGITS});

    const averageLegend = !!formattedAverage && (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, styles.borderTop, cardPadding]}>
            <InsightsAverageMarker style={styles.insightsRankingTableAverageLegendMark} />
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {`${translate(getAverageLabelKey(groupBy))}: ${formatCount(roundedAverage ?? 0)}`}
            </Text>
        </View>
    );
    const averageLine = !!formattedAverage && averageWidthPercent !== undefined && (
        // Laid out like the rows, so one unbroken line runs over every bar at the average
        <View style={[StyleSheet.absoluteFill, styles.flexRow, styles.gap5, cardPaddingHorizontal, styles.pointerEventsNone]}>
            <View style={[styles.flex1, styles.mnw0]} />
            <View style={styles.insightsRankingTableShareColumn}>
                <View style={styles.flex1}>
                    <View style={[styles.insightsRankingTableAverageLineAnchor(averageWidthPercent), styles.pt2]}>
                        <View style={styles.insightsRankingTableAveragePill}>
                            <Text
                                variant="micro"
                                style={[styles.noWrap, StyleUtils.getColorStyle(theme.textReversed)]}
                            >
                                {translate('insightsPage.compare.averageValue', formattedAverage)}
                            </Text>
                        </View>
                        <InsightsRankingTableAverageLine style={styles.flex1} />
                    </View>
                </View>
            </View>
            <View style={styles.insightsRankingTableNumberColumn} />
            <View style={styles.insightsRankingTableNumberColumn} />
        </View>
    );

    const table = (
        <InsightsRankingTableLayout.Container
            title={title}
            rowCount={rows.length}
            isComparingPreviousPeriod={isComparingPreviousPeriod}
        >
            <InsightsRankingTableLayout.Header
                tableSpec={tableSpec}
                countDimension={countDimension}
                isComparingPreviousPeriod={isComparingPreviousPeriod}
            />
            <InsightsRankingTableLayout.Body>
                {rows.map((row, index) => (
                    <InsightsRankingTableRow
                        key={row.item.keyForList}
                        row={row}
                        groupBy={groupBy}
                        countDimension={countDimension}
                        queryJSON={queryJSON}
                        onPress={onRowPress}
                        tableSpec={tableSpec}
                        averageWidthPercent={averageWidthPercent}
                        rowIndex={index}
                        // The separators touching the hovered row disappear, so the rounded hover background doesn't sit between two lines
                        isSeparatorHidden={isSeparatorAfterRowHidden(index - 1)}
                        {...getRowHoverHandlers(index)}
                    >
                        <Text style={styles.breakWord}>{getLabel(row.item)}</Text>
                    </InsightsRankingTableRow>
                ))}
            </InsightsRankingTableLayout.Body>
            {/* The line lies over the header too, so it sits beside the rows' group, not in it */}
            {shouldUseNarrowLayout ? averageLegend : averageLine}
        </InsightsRankingTableLayout.Container>
    );

    return shouldUseNarrowLayout ? table : <View style={cardPaddingBottom}>{table}</View>;
}

export default InsightsRankingTable;
