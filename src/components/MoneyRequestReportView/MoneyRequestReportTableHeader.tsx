import {getExpenseHeaders} from '@components/Search/SearchTableHeader';
import SortableTableHeader from '@components/Search/SortableTableHeader';
import type {ColumnConfig} from '@components/Search/SortableTableHeader';
import type {SearchColumnType, SearchSortBy, SortOrder, TableColumnSize} from '@components/Search/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useThemeStyles from '@hooks/useThemeStyles';

import {isSortableColumnName} from '@libs/ReportUtils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type SearchTableHeaderProps = {
    sortBy?: SearchSortBy;
    sortOrder?: SortOrder;
    onSortPress: (column: SearchSortBy, order: SortOrder) => void;
    dateColumnSize: TableColumnSize;
    postedColumnSize: TableColumnSize;
    amountColumnSize: TableColumnSize;
    taxAmountColumnSize: TableColumnSize;
    shouldShowSorting: boolean;
    columns: SearchColumnType[];
    shouldRemoveTotalColumnFlex?: boolean;

    /** Replaces each column's heading. See `SortableTableHeader`. */
    children?: React.ReactNode;
};
function MoneyRequestReportTableHeader({
    sortBy,
    sortOrder,
    onSortPress,
    dateColumnSize,
    postedColumnSize,
    shouldShowSorting,
    columns,
    amountColumnSize,
    taxAmountColumnSize,
    shouldRemoveTotalColumnFlex,
    children,
}: SearchTableHeaderProps) {
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Receipt']);

    const columnConfig: ColumnConfig[] = [
        ...getExpenseHeaders(undefined, icons.Receipt).map((header) => ({
            ...header,
            isColumnSortable: isSortableColumnName(header.columnName),
        })),
        {
            columnName: CONST.SEARCH.TABLE_COLUMNS.COMMENTS,
            translationKey: undefined,
            isColumnSortable: false,
        },
    ];

    let orderedColumnConfig;
    if (columns.length === 0) {
        orderedColumnConfig = columnConfig;
    } else {
        const configMap = new Map(columnConfig.map((config) => [config.columnName, config]));
        const ordered: typeof columnConfig = [];
        for (const columnName of columns) {
            const config = configMap.get(columnName);
            if (config) {
                ordered.push(config);
                configMap.delete(columnName);
            }
        }
        for (const config of configMap.values()) {
            ordered.push(config);
        }
        orderedColumnConfig = ordered;
    }

    const shouldShowColumn = (columnName: SearchColumnType) => {
        return columns.includes(columnName);
    };

    return (
        <View style={[styles.dFlex, styles.flex5, styles.alignSelfStretch]}>
            <SortableTableHeader
                columns={orderedColumnConfig}
                shouldShowColumn={shouldShowColumn}
                dateColumnSize={dateColumnSize}
                postedColumnSize={postedColumnSize}
                amountColumnSize={amountColumnSize}
                taxAmountColumnSize={taxAmountColumnSize}
                shouldShowSorting={shouldShowSorting}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSortPress={onSortPress}
                shouldRemoveTotalColumnFlex={shouldRemoveTotalColumnFlex}
            >
                {children}
            </SortableTableHeader>
        </View>
    );
}

export default MoneyRequestReportTableHeader;
