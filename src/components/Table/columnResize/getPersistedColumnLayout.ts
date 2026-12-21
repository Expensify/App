/** Lays resizable columns out from the saved layout when there is one, and from the fresh widths otherwise. */
import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {CappedColumnGroup, CappedGroupLayout} from './getCappedColumnGroupWidths';
import type {ResizableColumnLayout, RowChromeWidths} from './getResizableColumnLayout';
import type {ResizableColumn} from './resolveDraggedColumnWidths';

import {getCappedGroupLayout} from './getCappedColumnGroupWidths';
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
    const heldColumnKey = storedTableColumnWidths?.heldColumnKey;
    const groupColumnKeys = cappedColumnGroup?.columnKeys ?? [];

    // After the first drag, only room changes move the columns, so new content never shifts them. The capped group's
    // columns don't move with the room either, because only their cap narrows them.
    const frozenColumnWidths = storedTableColumnWidths
        ? getFrozenColumnWidths({columns, storedTableColumnWidths, availableColumnsWidth, cappedColumnKeys: groupColumnKeys})
        : freshColumnWidths;

    const {uncappedColumnWidths, ...layout} = getResizableColumnLayout({
        columns,
        resolvedColumnWidths: frozenColumnWidths,
        cappedColumnWidths: storedTableColumnWidths?.cappedColumnWidths,
        cappedSlackWidth: storedTableColumnWidths?.cappedSlackWidth,
        resizedColumnKeys,
        tableWidth,
        rowChromeWidths,
        freshColumnWidths,
        cappedColumnGroup,
        heldColumnKey,
    });

    return {
        ...layout,
        getStoredTableColumnWidths: (columnWidths, columnKey, isResized) => {
            const nextResizedColumnKeys = isResized ? [...new Set([...resizedColumnKeys, columnKey])] : resizedColumnKeys.filter((resizedColumnKey) => resizedColumnKey !== columnKey);
            if (nextResizedColumnKeys.length === 0) {
                return null;
            }

            // Resizing a group column holds it, and resetting one lets the whole group narrow together again.
            const isGroupColumnResized = groupColumnKeys.includes(columnKey);
            let nextHeldColumnKey = heldColumnKey;
            if (isGroupColumnResized) {
                nextHeldColumnKey = isResized ? columnKey : undefined;
            }

            // Group columns are saved at their uncapped width, so the cap's narrowing stays temporary.
            const uncappedGroupWidths: Record<string, number> = {};
            for (const groupColumnKey of groupColumnKeys) {
                const uncappedWidth = uncappedColumnWidths[groupColumnKey];
                if (groupColumnKey !== columnKey && uncappedWidth !== undefined) {
                    uncappedGroupWidths[groupColumnKey] = uncappedWidth;
                }
            }

            // A reset group column is saved at its fresh width, even when the cap let it widen only part of the way.
            const resetWidth = isGroupColumnResized && !isResized ? layout.getTargetColumnWidth(columnKey, CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET) : undefined;
            if (resetWidth !== undefined) {
                uncappedGroupWidths[columnKey] = resetWidth;
            }

            const nextColumnWidths = {...columnWidths, ...uncappedGroupWidths};

            // A held column that left the group, unpinned or hidden, is forgotten with what was saved for it.
            if (!cappedColumnGroup || !nextHeldColumnKey || !groupColumnKeys.includes(nextHeldColumnKey)) {
                return {availableColumnsWidth, columnWidths: nextColumnWidths, resizedColumnKeys: nextResizedColumnKeys};
            }

            const cappedGroupParams = {
                columns,
                columnWidths: nextColumnWidths,
                paintedColumnWidths: columnWidths,
                cappedColumnGroup,
                availableColumnsWidth,
                heldColumnKey: nextHeldColumnKey,
            };
            let cappedGroupLayout: CappedGroupLayout = {};
            if (isGroupColumnResized) {
                cappedGroupLayout = getCappedGroupLayout(cappedGroupParams);
            } else if (storedTableColumnWidths?.cappedColumnWidths) {
                // A column resized outside the group has a header, so the group's cap stays as it was, and so does what was saved with the held column.
                // The widths of columns unpinned since are dropped, so that pinning one again doesn't narrow it to a width from before.
                const cappedColumnWidths = Object.fromEntries(
                    Object.entries(storedTableColumnWidths.cappedColumnWidths).filter(([cappedColumnKey]) => groupColumnKeys.includes(cappedColumnKey)),
                );
                const slackWidth = storedTableColumnWidths.cappedSlackWidth ?? 0;
                if (Object.keys(cappedColumnWidths).length > 0) {
                    cappedGroupLayout = {cappedColumnWidths, ...(slackWidth > 0 ? {cappedSlackWidth: slackWidth} : {})};
                }
            }

            return {
                availableColumnsWidth,
                columnWidths: nextColumnWidths,
                resizedColumnKeys: nextResizedColumnKeys,
                heldColumnKey: nextHeldColumnKey,
                ...cappedGroupLayout,
            };
        },
    };
}

export default getPersistedColumnLayout;
export type {PersistedColumnLayout};
