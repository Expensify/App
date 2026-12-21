/** Lays resizable columns out from the saved layout when there is one, and from the fresh widths otherwise. */
import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {CappedColumnGroup} from './getCappedColumnGroupWidths';
import type {ResizableColumnLayout, RowChromeWidths} from './getResizableColumnLayout';
import type {ResizableColumn} from './resolveDraggedColumnWidths';

import {getStoredCappedGroupWidths} from './getCappedColumnGroupWidths';
import getFrozenColumnWidths from './getFrozenColumnWidths';
import getResizableColumnLayout, {getAvailableColumnsWidth} from './getResizableColumnLayout';

type PersistedColumnLayout = Omit<ResizableColumnLayout, 'uncappedColumnWidths'> & {
    /** Layout to save after `columnKey` is dragged or reset. `null` when no resized column is left. */
    getStoredTableColumnWidths: (columnWidths: Record<string, number>, columnKey: string, isResized: boolean) => StoredTableColumnWidths | null;
};

type GetPersistedColumnLayoutParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths content sizing gives the columns, used until the first drag and as what a reset returns a column to. */
    freshColumnWidths: Record<string, number>;

    /** `undefined` until the first drag. After it, content no longer sizes the columns. */
    storedTableColumnWidths: StoredTableColumnWidths | undefined;

    /** Measured width of the area the table renders into. */
    tableWidth: number;

    rowChromeWidths: RowChromeWidths;

    /** Omitted when no columns are capped. */
    cappedColumnGroup?: CappedColumnGroup;
};

function getPersistedColumnLayout({
    columns,
    freshColumnWidths,
    storedTableColumnWidths,
    tableWidth,
    rowChromeWidths,
    cappedColumnGroup,
}: GetPersistedColumnLayoutParams): PersistedColumnLayout {
    const availableColumnsWidth = getAvailableColumnsWidth(tableWidth, rowChromeWidths);

    const resizedColumnKeys = storedTableColumnWidths?.resizedColumnKeys ?? [];
    const cappedGroup = cappedColumnGroup && {
        cappedColumnGroup,
        heldColumnKey: storedTableColumnWidths?.heldColumnKey,
        cappedColumnWidths: storedTableColumnWidths?.cappedColumnWidths,
        cappedSlackWidth: storedTableColumnWidths?.cappedSlackWidth,
    };

    // After the first drag, only room changes move the columns, so new content never shifts them. The capped group's
    // columns don't move with the room either, because only their cap narrows them.
    const frozenColumnWidths = storedTableColumnWidths
        ? getFrozenColumnWidths({columns, storedTableColumnWidths, availableColumnsWidth, cappedColumnKeys: cappedColumnGroup?.columnKeys})
        : freshColumnWidths;

    const {uncappedColumnWidths, ...layout} = getResizableColumnLayout({
        columns,
        resolvedColumnWidths: frozenColumnWidths,
        resizedColumnKeys,
        tableWidth,
        rowChromeWidths,
        freshColumnWidths,
        cappedGroup,
    });

    return {
        ...layout,
        getStoredTableColumnWidths: (columnWidths, columnKey, isResized) => {
            const nextResizedColumnKeys = isResized ? [...new Set([...resizedColumnKeys, columnKey])] : resizedColumnKeys.filter((resizedColumnKey) => resizedColumnKey !== columnKey);
            if (nextResizedColumnKeys.length === 0) {
                return null;
            }

            const nextStoredTableColumnWidths = {availableColumnsWidth, columnWidths, resizedColumnKeys: nextResizedColumnKeys};
            if (!cappedGroup) {
                return nextStoredTableColumnWidths;
            }

            const resetWidth = isResized ? undefined : layout.getTargetColumnWidth(columnKey, CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET);

            return {
                ...nextStoredTableColumnWidths,
                ...getStoredCappedGroupWidths({columns, paintedColumnWidths: columnWidths, uncappedColumnWidths, cappedGroup, availableColumnsWidth, columnKey, isResized, resetWidth}),
            };
        },
    };
}

export default getPersistedColumnLayout;
export type {PersistedColumnLayout};
