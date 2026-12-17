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

/** The group's resizable columns after `heldColumnKey`, which narrow first. None when it isn't one of the group's columns. */
function getLaterGroupColumns(groupColumns: ResizableColumn[], heldColumnKey: string | undefined): ResizableColumn[] {
    const heldIndex = groupColumns.findIndex((column) => column.key === heldColumnKey);
    return heldIndex === -1 ? [] : groupColumns.slice(heldIndex + 1).filter(isColumnResizable);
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
    const roundedWidths = getRoundedWidths(scaledWidths, Math.floor(targetWidth));

    return Object.fromEntries(columns.map((column, index) => [column.key, roundedWidths.at(index) ?? 0]));
}

/** Rounds `widths` down to whole px, then rounds up the ones with the largest fractions until they add up to `totalWidth`. */
function getRoundedWidths(widths: number[], totalWidth: number): number[] {
    const roundedWidths = widths.map((width) => Math.floor(width));
    const leftoverWidth = totalWidth - roundedWidths.reduce((total, width) => total + width, 0);
    const fractions = widths.map((width, index) => width - (roundedWidths.at(index) ?? 0));
    const indexesByFraction = [...fractions.keys()].sort((a, b) => (fractions.at(b) ?? 0) - (fractions.at(a) ?? 0));
    const roundedUpIndexes = new Set(indexesByFraction.slice(0, Math.max(leftoverWidth, 0)));

    return roundedWidths.map((width, index) => width + (roundedUpIndexes.has(index) ? 1 : 0));
}

/** Width the group has to give up to its cap: what it takes past the cap, but no more than the row overflows by. Zero or less when it fits. */
function getGroupExcessWidth(columns: ResizableColumn[], columnWidths: Record<string, number>, cappedColumnGroup: CappedColumnGroup, availableColumnsWidth: number): number {
    const overflowWidth = getColumnsWidthSum(columns, columnWidths) - availableColumnsWidth;
    return Math.min(getColumnsWidthSum(getGroupColumns(columns, cappedColumnGroup), columnWidths) - cappedColumnGroup.maxWidth, overflowWidth);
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
 * Narrows the group's resizable columns to their cap, by no more than the row overflows, each no further than its floor.
 * The columns after `heldColumnKey` narrow first, so it keeps its width. Returns the new widths of the columns that narrowed.
 */
function getCappedColumnGroupWidths({columns, columnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}: GetCappedColumnGroupWidthsParams): Record<string, number> {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup);
    const excessWidth = getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
    if (excessWidth <= 0) {
        return {};
    }

    const laterColumns = getLaterGroupColumns(groupColumns, heldColumnKey);
    const laterWidths = getNarrowedColumnWidths(laterColumns, columnWidths, excessWidth);
    const remainingWidth = excessWidth - getColumnsWidthSum(laterColumns, columnWidths) + getColumnsWidthSum(laterColumns, laterWidths);
    if (remainingWidth <= 0) {
        return laterWidths;
    }

    // Once the columns after it are at their floors, the whole group narrows, the held column included.
    return {...laterWidths, ...getNarrowedColumnWidths(groupColumns.filter(isColumnResizable), {...columnWidths, ...laterWidths}, remainingWidth)};
}

type GetEarlierColumnWidthsParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths before the group narrowed to its cap, with the columns before `heldColumnKey` at their uncapped width. */
    columnWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** The group's column the user resized last. */
    heldColumnKey: string;

    /** How much narrower than their uncapped width the group's columns before `heldColumnKey` were saved, in px. */
    deficits: Record<string, number>;

    /** Width the group's columns from `heldColumnKey` on gave up to the cap when saved. */
    heldNarrowingWidth: number;
};

/**
 * Narrows the group's columns before `heldColumnKey` toward their saved width by what the cap asks beyond `heldNarrowingWidth`,
 * so at the saved room they paint as saved and widen back as the cap eases. Returns their new widths.
 */
function getEarlierColumnWidths({
    columns,
    columnWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    heldColumnKey,
    deficits,
    heldNarrowingWidth,
}: GetEarlierColumnWidthsParams): Record<string, number> {
    const deficitKeys = Object.keys(deficits);
    const deficitWidths = deficitKeys.map((columnKey) => deficits[columnKey] ?? 0);
    const totalDeficit = deficitWidths.reduce((total, width) => total + width, 0);
    if (totalDeficit <= 0) {
        return {};
    }

    // What the columns after the held one can't give up stays with the columns before it, so the held column isn't squeezed.
    const laterColumnsRoom = getLaterGroupColumns(getGroupColumns(columns, cappedColumnGroup), heldColumnKey).reduce((total, column) => {
        const width = columnWidths[column.key] ?? 0;
        return total + width - getColumnFloorWidth(column, width);
    }, 0);
    const excessWidth = getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
    const narrowingWidth = Math.min(Math.max(Math.round(excessWidth - Math.min(heldNarrowingWidth, laterColumnsRoom)), 0), totalDeficit);

    // Each column gives up a share in proportion to its deficit, so the whole deficit takes each back to its saved width.
    const narrowingWidths = getRoundedWidths(
        deficitWidths.map((width) => (width * narrowingWidth) / totalDeficit),
        narrowingWidth,
    );

    return Object.fromEntries(deficitKeys.map((columnKey, index) => [columnKey, (columnWidths[columnKey] ?? 0) - (narrowingWidths.at(index) ?? 0)]));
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
 * Widening a column past its group's cap takes the room from the group's columns after it, even ones the user sized, until
 * they're at their floors. They narrow from their uncapped width like the next render does, so nothing moves when the drag
 * ends. Returns the group's new widths.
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

    // A group or column already past the cap keeps its width, so nothing jumps narrower when the drag starts.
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
export {getDraggedGroupColumnWidths, getEarlierColumnWidths, getGroupExcessWidth};
export type {CappedColumnGroup};
