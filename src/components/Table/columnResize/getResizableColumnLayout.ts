/** Lays a resizable table's columns out as custom property expressions, so a drag repaints the header, rows and scroller without a render. */

import {distributeEqualWidths} from '@components/Table/calculateDynamicColumnWidths';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import type {CappedColumnGroup, CappedGroupLayout} from './getCappedColumnGroupWidths';
import type {ResizableColumn} from './resolveDraggedColumnWidths';

import {SCROLL_EXTENT_FLOOR_VARIABLE, getColumnWidthValue, getColumnsWidthExpression, getGrowableColumnTrack} from './columnWidthExpressions';
import getAbsorbedColumnWidths from './getAbsorbedColumnWidths';
import getCappedColumnGroupWidths, {getDraggedGroupColumnWidths} from './getCappedColumnGroupWidths';
import getColumnsWidthSum, {getLeftoverWidth} from './getColumnsWidthSum';
import resolveDraggedColumnWidths, {getColumnAbsorbers, isColumnResizable} from './resolveDraggedColumnWidths';

type ColumnWidthTarget = ValueOf<typeof CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET>;

/** Row space that isn't column width, so it can be added back around the column sum. */
type RowChromeWidths = {
    /** Leading checkbox column, `0` when selection is off. */
    selectionColumnWidth: number;

    /** Every gap between columns, the selection column included. */
    totalGapWidth: number;

    /** Outer margin on both sides, which the rows keep inside the scrolled content. */
    rowMarginWidth: number;

    /** Inner padding on both sides. */
    rowPaddingWidth: number;
};

type GetResizableColumnLayoutParams = CappedGroupLayout & {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Before the growable column takes the leftover. Fixed columns included. */
    resolvedColumnWidths: Record<string, number>;

    /** Columns the user dragged, which never absorb another column's drag. */
    resizedColumnKeys: string[];

    /** Measured width of the area the table renders into. */
    tableWidth: number;

    rowChromeWidths: RowChromeWidths;

    /** Widths a fresh load paints, which a reset returns a column to. */
    freshColumnWidths: Record<string, number>;

    /** Omitted when no columns are capped. */
    cappedColumnGroup?: CappedColumnGroup;

    /** The capped group's column the user resized last. Omitted when the user hasn't resized one. */
    heldColumnKey?: string;
};

type ResizableColumnLayout = {
    /** Grid tracks reading each column's width custom property. */
    gridTemplateColumns: string[];

    /** Scroller content width, floored at the table so it stays full-width. */
    scrollWidth: string;

    /** Row box width, which is `scrollWidth` minus the outer margin. */
    rowWidth: string;

    /** Keys of the columns whose right edge the user can drag, in render order. */
    resizableColumnKeys: string[];

    /** The dragged column's width and the widths of the columns that absorb it, painted mid-drag. */
    getResizedColumnWidths: (columnKey: string, width: number) => Record<string, number>;

    /** Width drags start from, with the growable column at its painted width. */
    resolvedColumnWidths: Record<string, number>;

    /** `resolvedColumnWidths` before the capped group narrowed, so a save can keep that narrowing temporary. */
    uncappedColumnWidths: Record<string, number>;

    /** The narrowest width a drag may take a column to, for columns tighter than the default drag bound. */
    dragMinWidths: Record<string, number>;

    /**
     * `fit`: the column's content within the drag bounds, `undefined` when its edge doesn't drag.
     * `reset`: the width a fresh load gives it, within the drag bounds, `undefined` when the user never resized it.
     */
    getTargetColumnWidth: (columnKey: string, target: ColumnWidthTarget) => number | undefined;
};

/** Table width minus selection column, gaps, margin and padding. Floored because tracks are whole px. */
function getAvailableColumnsWidth(tableWidth: number, {selectionColumnWidth, totalGapWidth, rowMarginWidth, rowPaddingWidth}: RowChromeWidths): number {
    return Math.floor(tableWidth - rowMarginWidth - selectionColumnWidth - totalGapWidth - rowPaddingWidth);
}

/**
 * Widths a fresh load paints: fixed columns at their declared width, and the rest at `contentSizedWidths` in render
 * order, or at equal shares of the room left when there are none.
 */
function getFreshColumnWidths(columns: ResizableColumn[], contentSizedWidths: number[], availableColumnsWidth: number): Record<string, number> {
    const contentSizedColumns = columns.filter((column) => column.declaredWidth === undefined);
    const fixedColumnsWidth = columns.reduce((total, column) => total + (column.declaredWidth ?? 0), 0);
    const widths = contentSizedWidths.length > 0 ? contentSizedWidths : distributeEqualWidths(contentSizedColumns.length, availableColumnsWidth - fixedColumnsWidth);

    return Object.fromEntries(columns.map((column) => [column.key, column.declaredWidth ?? widths.at(contentSizedColumns.indexOf(column)) ?? 0]));
}

function getResizableColumnLayout({
    columns,
    resolvedColumnWidths,
    resizedColumnKeys,
    tableWidth,
    rowChromeWidths,
    freshColumnWidths,
    cappedColumnGroup,
    heldColumnKey,
    cappedColumnWidths,
    cappedSlackWidth,
}: GetResizableColumnLayoutParams): ResizableColumnLayout {
    const {selectionColumnWidth, totalGapWidth, rowMarginWidth, rowPaddingWidth} = rowChromeWidths;
    // Absorbs leftover width, so trailing headless columns like an arrow, menu or icon keep their size and stay at the right edge.
    const growableColumnKey = columns.findLast((column) => !!column.label)?.key;
    const availableColumnsWidth = getAvailableColumnsWidth(tableWidth, rowChromeWidths);
    const columnWidths = {...resolvedColumnWidths};

    // A badge or other content that never truncates overflows into the next cell once the column is dragged under it.
    // A width saved below that floor is raised here, and the columns to its right give the space back, the same as a drag.
    for (const [index, column] of columns.entries()) {
        if (!isColumnResizable(column) || column.dragMinWidth === undefined) {
            continue;
        }

        const deficit = column.dragMinWidth - (columnWidths[column.key] ?? 0);

        if (deficit <= 0) {
            continue;
        }

        columnWidths[column.key] = column.dragMinWidth;
        Object.assign(columnWidths, getAbsorbedColumnWidths(getColumnAbsorbers(columns.slice(index + 1), resizedColumnKeys), columnWidths, deficit));
    }

    const uncappedColumnWidths = {...columnWidths};

    // Before the leftover goes to the growable column, so the room the group gives up stays with the columns after it.
    if (cappedColumnGroup) {
        Object.assign(columnWidths, getCappedColumnGroupWidths({columns, columnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey, cappedColumnWidths, cappedSlackWidth}));
    }

    const resizableColumnKeys = columns.filter(isColumnResizable).map((column) => column.key);
    const isGrowableColumnResizable = !!growableColumnKey && resizableColumnKeys.includes(growableColumnKey);

    // Absorbs wider columns to its left from the room it paints, leftover included, so the first pixels of a drag on it aren't dead.
    // A fixed-width column only fills the leftover through its track, so a drag takes that room before the row overflows.
    // From the raised widths, so a column lifted to its drag floor gives that space back instead of overflowing the row.
    const leftoverWidth = isGrowableColumnResizable ? getLeftoverWidth(columns, columnWidths, availableColumnsWidth) : 0;
    if (growableColumnKey && isGrowableColumnResizable) {
        columnWidths[growableColumnKey] = (columnWidths[growableColumnKey] ?? 0) + leftoverWidth;
    }

    const columnWidthValues = columns.map((column) => getColumnWidthValue(column.key, columnWidths[column.key] ?? 0));

    // Row width sums the widths, not the tracks, so the growable track only grows into real leftover room.
    const gridTemplateColumns = columnWidthValues.map((widthValue, index) => (columns.at(index)?.key === growableColumnKey ? getGrowableColumnTrack(widthValue) : widthValue));

    const rowWidthValues = selectionColumnWidth > 0 ? [`${selectionColumnWidth}px`, ...columnWidthValues] : columnWidthValues;

    const dragMinWidths: Record<string, number> = {};

    if (growableColumnKey && isGrowableColumnResizable) {
        const paintedWidth = columnWidths[growableColumnKey] ?? 0;
        const overflowWidth = getColumnsWidthSum(columns, columnWidths) - availableColumnsWidth;

        // Shrinking may only take back the overflow. Anything more would stretch the trailing headless columns or leave
        // empty room at the row's end. Rounded up so the row never ends a fraction of a pixel short of the table.
        const minWidth = Math.max(Math.ceil(paintedWidth - Math.max(overflowWidth, 0)), CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH);

        // A width already below the drag bound stays put rather than jumping wider.
        dragMinWidths[growableColumnKey] = Math.min(minWidth, paintedWidth);
    }

    for (const column of columns) {
        if (!isColumnResizable(column) || column.dragMinWidth === undefined) {
            continue;
        }

        // The last headed column's floor falls back to the usual drag bound once the row overflows, which is narrow
        // enough to paint a badge over the next cell. Keep the column's own floor when it is the stricter one.
        dragMinWidths[column.key] = Math.max(dragMinWidths[column.key] ?? 0, column.dragMinWidth);
    }

    // Held to the same bounds as a drag, so a fit never leaves the room a drag couldn't, which the growable column would take back on the next render.
    const getDragBoundedWidth = (columnKey: string, width: number) => Math.max(Math.round(width), dragMinWidths[columnKey] ?? CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH);

    const getResizedColumnWidths = (columnKey: string, width: number) => {
        if (!cappedColumnGroup?.columnKeys.includes(columnKey)) {
            return resolveDraggedColumnWidths({columns, startWidths: columnWidths, resizedColumnKeys, availableColumnsWidth, columnKey, width});
        }

        // When the group holds every resizable column, its last one paints the leftover. That is the row's room and not the
        // column's width, so a drag in the group starts without it, uses it up first, and gives back what it leaves.
        const isLeftoverInGroup = !!growableColumnKey && isGrowableColumnResizable && cappedColumnGroup.columnKeys.includes(growableColumnKey);
        const startWidths = growableColumnKey && isLeftoverInGroup ? {...columnWidths, [growableColumnKey]: (columnWidths[growableColumnKey] ?? 0) - leftoverWidth} : columnWidths;
        const resizedGroupWidths = getDraggedGroupColumnWidths({
            columns,
            startWidths,
            uncappedWidths: uncappedColumnWidths,
            cappedColumnGroup,
            availableColumnsWidth,
            columnKey,
            width,
            heldColumnKey,
            cappedColumnWidths,
        });
        const resizedWidths = resolveDraggedColumnWidths({columns, startWidths, resizedColumnKeys, availableColumnsWidth, columnKey, width, resizedGroupWidths});

        if (!growableColumnKey || !isLeftoverInGroup) {
            return resizedWidths;
        }

        const growableWidth = resizedWidths[growableColumnKey] ?? startWidths[growableColumnKey] ?? 0;
        return {...resizedWidths, [growableColumnKey]: growableWidth + getLeftoverWidth(columns, {...startWidths, ...resizedWidths}, availableColumnsWidth)};
    };

    const getTargetColumnWidth = (columnKey: string, target: ColumnWidthTarget) => {
        const column = columns.find((candidate) => candidate.key === columnKey);

        if (!column) {
            return undefined;
        }

        if (target === CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.FIT) {
            if (!isColumnResizable(column)) {
                return undefined;
            }

            // A capped column fits only as far as its group's cap lets it, so a second click resets it rather than fitting it again.
            const fitWidth = getDragBoundedWidth(columnKey, column.contentWidth);
            return getResizedColumnWidths(columnKey, fitWidth)[columnKey] ?? fitWidth;
        }

        if (!resizedColumnKeys.includes(columnKey)) {
            return undefined;
        }

        return getDragBoundedWidth(columnKey, freshColumnWidths[columnKey] ?? 0);
    };

    // Scroll at the live column sum, so a drag that exhausts the absorbers starts scrolling mid-drag.
    return {
        gridTemplateColumns,
        scrollWidth: getColumnsWidthExpression(rowWidthValues, totalGapWidth + rowMarginWidth + rowPaddingWidth, `max(100%, var(${SCROLL_EXTENT_FLOOR_VARIABLE}, 0px))`),
        // Without the outer margin. Floored at px because `100%` resolves against the list cell, which includes the margin.
        rowWidth: getColumnsWidthExpression(rowWidthValues, totalGapWidth + rowPaddingWidth, `${tableWidth - rowMarginWidth}px`),
        resizableColumnKeys,
        getResizedColumnWidths,
        resolvedColumnWidths: columnWidths,
        uncappedColumnWidths,
        dragMinWidths,
        getTargetColumnWidth,
    };
}

export default getResizableColumnLayout;
export {getAvailableColumnsWidth, getFreshColumnWidths};
export type {ColumnWidthTarget, ResizableColumnLayout, RowChromeWidths};
