/** Measures a table built from the Search row and heading components and sizes its columns, for `SearchColumnResizeScope` to apply. */
import type {SearchColumnType, SearchTableColumn} from '@components/Search/types';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';

import useStableReference from '@hooks/useStableReference';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import type {ComponentRef, RefObject} from 'react';
import type {LayoutChangeEvent, View} from 'react-native';

import {deepEqual} from 'fast-equals';

import type {SearchColumnSizing, UseSearchColumnWidthsParams} from './useSearchColumnWidths';

import useSearchColumnWidths from './useSearchColumnWidths';
import useSearchTableWidth from './useSearchTableWidth';

type UseSearchTableSizingParams<TRow> = Omit<UseSearchColumnWidthsParams<TRow>, 'tableWidth' | 'isColumnResizingEnabled' | 'columnSizeOptions'> & {
    /** Which columns render in their wider variant across the whole table. */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** Width the table loses to something it doesn't lay columns in, like a classic vertical scrollbar. */
    reservedWidth?: number;

    /** Key the column widths persist under. `undefined` when the table can't resize its columns. */
    columnResizingID: string | undefined;
};

/** Everything `SearchColumnResizeScope` needs to measure the table, hand out its column widths and resize them. */
type SearchTableSizing = {
    /** Every child of the table's rows, in order, the checkbox and the arrow included. */
    columns: SearchTableColumn[];

    /** What each measured column was sized to. Empty to leave the columns as they are styled. */
    columnWidths: Partial<Record<SearchColumnType, SearchColumnSizing>>;

    /** Which columns render in their wider variant across the whole table. */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** `undefined` unless resizing is on and some column resizes. */
    resizableLayout: PersistedColumnLayout | undefined;

    /** Key the column widths persist under. `undefined` when the table can't resize its columns. */
    columnResizingID: string | undefined;

    /** Whether a layout is saved under `columnResizingID`, so there are widths to reset. */
    hasStoredColumnWidths: boolean;

    /** Attached to the element the table is measured on. */
    tableWidthRef: RefObject<ComponentRef<typeof View> | null>;

    /** Keeps the measured width current after the first measurement. */
    onTableLayout: (event: LayoutChangeEvent) => void;

    /** Width of the area the table renders into, reserved width included. */
    measuredTableWidth: number;

    /** Width the columns are sized to, without the reserved width. */
    tableWidth: number;
};

type ColumnLayout = Pick<SearchTableSizing, 'columns' | 'columnWidths' | 'columnSizeOptions' | 'resizableLayout' | 'tableWidth'> &
    Pick<UseSearchTableSizingParams<unknown>, 'storedTableColumnWidths'>;

/** A layout's functions only read the values next to them, so they don't count as a change. */
function getLayoutValues(layout: PersistedColumnLayout | undefined) {
    return layout && Object.entries(layout).filter(([, value]) => typeof value !== 'function');
}

function isSameColumnLayout(previous: ColumnLayout, next: ColumnLayout) {
    return (
        previous.storedTableColumnWidths === next.storedTableColumnWidths &&
        previous.tableWidth === next.tableWidth &&
        deepEqual(previous.columns, next.columns) &&
        deepEqual(previous.columnWidths, next.columnWidths) &&
        deepEqual(previous.columnSizeOptions, next.columnSizeOptions) &&
        deepEqual(getLayoutValues(previous.resizableLayout), getLayoutValues(next.resizableLayout))
    );
}

function useSearchTableSizing<TRow>({reservedWidth = 0, columnResizingID, storedTableColumnWidths, ...params}: UseSearchTableSizingParams<TRow>): SearchTableSizing {
    const {tableWidthRef, tableWidth: measuredTableWidth, onTableLayout} = useSearchTableWidth();
    const tableWidth = Math.max(measuredTableWidth - reservedWidth, 0);

    const {columnWidths, resizableLayout} = useSearchColumnWidths({
        ...params,
        tableWidth,
        isColumnResizingEnabled: !!columnResizingID,
        storedTableColumnWidths,
    });

    // The columns are measured again whenever a row changes. Every row reads these widths, so equal ones keep their reference.
    const columnLayout = useStableReference<ColumnLayout>(
        {columns: params.columns, columnWidths, columnSizeOptions: params.columnSizeOptions, resizableLayout, storedTableColumnWidths, tableWidth},
        isSameColumnLayout,
    );

    return {
        columns: columnLayout.columns,
        columnWidths: columnLayout.columnWidths,
        columnSizeOptions: columnLayout.columnSizeOptions,
        resizableLayout: columnLayout.resizableLayout,
        columnResizingID,
        hasStoredColumnWidths: !!storedTableColumnWidths,
        tableWidthRef,
        onTableLayout,
        measuredTableWidth,
        tableWidth,
    };
}

export default useSearchTableSizing;
export type {SearchTableSizing};
