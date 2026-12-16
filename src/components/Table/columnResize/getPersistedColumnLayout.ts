/** Lays resizable columns out from the saved layout when there is one, and from the fresh widths otherwise. */
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {CappedColumnGroup} from './getCappedColumnGroupWidths';
import type {ResizableColumnLayout, RowChromeWidths} from './getResizableColumnLayout';
import type {ResizableColumn} from './resolveDraggedColumnWidths';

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

    // After the first drag, only room changes move the columns, so new content never shifts them.
    const resolvedColumnWidths = storedTableColumnWidths ? getFrozenColumnWidths({columns, storedTableColumnWidths, availableColumnsWidth}) : freshColumnWidths;
    const resizedColumnKeys = storedTableColumnWidths?.resizedColumnKeys ?? [];
    const heldColumnKey = storedTableColumnWidths?.heldColumnKey;
    const groupColumnKeys = cappedColumnGroup?.columnKeys ?? [];
    const {uncappedColumnWidths, ...layout} = getResizableColumnLayout({
        columns,
        resolvedColumnWidths,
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
            let nextHeldColumnKey = heldColumnKey;
            if (groupColumnKeys.includes(columnKey)) {
                nextHeldColumnKey = isResized ? columnKey : undefined;
            }

            // The group's other columns are saved as they were before the cap narrowed them, so the narrowing stays temporary.
            // The columns before a column the user just resized keep the width they show, so they don't move when it's saved.
            const heldIndex = nextHeldColumnKey === columnKey ? groupColumnKeys.indexOf(columnKey) : -1;
            const uncappedGroupWidths = Object.fromEntries(
                groupColumnKeys.flatMap((groupColumnKey, index) => {
                    const uncappedWidth = uncappedColumnWidths[groupColumnKey];
                    return groupColumnKey === columnKey || index < heldIndex || uncappedWidth === undefined ? [] : [[groupColumnKey, uncappedWidth]];
                }),
            );

            return {
                availableColumnsWidth,
                columnWidths: {...columnWidths, ...uncappedGroupWidths},
                resizedColumnKeys: nextResizedColumnKeys,
                ...(nextHeldColumnKey ? {heldColumnKey: nextHeldColumnKey} : {}),
            };
        },
    };
}

export default getPersistedColumnLayout;
export type {PersistedColumnLayout};
