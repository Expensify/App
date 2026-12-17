/** Lays resizable columns out from the saved layout when there is one, and from the fresh widths otherwise. */
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {CappedColumnGroup} from './getCappedColumnGroupWidths';
import type {ResizableColumnLayout, RowChromeWidths} from './getResizableColumnLayout';
import type {ResizableColumn} from './resolveDraggedColumnWidths';

import {getGroupExcessWidth} from './getCappedColumnGroupWidths';
import getFrozenColumnWidths from './getFrozenColumnWidths';
import getResizableColumnLayout, {getAvailableColumnsWidth} from './getResizableColumnLayout';

type PersistedColumnLayout = Omit<ResizableColumnLayout, 'uncappedColumnWidths' | 'preSqueezeColumnWidths'> & {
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
    const frozenColumnWidths = storedTableColumnWidths ? getFrozenColumnWidths({columns, storedTableColumnWidths, availableColumnsWidth}) : freshColumnWidths;
    const resizedColumnKeys = storedTableColumnWidths?.resizedColumnKeys ?? [];
    const heldColumnKey = storedTableColumnWidths?.heldColumnKey;
    const groupColumnKeys = cappedColumnGroup?.columnKeys ?? [];

    // Columns saved narrower start from their uncapped width. Only those still before the held column narrow back.
    const heldIndex = heldColumnKey ? groupColumnKeys.indexOf(heldColumnKey) : -1;
    const resolvedColumnWidths = {...frozenColumnWidths};
    const earlierColumnDeficits: Record<string, number> = {};
    for (const [columnKey, uncappedWidth] of Object.entries(storedTableColumnWidths?.uncappedColumnWidths ?? {})) {
        const frozenWidth = frozenColumnWidths[columnKey];
        const deficit = uncappedWidth - (storedTableColumnWidths?.columnWidths[columnKey] ?? uncappedWidth);
        if (frozenWidth === undefined || deficit <= 0) {
            continue;
        }

        resolvedColumnWidths[columnKey] = frozenWidth + deficit;
        const groupIndex = groupColumnKeys.indexOf(columnKey);
        if (groupIndex !== -1 && groupIndex < heldIndex) {
            earlierColumnDeficits[columnKey] = deficit;
        }
    }

    const {uncappedColumnWidths, preSqueezeColumnWidths, ...layout} = getResizableColumnLayout({
        columns,
        resolvedColumnWidths,
        earlierColumnDeficits,
        heldNarrowingWidth: storedTableColumnWidths?.heldNarrowingWidth,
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

            // Group columns are saved uncapped. Those before the held one are saved narrower, plus uncapped, to widen back later.
            const nextHeldIndex = nextHeldColumnKey ? groupColumnKeys.indexOf(nextHeldColumnKey) : -1;
            const uncappedGroupWidths: Record<string, number> = {};
            const earlierUncappedWidths: Record<string, number> = {};
            const earlierSavedWidths: Record<string, number> = {};
            let earlierNarrowingWidth = 0;
            let hasNewEarlierColumn = false;
            for (const [index, groupColumnKey] of groupColumnKeys.entries()) {
                const uncappedWidth = uncappedColumnWidths[groupColumnKey];
                if (groupColumnKey === columnKey || uncappedWidth === undefined) {
                    continue;
                }

                if (index >= nextHeldIndex) {
                    uncappedGroupWidths[groupColumnKey] = uncappedWidth;
                    continue;
                }

                // A save that resizes no group column uses the widths from before the cap squeezed the group, so the next render squeezes it the same way.
                const shownWidth = (isGroupColumnResized ? columnWidths[groupColumnKey] : preSqueezeColumnWidths[groupColumnKey]) ?? uncappedWidth;

                // While the held column stays the same, a column keeps its saved width, so a save in a wider table doesn't raise it.
                const frozenWidth = frozenColumnWidths[groupColumnKey];
                const isSavedBefore = nextHeldColumnKey === heldColumnKey && earlierColumnDeficits[groupColumnKey] !== undefined && frozenWidth !== undefined;
                const savedWidth = isSavedBefore ? Math.min(frozenWidth, shownWidth) : shownWidth;
                earlierSavedWidths[groupColumnKey] = savedWidth;
                if (uncappedWidth > savedWidth) {
                    earlierUncappedWidths[groupColumnKey] = uncappedWidth;

                    // The saved width is only how far the column may narrow back. How narrow it is now comes from the shown width.
                    earlierNarrowingWidth += uncappedWidth - shownWidth;
                    hasNewEarlierColumn ||= !isSavedBefore;
                }
            }

            const nextColumnWidths = {...columnWidths, ...earlierSavedWidths, ...uncappedGroupWidths};
            const previousHeldNarrowingWidth = storedTableColumnWidths?.heldNarrowingWidth;
            let heldNarrowingWidth: number | undefined;
            if (cappedColumnGroup && Object.keys(earlierUncappedWidths).length > 0) {
                const excessWidth = getGroupExcessWidth(columns, {...nextColumnWidths, ...earlierUncappedWidths}, cappedColumnGroup, availableColumnsWidth);

                // Saving another column doesn't change how much the held column and the ones after it gave, so that amount is kept.
                // It only grows or shrinks with the overflow the save adds. A column saved narrower for the first time has no
                // earlier amount, so then it is worked out from the shown widths.
                if (!isGroupColumnResized && !hasNewEarlierColumn && previousHeldNarrowingWidth !== undefined) {
                    const paintedExcessWidth = getGroupExcessWidth(columns, uncappedColumnWidths, cappedColumnGroup, availableColumnsWidth);
                    heldNarrowingWidth = previousHeldNarrowingWidth + Math.max(excessWidth, 0) - Math.max(paintedExcessWidth, 0);
                } else {
                    heldNarrowingWidth = excessWidth - earlierNarrowingWidth;
                }
            }

            return {
                availableColumnsWidth,
                columnWidths: nextColumnWidths,
                resizedColumnKeys: nextResizedColumnKeys,
                ...(nextHeldColumnKey ? {heldColumnKey: nextHeldColumnKey} : {}),
                ...(heldNarrowingWidth === undefined ? {} : {uncappedColumnWidths: earlierUncappedWidths, heldNarrowingWidth}),
            };
        },
    };
}

export default getPersistedColumnLayout;
export type {PersistedColumnLayout};
