/** Most of the visible table the pinned groups may cover, both sides together, so part of the unpinned table always shows. */
const PINNED_REGION_MAX_SHARE = 2 / 3;

type PinnedColumnScaleParams = {
    /** Natural width of everything laid out side by side in the pinned groups, both sides, in px. */
    columnWidths: number[];

    /** Natural width of all pinned groups together, their padding and gaps included, in px. */
    pinnedWidth: number;

    /** Width of the table's visible part. */
    visibleWidth: number;

    /** How far the table reaches past its visible part at natural widths. Zero or less when it fits. */
    overflow: number;

    /** Narrowest a column gets. A column already narrower keeps its own width. */
    minColumnWidth: number;
};

type PinnedColumnScale = {
    /** Factor every pinned column's natural width is multiplied by, before each is raised to its floor. */
    scale: number;

    /** How much narrower the pinned groups get, in px. */
    shrink: number;
};

/** Width of a column at `scale`, never below its floor. */
function getScaledWidth(width: number, scale: number, minColumnWidth: number): number {
    return Math.max(Math.min(width, minColumnWidth), width * scale);
}

/**
 * Finds how much to narrow the pinned columns, all by one factor, so the pinned groups cover at most their share of the
 * visible table. Returns `undefined` when they already fit.
 *
 * A table that scrolls only a little shrinks just enough to stop scrolling: the whole unpinned part is visible then, so
 * narrowing further would only leave empty room after the last column.
 *
 * Takes the columns of every pinned group at once, so groups on both sides share the factor and the budget.
 */
function getPinnedColumnScale({columnWidths, pinnedWidth, visibleWidth, overflow, minColumnWidth}: PinnedColumnScaleParams): PinnedColumnScale | undefined {
    const targetWidth = Math.max(visibleWidth * PINNED_REGION_MAX_SHARE, pinnedWidth - Math.max(overflow, 0));
    if (pinnedWidth <= targetWidth) {
        return undefined;
    }

    const columnsWidth = columnWidths.reduce((total, width) => total + width, 0);
    const availableWidth = targetWidth - (pinnedWidth - columnsWidth);

    // A column that would end up below its floor is held there, which leaves less room for the rest, so they shrink by a
    // smaller factor. Each pass can only hold more columns, so this settles within one pass per column.
    let scale = 0;
    let heldColumns = new Set<number>();
    for (let pass = 0; pass <= columnWidths.length; pass++) {
        let heldWidth = 0;
        let scaledWidth = 0;
        for (const [index, width] of columnWidths.entries()) {
            if (heldColumns.has(index)) {
                heldWidth += Math.min(width, minColumnWidth);
            } else {
                scaledWidth += width;
            }
        }
        // Every column held at its floor and still too wide: they stay at their floors, past the share.
        scale = scaledWidth > 0 ? Math.max((availableWidth - heldWidth) / scaledWidth, 0) : 0;

        const nextHeldColumns = new Set<number>();
        for (const [index, width] of columnWidths.entries()) {
            if (width * scale <= Math.min(width, minColumnWidth)) {
                nextHeldColumns.add(index);
            }
        }
        if (nextHeldColumns.size === heldColumns.size) {
            break;
        }
        heldColumns = nextHeldColumns;
    }

    const shrunkWidth = columnWidths.reduce((total, width) => total + getScaledWidth(width, scale, minColumnWidth), 0);
    return {scale, shrink: columnsWidth - shrunkWidth};
}

export default getPinnedColumnScale;
export {PINNED_REGION_MAX_SHARE};
export type {PinnedColumnScale, PinnedColumnScaleParams};
