/** Narrows a capped group of columns, like the pinned ones, so they take no more of an overflowing row than their cap. */
import CONST from '@src/CONST';

import type {ResizableColumn} from './resolveDraggedColumnWidths';

import getColumnsWidthSum from './getColumnsWidthSum';
import {isColumnResizable} from './resolveDraggedColumnWidths';

/**
 * Leading columns that together may take only part of the row while it overflows, like pinned columns that would otherwise
 * cover the columns scrolling under them.
 */
type CappedColumnGroup = {
    /** The group's columns, which lead the row. */
    columnKeys: string[];

    /** Width the group's columns may take together, in px. */
    maxWidth: number;
};

/** The group's columns, in render order. */
function getGroupColumns(columns: ResizableColumn[], cappedColumnGroup: CappedColumnGroup): ResizableColumn[] {
    return columns.filter((column) => cappedColumnGroup.columnKeys.includes(column.key));
}

/** Narrowest a column gets when another column takes its room: its drag floor, or its own width when that is narrower already. */
function getColumnFloorWidth(column: ResizableColumn, width: number): number {
    return Math.min(width, Math.max(CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH, column.dragMinWidth ?? 0));
}

/** The columns `scale` would take to their floor or below, which stay at their floor instead. */
function getHeldColumns(widths: number[], floorWidths: number[], scale: number): Set<number> {
    return new Set(widths.flatMap((width, index) => (width * scale <= (floorWidths.at(index) ?? width) ? [index] : [])));
}

/** Finds one factor that narrows `widths` to `targetWidth` together, with each column held at its floor. */
function getNarrowingScale(widths: number[], floorWidths: number[], targetWidth: number): number {
    // A column that would drop below its floor stays at the floor, so the others narrow more to make up for it.
    // That can push more columns down to their floor, but never lift one back up, so this ends within one pass per column.
    let scale = 1;
    let heldCount: number;
    let heldColumns = new Set<number>();
    do {
        heldCount = heldColumns.size;
        let heldWidth = 0;
        let scaledWidth = 0;
        for (const [index, width] of widths.entries()) {
            if (heldColumns.has(index)) {
                heldWidth += floorWidths.at(index) ?? width;
            } else {
                scaledWidth += width;
            }
        }
        scale = scaledWidth > 0 ? Math.max((targetWidth - heldWidth) / scaledWidth, 0) : 0;
        heldColumns = getHeldColumns(widths, floorWidths, scale);
    } while (heldColumns.size !== heldCount);
    return scale;
}

/** Narrows `columns` by one factor, each no further than its floor, to give up `excessWidth`. Returns their new widths. */
function getNarrowedColumnWidths(columns: ResizableColumn[], columnWidths: Record<string, number>, excessWidth: number): Record<string, number> {
    const widths = columns.map((column) => columnWidths[column.key] ?? 0);
    const floorWidths = columns.map((column, index) => getColumnFloorWidth(column, widths.at(index) ?? 0));
    const targetWidth = getColumnsWidthSum(columns, columnWidths) - excessWidth;
    const scale = getNarrowingScale(widths, floorWidths, targetWidth);
    const scaledWidths = widths.map((width, index) => Math.max(floorWidths.at(index) ?? 0, width * scale));

    // Whole px that add up to the narrowed width exactly, so the group's edge doesn't shake during a drag.
    const roundedWidths = scaledWidths.map((width) => Math.floor(width));
    const leftoverWidth = Math.floor(targetWidth) - roundedWidths.reduce((total, width) => total + width, 0);
    const fractions = scaledWidths.map((width, index) => width - (roundedWidths.at(index) ?? 0));
    const indexesByFraction = [...fractions.keys()].sort((a, b) => (fractions.at(b) ?? 0) - (fractions.at(a) ?? 0));
    const roundedUpIndexes = new Set(indexesByFraction.slice(0, Math.max(leftoverWidth, 0)));

    return Object.fromEntries(columns.map((column, index) => [column.key, (roundedWidths.at(index) ?? 0) + (roundedUpIndexes.has(index) ? 1 : 0)]));
}

type GetCappedColumnGroupWidthsParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    columnWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** The group's column the user resized last. Omitted when the user hasn't resized one. */
    heldColumnKey?: string;
};

/**
 * Narrows the group's resizable columns by one factor, each no further than its floor, while they take more than their cap.
 * Only by as much as the row overflows, so a row that scrolls a little stops scrolling, and a row that fits keeps them as
 * they are. Returns the new widths of the columns that narrowed.
 *
 * The columns after `heldColumnKey` narrow first, so the column the user resized last keeps the width they gave it.
 */
function getCappedColumnGroupWidths({columns, columnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}: GetCappedColumnGroupWidthsParams): Record<string, number> {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup);
    const overflowWidth = getColumnsWidthSum(columns, columnWidths) - availableColumnsWidth;
    const excessWidth = Math.min(getColumnsWidthSum(groupColumns, columnWidths) - cappedColumnGroup.maxWidth, overflowWidth);
    if (excessWidth <= 0) {
        return {};
    }

    const heldIndex = groupColumns.findIndex((column) => column.key === heldColumnKey);
    const laterColumns = heldIndex === -1 ? [] : groupColumns.slice(heldIndex + 1).filter(isColumnResizable);
    const laterWidths = getNarrowedColumnWidths(laterColumns, columnWidths, excessWidth);
    const remainingWidth = excessWidth - getColumnsWidthSum(laterColumns, columnWidths) + getColumnsWidthSum(laterColumns, laterWidths);
    if (remainingWidth <= 0) {
        return laterWidths;
    }

    // Once the columns after it are at their floors, the whole group narrows, the held column included.
    return {...laterWidths, ...getNarrowedColumnWidths(groupColumns.filter(isColumnResizable), {...columnWidths, ...laterWidths}, remainingWidth)};
}

type GetDraggedGroupColumnWidthsParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Painted widths when the drag started. */
    startWidths: Record<string, number>;

    /** Widths before the group narrowed to its cap. */
    uncappedWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** One of the group's columns. */
    columnKey: string;

    /** Width the pointer puts the dragged column at. */
    width: number;
};

/**
 * Widening a column past its group's cap takes the rest from the group's columns after it, so the columns before it and its
 * edge stay put. Every one of them gives way, even one the user sized, since nothing else can keep the group within its cap.
 * Once they're all at their floors, the column stops growing.
 *
 * The columns after it narrow from their width before the cap, the same way the next render narrows them, so they don't
 * move when the drag ends, and narrowing the column gives them their room back. Returns the group's new widths.
 */
function getDraggedGroupColumnWidths({
    columns,
    startWidths,
    uncappedWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    columnKey,
    width,
}: GetDraggedGroupColumnWidthsParams): Record<string, number> {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup);
    const draggedIndex = groupColumns.findIndex((column) => column.key === columnKey);
    const earlierColumns = groupColumns.slice(0, draggedIndex);
    const laterColumns = groupColumns.slice(draggedIndex + 1);
    const laterWidths = Object.fromEntries(laterColumns.map((column) => [column.key, uncappedWidths[column.key] ?? startWidths[column.key] ?? 0]));
    const laterFloorsWidth = laterColumns.reduce((total, column) => {
        const columnWidth = laterWidths[column.key] ?? 0;
        return total + (isColumnResizable(column) ? getColumnFloorWidth(column, columnWidth) : columnWidth);
    }, 0);
    const startWidth = startWidths[columnKey] ?? 0;

    // A group already past its cap, because the row overflows by less than the group would narrow, may keep that width.
    // A column already wider than the cap allows keeps its width too, rather than jumping narrower when the drag starts.
    const maxGroupWidth = Math.max(cappedColumnGroup.maxWidth, getColumnsWidthSum(groupColumns, startWidths));
    const cappedWidth = Math.min(width, Math.max(maxGroupWidth - getColumnsWidthSum(earlierColumns, startWidths) - laterFloorsWidth, startWidth));
    const columnWidths = {...startWidths, ...laterWidths, [columnKey]: cappedWidth};

    return {
        ...laterWidths,
        [columnKey]: cappedWidth,
        ...getCappedColumnGroupWidths({columns, columnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey: columnKey}),
    };
}

export default getCappedColumnGroupWidths;
export {getDraggedGroupColumnWidths};
export type {CappedColumnGroup};
