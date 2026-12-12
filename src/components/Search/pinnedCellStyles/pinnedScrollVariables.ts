/** CSS variables and data attributes shared by the scroller, sticky header and pinned group. */

/** Group width in px. Error lines end at it while pins hold, so the group's edge runs down them too. */
const PINNED_LINE_WIDTH_VARIABLE = '--table-pinned-line-width';

/** `1` while columns are beneath the group (shows its shadow), else `0`. */
const PINNED_START_EDGE_OPACITY_VARIABLE = '--table-pinned-start-edge-opacity';

/**
 * Factor the pinned columns are narrowed by while the pinned groups would cover more than their share of the table. Unset
 * while they fit. Each column still reads its own width, so the widths the user dragged stay saved as they were.
 */
const PINNED_COLUMN_SCALE_VARIABLE = '--table-pinned-column-scale';

/** How much narrower the pinned columns are than their own widths together, in px, which the scroll extent leaves out. */
const PINNED_SHRINK_VARIABLE = '--table-pinned-shrink';

/** Height of the sticky column header, in px, which focus scrolling has to clear. */
const STICKY_HEADER_HEIGHT_VARIABLE = '--table-sticky-header-height';

const PINNED_TABLE_SCROLLER_DATA_SET = {pinnedTableScroller: true};
const PINNED_TABLE_SCROLLER_SELECTOR = '[data-pinned-table-scroller="true"]';

const PINNED_HEADER_ROW_DATA_SET = {pinnedHeaderRow: true};
const PINNED_HEADER_ROW_SELECTOR = '[data-pinned-header-row="true"]';

/** Marks every pinned group. The header's is measured, and focus is moved out from under them. */
const PINNED_GROUP_DATA_SET = {pinnedGroup: true};
const PINNED_GROUP_SELECTOR = '[data-pinned-group="true"]';

export {
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    PINNED_COLUMN_SCALE_VARIABLE,
    PINNED_SHRINK_VARIABLE,
    STICKY_HEADER_HEIGHT_VARIABLE,
    PINNED_TABLE_SCROLLER_DATA_SET,
    PINNED_TABLE_SCROLLER_SELECTOR,
    PINNED_HEADER_ROW_DATA_SET,
    PINNED_HEADER_ROW_SELECTOR,
    PINNED_GROUP_DATA_SET,
    PINNED_GROUP_SELECTOR,
};
