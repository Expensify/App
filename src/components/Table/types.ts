import type {SearchColumnAlignment} from '@styles/utils';

import type {FlashListProps, FlashListRef} from '@shopify/flash-list';
import type {PropsWithChildren} from 'react';
import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import type {FilterConfig, FilteringMethods, IsItemInFilterCallback} from './middlewares/filtering';
import type {HighlightingMethods} from './middlewares/highlight';
import type {IsItemInSearchCallback, SearchingMethods} from './middlewares/searching';
import type {SelectionMethods} from './middlewares/selection';
import type {ActiveSorting, CompareItemsCallback, SortingMethods, SortOrder} from './middlewares/sorting';

/**
 * Defines the required minimum shape for each row of data in the table
 */
type TableData = {
    /** A unique identifier for the row */
    keyForList: string;

    /** Whether or not the row is disabled. Prevents clicking the row & renders it with disabled styles. */
    disabled?: boolean;

    /** Optionally disable a specific row from selection, when selection is enabled */
    isSelectionDisabled?: boolean;
};

/**
 * Styling options for a table column.
 */
type TableColumnStyling = {
    /** Optional flex value to control the column's width relative to other columns. */
    flex?: number;

    /** Where the heading's label sits. The column menu's caret takes the side away from it. Defaults to the start. */
    alignment?: SearchColumnAlignment;

    /** Optional custom styles for the column container. */
    containerStyles?: StyleProp<ViewStyle>;

    /** Optional custom styles for the column header label. */
    labelStyles?: StyleProp<TextStyle>;
};

/**
 * A run of text inside a cell, described well enough to measure how wide it renders.
 */
type MeasurableCellContent = {
    /** The text rendered in the cell. */
    text: string;

    /** Font size the text renders at. Defaults to the app's normal text size. */
    fontSize?: number;

    /** Font weight the text renders at. Defaults to the normal weight. */
    fontWeight?: string;

    /** Width of non-text content rendered right after the text on this row only, e.g. a badge. */
    trailingWidth?: number;
};

/**
 * Describes how to size a column from its content, used when the table opts into dynamic column widths via
 * `shouldUseDynamicColumns`. Columns that omit this are sized from their header label alone.
 */
type TableColumnDynamicSizing<DataType extends TableData = TableData> = {
    /**
     * The text runs rendered in this column's cell for a row. The widest measurement across every row drives the
     * column's content width, so return every run that can be the widest one (e.g. both lines of a two-line cell).
     */
    getContentToMeasure: (item: DataType) => MeasurableCellContent[];

    /** Width of the cell's non-text content, e.g. an avatar plus its gap. */
    extraWidth?: number;

    /** Whether this column's values come from a fixed set (a role, a status), so it always fits them in full and never truncates. */
    shouldFitContent?: boolean;

    /**
     * Narrowest width this column may be squeezed or dragged to, capped at its content width. Raises the usual readable
     * floor, never lowers it. Omitted to use that floor alone.
     */
    minWidth?: number;

    /**
     * Narrowest width a drag may give this column. Set when the cell keeps content that does not truncate, so the
     * usual drag bound would paint it over the next column. Omitted to use the usual drag bound.
     */
    dragMinWidth?: number;

    /**
     * Largest width this column may claim. Uncapped by default, so content that doesn't fit scrolls the table rather
     * than truncating. Set this on a column that should truncate instead of widening the table any further.
     */
    maxWidth?: number;
};

/**
 * Defines the configuration for a single table column.
 *
 * @template ColumnKey - A string literal type representing the valid column keys.
 * @template DataType - The type of items in the table's data array.
 */
type TableColumn<ColumnKey extends string = string, DataType extends TableData = TableData> = {
    /** Unique identifier for the column, used for sorting and data binding. */
    key: ColumnKey;

    /** Display label shown in the table header. */
    label: string;

    /** Whether the column is sortable or not */
    sortable: boolean;

    /** Optional fixed width for the column */
    width?: number | string;

    /** Optional styling configuration for the column. */
    styling?: TableColumnStyling;

    /** Optional configuration for sizing this column from its content. Only read when the table sets `shouldUseDynamicColumns`. */
    dynamicSizing?: TableColumnDynamicSizing<DataType>;
};

type TableRow<DataType extends TableData> = DataType & {
    /** Whether or not the row is selected or not */
    selected?: boolean;

    /** Whether or not the row should animate in highlighted */
    shouldAnimateInHighlight?: boolean;
};

/**
 * Props passed to table row render callbacks.
 */
type TableRenderRowProps<TItem extends TableData> = {
    item: TItem;
    rowIndex: number;
    shouldUseNarrowTableLayout: boolean;
};

/**
 * Methods exposed by the Table component for programmatic control.
 * Combines sorting, filtering, and searching capabilities.
 *
 * @template ColumnKey - A string literal type representing the valid column keys.
 * @template FilterKey - A string literal type representing the valid filter keys.
 */
type TableMethods<ColumnKey extends string = string, FilterKey extends string = string> = SortingMethods<ColumnKey> &
    FilteringMethods<FilterKey> &
    SearchingMethods &
    SelectionMethods &
    HighlightingMethods;

/** The FlashList methods that the Table forwards through its ref. */
type TableListMethodName = 'scrollToIndex' | 'scrollToItem' | 'scrollToOffset' | 'getLayout' | 'computeVisibleIndices' | 'getFirstVisibleIndex';

/**
 * FlashList methods forwarded through the Table's ref. Each one returns `undefined` while the list is not mounted,
 * because the table shows its empty state instead of the list.
 *
 * @template DataType - The type of items in the table's data array.
 */
type TableListMethods<DataType extends TableData> = {
    [Method in TableListMethodName]: (...args: Parameters<FlashListRef<DataType>[Method]>) => ReturnType<FlashListRef<DataType>[Method]> | undefined;
};

/**
 * The ref handle type for the Table component.
 * Provides access to the FlashList methods callers use and custom table control methods.
 *
 * @template DataType - The type of items in the table's data array.
 * @template ColumnKey - A string literal type representing the valid column keys.
 * @template FilterKey - A string literal type representing the valid filter keys.
 */
type TableHandle<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string> = TableListMethods<DataType> &
    TableMethods<ColumnKey, FilterKey> & {
        /** Method to get all of the processed data after filtering, searching, and sorting have been applied. */
        getProcessedData: () => Array<TableRow<DataType>>;
    };

/**
 * FlashList props with the 'data' prop omitted, as the Table manages data internally.
 *
 * @template DataType - The type of items in the table's data array.
 */
type SharedListProps<DataType extends TableData> = Omit<FlashListProps<DataType>, 'data'>;

/**
 * Props for the Table component.
 *
 * The Table uses a compositional pattern where the parent `<Table>` component manages
 * state and provides context, while child components (`<Table.Header>`, `<Table.Body>`,
 * `<Table.FilterBar>`) consume that context to render UI.
 *
 * @template DataType - The type of items in the table's data array.
 * @template ColumnKey - A string literal type representing the valid column keys.
 * @template FilterKey - A string literal type representing the valid filter keys.
 *
 * @example
 * ```tsx
 * <Table
 *   data={items}
 *   columns={columns}
 *   renderItem={renderItem}
 *   keyExtractor={keyExtractor}
 *   compareItems={compareItems}
 *   isItemInSearch={isItemInSearch}
 * >
 *   <Table.FilterBar />
 *   <Table.Header />
 *   <Table.Body />
 * </Table>
 * ```
 */
type TableProps<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string> = SharedListProps<DataType> &
    PropsWithChildren<{
        /** The title for the table when shown on smaller screens */
        title?: string;

        /** Array of data items to display in the table. */
        data: DataType[] | undefined;

        /** Whether multi selection is enabled */
        selectionEnabled?: boolean;

        /**
         * Whether the selection UX (checkboxes / long-press selection mode) should be driven by the real screen size
         * (isSmallScreenWidth) instead of shouldUseNarrowLayout. Set this for tables rendered inside a narrow pane modal
         * (RHP), where shouldUseNarrowLayout is always true and would otherwise suppress selection entirely. Defaults to
         * false so central-pane tables keep their existing behavior.
         */
        shouldEnableSelectionInNarrowPaneModal?: boolean;

        /**
         * Whether selection is always on, so checkboxes show from the start instead of being hidden behind a long
         * press on small screens. Set this for a table whose only purpose is picking rows. Such a table also leaves
         * the app wide selection mode untouched, so no other screen can clear its selection.
         */
        shouldAlwaysEnableSelection?: boolean;

        /** Whether the selection survives a change to the search string or the filters, e.g. when rows are confirmed in one batch. */
        shouldPreserveSelectionOnSearchAndFilter?: boolean;

        /** Whether `ListFooterComponent` renders as a continuation of the rows, so it owns the rounded bottom corners instead of the last row. */
        shouldFooterRenderAsLastRow?: boolean;

        /** Column configuration defining what columns to display and how. */
        columns: Array<TableColumn<ColumnKey, DataType>>;

        /**
         * Whether columns should be sized from their content instead of being split equally. Columns describe what to
         * measure through `TableColumn.dynamicSizing`. Web-only and wide-layout-only: narrow layouts render as cards, and
         * native can't measure text synchronously, so both keep the equal-width layout.
         */
        shouldUseDynamicColumns?: boolean;

        /**
         * Enables column resizing and keys the stored widths. Requires `shouldUseDynamicColumns` and works on web in the wide layout only.
         * Name it after the column set, not the screen, so tables with the same columns share widths.
         */
        columnResizingID?: string;

        /** Optional filter configuration for dropdown filters. */
        filters?: FilterConfig<FilterKey>;

        /** Optional initial filter values to apply on mount. */
        initialFilters?: FilterKey[];

        /** Optional initial column to sort by on mount. */
        initialSortColumn?: ColumnKey;

        /** Optional initial sort order to apply to `initialSortColumn` on mount. Defaults to ascending. */
        initialSortOrder?: SortOrder;

        /** Whether the user customized the table's columns. */
        hasCustomizedColumns?: boolean;

        /** Called when the user presses Edit columns in the Display popup. The popup offers Edit columns only when this is set. */
        onEditColumns?: () => void;

        /** Called when the user resets the customized columns from the Display popup. */
        onResetColumns?: () => void;

        /** Optional initial search string to apply on mount. */
        initialSearchString?: string;

        /** The list of selected keys for the table, if selection is enabled */
        selectedKeys?: string[];

        /**
         * Comparison function for sorting items.
         * Receives two items and the current sorting configuration, returns a number
         * indicating sort order (negative = a before b, positive = b before a, 0 = equal).
         */
        compareItems?: CompareItemsCallback<DataType, ColumnKey>;

        /**
         * Predicate function to determine if an item matches the active filters.
         * Receives an item and an array of active filter values.
         */
        isItemInFilter?: IsItemInFilterCallback<DataType>;

        /**
         * Predicate function to determine if an item matches the search string.
         * Receives an item and the current search string.
         */
        isItemInSearch?: IsItemInSearchCallback<DataType>;

        /** Ref to access table methods programmatically. */
        ref?: React.Ref<TableHandle<DataType, ColumnKey, FilterKey>>;

        onRowSelectionChange?: (selectedRowKeys: string[]) => void;

        /** Optional callback fired when the active search string changes. */
        onSearchStringChange?: (searchString: string) => void;

        /** Optional callback fired when the active sorting configuration changes. */
        onSortingChange?: (sorting: ActiveSorting<ColumnKey>) => void;
    }>;

export type {
    TableData,
    TableRow,
    TableColumn,
    TableRenderRowProps,
    TableMethods,
    TableHandle,
    TableProps,
    SharedListProps,
    ActiveSorting,
    CompareItemsCallback,
    IsItemInFilterCallback,
    IsItemInSearchCallback,
    FilterConfig,
};
