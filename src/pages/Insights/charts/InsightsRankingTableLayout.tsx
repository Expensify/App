/** The parts a ranking table is put together from: its container, its column headers and the group its rows sit in. Each part lays itself out for narrow and wide screens. */
import {COUNT_COLUMN_TITLE_KEYS} from '@components/Charts/utils/formatChartCount';
import {SortableHeaderLabel} from '@components/Search/SortableHeaderText';
import type {SearchChartCountDimension} from '@components/Search/types';
import {
    getColumnHeaderAccessibilityProps,
    getRowAccessibilityProps,
    getRowGroupAccessibilityProps,
    getTableContainerAccessibilityProps,
    shouldUseTableSemantics,
} from '@components/Table/tableAccessibility';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsTableSpec} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import {getRankingTableColumns} from './InsightsRankingTableRow';
import useRankingTableValueColumn from './useRankingTableValueColumn';

/** Columns every ranking table has: the group, its share, its count and the value */
const BASE_COLUMN_COUNT = 4;

type InsightsRankingTableLayoutContainerProps = {
    /** Names the table to screen readers */
    title: string;

    /** How many rows the table lists, excluding the header */
    rowCount: number;

    /** Whether the page compares against the previous period, which adds the change column */
    isComparingPreviousPeriod: boolean;

    children: React.ReactNode;
};

function InsightsRankingTableLayoutContainer({title, rowCount, isComparingPreviousPeriod, children}: InsightsRankingTableLayoutContainerProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    if (shouldUseNarrowLayout) {
        return <View style={styles.borderTop}>{children}</View>;
    }

    const columnCount = BASE_COLUMN_COUNT + (isComparingPreviousPeriod ? 1 : 0);

    return (
        <View
            style={styles.pRelative}
            {...getTableContainerAccessibilityProps(shouldUseTableSemantics(shouldUseNarrowLayout), title, rowCount, columnCount)}
        >
            {children}
        </View>
    );
}

type InsightsRankingTableLayoutHeaderProps = {
    /** The chart's table columns, which name the first column and the one after the count */
    tableSpec: InsightsTableSpec;

    /** What each group's count counts, which names the count column */
    countDimension: SearchChartCountDimension;

    /** Whether the page compares against the previous period, which adds the change column */
    isComparingPreviousPeriod: boolean;

    /** Puts the change column right after the count it compares, rather than last */
    shouldShowChangeAfterCount?: boolean;
};

/** The column headers, which only the wide layout shows */
function InsightsRankingTableLayoutHeader({tableSpec, countDimension, isComparingPreviousPeriod, shouldShowChangeAfterCount = false}: InsightsRankingTableLayoutHeaderProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const valueColumn = useRankingTableValueColumn(tableSpec.secondaryMetric);

    if (shouldUseNarrowLayout) {
        return null;
    }

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowLayout);
    const headerLabelStyle = [styles.tableHeaderContentHeight, styles.pv2];
    const columns = getRankingTableColumns(shouldShowChangeAfterCount && isComparingPreviousPeriod);
    const valueHeader = (
        <View
            style={[styles.insightsRankingTableNumberColumn, styles.alignItemsEnd]}
            {...getColumnHeaderAccessibilityProps(isTableSemanticsEnabled, false, false, undefined, columns.VALUE)}
        >
            <SortableHeaderLabel
                text={valueColumn.title}
                isActive={false}
                sortOrder={CONST.SEARCH.SORT_ORDER.DESC}
                innerContainerStyle={headerLabelStyle}
            />
        </View>
    );
    const changeHeader = isComparingPreviousPeriod && (
        <View
            style={[styles.insightsRankingTableChangeColumn, shouldShowChangeAfterCount && styles.alignItemsStart]}
            {...getColumnHeaderAccessibilityProps(isTableSemanticsEnabled, false, false, undefined, columns.CHANGE)}
        >
            <SortableHeaderLabel
                text={translate('insightsPage.compare.percentChange')}
                isActive={false}
                sortOrder={CONST.SEARCH.SORT_ORDER.DESC}
                innerContainerStyle={headerLabelStyle}
            />
        </View>
    );

    return (
        <View
            style={[styles.flexRow, styles.gap5, cardPaddingHorizontal, styles.borderBottom]}
            {...getRowAccessibilityProps(isTableSemanticsEnabled, 0, true)}
        >
            <View
                style={[styles.flex1, styles.mnw0]}
                {...getColumnHeaderAccessibilityProps(isTableSemanticsEnabled, false, false, undefined, columns.GROUP)}
            >
                <SortableHeaderLabel
                    text={translate(tableSpec.groupColumnTitleKey)}
                    isActive={false}
                    sortOrder={CONST.SEARCH.SORT_ORDER.DESC}
                    innerContainerStyle={headerLabelStyle}
                />
            </View>
            <View
                style={styles.insightsRankingTableShareColumn}
                {...getColumnHeaderAccessibilityProps(isTableSemanticsEnabled, false, false, undefined, columns.SHARE)}
            >
                <View style={styles.flex1}>
                    <SortableHeaderLabel
                        text={translate('insightsPage.share')}
                        isActive={false}
                        sortOrder={CONST.SEARCH.SORT_ORDER.DESC}
                        innerContainerStyle={headerLabelStyle}
                    />
                </View>
            </View>
            <View
                style={styles.insightsRankingTableNumberColumn}
                {...getColumnHeaderAccessibilityProps(isTableSemanticsEnabled, true, true, CONST.SEARCH.SORT_ORDER.DESC, columns.COUNT)}
            >
                <SortableHeaderLabel
                    text={translate(COUNT_COLUMN_TITLE_KEYS[countDimension])}
                    isActive
                    sortOrder={CONST.SEARCH.SORT_ORDER.DESC}
                    innerContainerStyle={headerLabelStyle}
                />
            </View>
            {shouldShowChangeAfterCount && changeHeader}
            {valueHeader}
            {!shouldShowChangeAfterCount && changeHeader}
        </View>
    );
}

type InsightsRankingTableLayoutBodyProps = {
    children: React.ReactNode;
};

/** Groups the rows for screen readers. The narrow layout has no table semantics, so its rows sit in the container directly. */
function InsightsRankingTableLayoutBody({children}: InsightsRankingTableLayoutBodyProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    if (shouldUseNarrowLayout) {
        return children;
    }

    return <View {...getRowGroupAccessibilityProps(shouldUseTableSemantics(shouldUseNarrowLayout))}>{children}</View>;
}

const InsightsRankingTableLayout = {
    Container: InsightsRankingTableLayoutContainer,
    Header: InsightsRankingTableLayoutHeader,
    Body: InsightsRankingTableLayoutBody,
};

export default InsightsRankingTableLayout;
