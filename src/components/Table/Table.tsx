import {ModalActions} from '@components/Modal/Global/ModalContext';
import useScrollToFocusedInput from '@components/SelectionList/hooks/useScrollToFocusedInput';

import useMobileSelectionMenuModal from '@hooks/useMobileSelectionMenuModal';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalScrollbarWidth from '@hooks/useVerticalScrollbarWidth';

import {turnOffMobileSelectionMode, turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {canUseCssPositionSticky} from '@libs/DeviceCapabilities';
import {canMeasureText} from '@libs/measureTextWidth';
import {hasKey} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {FlashListRef} from '@shopify/flash-list';
import type {ReactElement} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useImperativeHandle, useRef, useState} from 'react';

import type {TableListMetadata} from './buildTableListData';
import type {TableContextValue} from './TableContext';
import type {TableHeaderProps} from './TableHeader';
import type {TableData, TableHandle, TableMethods, TableProps, TableRow} from './types';

import {getDataVisibleIndices, getListIndex, getTableListMetadata, rendersColumnHeader} from './buildTableListData';
import ColumnResizeContext from './columnResize/ColumnResizeContext';
import getMeasureWidthRef from './columnResize/getMeasureWidthRef';
import useColumnResize from './columnResize/useColumnResize';
import useStoredColumnWidths from './columnResize/useStoredColumnWidths';
import useFiltering from './middlewares/filtering';
import useHighlighting from './middlewares/highlight';
import useSearching from './middlewares/searching';
import useSelection from './middlewares/selection';
import useSorting from './middlewares/sorting';
import {shouldUseTableSemantics} from './tableAccessibility';
import {doesBodyRenderWhenEmpty} from './TableBody';
import TableBulkActionBar from './TableBulkActionBar';
import TableContext, {TableActionsContext} from './TableContext';
import TableEmptyState from './TableEmptyStates/TableEmptyState';
import TableNoResultsState from './TableEmptyStates/TableNoResultsState';
import TableListHeader from './TableListHeader';
import TableSelectionModeSync from './TableSelectionModeSync';
import TableSemanticContainer from './TableSemanticContainer';
import useDynamicColumnWidths from './useDynamicColumnWidths';

type TableHeaderComponent = React.JSXElementConstructor<TableHeaderProps> & {
    type?: string;
};

type ExtractedTableChildren = {
    listHeaderElement?: React.ReactNode;
    tableHeaderElement?: ReactElement<TableHeaderProps>;
    emptyStateElement?: ReactElement;
    noResultsStateElement?: ReactElement;
};

function isTableHeaderElement(child: React.ReactNode): child is ReactElement<TableHeaderProps> {
    return React.isValidElement<TableHeaderProps>(child) && typeof child.type !== 'string' && (child.type as TableHeaderComponent).type === 'header';
}

function isTableListHeaderElement(child: React.ReactNode): child is ReactElement<{children?: React.ReactNode}> {
    return React.isValidElement(child) && child.type === TableListHeader;
}

/**
 * Builds the Proxy exposed through the Table's ref, forwarding to `tableMethods` first and
 * falling back to FlashList's own methods (e.g. `scrollToIndex`).
 *
 * This is a standalone top-level function (rather than being inlined in the `useImperativeHandle`
 * callback) because OXC's React Compiler currently fails to compile a component when a generic type
 * cast referencing the component's own type parameters (e.g. `as TableHandle<DataType, ColumnKey, FilterKey>`)
 * appears inside a nested closure. That bailout is silent (no build warning) and disables automatic
 * memoization for the entire file, which is what previously caused an infinite FlashList re-render.
 */
function createTableHandle<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string>(
    tableMethods: TableMethods<ColumnKey, FilterKey>,
    listRef: React.RefObject<FlashListRef<DataType> | null>,
    getProcessedData: () => Array<TableRow<DataType>>,
    tableListMetadata: TableListMetadata,
): TableHandle<DataType, ColumnKey, FilterKey> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the Proxy also forwards FlashList's members, which the type of its tableMethods target cannot express
    return new Proxy(tableMethods, {
        get: (target, property) => {
            if (hasKey(target, property)) {
                return target[property];
            }

            if (property === 'getProcessedData') {
                return getProcessedData;
            }

            if (property === 'scrollToIndex') {
                const scrollToIndex = listRef.current?.scrollToIndex;
                if (tableListMetadata.listDataRowOffset === 0 || !scrollToIndex) {
                    return scrollToIndex;
                }

                return (params: Parameters<FlashListRef<DataType>['scrollToIndex']>[0]) =>
                    scrollToIndex({
                        ...params,
                        index: getListIndex(params.index, tableListMetadata),
                    });
            }

            if (property === 'getLayout') {
                const getLayout = listRef.current?.getLayout;
                if (tableListMetadata.listDataRowOffset === 0 || !getLayout) {
                    return getLayout;
                }

                return (index: number) => getLayout(getListIndex(index, tableListMetadata));
            }

            if (property === 'computeVisibleIndices') {
                const computeVisibleIndices = listRef.current?.computeVisibleIndices;
                if (tableListMetadata.listDataRowOffset === 0 || !computeVisibleIndices) {
                    return computeVisibleIndices;
                }

                return () => getDataVisibleIndices(computeVisibleIndices(), tableListMetadata);
            }

            if (property === 'getFirstVisibleIndex') {
                const computeVisibleIndices = listRef.current?.computeVisibleIndices;
                const getFirstVisibleIndex = listRef.current?.getFirstVisibleIndex;
                if (tableListMetadata.listDataRowOffset === 0 || !computeVisibleIndices) {
                    return getFirstVisibleIndex;
                }

                return () => {
                    const {startIndex} = getDataVisibleIndices(computeVisibleIndices(), tableListMetadata);
                    return startIndex;
                };
            }

            // FlashListRef uses ScrollView as a type, which the Strict API does not provide, so this lookup is untyped.
            const list = listRef.current;
            const listValue: unknown = list ? Reflect.get(list, property) : undefined;
            return listValue;
        },
    }) as TableHandle<DataType, ColumnKey, FilterKey>;
}

type TableContentProps<DataType extends TableData, ColumnKey extends string, FilterKey extends string> = TableProps<DataType, ColumnKey, FilterKey> & {
    /** Layout the last drag saved for this `columnResizingID`. */
    storedTableColumnWidths?: StoredTableColumnWidths;
};

function useTableListMetadata<DataType extends TableData>({
    listHeaderElement,
    listHeaderComponent,
    hasColumnHeaderElement,
    hasRows,
    isColumnHeaderHiddenInNarrowLayout,
    canStickColumnHeaderInScroller,
}: Parameters<typeof getTableListMetadata<DataType>>[0]): TableListMetadata {
    // TableContent passes its rest props into the context value, which stops React Compiler from caching this there.
    // This hook calls no other hooks, so it opts into compilation explicitly.
    'use memo';

    return getTableListMetadata({listHeaderElement, listHeaderComponent, hasColumnHeaderElement, hasRows, isColumnHeaderHiddenInNarrowLayout, canStickColumnHeaderInScroller});
}

function TableContent<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string>({
    ref,
    title,
    columns,
    filters,
    data = [],
    selectedKeys = [],
    compareItems,
    isItemInFilter,
    isItemInSearch,
    initialSortColumn,
    initialSortOrder,
    children,
    selectionEnabled,
    shouldEnableSelectionInNarrowPaneModal,
    shouldUseDynamicColumns = false,
    shouldAlwaysEnableSelection,
    shouldPreserveSelectionOnSearchAndFilter,
    shouldFooterRenderAsLastRow,
    columnResizingID,
    storedTableColumnWidths,
    onRowSelectionChange,
    onSearchStringChange,
    onSortingChange,
    ...listProps
}: TableContentProps<DataType, ColumnKey, FilterKey>) {
    const {showMobileSelectionMenuModal} = useMobileSelectionMenuModal();
    const isGlobalMobileSelectionEnabled = useMobileSelectionMode();

    // A table whose only purpose is picking rows is always in selection mode, so it shows its checkboxes from the
    // start rather than hiding them behind a long press. It also leaves the app wide selection mode alone, which
    // other screens write to and would otherwise clear the selection midway through.
    const isMobileSelectionEnabled = !!shouldAlwaysEnableSelection || isGlobalMobileSelectionEnabled;

    const setMobileSelectionModeEnabled = (isEnabled: boolean) => {
        if (shouldAlwaysEnableSelection) {
            return;
        }

        if (isEnabled) {
            turnOnMobileSelectionMode();
            return;
        }

        turnOffMobileSelectionMode();
    };
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();

    if (!columns || columns.length === 0) {
        throw new Error('Table columns must be provided');
    }

    const shouldUseNarrowTableLayout = shouldUseNarrowLayout || isMediumScreenWidth;
    const originalSelectableCount = data.filter((item) => !item.disabled && !item.isSelectionDisabled).length;

    const {middleware: filterMiddleware, currentFilters, hasActiveFilters, methods: filterMethods} = useFiltering<DataType, FilterKey>({filters, isItemInFilter});
    const filteredData = filterMiddleware(data);

    const columnKeys = columns.map((column) => column.key);

    const {
        activeSorting,
        isSortingChanged,
        methods: sortMethods,
        middleware: sortMiddleware,
    } = useSorting<DataType, ColumnKey>({
        compareItems,
        initialSortColumn,
        initialSortOrder,
        onSortingChange,
        columnKeys,
    });
    // Sorting goes before searching so that the sort cache holds while the user types, leaving search to narrow an already sorted list.
    const sortedData = sortMiddleware(filteredData);

    const {middleware: searchMiddleware, activeSearchString, methods: searchMethods, hasActiveSearchString} = useSearching<DataType>({isItemInSearch});
    const searchedData = searchMiddleware(sortedData);

    const {
        methods: selectionMethods,
        middleware: selectionMiddleware,
        selectableCount,
    } = useSelection<DataType>({
        data: searchedData,
        currentFilters,
        activeSearchString,
        selectedKeys,
        onRowSelectionChange,
        isSelectionModeEnabled: isMobileSelectionEnabled,
        setSelectionModeEnabled: setMobileSelectionModeEnabled,
        shouldPreserveSelectionOnSearchAndFilter,
        shouldAlwaysEnableSelection,
    });
    const selectionData = selectionMiddleware(searchedData);

    const {methods: highlightingMethods, middleware: highlightMiddleware} = useHighlighting<DataType>();
    const processedData = highlightMiddleware(selectionData);

    const listRef = useRef<FlashListRef<DataType>>(null);
    // Keeps the table search input visible above the keyboard when it is focused inside the
    // scrolling list (native only; the web variant of the hook is a no-op).
    const {containerRef: listContainerRef, trackScrollOffset, scrollInputIntoView} = useScrollToFocusedInput(listRef);

    const [tableWidth, setTableWidth] = useState(0);

    const handleTableLayout = (event: LayoutChangeEvent) => {
        setTableWidth(event.nativeEvent.layout.width);
    };

    // The table is measured around the list rather than inside it, so a classic scrollbar's width is counted as room
    // the rows have when they don't. Taking it off here sizes the columns against the width they are really given.
    const {scrollbarWidth, measureScrollbarRef} = useVerticalScrollbarWidth();
    const contentWidth = Math.max(tableWidth - scrollbarWidth, 0);

    // Narrow and medium layouts render as cards with no columns to size, and native can't measure text, so both keep the
    // static tracks and never measure the table.
    const isDynamicSizingEnabled = shouldUseDynamicColumns && !shouldUseNarrowTableLayout && canMeasureText();

    // The saved layout is applied by the dynamic sizing resolver, so resizing requires it.
    const isColumnResizingEnabled = isDynamicSizingEnabled && !!columnResizingID;

    // Columns are sized from the full data set rather than the processed one, so the widths stay put while the user
    // searches or filters instead of reflowing on every keystroke.
    const {
        gridTemplateColumns: dynamicGridTemplateColumns,
        scrollWidth: dynamicScrollWidth,
        rowWidth: dynamicRowWidth,
        resizableColumnKeys,
        getResizedColumnWidths,
        resolvedColumnWidths,
        dragMinWidths,
        getStoredTableColumnWidths,
        getTargetColumnWidth,
    } = useDynamicColumnWidths<DataType, ColumnKey>({
        columns,
        data,
        tableWidth: contentWidth,
        isEnabled: isDynamicSizingEnabled,
        // In the wide layout the checkbox column is rendered whenever selection is enabled.
        hasSelectionColumn: !!selectionEnabled,
        isColumnResizingEnabled,
        storedTableColumnWidths,
    });

    const columnResize = useColumnResize({
        columnResizingID: isColumnResizingEnabled ? columnResizingID : undefined,
        resizableColumnKeys,
        getResizedColumnWidths,
        resolvedColumnWidths,
        dragMinWidths,
        getStoredTableColumnWidths,
        getTargetColumnWidth,
        columnGap: styles.gap3.gap,
        hasStoredColumnWidths: !!storedTableColumnWidths,
    });

    const tableMethods: TableMethods<ColumnKey, FilterKey> = {
        ...filterMethods,
        ...sortMethods,
        ...searchMethods,
        ...selectionMethods,
        ...highlightingMethods,
    };

    const originalDataLength = data?.length ?? 0;
    const isEmptyResult = processedData.length === 0 && originalDataLength > 0;

    // Extract marker and state elements before deciding which children stay inline so ListHeader/Header declaration order does not matter.
    const childrenArray = React.Children.map(children, (child) => child) ?? [];
    const {listHeaderElement, tableHeaderElement, emptyStateElement, noResultsStateElement} = childrenArray.reduce<ExtractedTableChildren>((extractedChildren, child) => {
        const isListHeader = isTableListHeaderElement(child);
        const isHeader = isTableHeaderElement(child);
        const isEmptyState = React.isValidElement(child) && child.type === TableEmptyState;
        const isNoResultsState = React.isValidElement(child) && child.type === TableNoResultsState;

        return {
            listHeaderElement: extractedChildren.listHeaderElement ?? (isListHeader ? child.props.children : undefined),
            tableHeaderElement: extractedChildren.tableHeaderElement ?? (isHeader ? child : undefined),
            emptyStateElement: extractedChildren.emptyStateElement ?? (isEmptyState ? child : undefined),
            noResultsStateElement: extractedChildren.noResultsStateElement ?? (isNoResultsState ? child : undefined),
        };
    }, {});
    const hasPageHeader = !!listHeaderElement || !!listProps.ListHeaderComponent;
    const renderedChildren = childrenArray.filter((child) => {
        if (isTableListHeaderElement(child)) {
            return false;
        }

        if (!hasPageHeader) {
            return true;
        }

        return !isTableHeaderElement(child) && !(React.isValidElement(child) && (child.type === TableEmptyState || child.type === TableNoResultsState));
    });
    const hasColumnHeaderElement = !!tableHeaderElement;
    const hasRows = processedData.length > 0;
    const isColumnHeaderHiddenInNarrowLayout = shouldUseNarrowTableLayout && !title;
    const canStickColumnHeaderInScroller = canUseCssPositionSticky();

    // The bar is only ever a wide layout affordance, since the narrow one selects rows through its own header. Whether
    // it is on screen is decided here rather than in the bar, because the list has to reserve the space it floats over
    // and the two must not disagree about when that is.
    const hasBulkActionBarChild = childrenArray.some((child) => React.isValidElement(child) && child.type === TableBulkActionBar);
    const isBulkActionBarVisible = hasBulkActionBarChild && !shouldUseNarrowLayout && selectedKeys.length > 0;

    const tableListMetadata = useTableListMetadata({
        listHeaderElement,
        listHeaderComponent: listProps.ListHeaderComponent,
        hasColumnHeaderElement,
        hasRows,
        isColumnHeaderHiddenInNarrowLayout,
        canStickColumnHeaderInScroller,
    });
    /**
     * Exposes table control methods through the ref.
     * Uses a Proxy to also forward FlashList methods (like scrollToIndex).
     */
    useImperativeHandle(ref, () => createTableHandle(tableMethods, listRef, () => processedData, tableListMetadata));

    // The default (unfiltered) view can still resolve to zero visible rows when `isItemInFilter` hides items by
    // default — e.g. the Workspaces list shows only active workspaces until the user opts into the archived filter.
    // In that case the data exists but nothing is shown, so we surface the empty state instead of a blank body.
    const isDefaultViewEmpty = processedData.length === 0 && originalDataLength > 0 && !hasActiveSearchString && !hasActiveFilters;

    const showSelectionMenu = (rowKey: string) => {
        showMobileSelectionMenuModal({
            sentryLabel: CONST.SENTRY_LABEL.TABLE.SELECTION_MODE_MENU_ITEM,
            testID: CONST.SELECTION_LIST_WITH_MODAL_TEST_ID,
            shouldSkipFocusRestoreOnSelect: true,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            setMobileSelectionModeEnabled(true);
            selectionMethods.handleSingleRowSelection(rowKey);
        });
    };

    // eslint-disable-next-line react/jsx-no-constructed-context-values
    const contextValue: TableContextValue<DataType, ColumnKey, FilterKey> = {
        title,
        listHeaderElement,
        tableHeaderElement,
        emptyStateElement,
        noResultsStateElement,
        listRef,
        measureScrollbarRef,
        listContainerRef,
        trackScrollOffset,
        scrollInputIntoView,
        listProps,
        processedData,
        originalDataLength,
        columns,
        dynamicGridTemplateColumns,
        scrollWidth: dynamicScrollWidth,
        rowWidth: dynamicRowWidth,
        tableWidth: contentWidth,
        filterConfig: filters,
        activeFilters: currentFilters,
        activeSorting,
        initialSortColumn,
        initialSortOrder: initialSortOrder ?? CONST.SEARCH.SORT_ORDER.ASC,
        isSortingChanged,
        activeSearchString,
        tableMethods,
        hasActiveFilters,
        hasSearchString: hasActiveSearchString,
        tableListMetadata,
        isEmptyResult,
        isDefaultViewEmpty,
        selectedKeys,
        isBulkActionBarVisible,
        shouldUseNarrowTableLayout,
        shouldFooterRenderAsLastRow,
        selectionEnabled,
        shouldEnableSelectionInNarrowPaneModal,
        isMobileSelectionEnabled,
        onSearchStringChange,
    };

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);

    // The selection checkbox renders as an extra leading column when selection is enabled (always visible in the wide
    // web layout where semantics apply), so it has to be counted alongside the configured data columns.
    const semanticColumnCount = columns.length + (selectionEnabled ? 1 : 0);

    // In the normal inline semantic layout, an empty body with a list slot still needs its enclosing table wrapper.
    // Page-header tables use TableBody's persistent full-layout wrapper as their semantic table ancestor.
    const rendersBodyWhenEmpty = doesBodyRenderWhenEmpty(listProps, listHeaderElement);

    return (
        <TableContext.Provider value={contextValue as unknown as TableContextValue<TableData, string, string>}>
            <TableSelectionModeSync
                shouldEnableSelectionInNarrowPaneModal={shouldEnableSelectionInNarrowPaneModal}
                isSelectionModeEnabled={isMobileSelectionEnabled}
                setSelectionModeEnabled={setMobileSelectionModeEnabled}
                selectedCount={selectedKeys.length}
                selectableCount={selectableCount}
                originalSelectableCount={originalSelectableCount}
            />
            <TableActionsContext.Provider value={{showSelectionMenu}}>
                <ColumnResizeContext.Provider value={columnResize}>
                    <TableSemanticContainer
                        isEnabled={isTableSemanticsEnabled && !tableListMetadata.hasPageHeader}
                        title={title}
                        rowCount={processedData.length}
                        columnCount={semanticColumnCount}
                        rendersBodyWhenEmpty={rendersBodyWhenEmpty}
                        shouldUseDynamicColumns={shouldUseDynamicColumns}
                        hasHeaderRow={rendersColumnHeader(tableListMetadata)}
                        // Only tables without a page header scroll here. With one, an ancestor scroller would drag the
                        // in-list filter bar sideways, so their list scrolls horizontally itself (see `TableBody`).
                        scrollWidth={hasPageHeader ? undefined : dynamicScrollWidth}
                        onLayout={isDynamicSizingEnabled ? handleTableLayout : undefined}
                        // Stored widths differ from the static tracks, so a resizable table can't paint before it's measured.
                        measureWidthRef={isColumnResizingEnabled ? getMeasureWidthRef(setTableWidth) : undefined}
                        onScopeElement={columnResize?.setScopeElement}
                    >
                        {renderedChildren}
                    </TableSemanticContainer>
                </ColumnResizeContext.Provider>
            </TableActionsContext.Provider>
        </TableContext.Provider>
    );
}

function TableWithStoredColumnWidths<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string>(
    props: TableProps<DataType, ColumnKey, FilterKey> & {columnResizingID: string},
) {
    const storedTableColumnWidths = useStoredColumnWidths(props.columnResizingID);

    return (
        <TableContent
            {...props}
            storedTableColumnWidths={storedTableColumnWidths}
        />
    );
}

/**
 * A composable table component that provides filtering, search, and sorting functionality.
 *
 * This component uses a compositional pattern where the parent `<Table>` component manages
 * all state (filtering, searching, sorting) and provides it via context. Child components
 * consume this context to render different parts of the table UI.
 *
 * ## Compositional Pattern
 *
 * The Table follows a compound component pattern similar to `<Menu>`, `<Form>`, or `<Tabs>`.
 * You compose your table UI by nesting the sub-components you need:
 *
 * - `<Table>` - The parent component that manages state and provides context
 * - `<Table.Header>` - Renders sortable column headers
 * - `<Table.Body>` - Renders the data rows using FlashList
 * - `<Table.FilterBar>` - Renders a search input that filters data
 *
 * ## Middleware Architecture
 *
 * Data processing is handled through a pipeline of middleware functions:
 * 1. **Filtering** - Applies dropdown filter selections
 * 2. **Sorting** - Sorts data by the active column
 * 3. **Searching** - Applies search string filtering
 * 4. **Selection** - Applies row selection state & provides helpers for selection
 *
 * Each middleware transforms the data array and passes it to the next.
 *
 * ## Generic Type Parameters
 *
 * - `DataType` - The type of items in your data array
 * - `ColumnKey` - String literal union of valid column keys (e.g., `'name' | 'date'`)
 * - `FilterKey` - String literal union of valid filter keys
 *
 * @example Basic Usage
 * ```tsx
 * type Item = { id: string; name: string; category: string };
 * type ColumnKey = 'name' | 'category';
 *
 * const columns: Array<TableColumn<ColumnKey>> = [
 *   { key: 'name', label: 'Name' },
 *   { key: 'category', label: 'Category' },
 * ];
 *
 * <Table<Item, ColumnKey>
 *   data={items}
 *   columns={columns}
 *   renderItem={({ item }) => <ItemRow item={item} />}
 *   keyExtractor={(item) => item.id}
 * >
 *   <Table.Header />
 *   <Table.Body />
 * </Table>
 * ```
 *
 * @example With Search and Sorting
 * ```tsx
 * <Table<Item, ColumnKey>
 *   data={items}
 *   columns={columns}
 *   renderItem={renderItem}
 *   keyExtractor={keyExtractor}
 *   isItemInSearch={(item, searchString) =>
 *     item.name.toLowerCase().includes(searchString.toLowerCase())
 *   }
 *   compareItems={(a, b, { columnKey, order }) => {
 *     const multiplier = order === 'asc' ? 1 : -1;
 *     return a[columnKey].localeCompare(b[columnKey]) * multiplier;
 *   }}
 * >
 *   <Table.FilterBar />
 *   <Table.Header />
 *   <Table.Body />
 * </Table>
 * ```
 *
 * @example With Filters
 * ```tsx
 * const filterConfig: FilterConfig = {
 *   status: {
 *     filterType: 'singleSelect',
 *     options: [
 *       { label: 'All', value: 'all' },
 *       { label: 'Active', value: 'active' },
 *       { label: 'Inactive', value: 'inactive' },
 *     ],
 *     default: 'all',
 *   },
 * };
 *
 * <Table<Item, ColumnKey>
 *   data={items}
 *   columns={columns}
 *   renderItem={renderItem}
 *   keyExtractor={keyExtractor}
 *   filters={filterConfig}
 *   isItemInFilter={(item, filterValues) => {
 *     if (filterValues.includes('all')) return true;
 *     return filterValues.includes(item.status);
 *   }}
 * >
 *   <Table.Header />
 *   <Table.Body />
 * </Table>
 * ```
 *
 * @example Programmatic Control via Ref
 * ```tsx
 * const tableRef = useRef<TableHandle<Item, ColumnKey>>(null);
 *
 * // Programmatically update sorting
 * tableRef.current?.updateSorting({ columnKey: 'name', order: 'desc' });
 *
 * // Get current state
 * const sorting = tableRef.current?.getActiveSorting();
 *
 * <Table ref={tableRef} {...props}>
 *   <Table.Body />
 * </Table>
 * ```
 */
function Table<DataType extends TableData, ColumnKey extends string = string, FilterKey extends string = string>(props: TableProps<DataType, ColumnKey, FilterKey>) {
    // Only tables that opted into resizing subscribe to stored widths
    if (!props.columnResizingID) {
        return <TableContent {...props} />;
    }

    return (
        <TableWithStoredColumnWidths
            {...props}
            columnResizingID={props.columnResizingID}
        />
    );
}

export default Table;
