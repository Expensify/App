import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {SearchColumnType, SearchTableColumn} from '@components/Search/types';
import type {DynamicColumnConstraints} from '@components/Table/calculateDynamicColumnWidths';
import calculateDynamicColumnWidths from '@components/Table/calculateDynamicColumnWidths';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';
import getPersistedColumnLayout from '@components/Table/columnResize/getPersistedColumnLayout';
import {getAvailableColumnsWidth, getFreshColumnWidths} from '@components/Table/columnResize/getResizableColumnLayout';
import type {ResizableColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';
import {getFixedColumn, isColumnResizable} from '@components/Table/columnResize/resolveDraggedColumnWidths';

import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {SearchColumnContent} from '@libs/getSearchColumnContentToMeasure';
import {
    getSearchColumnEditButtonReserve,
    getSearchColumnExtraWidth,
    HUGGED_SEARCH_COLUMNS,
    isDynamicallySizedSearchColumn,
    measureSearchHeaderLabelWidth,
    SEARCH_COLUMN_HEADER_TRANSLATION_KEYS,
} from '@libs/getSearchColumnContentToMeasure';
import getSearchTitleColumnTranslationKey from '@libs/getSearchTitleColumnTranslationKey';
import {canMeasureText} from '@libs/measureTextWidth';
import createWidestTextMeasurer from '@libs/measureTextWidth/widestTextMeasurer';
import {isReportFieldColumn} from '@libs/SearchColumnsUtils';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import {
    getSearchColumnLabel,
    getSearchTableDataColumns,
    getSearchTableRowChromeWidths,
    getSearchTableRowInsetWidth,
    isSearchTableRowSlot,
    SEARCH_TABLE_ROW_SLOT_WIDTHS,
} from '@libs/SearchUIUtils';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

const {MIN_FREE_TEXT_COLUMN_WIDTH, SCROLLED_FREE_TEXT_COLUMN_WIDTH} = CONST.TABLES.DYNAMIC_COLUMNS;

/** How wide a dynamically sized column was resolved to, and how far it may be squeezed before the table scrolls. */
type SearchColumnSizing = {
    /**
     * The width the column is laid out at, or `undefined` when every column fits an equal share and they all stay
     * equal, which is what the columns are already styled to do.
     */
    width: number | undefined;

    /** Width the column is never squeezed below, so its header stays readable however narrow the table gets. */
    minWidth: number;

    /** Width the column's content wants, used to lay the columns out once the table has given up on fitting them. */
    contentWidth: number;

    /** Whether the column is sized to its content exactly, rather than sharing the row's spare space with the others. */
    shouldHug: boolean;
};

/** Measures how wide a column's header renders, or `null` when the platform can't measure text. */
function measureHeaderLabelWidth(
    column: SearchColumnType,
    translate: LocalizedTranslate,
    labelGap: number,
    reportFieldColumnNames: ReportFieldColumnNames | undefined,
    searchType: SearchDataTypes | undefined,
): number | null {
    const translationKey = column === CONST.SEARCH.TABLE_COLUMNS.TITLE ? getSearchTitleColumnTranslationKey(searchType) : SEARCH_COLUMN_HEADER_TRANSLATION_KEYS[column];
    let label = translationKey ? translate(translationKey) : undefined;
    if (isReportFieldColumn(column)) {
        label = getSearchColumnLabel(column, translate, reportFieldColumnNames);
    }

    if (!label) {
        return 0;
    }

    const width = measureSearchHeaderLabelWidth(label, labelGap);

    return width === null ? null : Math.ceil(width);
}

type UseSearchColumnWidthsParams<TRow> = {
    /** Every child of the table's rows, in order: the data columns, plus the checkbox and the arrow when the rows render them. */
    columns: SearchTableColumn[];

    /** The table's rows, all of them, so widths don't shift as rows scroll in. A row of a kind the table can't read
     * text from measures as empty and leaves its columns on their existing widths. */
    data: TRow[];

    /** The text a row renders in a column, so the column can be sized from its widest value. */
    getColumnContent: (column: SearchColumnType, row: TRow, translate: LocalizedTranslate) => SearchColumnContent[];

    /** Measured width of the area the table renders into, including the rows' own margin and padding. */
    tableWidth: number;

    /** Whether dynamic sizing should run. Callers pass `false` on narrow layouts, where rows render as cards. */
    isEnabled: boolean;

    /** Which columns render in their wider variant, so the fixed columns are subtracted at the width they really take. */
    columnSizeOptions?: GetReportTableColumnStylesParams;

    /** When on, free-text columns read their px width from a CSS custom property. Fixed and hugged columns keep their declared widths. */
    isColumnResizingEnabled: boolean;

    /** `undefined` until the first drag. After it, content no longer sizes the columns. */
    storedTableColumnWidths: StoredTableColumnWidths | undefined;

    /** Each report field column's workspace field name, so its heading is measured at the name it shows. */
    reportFieldColumnNames?: ReportFieldColumnNames;

    /** Omitted for report-detail tables, whose title heading stays generic. */
    searchType?: SearchDataTypes;

    /** Room the pinned group keeps after its last column, 0 while pins don't hold. The row spends it like a gap. */
    pinnedGroupTrailingInset?: number;
};

type SearchColumnWidthsResult = {
    /** Empty to leave the columns as they are styled. */
    columnWidths: Partial<Record<SearchColumnType, SearchColumnSizing>>;

    /** `undefined` unless resizing is enabled and some column resizes. */
    resizableLayout: PersistedColumnLayout | undefined;
};

/**
 * Sizes the Search table's free-text columns from their content, instead of every one taking an equal share of what the
 * fixed columns leave over. Today that leaves a column of empty descriptions holding the same room as one of long
 * merchant names.
 *
 * The widths come from `calculateDynamicColumnWidths`, the same resolver the Members table uses, so every dynamically
 * sized table in the app behaves identically: equal columns while everything fits, then a column that can't fit an
 * equal share taking exactly its content while the rest split the remainder equally, then a squeeze toward the
 * minimums, and only then a scroll. The per-table part is what to measure and what each column's minimum is.
 *
 * Returns an empty map to leave the columns as they are: sizing is off, text can't be measured (native), or the table
 * hasn't been measured yet.
 *
 * With resizing on, it also lays the columns out like a resizable `Table`, replaying the saved widths after the first drag.
 */
function useSearchColumnWidths<TRow>({
    columns,
    data,
    getColumnContent,
    tableWidth,
    isEnabled,
    columnSizeOptions,
    isColumnResizingEnabled,
    storedTableColumnWidths,
    reportFieldColumnNames,
    searchType,
    pinnedGroupTrailingInset = 0,
}: UseSearchColumnWidthsParams<TRow>): SearchColumnWidthsResult {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    const noColumnSizing: SearchColumnWidthsResult = {columnWidths: {}, resizableLayout: undefined};

    // Checked before anything else, so native never walks the data to gather text that it can't measure anyway.
    if (!isEnabled || tableWidth <= 0 || !canMeasureText()) {
        return noColumnSizing;
    }

    const dynamicColumns = getSearchTableDataColumns(columns).filter(isDynamicallySizedSearchColumn);

    if (dynamicColumns.length === 0) {
        return noColumnSizing;
    }

    let fixedColumnsWidth = 0;
    const declaredColumnWidths = new Map<SearchTableColumn, number>();

    for (const column of columns) {
        if (!isSearchTableRowSlot(column) && isDynamicallySizedSearchColumn(column)) {
            continue;
        }

        const declaredWidth = isSearchTableRowSlot(column) ? SEARCH_TABLE_ROW_SLOT_WIDTHS[column] : StyleUtils.getReportTableColumnStyles(column, columnSizeOptions ?? {}).width;

        // A column styled with flex alone declares no width, so it can't be subtracted from the budget and the whole
        // table keeps its existing layout rather than being sized from a budget that is wrong.
        if (typeof declaredWidth !== 'number') {
            return noColumnSizing;
        }

        fixedColumnsWidth += declaredWidth;
        declaredColumnWidths.set(column, declaredWidth);
    }

    // What the dynamic columns share: the table, less what the row spends on anything that is not a column, less the
    // columns held at a width of their own. The inset comes from the same helper the horizontal scroller subtracts,
    // so the two cannot disagree about whether the columns fit.
    //
    // It does not have to be exact. The resolved widths are applied as a flex basis that still grows and shrinks, so an
    // inset a few px out shows as the columns sharing a little more or less room rather than as dead space at the end
    // of the row. What it does decide is which of the four states the table is in, and "close" is enough for that.
    // A table showing enough fixed columns to overrun its own width leaves this at zero or less. That is the scrolling
    // case rather than a reason to stop: the columns are still measured, and each one is sized to its content so an
    // empty column stays narrow instead of claiming an equal share of a budget that does not exist.
    const availableWidth = tableWidth - getSearchTableRowInsetWidth(columns.length, pinnedGroupTrailingInset) - fixedColumnsWidth;

    const constraints: DynamicColumnConstraints[] = [];
    const contentWidths: number[] = [];

    // A measurer per column, filled in one pass over the rows rather than one pass per column, so the row array is
    // walked once however many columns the table shows.
    const measurersByColumn = new Map(dynamicColumns.map((column) => [column, createWidestTextMeasurer()]));

    for (const item of data) {
        for (const [column, measurer] of measurersByColumn) {
            for (const content of getColumnContent(column, item, translate)) {
                measurer.add(content.text, content.font);
            }
        }
    }

    for (const [column, measurer] of measurersByColumn) {
        const widestContentWidth = measurer.getWidestWidth();
        const headerLabelWidth = measureHeaderLabelWidth(column, translate, styles.gap1.gap, reportFieldColumnNames, searchType);

        if (widestContentWidth === null || headerLabelWidth === null) {
            return noColumnSizing;
        }

        // A short value in an editable cell sits under the edit button that appears on hover, so it is the one case
        // where the button has to be reserved for. Measured from the text alone, before the cell's own padding, since
        // that padding is what the value is inset by rather than room it has to spare.
        const extraWidth = getSearchColumnExtraWidth(column) + getSearchColumnEditButtonReserve(column, widestContentWidth);

        // A column has to fit its header as well as its cells, so the heading is part of what its content needs rather
        // than a separate floor. That also keeps a column of empty cells identifiable instead of collapsing.
        const contentWidth = Math.max(Math.ceil(widestContentWidth + extraWidth), headerLabelWidth);

        contentWidths.push(contentWidth);

        // A column holding a fixed-size element is held at its content width: it takes no share of the spare room and is
        // never squeezed, so its three constraints are the same number and the resolver settles it there immediately.
        if (HUGGED_SEARCH_COLUMNS.has(column)) {
            constraints.push({contentWidth, minWidth: contentWidth, maxWidth: contentWidth});
            continue;
        }

        constraints.push({
            contentWidth,
            // Squeezed no further than a readable width, or its own content when that is narrower, so a short value
            // isn't inflated to the minimum. Never below the header, which would leave the column unidentifiable.
            minWidth: Math.max(Math.min(contentWidth, MIN_FREE_TEXT_COLUMN_WIDTH + extraWidth), headerLabelWidth),
            // Uncapped while the table still fits, so a long value gets the room when the room is there instead of
            // stopping at a cap and leaving the space unused. Capping is only for the scrolling case below.
            maxWidth: Number.POSITIVE_INFINITY,
        });
    }

    const {widths, shouldScrollHorizontally} = calculateDynamicColumnWidths(constraints, availableWidth);

    const columnSizing: Partial<Record<SearchColumnType, SearchColumnSizing>> = {};

    for (const [index, column] of dynamicColumns.entries()) {
        const constraint = constraints.at(index);
        const contentWidth = contentWidths.at(index) ?? 0;

        if (!constraint) {
            continue;
        }

        const shouldHug = HUGGED_SEARCH_COLUMNS.has(column);

        // Past the point where the columns fit, a column is sized to its content but no wider than the cap: the table
        // scrolls either way, and letting one unusually long value set the width would push every column after it out
        // of view for the sake of a single row. Below the cap nothing is capped at all, which is why this is applied
        // here rather than as the constraint the resolver sees.
        const scrolledWidth = shouldHug ? contentWidth : Math.max(Math.min(contentWidth, SCROLLED_FREE_TEXT_COLUMN_WIDTH + getSearchColumnExtraWidth(column)), constraint.minWidth);

        columnSizing[column] = {
            shouldHug,
            minWidth: constraint.minWidth,
            contentWidth: shouldScrollHorizontally ? scrolledWidth : contentWidth,
            // An empty result means every column fits an equal share, so they are left to divide the row equally, which
            // is state one of the model and exactly what the columns are already styled to do.
            width: shouldScrollHorizontally ? scrolledWidth : widths.at(index),
        };
    }

    if (!isColumnResizingEnabled) {
        return {columnWidths: columnSizing, resizableLayout: undefined};
    }

    const rowChromeWidths = getSearchTableRowChromeWidths(columns.length, pinnedGroupTrailingInset);

    // Fixed and hugged columns are held at one width and passed headless, since the leftover room goes to the last headed column
    // and it should land on a free-text one rather than a date or a badge. Their real headers still render.
    const resizableColumns: ResizableColumn[] = columns.map((column) => {
        if (isSearchTableRowSlot(column)) {
            return getFixedColumn(column, SEARCH_TABLE_ROW_SLOT_WIDTHS[column]);
        }

        const sizing = columnSizing[column];

        if (!sizing || sizing.shouldHug) {
            return getFixedColumn(column, sizing?.contentWidth ?? declaredColumnWidths.get(column) ?? 0);
        }

        return {
            key: column,
            label: column,
            declaredWidth: undefined,
            // Uncapped, unlike the scrolled width, so a fit shows the whole value.
            contentWidth: contentWidths.at(dynamicColumns.indexOf(column)) ?? 0,
            minWidth: sizing.minWidth,
            maxWidth: Number.POSITIVE_INFINITY,
        };
    });

    if (!resizableColumns.some(isColumnResizable)) {
        return {columnWidths: columnSizing, resizableLayout: undefined};
    }

    // Floored to whole px, the leftover fraction going to the last free-text column. Free-text columns get no resolved
    // width when they share the row equally, so the fresh widths split it equally too, as their flex growth does.
    const freeTextWidths = getSearchTableDataColumns(columns).flatMap((column) => {
        const sizing = columnSizing[column];

        return !sizing || sizing.shouldHug || sizing.width === undefined ? [] : [Math.floor(sizing.width)];
    });
    const freshColumnWidths = getFreshColumnWidths(resizableColumns, freeTextWidths, getAvailableColumnsWidth(tableWidth, rowChromeWidths));

    return {
        columnWidths: columnSizing,
        resizableLayout: getPersistedColumnLayout({
            columns: resizableColumns,
            freshColumnWidths,
            storedTableColumnWidths,
            tableWidth,
            rowChromeWidths,
        }),
    };
}

export default useSearchColumnWidths;
export type {SearchColumnSizing, UseSearchColumnWidthsParams};
