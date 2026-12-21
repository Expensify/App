/** CSS variables and data attributes shared by the scroller, sticky header and pinned group. */

/** Group width in px. Error lines end at it while pins hold, so the group's edge runs down them too. */
const PINNED_LINE_WIDTH_VARIABLE = '--table-pinned-line-width';

/** `1` while columns are beneath the group (shows its shadow), else `0`. */
const PINNED_START_EDGE_OPACITY_VARIABLE = '--table-pinned-start-edge-opacity';

/** Right group width in px, row padding included. Error lines draw the group's edge down to the row's bottom with it. */
const PINNED_END_LINE_WIDTH_VARIABLE = '--table-pinned-end-line-width';

/** `1` while columns are beneath the right group (shows its shadow), else `0`. */
const PINNED_END_EDGE_OPACITY_VARIABLE = '--table-pinned-end-edge-opacity';

/** Height of the sticky column header, in px, which focus scrolling has to clear. */
const STICKY_HEADER_HEIGHT_VARIABLE = '--table-sticky-header-height';

const PINNED_TABLE_SCROLLER_DATA_SET = {pinnedTableScroller: true};
const PINNED_TABLE_SCROLLER_SELECTOR = '[data-pinned-table-scroller="true"]';

const PINNED_HEADER_ROW_DATA_SET = {pinnedHeaderRow: true};
const PINNED_HEADER_ROW_SELECTOR = '[data-pinned-header-row="true"]';

/** Marks every pinned group. The header's is measured, and focus is moved out from under them. */
const PINNED_GROUP_DATA_SET = {pinnedGroup: true};
const PINNED_GROUP_SELECTOR = '[data-pinned-group="true"]';

/** Marks every right group, which is measured and moves focus out from under it like the left one. */
const PINNED_END_GROUP_DATA_SET = {pinnedEndGroup: true};
const PINNED_END_GROUP_SELECTOR = '[data-pinned-end-group="true"]';

export {
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    PINNED_END_LINE_WIDTH_VARIABLE,
    PINNED_END_EDGE_OPACITY_VARIABLE,
    STICKY_HEADER_HEIGHT_VARIABLE,
    PINNED_TABLE_SCROLLER_DATA_SET,
    PINNED_TABLE_SCROLLER_SELECTOR,
    PINNED_HEADER_ROW_DATA_SET,
    PINNED_HEADER_ROW_SELECTOR,
    PINNED_GROUP_DATA_SET,
    PINNED_GROUP_SELECTOR,
    PINNED_END_GROUP_DATA_SET,
    PINNED_END_GROUP_SELECTOR,
};
