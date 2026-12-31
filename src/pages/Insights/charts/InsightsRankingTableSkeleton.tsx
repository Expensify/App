/** Loading rows of a ranking table, sized like its header and rows so nothing moves when the data lands. */
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';

import InsightsDataTableSkeleton from './InsightsDataTableSkeleton';

type InsightsRankingTableSkeletonProps = {
    rowCount: number;
};

function InsightsRankingTableSkeleton({rowCount}: InsightsRankingTableSkeletonProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    // The column headers: a label line, its padding and the divider below
    const headerHeight = variables.tableHeaderContentHeight + 2 * styles.pv2.paddingVertical + variables.borderTopWidth;
    // A narrow row: its padding, the name and count lines with the gap between, the gap above the bar, the bar and the divider
    const narrowRowHeight =
        2 * variables.tableRowPaddingVerticalCompact +
        variables.fontSizeNormalHeight +
        styles.gap1.gap +
        variables.lineHeightNormal +
        styles.gap3.gap +
        variables.insightsRankingTableBarHeight +
        variables.borderTopWidth;

    return (
        <InsightsDataTableSkeleton
            fixedNumItems={rowCount}
            shouldShowIndicator={false}
            rowHeight={shouldUseNarrowLayout ? narrowRowHeight : variables.tableRowHeight}
            topOffset={shouldUseNarrowLayout ? variables.borderTopWidth : headerHeight}
        />
    );
}

export default InsightsRankingTableSkeleton;
