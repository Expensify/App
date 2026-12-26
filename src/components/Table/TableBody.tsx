import HorizontalSafeAreaContext from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import useHorizontalSafeAreaBleed from '@components/HorizontalSafeArea/useHorizontalSafeAreaBleed';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useDebouncedAccessibilityAnnouncement from '@hooks/useDebouncedAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useScrollEnabled from '@hooks/useScrollEnabled';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {ListRenderItemInfo, ViewToken} from '@shopify/flash-list';
import type {StyleProp, ViewProps, ViewStyle} from 'react-native';

import {FlashList} from '@shopify/flash-list';
import React, {useEffect, useId, useState} from 'react';
import {StyleSheet, View} from 'react-native';

import type {TableData} from '.';
import type {TableListMetadata} from './buildTableListData';

import {
    buildTableListData,
    getAdjustedStickyHeaderIndices,
    getDataIndex,
    getListIndex,
    getSyntheticRowKind,
    rendersColumnHeader,
    rendersColumnHeaderAsStickyRow,
    rendersColumnHeaderInListHeader,
} from './buildTableListData';
import {TABLE_COLUMN_SCROLLER_DATA_SET} from './columnResize/columnWidthExpressions';
import dismissKeyboardOnDrag from './dismissKeyboardOnDrag';
import {
    getPageHeaderOwnerAccessibilityProps,
    getRowGroupAccessibilityProps,
    getTableContainerAccessibilityProps,
    getVirtualizedRowSemanticID,
    shouldUseTableSemantics,
} from './tableAccessibility';
import {TableRowSemanticIDContext, useTableContext} from './TableContext';
import useSelectionAnnouncement from './useSelectionAnnouncement';
import useTableKeyboardNavigation from './useTableKeyboardNavigation';

/**
 * Props for the TableBody component.
 */
type TableBodyProps = ViewProps & {
    /** Optional custom styles for the FlashList content container. */
    contentContainerStyle?: StyleProp<ViewStyle>;
};

type TableBodyListProps = TableBodyProps & {
    /** Message shown when the filtered table is empty. */
    emptyMessage: string;
};

type ColumnScrollOverrideProps = Record<string, unknown> & {
    dataSet?: Record<string, unknown>;
    style?: StyleProp<ViewStyle>;
};

/**
 * Hands the horizontal axis to the list's scroller and marks it for the page-header hover rule in `web/index.html`,
 * keeping whatever `overrideProps` the consumer passed.
 */
function getColumnScrollOverrideProps(overflowXAutoStyle: ViewStyle, overrideProps: ColumnScrollOverrideProps = {}) {
    return {
        ...overrideProps,
        dataSet: {...overrideProps.dataSet, ...TABLE_COLUMN_SCROLLER_DATA_SET},
        style: [overrideProps.style, overflowXAutoStyle],
    };
}

/**
 * Pins the page header to the scroller's left edge so it stays put while the columns move under it. Held at the
 * measured table width: a box spanning the scroll range has nothing to pin within, and a percentage resolves to it.
 */
const columnScrollPageHeaderStyle = toViewStyle({position: 'sticky', left: 0});

type ViewabilityInfo = {
    viewableItems: Array<ViewToken<TableData>>;
    changed: Array<ViewToken<TableData>>;
};

function getDataViewabilityInfo(info: ViewabilityInfo, metadata: TableListMetadata): ViewabilityInfo {
    const getDataViewToken = (token: ViewToken<TableData>) => {
        if (token.index === null) {
            return token;
        }

        if (getSyntheticRowKind(token.index, metadata) !== 'data') {
            return null;
        }

        return {...token, index: getDataIndex(token.index, metadata)};
    };

    return {
        viewableItems: info.viewableItems.map(getDataViewToken).filter((token): token is ViewToken<TableData> => token !== null),
        changed: info.changed.map(getDataViewToken).filter((token): token is ViewToken<TableData> => token !== null),
    };
}

/**
 * Whether `TableBody` still renders when the table has no data rows because an empty-state or page-header list slot
 * is supplied. Single source of truth for that condition, mirrored by the early `return null` below and read by
 * `Table`.
 */
function doesBodyRenderWhenEmpty(listProps: {ListEmptyComponent?: unknown; ListHeaderComponent?: unknown} | undefined, listHeaderElement?: unknown): boolean {
    return !!listProps?.ListEmptyComponent || !!listProps?.ListHeaderComponent || !!listHeaderElement;
}

/**
 * Renders the table body using FlashList when data rows are present or a page-header search/filter has no results.
 *
 * This component consumes the Table context to access processed data and FlashList props.
 * It automatically handles empty states, including a special "no results found" message
 * when search returns no results but original data exists.
 *
 * @template T - The type of items in the table's data array.
 *
 * @example
 * ```tsx
 * <Table data={items} columns={columns} renderItem={renderItem}>
 *   <Table.Body />
 * </Table>
 * ```
 *
 * @example With custom empty component
 * ```tsx
 * <Table
 *   data={items}
 *   columns={columns}
 *   renderItem={renderItem}
 *   ListEmptyComponent={<CustomEmptyState />}
 * >
 *   <Table.Body />
 * </Table>
 * ```
 */
function TableBodyList({contentContainerStyle, emptyMessage, onLayout, style, ...props}: TableBodyListProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const scrollEnabled = useScrollEnabled();
    const pageHeaderID = useId();
    const [isListLoaded, setIsListLoaded] = useState(false);
    const [hasActivatedStickyHeader, setHasActivatedStickyHeader] = useState(false);
    const [activeStickyHeaderIndex, setActiveStickyHeaderIndex] = useState(-1);
    // The page header is consumer content, so its height is only known after layout. `0` keeps the list header unstuck.
    const [pageHeaderHeight, setPageHeaderHeight] = useState(0);
    const {
        processedData: filteredAndSortedData,
        listProps,
        listRef,
        measureScrollbarRef,
        listContainerRef,
        trackScrollOffset,
        title,
        columns,
        selectionEnabled,
        shouldUseNarrowTableLayout,
        listHeaderElement,
        tableHeaderElement,
        emptyStateElement,
        noResultsStateElement,
        tableListMetadata,
        isEmptyResult,
        isBulkActionBarVisible,
        isDefaultViewEmpty,
        scrollWidth,
        tableWidth,
    } = useTableContext<TableData>();
    useTableKeyboardNavigation();
    const {
        ListEmptyComponent,
        ListEmptyComponentStyle,
        ListFooterComponent,
        ListFooterComponentStyle,
        ListHeaderComponent,
        ListHeaderComponentStyle,
        contentContainerStyle: listContentContainerStyle,
        getItemType,
        initialScrollIndex,
        keyExtractor,
        onEndReached,
        onLoad,
        onChangeStickyIndex,
        onScroll,
        onScrollBeginDrag,
        onStartReached,
        onViewableItemsChanged,
        overrideItemLayout,
        overrideProps,
        renderItem,
        stickyHeaderIndices,
        viewabilityConfigCallbackPairs,
        ...restListProps
    } = listProps ?? {};

    const handleScrollBeginDrag: NonNullable<typeof onScrollBeginDrag> = (event) => {
        // Match native SelectionList behavior so a focused search cannot be dragged offscreen with the keyboard open.
        dismissKeyboardOnDrag();
        onScrollBeginDrag?.(event);
    };

    const tableBodyContentContainerStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: true,
        addOfflineIndicatorBottomSafeAreaPadding: true,
        style: shouldUseNarrowTableLayout ? styles.pb20 : styles.pb4,
    });
    const flattenedListContentContainerStyle = StyleSheet.flatten(listContentContainerStyle);
    const flattenedContentContainerStyle = StyleSheet.flatten(contentContainerStyle);
    const listContentContainerStyleWithoutMinHeight = flattenedListContentContainerStyle ? {...flattenedListContentContainerStyle, minHeight: undefined} : undefined;
    const contentContainerStyleWithoutMinHeight = flattenedContentContainerStyle ? {...flattenedContentContainerStyle, minHeight: undefined} : undefined;
    const contentMinHeight = flattenedContentContainerStyle?.minHeight;
    const {paddingBottom: tableBodyBottomPadding} = StyleSheet.flatten(tableBodyContentContainerStyle) ?? {};
    const {paddingBottom: bulkActionBarBottomSpacing} = StyleSheet.flatten(styles.bulkActionBarListSpacing) ?? {};

    // The bar's reserved space is bottom padding that replaces the list's own rather than adding to it, so a fixed
    // minimum height has to grow by the difference to keep the content box the size it was. Leaving it alone shrinks
    // the box, which lifts a footer the page pins to the bottom of it as soon as a selection shows the bar.
    const bulkActionBarContentMinHeight =
        typeof contentMinHeight === 'number' && typeof tableBodyBottomPadding === 'number' && typeof bulkActionBarBottomSpacing === 'number'
            ? contentMinHeight + (shouldUseNarrowTableLayout ? tableBodyBottomPadding : 0) + bulkActionBarBottomSpacing - tableBodyBottomPadding
            : undefined;

    const shouldRenderColumnHeaderAsStickyRow = rendersColumnHeaderAsStickyRow(tableListMetadata);
    const shouldRenderColumnHeaderInListHeader = rendersColumnHeaderInListHeader(tableListMetadata);
    const hasRows = filteredAndSortedData.length > 0;
    const shouldRenderFlashList = hasRows || (tableListMetadata.hasPageHeader && isEmptyResult);
    const shouldRenderEmptyStateInList = !hasRows && tableListMetadata.hasPageHeader;

    // Columns wider than the table, so this list's scroller takes the horizontal axis (see `getColumnScrollOverrideProps`).
    // Only tables keeping their filter bar in the list scroll here. The rest are scrolled by an ancestor (see
    // `TableSemanticContainer`). Web-only: native can't measure text, so it never content-sizes columns.
    const isColumnScrollEnabled = !!scrollWidth && tableListMetadata.hasPageHeader && hasRows;
    // Keep a primitive boolean so React Compiler can cache the page header across the hooks below.
    const isTableSemanticsEnabled = !!shouldUseTableSemantics(shouldUseNarrowTableLayout);
    // Keep ownership stable when search removes every row, so the focused input stays in the same accessibility subtree.
    const shouldOwnPageHeader = isTableSemanticsEnabled && tableListMetadata.hasPageHeader;
    // Only own the persistent page header. Owning recycled rows can cause VoiceOver focus and scroll jumps.
    const pageHeaderOwnerElement = shouldOwnPageHeader ? <View {...getPageHeaderOwnerAccessibilityProps(pageHeaderID)} /> : null;
    const shouldApplyPageHeaderTable = isTableSemanticsEnabled && tableListMetadata.hasPageHeader && hasRows;
    const shouldApplyBodyRowGroup = isTableSemanticsEnabled && !tableListMetadata.hasPageHeader;
    const semanticTableHasHeader = rendersColumnHeader(tableListMetadata);
    const semanticColumnCount = columns.length + (selectionEnabled ? 1 : 0);
    const tableBodyAccessibilityProps = tableListMetadata.hasPageHeader
        ? getTableContainerAccessibilityProps(shouldApplyPageHeaderTable, title, filteredAndSortedData.length, semanticColumnCount, semanticTableHasHeader)
        : getRowGroupAccessibilityProps(shouldApplyBodyRowGroup);
    const currentListState = {shouldRenderFlashList, shouldRenderColumnHeaderAsStickyRow};
    const [previousListState, setPreviousListState] = useState(currentListState);
    const shouldResetListLoad = previousListState.shouldRenderFlashList !== shouldRenderFlashList;
    const shouldResetStickyHeader = previousListState.shouldRenderColumnHeaderAsStickyRow !== shouldRenderColumnHeaderAsStickyRow;

    if (shouldResetListLoad || shouldResetStickyHeader) {
        setPreviousListState(currentListState);

        if (shouldResetListLoad) {
            setIsListLoaded(false);
        }

        if (shouldResetStickyHeader) {
            setHasActivatedStickyHeader(false);
            setActiveStickyHeaderIndex(-1);
        }
    }

    useEffect(() => {
        if (!hasRows || !shouldRenderColumnHeaderAsStickyRow || !isListLoaded || hasActivatedStickyHeader) {
            return;
        }

        const frame = requestAnimationFrame(() => setHasActivatedStickyHeader(true));
        return () => cancelAnimationFrame(frame);
    }, [hasActivatedStickyHeader, hasRows, isListLoaded, shouldRenderColumnHeaderAsStickyRow]);

    const handleChangeStickyIndex: NonNullable<typeof onChangeStickyIndex> = (current, previous) => {
        setActiveStickyHeaderIndex((activeIndex) => (activeIndex === current ? activeIndex : current));
        onChangeStickyIndex?.(current, previous);
    };

    const handleViewableItemsChanged: NonNullable<typeof onViewableItemsChanged> = (info) => onViewableItemsChanged?.(getDataViewabilityInfo(info, tableListMetadata));

    const viewabilityConfigCallbackPairsForList = viewabilityConfigCallbackPairs?.map((pair) => ({
        ...pair,
        onViewableItemsChanged: pair.onViewableItemsChanged ? (info: ViewabilityInfo) => pair.onViewableItemsChanged?.(getDataViewabilityInfo(info, tableListMetadata)) : null,
    }));

    const overrideItemLayoutForList: NonNullable<typeof overrideItemLayout> = (layout, item, index, maxColumns, extraData) => {
        if (getSyntheticRowKind(index, tableListMetadata) !== 'data') {
            return;
        }

        overrideItemLayout?.(layout, item, getDataIndex(index, tableListMetadata), maxColumns, extraData);
    };

    const initialScrollIndexForList = initialScrollIndex == null ? initialScrollIndex : getListIndex(initialScrollIndex, tableListMetadata);

    const renderListComponent = (component: typeof ListHeaderComponent | typeof ListEmptyComponent | typeof ListFooterComponent) => {
        if (!component) {
            return null;
        }

        if (React.isValidElement(component)) {
            return component;
        }

        return React.createElement(component);
    };

    const pageHeaderElement = tableListMetadata.hasPageHeader ? (
        <View
            id={shouldOwnPageHeader ? pageHeaderID : undefined}
            style={isColumnScrollEnabled && [columnScrollPageHeaderStyle, tableWidth > 0 && StyleUtils.getWidthStyle(tableWidth)]}
            // Measured unconditionally, so the height is known by the time the columns overflow and need it.
            onLayout={(event) => setPageHeaderHeight(event.nativeEvent.layout.height)}
            // Pairs with the scroller's marker so a stylesheet rule can suspend the columns on hover (see `web/index.html`).
            dataSet={{tablePageHeader: true}}
        >
            {renderListComponent(ListHeaderComponent)}
            {listHeaderElement}
        </View>
    ) : null;

    // The column header sits here rather than in FlashList's sticky-row overlay so that the scroller holds it, which keeps
    // it clear of the scrollbar and carries it sideways. Also one copy instead of the overlay's two, so no duplicate to
    // hide from readers.
    const listHeaderContent = shouldRenderColumnHeaderInListHeader ? (
        <>
            {pageHeaderElement}
            {tableHeaderElement}
        </>
    ) : (
        pageHeaderElement
    );

    const EmptyResultComponent = (
        <View style={[styles.ph5, styles.pt3, styles.pb5]}>
            <Text
                style={[styles.textNormal, styles.colorMuted]}
                aria-hidden
            >
                {emptyMessage}
            </Text>
        </View>
    );

    // When the default view hides every row (e.g. all workspaces are archived), no search or filter is active,
    // so show the empty state rather than "No results".
    const shouldShowNoResultsState = tableListMetadata.hasPageHeader && isEmptyResult && !isDefaultViewEmpty;
    const emptyStateContent = shouldShowNoResultsState ? (noResultsStateElement ?? EmptyResultComponent) : (emptyStateElement ?? renderListComponent(ListEmptyComponent));
    const footerElement = renderListComponent(ListFooterComponent);
    // Consumer footer flex growth is useful below normal rows, but inside the combined empty-state
    // footer it can expand over the page header. Preserve the remaining style while disabling growth.
    const emptyStateFooterStyle = [ListFooterComponentStyle, styles.flexGrow0];
    const narrowTableMinHeightStyle =
        shouldUseNarrowTableLayout &&
        typeof contentMinHeight === 'number' &&
        typeof tableBodyBottomPadding === 'number' &&
        StyleUtils.getMinimumHeight(contentMinHeight + tableBodyBottomPadding);
    const emptyStateContainerStyle = [
        styles.flex1,
        styles.mnh0,
        tableListMetadata.hasPageHeader ? listContentContainerStyleWithoutMinHeight : listContentContainerStyle,
        tableListMetadata.hasPageHeader ? contentContainerStyleWithoutMinHeight : contentContainerStyle,
        !tableListMetadata.hasPageHeader && narrowTableMinHeightStyle,
    ];

    // Reaches the screen edge through the horizontal safe area like the screen's ScrollView, so a horizontal scroll view
    // in the list header (like a tab row) isn't cut off there.
    const {
        style: listStyle,
        contentContainerStyle: listContentStyle,
        contentPlacement,
        reach: listSafeAreaReach,
    } = useHorizontalSafeAreaBleed({
        style: [styles.flex1, styles.mnh0],
        contentContainerStyle: [
            listContentContainerStyle,
            tableBodyContentContainerStyle,
            contentContainerStyle,
            isBulkActionBarVisible && styles.bulkActionBarListSpacing,
            // Absolutely positioned rows don't widen the scroller's content, so hold the scroll extent open.
            isColumnScrollEnabled && StyleUtils.getMinimumWidth(scrollWidth),
            shouldRenderEmptyStateInList && styles.flexGrow1,
            narrowTableMinHeightStyle,
            // Applied last so it wins at the in-between widths, where the narrow layout sets a minimum height
            // of its own and the bar is shown as well.
            isBulkActionBarVisible && bulkActionBarContentMinHeight !== undefined && StyleUtils.getMinimumHeight(bulkActionBarContentMinHeight),
        ],
    });

    if (!shouldRenderFlashList) {
        return (
            <>
                {pageHeaderOwnerElement}
                <View
                    ref={listContainerRef}
                    style={[styles.flex1, styles.mnh0, styles.flexColumn, style]}
                    onLayout={onLayout}
                    {...getRowGroupAccessibilityProps(shouldApplyBodyRowGroup)}
                    {...props}
                >
                    {pageHeaderElement}
                    <View style={emptyStateContainerStyle}>
                        {/* Keep empty content centered when it fits, but let it scroll when the keyboard
                        or a short viewport leaves less space than the empty card needs. */}
                        <ScrollView
                            testID="table-empty-state-scroll-view"
                            style={[styles.flex1, styles.mnh0]}
                            contentContainerStyle={[styles.flexGrow1, tableBodyContentContainerStyle]}
                            keyboardShouldPersistTaps="handled"
                            onScrollBeginDrag={handleScrollBeginDrag}
                        >
                            <View style={[styles.flexGrow1, styles.justifyContentCenter]}>{emptyStateContent}</View>
                            {!!footerElement && <View style={emptyStateFooterStyle}>{footerElement}</View>}
                        </ScrollView>
                    </View>
                </View>
            </>
        );
    }

    // Keep the page header in the same FlashList across rows -> no results -> rows transitions.
    // FlashList renders ListHeaderComponent outside its virtualized item collection, so controls such
    // as the search input keep their identity. The full-layout wrapper below is the semantic table ancestor;
    // keeping rows in their physical accessibility tree avoids focus/scroll jumps caused by detached aria-owns rows.
    // A truly empty table still uses the standalone centered layout above.
    const listData = buildTableListData<TableData>(filteredAndSortedData, tableListMetadata);
    const adjustedStickyHeaderIndices = getAdjustedStickyHeaderIndices(tableListMetadata, stickyHeaderIndices);
    const canRenderStickyHeader = !shouldRenderColumnHeaderAsStickyRow || (isListLoaded && hasActivatedStickyHeader);
    const isTableHeaderSticky = activeStickyHeaderIndex === tableListMetadata.stickyTableHeaderIndex;

    const scrollerOverrideProps: ColumnScrollOverrideProps | undefined = isColumnScrollEnabled ? getColumnScrollOverrideProps(styles.overflowXAuto, overrideProps) : overrideProps;
    // FlashList puts its style prop on a box around the element that scrolls, and scroll padding only works on that element.
    const scrollPaddingStyle = [isBulkActionBarVisible && styles.bulkActionBarScrollPadding, shouldRenderColumnHeaderInListHeader && styles.tableHeaderScrollPadding];

    const handleLoad: NonNullable<typeof onLoad> = (info) => {
        setIsListLoaded(true);
        onLoad?.(info);
    };

    const renderRow = (info: ListRenderItemInfo<TableData>) => {
        const rowKind = getSyntheticRowKind(info.index, tableListMetadata);

        switch (rowKind) {
            case 'tableHeader': {
                if (!tableHeaderElement) {
                    return null;
                }

                const isAccessibleTableHeader = info.target === (isTableHeaderSticky ? 'StickyHeader' : 'Cell');
                const isAccessibilityHidden = isTableSemanticsEnabled && !isAccessibleTableHeader;
                const headerElement = React.cloneElement(tableHeaderElement, {
                    isStickyListHeader: true,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'aria-hidden': isAccessibilityHidden ? true : undefined,
                    isAccessibilityHidden,
                });

                return headerElement;
            }
            case 'data':
            default: {
                const dataIndex = getDataIndex(info.index, tableListMetadata);
                const semanticRowID = getVirtualizedRowSemanticID(isTableSemanticsEnabled, info.target);
                return (
                    <TableRowSemanticIDContext.Provider value={semanticRowID}>
                        {renderItem?.({
                            ...info,
                            index: dataIndex,
                        }) ?? null}
                    </TableRowSemanticIDContext.Provider>
                );
            }
        }
    };

    const renderListItem = (info: ListRenderItemInfo<TableData>) => {
        const row = renderRow(info);

        // A stuck row sits over the list rather than in its content, so it misses the padding that keeps the rows
        // out of the horizontal safe area the list reaches into.
        if (!row || info.target !== 'StickyHeader' || (!listSafeAreaReach.left && !listSafeAreaReach.right)) {
            return row;
        }

        return <View style={[StyleUtils.getPaddingLeft(listSafeAreaReach.left), StyleUtils.getPaddingRight(listSafeAreaReach.right)]}>{row}</View>;
    };

    const keyExtractorForList = (item: TableData, index: number) => {
        const rowKind = getSyntheticRowKind(index, tableListMetadata);

        if (rowKind !== 'data') {
            return item.keyForList;
        }

        return keyExtractor?.(item, getDataIndex(index, tableListMetadata)) ?? item.keyForList;
    };

    const getItemTypeForList = (item: TableData, index: number, extraData: unknown) => {
        const rowKind = getSyntheticRowKind(index, tableListMetadata);

        if (rowKind !== 'data') {
            return item.keyForList;
        }

        return getItemType?.(item, getDataIndex(index, tableListMetadata), extraData);
    };

    return (
        <>
            {pageHeaderOwnerElement}
            <View
                ref={listContainerRef}
                style={[styles.flex1, styles.mnh0, style]}
                onLayout={onLayout}
                {...tableBodyAccessibilityProps}
                {...props}
            >
                <HorizontalSafeAreaContext.Provider value={contentPlacement}>
                    <FlashList<TableData>
                        ref={(instance) => {
                            listRef.current = instance;
                            measureScrollbarRef(instance);
                        }}
                        data={listData}
                        style={listStyle}
                        maintainVisibleContentPosition={{disabled: true}}
                        ListHeaderComponent={listHeaderContent}
                        ListHeaderComponentStyle={[
                            ListHeaderComponentStyle,
                            // An unmeasured page header leaves nothing to offset the stack by, and 0 would pin it instead.
                            pageHeaderHeight > 0 && shouldRenderColumnHeaderInListHeader && StyleUtils.getStickyListHeaderStyle(pageHeaderHeight),
                        ]}
                        ListEmptyComponent={shouldRenderEmptyStateInList ? emptyStateContent : ListEmptyComponent}
                        ListEmptyComponentStyle={[ListEmptyComponentStyle, shouldRenderEmptyStateInList && styles.flexGrow1, shouldRenderEmptyStateInList && styles.justifyContentCenter]}
                        ListFooterComponent={ListFooterComponent}
                        ListFooterComponentStyle={shouldRenderEmptyStateInList ? emptyStateFooterStyle : ListFooterComponentStyle}
                        onLoad={handleLoad}
                        onChangeStickyIndex={handleChangeStickyIndex}
                        stickyHeaderIndices={hasRows && canRenderStickyHeader ? adjustedStickyHeaderIndices : undefined}
                        contentContainerStyle={listContentStyle}
                        keyboardShouldPersistTaps="handled"
                        onScrollBeginDrag={handleScrollBeginDrag}
                        renderItem={renderListItem}
                        keyExtractor={keyExtractorForList}
                        getItemType={getItemTypeForList}
                        onEndReached={hasRows ? onEndReached : undefined}
                        onStartReached={hasRows ? onStartReached : undefined}
                        initialScrollIndex={initialScrollIndexForList}
                        onViewableItemsChanged={hasRows && onViewableItemsChanged ? handleViewableItemsChanged : undefined}
                        overrideItemLayout={overrideItemLayout ? overrideItemLayoutForList : undefined}
                        viewabilityConfigCallbackPairs={hasRows ? viewabilityConfigCallbackPairsForList : undefined}
                        onScroll={(event) => {
                            trackScrollOffset(event);
                            onScroll?.(event);
                        }}
                        {...restListProps}
                        scrollEnabled={scrollEnabled}
                        overrideProps={{...scrollerOverrideProps, style: [scrollerOverrideProps?.style, scrollPaddingStyle]}}
                    />
                </HorizontalSafeAreaContext.Provider>
            </View>
        </>
    );
}

function TableBody(props: TableBodyProps) {
    const {translate} = useLocalize();
    const {activeSearchString, hasActiveFilters, hasSearchString, listHeaderElement, isEmptyResult, listProps, originalDataLength, isDefaultViewEmpty, noResultsStateElement} =
        useTableContext<TableData>();
    let emptyMessage = '';

    if (hasSearchString) {
        emptyMessage = translate('common.noResultsFoundMatching', activeSearchString);
    } else if (hasActiveFilters) {
        emptyMessage = translate('common.noResultsFound');
    }

    const noResultsStateProps = noResultsStateElement?.props;
    const isAsyncSearchInFlight =
        typeof noResultsStateProps === 'object' &&
        noResultsStateProps !== null &&
        'shouldShowLoadingIndicator' in noResultsStateProps &&
        noResultsStateProps.shouldShowLoadingIndicator === true;
    useDebouncedAccessibilityAnnouncement(emptyMessage, isEmptyResult && !isAsyncSearchInFlight, activeSearchString);
    // Called here and not in the list, which is gone once the last row is deleted.
    useSelectionAnnouncement();

    // Keep the body mounted when a page header or list empty state must remain visible without rows.
    if ((isEmptyResult || isDefaultViewEmpty || !originalDataLength) && !doesBodyRenderWhenEmpty(listProps, listHeaderElement)) {
        return null;
    }

    return (
        <TableBodyList
            emptyMessage={emptyMessage}
            {...props}
        />
    );
}

export default TableBody;
export {doesBodyRenderWhenEmpty};
