/** Narrows a capped group of columns, like the pinned ones, so they take no more of the row than their cap. */
import CONST from '@src/CONST';

import type {ResizableColumn} from './resolveDraggedColumnWidths';

import getColumnsWidthSum, {getLeftoverWidth} from './getColumnsWidthSum';
import {isColumnResizable} from './resolveDraggedColumnWidths';

/**
 * Leading columns that together may take only part of the row, like pinned columns that would otherwise cover the columns
 * scrolling under them.
 */
type CappedColumnGroup = {
    /**
     * The group's columns. They must be the row's first columns, so that resizing a column outside the group, which moves
     * only the columns to its right, never moves them.
     */
    columnKeys: string[];

    /** Width the group's columns may take together, in px, while a headed column follows them. */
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
function getFlooredColumns(widths: number[], floorWidths: number[], scale: number): Set<number> {
    return new Set(widths.flatMap((width, index) => (width * scale <= (floorWidths.at(index) ?? width) ? [index] : [])));
}

/** Finds one factor that narrows `widths` to `targetWidth` together, with each column stopping at its floor. */
function getNarrowingScale(widths: number[], floorWidths: number[], targetWidth: number): number {
    // A column that would drop below its floor stays at the floor, so the others narrow more to make up for it.
    // That can push more columns down to their floor, so another pass runs only while more columns reach it.
    // Rounding can count a column exactly on its floor in one pass and not in the next. That must not start another pass.
    let scale = 1;
    let flooredCount: number;
    let flooredColumns = new Set<number>();
    do {
        flooredCount = flooredColumns.size;
        let flooredWidth = 0;
        let scaledWidth = 0;
        for (const [index, width] of widths.entries()) {
            if (flooredColumns.has(index)) {
                flooredWidth += floorWidths.at(index) ?? width;
            } else {
                scaledWidth += width;
            }
        }
        scale = scaledWidth > 0 ? Math.max((targetWidth - flooredWidth) / scaledWidth, 0) : 0;
        flooredColumns = getFlooredColumns(widths, floorWidths, scale);
    } while (flooredColumns.size > flooredCount);
    return scale;
}

/** Narrows `columns` by one factor, each no further than its floor, to give up `excessWidth`. Returns their new widths. */
function getNarrowedColumnWidths(columns: ResizableColumn[], columnWidths: Record<string, number>, excessWidth: number): Record<string, number> {
    const widths = columns.map((column) => columnWidths[column.key] ?? 0);
    const floorWidths = columns.map((column, index) => getColumnFloorWidth(column, widths.at(index) ?? 0));
    const targetWidth = getColumnsWidthSum(columns, columnWidths) - excessWidth;
    const scale = getNarrowingScale(widths, floorWidths, targetWidth);
    const scaledWidths = widths.map((width, index) => Math.max(floorWidths.at(index) ?? 0, width * scale));

    // Whole px that add up to the narrowed width exactly, so rounding never leaves the group short of its cap.
    const roundedWidths = getRoundedWidths(scaledWidths, Math.floor(targetWidth));

    return Object.fromEntries(columns.map((column, index) => [column.key, roundedWidths.at(index) ?? 0]));
}

function getTotalWidth(widths: number[]): number {
    return widths.reduce((total, width) => total + width, 0);
}

/** Rounds `widths` down to whole px, then rounds up the ones with the largest fractions until they add up to `totalWidth`. */
function getRoundedWidths(widths: number[], totalWidth: number): number[] {
    const roundedWidths = widths.map((width) => Math.floor(width));
    const leftoverWidth = totalWidth - getTotalWidth(roundedWidths);
    const fractions = widths.map((width, index) => width - (roundedWidths.at(index) ?? 0));
    const indexesByFraction = [...fractions.keys()].sort((a, b) => (fractions.at(b) ?? 0) - (fractions.at(a) ?? 0));
    const roundedUpIndexes = new Set(indexesByFraction.slice(0, Math.max(leftoverWidth, 0)));

    return roundedWidths.map((width, index) => width + (roundedUpIndexes.has(index) ? 1 : 0));
}

/** Width the group's columns may take together: their cap, or the room the row has when no headed column follows the group. */
function getGroupMaxWidth(columns: ResizableColumn[], columnWidths: Record<string, number>, cappedColumnGroup: CappedColumnGroup, availableColumnsWidth: number): number {
    const outsideColumns = columns.filter((column) => !cappedColumnGroup.columnKeys.includes(column.key));
    if (outsideColumns.some((column) => !!column.label)) {
        return cappedColumnGroup.maxWidth;
    }

    // With no headed column after the group, its own last column would fill the room the cap frees, so the group gets the
    // room the row has instead.
    return Math.max(cappedColumnGroup.maxWidth, getLeftoverWidth(outsideColumns, columnWidths, availableColumnsWidth));
}

/** Width the group has to give up to take no more than it may. Zero or less when it fits. */
function getGroupExcessWidth(columns: ResizableColumn[], columnWidths: Record<string, number>, cappedColumnGroup: CappedColumnGroup, availableColumnsWidth: number): number {
    return getColumnsWidthSum(getGroupColumns(columns, cappedColumnGroup), columnWidths) - getGroupMaxWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
}

type GetCappedColumnGroupWidthsParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths before the cap. */
    columnWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;
};

/**
 * Narrows the group's resizable columns together to their cap, each no further than its floor.
 * Returns the widths to paint. A column that is left out keeps its width.
 */
function getCappedColumnGroupWidths({columns, columnWidths, cappedColumnGroup, availableColumnsWidth}: GetCappedColumnGroupWidthsParams): Record<string, number> {
    const excessWidth = getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
    if (excessWidth <= 0) {
        return {};
    }

    const groupColumns = getGroupColumns(columns, cappedColumnGroup).filter(isColumnResizable);
    return getNarrowedColumnWidths(groupColumns, columnWidths, excessWidth);
}

export default getCappedColumnGroupWidths;
export type {CappedColumnGroup};
