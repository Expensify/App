/** Applies `useSearchTableSizing`'s column widths to a table built from the Search row and heading components, and makes its column edges draggable. */
import ColumnResizeContext from '@components/Table/columnResize/ColumnResizeContext';
import ColumnResizeScope from '@components/Table/columnResize/ColumnResizeScope';
import useColumnResize from '@components/Table/columnResize/useColumnResize';

import {getSearchTableDataColumns} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {SearchTableSizing} from './hooks/useSearchTableSizing';
import type {SearchColumnType} from './types';

import {SearchColumnWidthsProvider} from './SearchColumnWidthsContext';

type SearchColumnResizeScopeProps = {
    /** From `useSearchTableSizing`, called by the component rendering this scope. */
    tableSizing: SearchTableSizing;

    /** Style of the element the table is measured on. */
    style: StyleProp<ViewStyle>;

    /** The table's header, rows and anything that scrolls them. One width write resizes all of them. */
    children: React.ReactNode;
};

/**
 * Shared by the Search table and the report's expense table, so both size and resize the same way.
 */
function SearchColumnResizeScope({tableSizing, style, children}: SearchColumnResizeScopeProps) {
    const {columns, columnWidths, columnSizeOptions, resizableLayout, columnResizingID, hasStoredColumnWidths, tableWidthRef, onTableLayout} = tableSizing;

    // Passed before the table is measured, so the scope element mounts once and never remounts the rows.
    // Edges only start dragging once a layout exists.
    const columnResize = useColumnResize({
        columnResizingID,
        ...resizableLayout,
        columnGap: variables.searchTableColumnGap,
        hasStoredColumnWidths,
    });

    const dataColumns = getSearchTableDataColumns(columns);
    const resizableColumnWidths: Partial<Record<SearchColumnType, number>> = {};

    for (const column of dataColumns) {
        if (resizableLayout?.resizableColumnKeys.includes(column)) {
            resizableColumnWidths[column] = resizableLayout.resolvedColumnWidths[column];
        }
    }

    return (
        // Measured outside any scroller inside it, so this reports the width the table has to fit into rather than the
        // width its content grew to.
        <View
            ref={tableWidthRef}
            style={style}
            onLayout={onTableLayout}
        >
            <SearchColumnWidthsProvider
                columnWidths={columnWidths}
                sizedColumns={new Set(dataColumns)}
                columnOptions={columnSizeOptions}
                resizableColumnWidths={resizableLayout ? resizableColumnWidths : undefined}
            >
                <ColumnResizeContext.Provider value={columnResize}>
                    <ColumnResizeScope onScopeElement={columnResize?.setScopeElement}>{children}</ColumnResizeScope>
                </ColumnResizeContext.Provider>
            </SearchColumnWidthsProvider>
        </View>
    );
}

export default SearchColumnResizeScope;
