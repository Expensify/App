/** Narrows a group of columns, like the pinned ones, to the width it may take. */
import CONST from '@src/CONST';

import type {ResizableColumn} from './resolveDraggedColumnWidths';

import getColumnsWidthSum, {getLeftoverWidth} from './getColumnsWidthSum';
import {isColumnResizable} from './resolveDraggedColumnWidths';

/** The row's first columns, which together may take only part of the row. */
type CappedColumnGroup = {
    /** Must be the row's first columns, so a resize outside the group never moves them. */
    columnKeys: string[];

    /** In px. Applies only while a headed column follows the group. */
    maxWidth: number;
};

/** The group's columns, in render order. */
function getGroupColumns(columns: ResizableColumn[], cappedColumnGroup: CappedColumnGroup): ResizableColumn[] {
    return columns.filter((column) => cappedColumnGroup.columnKeys.includes(column.key));
}

/** Narrowest a column gets: its drag floor, or its own width when that is already narrower. */
function getColumnFloorWidth(column: ResizableColumn, width: number): number {
    return Math.min(width, Math.max(CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH, column.dragMinWidth ?? 0));
}

/** Columns that `scale` would take to their floor or below. */
function getFlooredColumns(widths: number[], floorWidths: number[], scale: number): Set<number> {
    return new Set(widths.flatMap((width, index) => (width * scale <= (floorWidths.at(index) ?? width) ? [index] : [])));
}

/** The factor that narrows `widths` to `targetWidth`, with each column stopping at its floor. */
function getNarrowingScale(widths: number[], floorWidths: number[], targetWidth: number): number {
    // Columns that reach their floor stay there, and the rest narrow more to make up for them.
    // The loop repeats only while more columns reach their floor, so rounding can't keep it going forever.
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

/** New widths of `columns` after they give up `excessWidth` together. */
function getNarrowedColumnWidths(columns: ResizableColumn[], columnWidths: Record<string, number>, excessWidth: number): Record<string, number> {
    const widths = columns.map((column) => columnWidths[column.key] ?? 0);
    const floorWidths = columns.map((column, index) => getColumnFloorWidth(column, widths.at(index) ?? 0));
    const targetWidth = getColumnsWidthSum(columns, columnWidths) - excessWidth;
    const scale = getNarrowingScale(widths, floorWidths, targetWidth);
    const scaledWidths = widths.map((width, index) => Math.max(floorWidths.at(index) ?? 0, width * scale));

    // Whole px that still add up to the target width.
    const roundedWidths = getRoundedWidths(scaledWidths, Math.floor(targetWidth));

    return Object.fromEntries(columns.map((column, index) => [column.key, roundedWidths.at(index) ?? 0]));
}

function getTotalWidth(widths: number[]): number {
    return widths.reduce((total, width) => total + width, 0);
}

/** Rounds `widths` to whole px that add up to `totalWidth`. The largest fractions round up. */
function getRoundedWidths(widths: number[], totalWidth: number): number[] {
    const roundedWidths = widths.map((width) => Math.floor(width));
    const leftoverWidth = totalWidth - getTotalWidth(roundedWidths);
    const fractions = widths.map((width, index) => width - (roundedWidths.at(index) ?? 0));
    const indexesByFraction = [...fractions.keys()].sort((a, b) => (fractions.at(b) ?? 0) - (fractions.at(a) ?? 0));
    const roundedUpIndexes = new Set(indexesByFraction.slice(0, Math.max(leftoverWidth, 0)));

    return roundedWidths.map((width, index) => width + (roundedUpIndexes.has(index) ? 1 : 0));
}

/** The group's cap, or the room the row has when no headed column follows the group. */
function getGroupMaxWidth(columns: ResizableColumn[], columnWidths: Record<string, number>, cappedColumnGroup: CappedColumnGroup, availableColumnsWidth: number): number {
    const outsideColumns = columns.filter((column) => !cappedColumnGroup.columnKeys.includes(column.key));
    if (outsideColumns.some((column) => !!column.label)) {
        return cappedColumnGroup.maxWidth;
    }

    // Here the group's own last column fills the leftover room, so the group gets the room the row has.
    return Math.max(cappedColumnGroup.maxWidth, getLeftoverWidth(outsideColumns, columnWidths, availableColumnsWidth));
}

/** Width the group has to give up. Zero or less when it fits. */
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

/** Narrows the group's resizable columns to its cap. Columns missing from the result keep their width. */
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
