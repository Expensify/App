import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {SearchColumnConfig, SearchColumnType, SearchSortBy, SortOrder, TableColumnSize} from './types';

import {usePinnedColumnSplit} from './PinnedColumnsContext';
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
    shouldShowColumn: (columnName: SearchColumnType) => boolean;
    onSortPress: (column: SearchSortBy, order: SortOrder) => void;
    shouldRemoveTotalColumnFlex?: boolean;
    isActionColumnWide?: boolean;
    isDateColumnCreated?: boolean;

    /** Leads the pinned group, e.g. the select-all checkbox. Passed only while pins hold, since the group exists only then. */
    pinnedLeading?: React.ReactNode;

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
    shouldShowSorting,
    onSortPress,
    amountColumnSize,
    taxAmountColumnSize,
    shouldRemoveTotalColumnFlex,
    isActionColumnWide,
    pinnedLeading,
    children,
}: SearchTableHeaderProps) {
    const styles = useThemeStyles();
    const shownColumns = columns.filter(({columnName}) => shouldShowColumn(columnName));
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
    const {pinnedColumns, otherColumns, pinnedGroupFlexStyle} = usePinnedColumnSplit({
        columns: shownColumns,
        getColumnName: ({columnName}) => columnName,
        edgeInset: styles.listTableHeaderCompact.paddingHorizontal,
        hasCheckbox: !!pinnedLeading,
        columnStyleOptions,
    });

    const renderHeading = (column: SearchColumnConfig) => (
        <SortableTableHeading
            key={column.columnName}
            column={column}
            columnStyleOptions={columnStyleOptions}
            shouldShowSorting={shouldShowSorting}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortPress={onSortPress}
        >
            {children}
        </SortableTableHeading>
    );

    return (
        <View style={[styles.flex1, styles.alignSelfStretch]}>
            <View style={[styles.flex1, styles.flexRow, styles.gap3, containerStyles]}>
                <PinnedGroup
                    edgeInset={styles.listTableHeaderCompact.paddingHorizontal}
                    style={[pinnedGroupFlexStyle, styles.tableTopLeftRadius]}
                >
                    {pinnedLeading}
                    {pinnedColumns.map(renderHeading)}
                </PinnedGroup>
                {otherColumns.map(renderHeading)}
            </View>
        </View>
    );
}

export default SortableTableHeader;
