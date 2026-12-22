/** One column heading of the Search table: sorts on press, or opens the column menu when one is passed. */
import {useColumnResizeController} from '@components/Table/columnResize/ColumnResizeContext';
import ColumnResizeHandle from '@components/Table/columnResize/ColumnResizeHandle';

import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getSearchColumnTranslationKey} from '@libs/SearchUIUtils';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type {SearchColumnConfig, SearchSortBy, SortOrder} from './types';

import {useSearchColumnStyles} from './SearchColumnWidthsContext';
import {SortableColumnProvider} from './SortableColumnContext';
import SortableHeaderText from './SortableHeaderText';

type SortableTableHeadingProps = {
    column: SearchColumnConfig;

    /** The options the column's cells are styled with, so the heading matches their width. */
    columnStyleOptions: GetReportTableColumnStylesParams;

    shouldShowSorting: boolean;

    sortBy?: SearchSortBy;

    sortOrder?: SortOrder;

    onSortPress: (column: SearchSortBy, order: SortOrder) => void;

    /** Replaces the heading when it shows a label or an icon, reading the column from `useSortableColumn`. */
    children?: React.ReactNode;

    /** How far past the column's edge its resize grip and line sit. */
    resizeEdgeOffset?: number;
};

function SortableTableHeading({column, columnStyleOptions, shouldShowSorting, sortBy, sortOrder, onSortPress, children, resizeEdgeOffset}: SortableTableHeadingProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const getSearchColumnStyles = useSearchColumnStyles();
    const {translate} = useLocalize();
    const columnResize = useColumnResizeController();

    const {columnName, translationKey, label: columnOwnLabel, icon, isColumnSortable, sortColumnName, canEdit} = column;
    const isSortable = shouldShowSorting && isColumnSortable;
    const sortByColumnName = sortColumnName ?? columnName;
    const isActive = sortBy === sortByColumnName;
    const isYesNoColumn =
        columnName === CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.BILLABLE ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.HELD ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.DECLINED;
    const isConversionAmountColumn =
        columnName === CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED ||
        columnName === CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED;
    const label = columnOwnLabel ?? (translationKey ? translate(translationKey) : '');
    // Icon-only heading uses its Columns page name, so menu and resize handle stay named.
    const columnLabel = label || translate(getSearchColumnTranslationKey(columnName));
    const textStyle = isYesNoColumn || isConversionAmountColumn ? styles.flexShrink1 : null;

    const containerStyle = [getSearchColumnStyles(columnName, columnStyleOptions), styles.justifyContentCenter];
    const resolvedSortOrder = sortOrder ?? CONST.SEARCH.SORT_ORDER.ASC;
    const innerContainerStyle = canEdit && styles.editableCellHeader;

    const resizeHandle = (
        <ColumnResizeHandle
            columnKey={columnName}
            columnLabel={columnLabel}
            edgeOffset={resizeEdgeOffset}
        />
    );

    // A heading with neither a label nor an icon, like Comments, shows nothing to open a menu from.
    if (children && (!!label || !!icon)) {
        return (
            <View style={containerStyle}>
                <SortableColumnProvider
                    columnName={columnName}
                    label={columnLabel}
                    alignment={StyleUtils.getReportTableColumnAlignment(columnName)}
                    hasResizeHandle={!!columnResize?.hasHandle(columnName)}
                    sorting={isSortable ? {activeSortOrder: isActive ? sortOrder : undefined, onSort: (order) => onSortPress(sortByColumnName, order)} : undefined}
                    labelProps={{text: label, icon, iconLabel: columnLabel, isActive, sortOrder: resolvedSortOrder, innerContainerStyle, textStyle}}
                >
                    {children}
                </SortableColumnProvider>
                {resizeHandle}
            </View>
        );
    }

    return (
        <SortableHeaderText
            text={label}
            icon={icon}
            iconLabel={columnLabel}
            textStyle={textStyle}
            sortOrder={resolvedSortOrder}
            isActive={isActive}
            sentryLabel={CONST.SENTRY_LABEL.SEARCH.SORTABLE_HEADER}
            innerContainerStyle={innerContainerStyle}
            containerStyle={containerStyle}
            isSortable={isSortable}
            onPress={(order: SortOrder) => onSortPress(sortByColumnName, order)}
        >
            {resizeHandle}
        </SortableHeaderText>
    );
}

export default SortableTableHeading;
