/** Narrows a capped group of columns, like the pinned ones, so they take no more of the row than their cap. */
import CONST from '@src/CONST';
import type {StoredCappedGroup, StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {ResizableColumn} from './resolveDraggedColumnWidths';

import getColumnsWidthSum, {getLeftoverWidth} from './getColumnsWidthSum';
import resolveDraggedColumnWidths, {isColumnResizable} from './resolveDraggedColumnWidths';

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
function getSavedNarrowingWidth(column: ResizableColumn, columnWidths: Record<string, number>, narrowedColumnWidths: Record<string, number>): number {
    const width = columnWidths[column.key] ?? 0;
    return Math.max(width - Math.max(narrowedColumnWidths[column.key] ?? width, getColumnFloorWidth(column, width)), 0);
}

/** What a capped group saves next to its columns' uncapped widths, so the next render paints what the last resize showed. */
type CappedGroupLayout = Pick<StoredCappedGroup, 'narrowedColumnWidths' | 'slackWidth'>;

/** A capped group with what the last resize in it saved, which is nothing until the user resizes one of its columns. */
type CappedGroup = Partial<StoredCappedGroup> & {
    cappedColumnGroup: CappedColumnGroup;
};

type GetCappedColumnGroupWidthsParams = CappedGroup & {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths before the cap, with the group's columns at their uncapped width. */
    columnWidths: Record<string, number>;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;
};

/**
 * Narrows the group's resizable columns to their cap, each no further than its floor.
 * Without a held column they narrow together. With one, the columns after it narrow first, then the ones before it, and
 * the held column last. They pass through the widths saved with the held column, so the table paints those again at the
 * width it was saved at, and the group never narrows while the table widens. One column can get 1px narrower, because
 * widths are whole px.
 * Returns the widths to paint. A column that is left out keeps its width.
 */
function getCappedColumnGroupWidths({
    columns,
    columnWidths,
    cappedColumnGroup,
    availableColumnsWidth,
    heldColumnKey,
    narrowedColumnWidths = {},
    slackWidth = 0,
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

    const laterNarrowingWidths = laterColumns.map((column) => getSavedNarrowingWidth(column, columnWidths, narrowedColumnWidths));
    const earlierNarrowingWidths = earlierColumns.map((column) => getSavedNarrowingWidth(column, columnWidths, narrowedColumnWidths));
    const laterSavedWidth = getTotalWidth(laterNarrowingWidths);
    const earlierSavedWidth = getTotalWidth(earlierNarrowingWidths);

    // A group saved narrower than its cap asked stays that much narrower while the cap eases, and narrows no further
    // until the cap asks for more than was saved. So where it was saved, it paints the saved widths.
    const narrowingWidth = Math.round(Math.max(excessWidth, Math.min(laterSavedWidth + earlierSavedWidth, excessWidth + Math.max(slackWidth, 0))));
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

type GetCappedGroupLayoutParams = {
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
function getGroupSlackWidth({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}: GetCappedGroupLayoutParams): number {
    const paintedNarrowingWidth = getGroupColumns(columns, cappedColumnGroup).reduce((total, column) => {
        const width = columnWidths[column.key] ?? 0;
        const isNarrowed = isColumnResizable(column) && column.key !== heldColumnKey;
        return total + (isNarrowed ? Math.max(width - (paintedColumnWidths[column.key] ?? width), 0) : 0);
    }, 0);

    return paintedNarrowingWidth - getGroupExcessWidth(columns, columnWidths, cappedColumnGroup, availableColumnsWidth);
}

/**
 * What to save after the group's held column is resized: the widths its other columns are painted at, so the next render
 * paints them again and nothing moves when the resize ends.
 */
function getCappedGroupLayout({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}: GetCappedGroupLayoutParams): CappedGroupLayout {
    const narrowedColumnWidths: Record<string, number> = {};
    for (const column of getGroupColumns(columns, cappedColumnGroup).filter(isColumnResizable)) {
        const uncappedWidth = columnWidths[column.key] ?? 0;

        // A column painted wider than it is saved holds the row's leftover, which isn't its own width.
        const paintedWidth = Math.min(paintedColumnWidths[column.key] ?? uncappedWidth, uncappedWidth);
        if (column.key !== heldColumnKey && paintedWidth < uncappedWidth) {
            narrowedColumnWidths[column.key] = paintedWidth;
        }
    }

    if (Object.keys(narrowedColumnWidths).length === 0) {
        return {};
    }

    // A held column dragged narrower leaves the others where they were, so the group can end up narrower than its cap asks.
    const slackWidth = Math.max(getGroupSlackWidth({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey}), 0);

    return {narrowedColumnWidths, ...(slackWidth > 0 ? {slackWidth} : {})};
}

type GetStoredCappedGroupWidthsParams = {
    /** Every column, in render order. */
    columns: ResizableColumn[];

    /** Widths on screen when the resize ended. */
    paintedColumnWidths: Record<string, number>;

    /** Widths before the group narrowed to its cap. */
    uncappedColumnWidths: Record<string, number>;

    cappedGroup: CappedGroup;

    /** Width the row has for its columns. */
    availableColumnsWidth: number;

    /** The column that was resized or reset, in the group or outside it. `undefined` when the save follows no resize. */
    columnKey: string | undefined;

    /** `false` when the column was reset. */
    isResized: boolean;

    /** Width the reset returns the column to. `undefined` when the column was resized, or when the user never resized it. */
    resetWidth: number | undefined;
};

/**
 * The part of a save the group decides: every column's width, with the group's columns
 * at their width before the cap, next to the column the group holds and the widths its other columns show.
 */
function getStoredCappedGroupWidths({
    columns,
    paintedColumnWidths,
    uncappedColumnWidths,
    cappedGroup: {cappedColumnGroup, heldColumnKey, narrowedColumnWidths: savedNarrowedColumnWidths = {}, slackWidth: savedSlackWidth = 0},
    availableColumnsWidth,
    columnKey,
    isResized,
    resetWidth,
}: GetStoredCappedGroupWidthsParams): Pick<StoredTableColumnWidths, 'columnWidths' | 'cappedGroup'> {
    const groupColumnKeys = cappedColumnGroup.columnKeys;

    // Resizing a group column holds it, and resetting one lets the whole group narrow together again.
    const isGroupColumn = columnKey !== undefined && groupColumnKeys.includes(columnKey);
    let nextHeldColumnKey = heldColumnKey;
    if (isGroupColumn) {
        nextHeldColumnKey = isResized ? columnKey : undefined;
    }

    // Group columns are saved at their uncapped width, so the cap's narrowing stays temporary.
    const columnWidths = {...paintedColumnWidths};
    for (const groupColumnKey of groupColumnKeys) {
        const uncappedWidth = uncappedColumnWidths[groupColumnKey];
        if (groupColumnKey !== columnKey && uncappedWidth !== undefined) {
            columnWidths[groupColumnKey] = uncappedWidth;
        }
    }

    // A reset group column is saved at its fresh width, even when the cap let it widen only part of the way.
    if (isGroupColumn && !isResized && resetWidth !== undefined) {
        columnWidths[columnKey] = resetWidth;
    }

    // A held column that left the group, unpinned or hidden, is forgotten with what was saved for it.
    if (!nextHeldColumnKey || !groupColumnKeys.includes(nextHeldColumnKey)) {
        return {columnWidths};
    }

    if (isGroupColumn) {
        const cappedGroupLayout = getCappedGroupLayout({columns, columnWidths, paintedColumnWidths, cappedColumnGroup, availableColumnsWidth, heldColumnKey: nextHeldColumnKey});
        return {columnWidths, cappedGroup: {heldColumnKey: nextHeldColumnKey, ...cappedGroupLayout}};
    }

    // A column resized outside the group has a header, and a save that follows no resize changes no width.
    // Either way the group's cap stays as it was, and so does what was saved with the held column.
    // The widths of columns unpinned since are dropped, so that pinning one again doesn't narrow it to a width from before.
    const narrowedColumnWidths = Object.fromEntries(Object.entries(savedNarrowedColumnWidths).filter(([narrowedColumnKey]) => groupColumnKeys.includes(narrowedColumnKey)));
    if (Object.keys(narrowedColumnWidths).length === 0) {
        return {columnWidths, cappedGroup: {heldColumnKey: nextHeldColumnKey}};
    }

    return {columnWidths, cappedGroup: {heldColumnKey: nextHeldColumnKey, narrowedColumnWidths, ...(savedSlackWidth > 0 ? {slackWidth: savedSlackWidth} : {})}};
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

    // A group already past its cap, with its columns at their floors, keeps its width, so nothing jumps narrower when the drag starts.
    const groupWidthLimit = Math.max(getGroupMaxWidth(columns, startWidths, cappedColumnGroup, availableColumnsWidth), getColumnsWidthSum(groupColumns, startWidths));
    const cappedWidth = Math.min(width, groupWidthLimit - getColumnsWidthSum(earlierColumns, startWidths) - laterFloorsWidth);

    // The painted widths already gave up what the cap asked before the drag, so only what the drag adds is taken.
    const startExcessWidth = Math.max(getGroupExcessWidth(columns, startWidths, cappedColumnGroup, availableColumnsWidth), 0);
    const addedExcessWidth = getGroupExcessWidth(columns, {...startWidths, [columnKey]: cappedWidth}, cappedColumnGroup, availableColumnsWidth) - startExcessWidth;

    if (addedExcessWidth > 0) {
        return {...getNarrowedColumnWidths(resizableLaterColumns, startWidths, addedExcessWidth), [columnKey]: cappedWidth};
    }

    // Each column gets back a share in proportion to what it is short of its uncapped width.
    const laterDeficitWidths = resizableLaterColumns.map((column) => Math.max((uncappedWidths[column.key] ?? 0) - (startWidths[column.key] ?? 0), 0));
    const regainedWidth = Math.min(Math.max(startWidth - cappedWidth, 0), getTotalWidth(laterDeficitWidths));

    return {...getColumnWidthsChangedBy(resizableLaterColumns, startWidths, laterDeficitWidths, regainedWidth), [columnKey]: cappedWidth};
}

type ResolveDraggedGroupColumnWidthsParams = GetDraggedGroupColumnWidthsParams & {
    /** Columns the user dragged, which keep their width. */
    resizedColumnKeys: string[];

    /** The resizable column that paints the row's leftover room, with how much of it it paints on top of its own width. Omitted when there is none. */
    leftover?: {columnKey: string; width: number};
};

/**
 * Works out what a drag of one of the group's columns paints: the group at its new widths, with the change taken out of
 * the auto-sized columns after the group.
 */
function resolveDraggedGroupColumnWidths({resizedColumnKeys, leftover, ...dragParams}: ResolveDraggedGroupColumnWidthsParams): Record<string, number> {
    const {columns, cappedColumnGroup, availableColumnsWidth, columnKey, width} = dragParams;

    // When the group holds every resizable column, its last one paints the leftover. That is the row's room and not the
    // column's width, so a drag in the group starts without it, uses it up first, and gives back what it leaves.
    const groupLeftover = leftover && cappedColumnGroup.columnKeys.includes(leftover.columnKey) ? leftover : undefined;
    const startWidths = groupLeftover
        ? {...dragParams.startWidths, [groupLeftover.columnKey]: (dragParams.startWidths[groupLeftover.columnKey] ?? 0) - groupLeftover.width}
        : dragParams.startWidths;
    const resizedGroupWidths = getDraggedGroupColumnWidths({...dragParams, startWidths});
    const resizedWidths = resolveDraggedColumnWidths({columns, startWidths, resizedColumnKeys, availableColumnsWidth, columnKey, width, resizedGroupWidths});

    if (!groupLeftover) {
        return resizedWidths;
    }

    const leftoverColumnWidth = resizedWidths[groupLeftover.columnKey] ?? startWidths[groupLeftover.columnKey] ?? 0;
    return {...resizedWidths, [groupLeftover.columnKey]: leftoverColumnWidth + getLeftoverWidth(columns, {...startWidths, ...resizedWidths}, availableColumnsWidth)};
}

export default getCappedColumnGroupWidths;
export {getCappedGroupLayout, getDraggedGroupColumnWidths, getStoredCappedGroupWidths, resolveDraggedGroupColumnWidths};
export type {CappedColumnGroup, CappedGroup};
