import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {SearchColumnConfig, SearchColumnType, SearchSortBy, SortOrder, TableColumnSize} from './types';

import {PINNED_GROUP_TRAILING_INSET} from './pinnedCellStyles';
import {usePinnedColumnSplit, usePinnedHeaderLeading, useShouldHoldAnyPins} from './PinnedColumnsContext';
import PinnedGroup from './PinnedGroup';
import SortableTableHeading from './SortableTableHeading';

type SearchTableHeaderProps = {
    columns: SearchColumnConfig[];
    sortBy?: SearchSortBy;
    sortOrder?: SortOrder;
    shouldShowSorting: boolean;
    dateColumnSize: TableColumnSize;
    submittedColumnSize?: TableColumnSize;
    approvedColumnSize?: TableColumnSize;
    postedColumnSize?: TableColumnSize;
    exportedColumnSize?: TableColumnSize;
    paidColumnSize?: TableColumnSize;
    withdrawnColumnSize?: TableColumnSize;
    amountColumnSize: TableColumnSize;
    taxAmountColumnSize: TableColumnSize;
    containerStyles?: StyleProp<ViewStyle>;

    /** Styles the header's outer wrapper. */
    style?: StyleProp<ViewStyle>;
    shouldShowColumn: (columnName: SearchColumnType) => boolean;
    onSortPress: (column: SearchSortBy, order: SortOrder) => void;
    shouldRemoveTotalColumnFlex?: boolean;
    isActionColumnWide?: boolean;
    isDateColumnCreated?: boolean;

    /**
     * Replaces each heading that shows a label or an icon, reading the column from `useSortableColumn`.
     * Without it the headings sort when pressed.
     */
    children?: React.ReactNode;
};

function SortableTableHeader({
    columns,
    sortBy,
    sortOrder,
    shouldShowColumn,
    dateColumnSize,
    isDateColumnCreated,
    submittedColumnSize,
    approvedColumnSize,
    postedColumnSize,
    exportedColumnSize,
    paidColumnSize,
    withdrawnColumnSize,
    containerStyles,
    style,
    shouldShowSorting,
    onSortPress,
    amountColumnSize,
    taxAmountColumnSize,
    shouldRemoveTotalColumnFlex,
    isActionColumnWide,
    children,
}: SearchTableHeaderProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const shouldHoldAnyPins = useShouldHoldAnyPins();
    const shownColumns = columns.filter(({columnName}) => shouldShowColumn(columnName));
    const pinnedHeaderLeading = usePinnedHeaderLeading();
    const columnStyleOptions = {
        isDateColumnWide: dateColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isDateColumnCreated,
        isSubmittedColumnWide: submittedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isApprovedColumnWide: approvedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isPostedColumnWide: postedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isExportedColumnWide: exportedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isPaidColumnWide: paidColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isTaxAmountColumnWide: taxAmountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isAmountColumnWide: amountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        shouldRemoveTotalColumnFlex,
        isWithdrawnColumnWide: withdrawnColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE,
        isActionColumnWide,
    };
    const {pinnedColumns, otherColumns, pinnedGroupFlexStyle, rightPinnedColumns, rightPinnedGroupFlexStyle} = usePinnedColumnSplit({
        columns: shownColumns,
        getColumnName: ({columnName}) => columnName,
        edgeInset: styles.listTableHeaderCompact.paddingHorizontal,
        hasCheckbox: !!pinnedHeaderLeading,
        columnStyleOptions,
    });

    const hasRightGroupColumns = rightPinnedColumns.length > 0;

    const renderHeading = (column: SearchColumnConfig, resizeEdgeOffset?: number) => (
        <SortableTableHeading
            key={column.columnName}
            column={column}
            columnStyleOptions={columnStyleOptions}
            shouldShowSorting={shouldShowSorting}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortPress={onSortPress}
            resizeEdgeOffset={resizeEdgeOffset}
        >
            {children}
        </SortableTableHeading>
    );

    return (
        <View style={[styles.flex1, styles.alignSelfStretch, style]}>
            <View style={[styles.flex1, styles.flexRow, styles.gap3, containerStyles]}>
                <PinnedGroup
                    edgeInset={styles.listTableHeaderCompact.paddingHorizontal}
                    style={[pinnedGroupFlexStyle, styles.tableTopLeftRadius]}
                >
                    {pinnedHeaderLeading}
                    {/* The last pinned column's resize line goes onto the group's border, so dragging it shows one line, not two. */}
                    {pinnedColumns.map((column, index) => renderHeading(column, index === pinnedColumns.length - 1 ? PINNED_GROUP_TRAILING_INSET : undefined))}
                </PinnedGroup>
                {/* The right group's border sits a gap past the last column before it, so that column's resize line goes beside the border too. */}
                {otherColumns.map((column, index) => renderHeading(column, hasRightGroupColumns && index === otherColumns.length - 1 ? variables.searchTableColumnGap : undefined))}
                <PinnedGroup
                    side={CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT}
                    edgeInset={styles.listTableHeaderCompact.paddingHorizontal}
                    style={[rightPinnedGroupFlexStyle, styles.tableTopRightRadius]}
                >
                    {rightPinnedColumns.map((column) => renderHeading(column))}
                    {/* As wide as the rows' trailing arrow, so the pinned groups stick within a row as wide as theirs. */}
                    {shouldHoldAnyPins && <View style={StyleUtils.getWidthStyle(variables.iconSizeNormal)} />}
                </PinnedGroup>
            </View>
        </View>
    );
}

export default SortableTableHeader;
