import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type IconAsset from '@src/types/utils/IconAsset';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {SearchColumnType, SearchSortBy, SortOrder, TableColumnSize} from './types';

import {usePinnedColumnSplit, usePinnedHeaderLeading} from './PinnedColumnsContext';
import PinnedGroup from './PinnedGroup';
import SortableTableHeading from './SortableTableHeading';

type ColumnConfig = {
    columnName: SearchColumnType;
    translationKey: TranslationPaths | undefined;
    icon?: IconAsset;
    isColumnSortable: boolean;
    sortColumnName?: SearchSortBy;
    canBeMissing?: boolean;
    canEdit?: boolean;
};

type SearchTableHeaderProps = {
    columns: ColumnConfig[];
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
    children,
}: SearchTableHeaderProps) {
    const styles = useThemeStyles();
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
    const {pinnedColumns, otherColumns, pinnedGroupFlexStyle} = usePinnedColumnSplit(
        shownColumns,
        ({columnName}) => columnName,
        styles.listTableHeaderCompact.paddingHorizontal,
        !!pinnedHeaderLeading,
        columnStyleOptions,
    );

    const renderHeading = (column: ColumnConfig) => (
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
                    shouldRoundTop
                    style={pinnedGroupFlexStyle}
                >
                    {pinnedHeaderLeading}
                    {pinnedColumns.map(renderHeading)}
                </PinnedGroup>
                {otherColumns.map(renderHeading)}
            </View>
        </View>
    );
}

export default SortableTableHeader;
export type {ColumnConfig};
