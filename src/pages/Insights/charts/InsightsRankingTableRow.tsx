import formatChartCount from '@components/Charts/utils/formatChartCount';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import {buildChartDrillDownQuery} from '@components/Search/chartDrillDown';
import CHART_GROUP_BY_CONFIG from '@components/Search/chartGroupByConfig';
import type {GroupedItem, SearchChartCountDimension, SearchGroupBy, SearchQueryJSON} from '@components/Search/types';
import {getCellAccessibilityProps, getRowAccessibilityProps, shouldUseTableSemantics} from '@components/Table/tableAccessibility';
import Text from '@components/Text';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type {InsightsTableSpec} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import type {RankingTableRow} from './buildRankingTableRows';

import InsightsMeterBar from './InsightsMeterBar';
import InsightsRankingTableChange, {formatRankingTableChange} from './InsightsRankingTableChange';
import useRankingTableValueColumn from './useRankingTableValueColumn';

/** Smaller shares would otherwise be displayed as zero. In percentage points. */
const MIN_WRITTEN_SHARE = 0.1;

/** Returns the one-based column positions the accessibility tree numbers. The change column, when shown, sits right after the count. */
function getRankingTableColumns(hasChange: boolean) {
    return {
        GROUP: 1,
        SHARE: 2,
        COUNT: 3,
        CHANGE: 4,
        VALUE: hasChange ? 5 : 4,
    } as const;
}

/** Writes a share to one decimal place, e.g. "40.8%", and a tiny one as "<0.1%" so it never reads as zero */
function formatRankingTableShare(share: number, numberFormat: LocaleContextProps['numberFormat']): string {
    const percentOptions = {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    } as const;
    return share > 0 && share < MIN_WRITTEN_SHARE ? `<${numberFormat(MIN_WRITTEN_SHARE / 100, percentOptions)}` : numberFormat(share / 100, percentOptions);
}

type InsightsRankingTableRowProps = {
    row: RankingTableRow;
    groupBy: SearchGroupBy;
    countDimension: SearchChartCountDimension;

    /** The chart's query, which a pressed row opens on Spend */
    queryJSON?: Readonly<SearchQueryJSON>;

    /** Called with the row's group when pressed. Without it, the row opens on Spend, and without either the row can't be pressed. */
    onPress?: (item: GroupedItem) => void;

    /** Group cell content */
    children: React.ReactNode;

    /** The chart's table columns, which decide the value after the count and the color of a change */
    tableSpec: InsightsTableSpec;

    /** Position on the same scale as the bars, omitted outside average comparison mode */
    averageWidthPercent?: number;

    /** Zero-based data row position, excluding the header */
    rowIndex: number;

    /** Whether the separator above the row is hidden, because this row or the one above it is hovered. Only a row that can be pressed is hovered. */
    isSeparatorHidden?: boolean;

    /** Reports the hover to the table, which hides the separators touching this row */
    onHoverIn?: () => void;

    /** Clears the hover reported by onHoverIn */
    onHoverOut?: () => void;
};

function InsightsRankingTableRow({
    row,
    groupBy,
    countDimension,
    queryJSON,
    onPress,
    children,
    tableSpec,
    averageWidthPercent,
    rowIndex,
    isSeparatorHidden = false,
    onHoverIn,
    onHoverOut,
}: InsightsRankingTableRowProps) {
    const {item, share, barWidthPercent, change} = row;
    const styles = useThemeStyles();
    const {translate, numberFormat} = useLocalize();
    const {cardPaddingHorizontal, cardRowHoverInset} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {formatValue} = useRankingTableValueColumn(tableSpec.secondaryMetric);
    const {getLabel, getFilterQuery} = CHART_GROUP_BY_CONFIG[groupBy];
    const valueText = formatValue(item);
    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowLayout);
    const labelText = getLabel(item);
    const formattedCount = formatChartCount(item.count, countDimension, translate, numberFormat);
    const formattedShare = formatRankingTableShare(share, numberFormat);
    const changeLabel = change ? formatRankingTableChange(change, translate, numberFormat).accessibilityLabel : undefined;
    const accessibilityLabel = [labelText, formattedCount, formattedShare, valueText, changeLabel].filter(Boolean).join(', ');
    const changeContent = !!change && (
        <InsightsRankingTableChange
            change={change}
            isIncreaseGood={tableSpec.isIncreaseGood?.(item)}
        />
    );
    const cellStyle = [styles.tableRowVerticalPadding, styles.justifyContentCenter];
    const columns = getRankingTableColumns(!!change);
    const valueCell = (
        <View
            style={[styles.insightsRankingTableNumberColumn, styles.alignItemsEnd, cellStyle]}
            {...getCellAccessibilityProps(isTableSemanticsEnabled, columns.VALUE)}
        >
            <Text>{valueText}</Text>
        </View>
    );
    const changeCell = !!change && (
        <View
            style={[styles.insightsRankingTableChangeColumn, cellStyle]}
            {...getCellAccessibilityProps(isTableSemanticsEnabled, columns.CHANGE)}
        >
            {changeContent}
        </View>
    );

    const isPressable = !!onPress || !!queryJSON;
    const openRow = () => {
        if (onPress) {
            onPress(item);
            return;
        }
        if (!queryJSON) {
            return;
        }
        const query = buildChartDrillDownQuery(queryJSON, getFilterQuery(item));
        if (query) {
            Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query}));
        }
    };

    const rowLayoutStyle = shouldUseNarrowLayout ? [styles.tableRowVerticalPaddingCompact, styles.gap3] : [styles.flexRow, styles.gap5, styles.tableRowHeight];
    const separatorStyle = [rowIndex > 0 && styles.borderTop, isSeparatorHidden && styles.borderTransparent];
    const rowContent = shouldUseNarrowLayout ? (
        <>
            <View style={[styles.flexRow, styles.alignItemsStart, styles.gap3]}>
                <View style={[styles.flex1, styles.mnw0, styles.gap1]}>
                    {children}
                    <Text
                        variant="label"
                        style={styles.textSupporting}
                    >
                        {[formattedCount, formattedShare].join(` ${CONST.DOT_SEPARATOR} `)}
                    </Text>
                </View>
                <View style={[styles.flexShrink0, styles.alignItemsEnd, styles.gap1]}>
                    <Text>{valueText}</Text>
                    {changeContent}
                </View>
            </View>
            <InsightsMeterBar
                widthPercent={barWidthPercent}
                averageWidthPercent={averageWidthPercent}
            />
        </>
    ) : (
        <>
            <View
                style={[styles.flex1, styles.mnw0, cellStyle]}
                {...getCellAccessibilityProps(isTableSemanticsEnabled, columns.GROUP)}
            >
                {children}
            </View>
            <View
                style={styles.insightsRankingTableShareColumn}
                {...getCellAccessibilityProps(isTableSemanticsEnabled, columns.SHARE)}
            >
                <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter]}>
                    <View style={styles.insightsRankingTableBar(barWidthPercent)} />
                    <Text
                        variant="micro"
                        style={[styles.textSupporting, styles.noWrap, styles.ph2]}
                    >
                        {formattedShare}
                    </Text>
                </View>
            </View>
            <View
                style={[styles.insightsRankingTableNumberColumn, cellStyle]}
                {...getCellAccessibilityProps(isTableSemanticsEnabled, columns.COUNT)}
            >
                <Text>{numberFormat(item.count)}</Text>
            </View>
            {changeCell}
            {valueCell}
        </>
    );

    if (!isPressable) {
        return (
            <View
                style={[rowLayoutStyle, cardPaddingHorizontal, separatorStyle]}
                // Without table semantics the row is one element, like the pressable row, so a screen reader reads it as a whole
                accessible={!isTableSemanticsEnabled}
                accessibilityLabel={isTableSemanticsEnabled ? undefined : accessibilityLabel}
                {...getRowAccessibilityProps(isTableSemanticsEnabled, rowIndex)}
            >
                {rowContent}
            </View>
        );
    }

    // The separator stays on a wrapper spanning the card, so it keeps its width while the hover background stops short of the card edge.
    // It keeps its height when hidden, so hovering a row doesn't shift the rows below.
    // On wide layouts the wrapper holds the row's minimum height, so the separator is counted inside it and the row stays as tall as before.
    return (
        <View
            testID={`insightsRankingTableRowSeparator-${rowIndex}`}
            style={[separatorStyle, !shouldUseNarrowLayout && styles.tableRowHeight]}
        >
            <PressableWithFeedback
                onPress={openRow}
                role={isTableSemanticsEnabled ? CONST.ROLE.ROW : CONST.ROLE.BUTTON}
                accessibilityLabel={accessibilityLabel}
                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.TABLE_ROW}
                onHoverIn={onHoverIn}
                onHoverOut={onHoverOut}
                style={[shouldUseNarrowLayout ? rowLayoutStyle : [styles.flexRow, styles.gap5, styles.flexGrow1], cardRowHoverInset, styles.br2]}
                hoverStyle={styles.hoveredComponentBG}
                {...getRowAccessibilityProps(isTableSemanticsEnabled, rowIndex)}
            >
                {rowContent}
            </PressableWithFeedback>
        </View>
    );
}

export default InsightsRankingTableRow;
export {getRankingTableColumns};
