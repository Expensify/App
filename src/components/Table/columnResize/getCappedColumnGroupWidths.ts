/** Narrows a capped group of columns, like the pinned ones, so they take no more of an overflowing row than their cap. */
import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {ResizableColumn} from './resolveDraggedColumnWidths';

import getColumnsWidthSum, {getLeftoverWidth} from './getColumnsWidthSum';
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

/** Width the group has to give up to its cap: what it takes past the cap, but no more than the row overflows by. Zero or less when it fits. */
function getGroupExcessWidth(columns: ResizableColumn[], columnWidths: Record<string, number>, cappedColumnGroup: CappedColumnGroup, availableColumnsWidth: number): number {
    const overflowWidth = getColumnsWidthSum(columns, columnWidths) - availableColumnsWidth;
    return Math.min(getColumnsWidthSum(getGroupColumns(columns, cappedColumnGroup), columnWidths) - cappedColumnGroup.maxWidth, overflowWidth);
}

/**
 * Widens `columns` by `changeWidth` in total, or narrows them when it is negative, each in proportion to its share and in
 * whole px that add up exactly. Returns their new widths.
 */
function getColumnWidthsChangedBy(columns: ResizableColumn[], columnWidths: Record<string, number>, shares: number[], changeWidth: number): Record<string, number> {
    const totalShare = getTotalWidth(shares);
    const sharedWidth = totalShare > 0 ? Math.abs(changeWidth) : 0;
    const sharedWidths = getRoundedWidths(
        shares.map((share) => (totalShare > 0 ? (share * sharedWidth) / totalShare : 0)),
        sharedWidth,
    );

    const direction = Math.sign(changeWidth);

    return Object.fromEntries(columns.map((column, index) => [column.key, (columnWidths[column.key] ?? 0) + direction * (sharedWidths.at(index) ?? 0)]));
}

/** How much narrower than its uncapped width a column was saved, but never below its floor. */
function getSavedNarrowingWidth(column: ResizableColumn, columnWidths: Record<string, number>, cappedColumnWidths: Record<string, number>): number {
    const width = columnWidths[column.key] ?? 0;
    return Math.max(width - Math.max(cappedColumnWidths[column.key] ?? width, getColumnFloorWidth(column, width)), 0);
}

/**
 * Narrows `columns` by `narrowingWidth` in total. They go down to the widths saved for them first, each in proportion to
 * how much narrower it was saved, and from there to their floors by one factor. Returns their new widths.
 */
function getWidthsNarrowedThroughSaved(
    columns: ResizableColumn[],
    columnWidths: Record<string, number>,
    cappedColumnWidths: Record<string, number>,
    narrowingWidth: number,
): Record<string, number> {
    const savedNarrowingWidths = columns.map((column) => getSavedNarrowingWidth(column, columnWidths, cappedColumnWidths));
    const savedWidth = Math.min(narrowingWidth, getTotalWidth(savedNarrowingWidths));
    const widths = getColumnWidthsChangedBy(columns, columnWidths, savedNarrowingWidths, -savedWidth);

    return narrowingWidth > savedWidth ? getNarrowedColumnWidths(columns, {...columnWidths, ...widths}, narrowingWidth - savedWidth) : widths;
}

/** What a capped group saves next to its columns' uncapped widths, so the next render paints what the last resize showed. */
type CappedGroupLayout = Pick<StoredTableColumnWidths, 'cappedColumnWidths' | 'cappedSlackWidth'>;

type GetCappedColumnGroupWidthsParams = CappedGroupLayout & {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths before the cap, with the group's columns at their uncapped width. */
    columnWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** The group's column the user resized last. Omitted when the user hasn't resized one. */
    heldColumnKey?: string;
};

/**
 * Narrows the group's resizable columns to their cap, by no more than the row overflows, each no further than its floor.
 * Without a held column they narrow together. With one, the columns after it narrow first, then the ones before it, and
 * the held column last. They pass through the widths saved with the held column, so the table paints those again at the
 * width it was saved at, and no column narrows while the table widens.
 * Returns the widths to paint. A column that is left out keeps its width.
 */
function getCappedColumnGroupWidths({
    columns,
    columnWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    heldColumnKey,
    cappedColumnWidths = {},
    cappedSlackWidth = 0,
}: GetCappedColumnGroupWidthsParams): Record<string, number> {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup).filter(isColumnResizable);
    const excessWidth = getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
    const heldIndex = groupColumns.findIndex((column) => column.key === heldColumnKey);
    const heldColumn = heldIndex === -1 ? undefined : groupColumns.at(heldIndex);

    if (!heldColumn) {
        return excessWidth > 0 ? getNarrowedColumnWidths(groupColumns, columnWidths, excessWidth) : {};
    }

    const earlierColumns = groupColumns.slice(0, heldIndex);
    const laterColumns = groupColumns.slice(heldIndex + 1);

    const laterNarrowingWidths = laterColumns.map((column) => getSavedNarrowingWidth(column, columnWidths, cappedColumnWidths));
    const earlierNarrowingWidths = earlierColumns.map((column) => getSavedNarrowingWidth(column, columnWidths, cappedColumnWidths));
    const laterSavedWidth = getTotalWidth(laterNarrowingWidths);
    const earlierSavedWidth = getTotalWidth(earlierNarrowingWidths);

    // A group saved narrower than its cap asked stays that much narrower while the cap eases, and narrows no further
    // until the cap asks for more than was saved. So where it was saved, it paints the saved widths.
    const narrowingWidth = Math.round(Math.max(excessWidth, Math.min(laterSavedWidth + earlierSavedWidth, excessWidth + Math.max(cappedSlackWidth, 0))));
    if (narrowingWidth <= 0) {
        return {};
    }

    // Down to the saved widths, the columns after the held one give up room first, and then the ones before it.
    const laterWidth = Math.min(narrowingWidth, laterSavedWidth);
    const earlierWidth = Math.min(narrowingWidth - laterWidth, earlierSavedWidth);
    const widths = {
        ...getColumnWidthsChangedBy(laterColumns, columnWidths, laterNarrowingWidths, -laterWidth),
        ...getColumnWidthsChangedBy(earlierColumns, columnWidths, earlierNarrowingWidths, -earlierWidth),
    };

    // Past the saved widths they go to their floors in the same order, and the held column narrows last.
    let remainingWidth = narrowingWidth - laterWidth - earlierWidth;
    for (const narrowedColumns of [laterColumns, earlierColumns, [heldColumn]]) {
        if (remainingWidth <= 0) {
            break;
        }

        const startWidths = {...columnWidths, ...widths};
        const narrowedWidths = getNarrowedColumnWidths(narrowedColumns, startWidths, remainingWidth);
        remainingWidth -= getColumnsWidthSum(narrowedColumns, startWidths) - getColumnsWidthSum(narrowedColumns, narrowedWidths);
        Object.assign(widths, narrowedWidths);
    }

    return widths;
}

type GetCappedSlackWidthParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths being saved, with the group's columns at their uncapped width. */
    columnWidths: Record<string, number>;

    /** Widths on screen when the resize ended. */
    paintedColumnWidths: Record<string, number>;

    cappedColumnGroup: CappedColumnGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** The group's column the user resized last. */
    heldColumnKey: string;
};

/** How much narrower than its cap asks the group is on screen, in px. Zero or less when it is as wide as the cap lets it be. */
function getCappedSlackWidth({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}: GetCappedSlackWidthParams): number {
    const paintedNarrowingWidth = getGroupColumns(columns, cappedColumnGroup).reduce((total, column) => {
        const width = columnWidths[column.key] ?? 0;
        const isNarrowed = isColumnResizable(column) && column.key !== heldColumnKey;
        return total + (isNarrowed ? Math.max(width - (paintedColumnWidths[column.key] ?? width), 0) : 0);
    }, 0);

    return paintedNarrowingWidth - getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
}

type GetCappedGroupLayoutParams = GetCappedSlackWidthParams & {
    /** What the last save kept, when it held the same column. */
    savedCappedGroupLayout?: CappedGroupLayout;
};

/**
 * What to save after the group's held column is resized, so the next render paints what is on screen and nothing moves
 * when the resize ends.
 */
function getCappedGroupLayout({
    columns,
    columnWidths,
    paintedColumnWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    heldColumnKey,
    savedCappedGroupLayout,
}: GetCappedGroupLayoutParams): CappedGroupLayout {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup).filter(isColumnResizable);
    const heldIndex = groupColumns.findIndex((column) => column.key === heldColumnKey);
    const savedCappedWidths = savedCappedGroupLayout?.cappedColumnWidths ?? {};

    // While the same column stays held, a column keeps the narrowest width saved for it. So resizing the held column in a
    // wider table doesn't change how far the others narrow in a narrower one.
    const paintedWidths: Record<string, number> = {};
    const paintedCappedWidths: Record<string, number> = {};
    const keptCappedWidths: Record<string, number> = {};
    for (const column of groupColumns) {
        const uncappedWidth = columnWidths[column.key] ?? 0;

        // A column painted wider than it is saved holds the row's leftover, which isn't its own width.
        const paintedWidth = Math.min(paintedColumnWidths[column.key] ?? uncappedWidth, uncappedWidth);
        const keptWidth = Math.min(savedCappedWidths[column.key] ?? uncappedWidth, paintedWidth);
        paintedWidths[column.key] = paintedWidth;
        if (column.key !== heldColumnKey && paintedWidth < uncappedWidth) {
            paintedCappedWidths[column.key] = paintedWidth;
        }
        if (column.key !== heldColumnKey && keptWidth < uncappedWidth) {
            keptCappedWidths[column.key] = keptWidth;
        }
    }

    // A held column dragged narrower leaves the others where they were, so the group can end up narrower than its cap asks.
    const hasNarrowedColumn = Object.keys(paintedCappedWidths).length > 0;
    const slackWidth = hasNarrowedColumn ? Math.max(getCappedSlackWidth({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}), 0) : 0;

    // The kept widths are saved only if the table still paints what is on screen from them. Otherwise the columns after
    // the held one are saved as painted. The columns before it never move in a drag, so they keep their narrowest width.
    const repaintedWidths = getCappedColumnGroupWidths({
        columns,
        columnWidths,
        cappedColumnGroup,
        availableColumnsWidth,
        heldColumnKey,
        cappedColumnWidths: keptCappedWidths,
        cappedSlackWidth: slackWidth,
    });
    const isRepainted = groupColumns.every((column) => (repaintedWidths[column.key] ?? columnWidths[column.key]) === paintedWidths[column.key]);
    const cappedColumnWidths: Record<string, number> = {};
    for (const [index, column] of groupColumns.entries()) {
        const cappedWidth = isRepainted || index < heldIndex ? keptCappedWidths[column.key] : paintedCappedWidths[column.key];
        if (cappedWidth !== undefined) {
            cappedColumnWidths[column.key] = cappedWidth;
        }
    }

    if (Object.keys(cappedColumnWidths).length === 0) {
        return {};
    }

    return {cappedColumnWidths, ...(slackWidth > 0 ? {cappedSlackWidth: slackWidth} : {})};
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

    /** The group's column the user resized last. Omitted when the user hasn't resized one. */
    heldColumnKey?: string;

    /** Widths saved with the held column, which the columns after it narrow to first. */
    cappedColumnWidths?: Record<string, number>;
};

/**
 * Widening a column past its group's cap takes the room from the group's columns after it, even ones the user sized, until
 * they're at their floors. Narrowing it gives them room back, up to their uncapped width. Both start from the painted
 * widths and leave the columns before it alone, so nothing moves when the drag starts. Returns the group's new widths.
 */
function getDraggedGroupColumnWidths({
    columns,
    startWidths,
    uncappedWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    columnKey,
    width,
    heldColumnKey,
    cappedColumnWidths = {},
}: GetDraggedGroupColumnWidthsParams): Record<string, number> {
    const groupColumns = getGroupColumns(columns, cappedColumnGroup);
    const draggedIndex = groupColumns.findIndex((column) => column.key === columnKey);
    const earlierColumns = groupColumns.slice(0, draggedIndex);
    const laterColumns = groupColumns.slice(draggedIndex + 1);
    const resizableLaterColumns = laterColumns.filter(isColumnResizable);
    const laterFloorsWidth = laterColumns.reduce((total, column) => {
        const columnWidth = startWidths[column.key] ?? 0;
        return total + (isColumnResizable(column) ? getColumnFloorWidth(column, columnWidth) : columnWidth);
    }, 0);
    const startWidth = startWidths[columnKey] ?? 0;

    // A group already past the cap keeps its width, so nothing jumps narrower when the drag starts. It can also take the
    // room the row has left, because the cap only applies while the row overflows.
    const leftoverWidth = getLeftoverWidth(columns, startWidths, availableColumnsWidth);
    const maxGroupWidth = Math.max(cappedColumnGroup.maxWidth, getColumnsWidthSum(groupColumns, startWidths) + leftoverWidth);
    const cappedWidth = Math.min(width, maxGroupWidth - getColumnsWidthSum(earlierColumns, startWidths) - laterFloorsWidth);

    // The painted widths already gave up what the cap asked before the drag, so only what the drag adds is taken.
    const startExcessWidth = Math.max(getGroupExcessWidth(columns, startWidths, cappedColumnGroup, availableColumnsWidth), 0);
    const addedExcessWidth = getGroupExcessWidth(columns, {...startWidths, [columnKey]: cappedWidth}, cappedColumnGroup, availableColumnsWidth) - startExcessWidth;
    const laterDeficitWidths = resizableLaterColumns.map((column) => Math.max((uncappedWidths[column.key] ?? 0) - (startWidths[column.key] ?? 0), 0));
    const laterDeficitWidth = getTotalWidth(laterDeficitWidths);
    const regainedWidth = Math.min(Math.max(startWidth - cappedWidth, 0), laterDeficitWidth);

    // The held column moves the columns after it through the widths saved with it, the way the cap does, so a save can keep
    // those widths. Only when they are painted where those widths lead, so nothing moves when the drag starts.
    if (columnKey === heldColumnKey) {
        const startPathWidths = getWidthsNarrowedThroughSaved(resizableLaterColumns, uncappedWidths, cappedColumnWidths, laterDeficitWidth);
        if (resizableLaterColumns.every((column) => startPathWidths[column.key] === startWidths[column.key])) {
            const narrowingWidth = laterDeficitWidth + (addedExcessWidth > 0 ? addedExcessWidth : -regainedWidth);
            return {...getWidthsNarrowedThroughSaved(resizableLaterColumns, uncappedWidths, cappedColumnWidths, narrowingWidth), [columnKey]: cappedWidth};
        }
    }

    if (addedExcessWidth > 0) {
        return {...getNarrowedColumnWidths(resizableLaterColumns, startWidths, addedExcessWidth), [columnKey]: cappedWidth};
    }

    // Each column gets back a share in proportion to what it is short of its uncapped width.
    return {...getColumnWidthsChangedBy(resizableLaterColumns, startWidths, laterDeficitWidths, regainedWidth), [columnKey]: cappedWidth};
}

export default getCappedColumnGroupWidths;
export {getCappedGroupLayout, getCappedSlackWidth, getDraggedGroupColumnWidths};
export type {CappedColumnGroup, CappedGroupLayout};
