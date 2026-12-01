import ColumnResizeContext from '@components/Table/columnResize/ColumnResizeContext';
import ColumnResizeScope from '@components/Table/columnResize/ColumnResizeScope';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';
import useColumnResize from '@components/Table/columnResize/useColumnResize';

import type {GetReportTableColumnStylesParams} from '@styles/utils';
import variables from '@styles/variables';

import React from 'react';

import type {SearchColumnSizing} from './hooks/useSearchColumnWidths';
import type {SearchColumnType} from './types';

import {SearchColumnWidthsProvider} from './SearchColumnWidthsContext';

type SearchColumnResizeScopeProps = {
    /** The columns the table lays out, in order. Sizing applies to these and to nothing else that renders under the scope. */
    columns: SearchColumnType[];

    /** What each measured column was sized to, from `useSearchColumnWidths`. */
    columnWidths: Partial<Record<SearchColumnType, SearchColumnSizing>>;

    /** Which columns render in their wider variant across the whole table. */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** `undefined` unless resizing is on and some column resizes, from `useSearchColumnWidths`. */
    resizableLayout: PersistedColumnLayout | undefined;

    /** Key the column widths persist under. `undefined` when the table can't resize its columns. */
    columnResizingID: string | undefined;

    /** Whether a layout is saved under `columnResizingID`, so there are widths to reset. */
    hasStoredColumnWidths: boolean;

    /** The table's header, rows and anything that scrolls them. One width write resizes all of them. */
    children: React.ReactNode;
};

/**
 * Hands a table built from the Search row and heading components its column widths, and makes its column edges draggable.
 * Shared by the Search table and the report's expense table, so both resize the same way.
 */
function SearchColumnResizeScope({columns, columnWidths, columnSizeOptions, resizableLayout, columnResizingID, hasStoredColumnWidths, children}: SearchColumnResizeScopeProps) {
    // Passed before the table is measured, so the scope element mounts once and never remounts the rows.
    // Edges only start dragging once a layout exists.
    const columnResize = useColumnResize({
        columnResizingID,
        ...resizableLayout,
        columnGap: variables.searchTableColumnGap,
        hasStoredColumnWidths,
    });

    const resizableColumnWidths: Partial<Record<SearchColumnType, number>> = {};

    for (const column of columns) {
        if (resizableLayout?.resizableColumnKeys.includes(column)) {
            resizableColumnWidths[column] = resizableLayout.resolvedColumnWidths[column];
        }
    }

    return (
        <SearchColumnWidthsProvider
            columnWidths={columnWidths}
            sizedColumns={new Set(columns)}
            columnOptions={columnSizeOptions}
            resizableColumnWidths={resizableLayout ? resizableColumnWidths : undefined}
        >
            <ColumnResizeContext.Provider value={columnResize}>
                <ColumnResizeScope onScopeElement={columnResize?.setScopeElement}>{children}</ColumnResizeScope>
            </ColumnResizeContext.Provider>
        </SearchColumnWidthsProvider>
    );
}

export default SearchColumnResizeScope;
