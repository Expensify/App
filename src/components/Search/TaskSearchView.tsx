import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';

import useDelegateAccountID from '@hooks/useDelegateAccountID';

import CONST from '@src/CONST';

import type {NativeSyntheticEvent} from 'react-native';

import React from 'react';

import type {SearchListItem} from './SearchList/ListItem/types';
import type {CommonSearchViewProps} from './searchViewProps';

import useSearchListViewState from './hooks/useSearchListViewState';
import AnimatedExitRow from './primitives/AnimatedExitRow';
import SelectionTopBar from './primitives/SelectionTopBar';
import BaseSearchList from './SearchList/BaseSearchList';
import TaskListItem from './SearchList/ListItem/TaskListItem';
import SearchListViewLayout from './SearchListViewLayout';

type TaskSearchViewProps = CommonSearchViewProps;

const keyExtractor = (item: SearchListItem, index: number) => item.keyForList ?? `${index}`;

const isRowDeleted = (item: SearchListItem) => item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

/**
 * The task Search list.
 *
 * Rendered by `<Search>` as a child of the selection providers. The shared list state and interactions come
 * from `useSearchListViewState`, and the surrounding chrome from `SearchListViewLayout`; this view only owns
 * the task specifics: the `TaskListItem` renderer and single-pass selection counts. Task rows have no column
 * data, no checkbox, and no exit animation (only grouped expenses animate), and long press is suppressed.
 */
function TaskSearchView({
    queryJSON,
    data,
    columns,
    canSelectMultiple,
    isActionColumnWide,
    columnSizeOptions,
    isMobileSelectionModeEnabled,
    SearchTableHeader: searchTableHeader,
    tableHeaderVisible,
    hasLoadedAllTransactions,
    newTransactions,
    onSelectRow,
    ListFooterComponent,
    onEndReached,
    canLoadMoreRows,
    onLayout,
    onScroll,
    onViewableItemsChanged,
    contentContainerStyle,
    containerStyle,
}: TaskSearchViewProps) {
    const {type} = queryJSON;
    const delegateAccountID = useDelegateAccountID();

    const {isOffline, isKeyboardShown, safeAreaPaddingBottomStyle, isLargeScreenWidth, toggleAll, selectedTransactions, listRef, onLongPressRow, handleSelectRow, scrollToListIndex} =
        useSearchListViewState({data, isMobileSelectionModeEnabled, onSelectRow, shouldPreventLongPressRow: true, canLoadMoreRows});

    // Task is a flat list, so visibility and selection counts are a single pass over the rows.
    const isItemVisible = (item: SearchListItem) => !isRowDeleted(item) || isOffline;
    const lastVisibleIndex = data.findLastIndex(isItemVisible);

    const selectedItemsLength = data.reduce((acc, item) => acc + (item.keyForList && selectedTransactions[item.keyForList]?.isSelected ? 1 : 0), 0);
    const totalItems = data.filter((item) => !isRowDeleted(item)).length;

    const renderItem = (item: SearchListItem, index: number, onFocus?: (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => void) => (
        // Task rows never animate their exit (only grouped expenses do), so the wrapper just preserves the overflow clip.
        <AnimatedExitRow
            shouldApplyAnimation={false}
            hasItemsBeingRemoved={false}
        >
            <TaskListItem
                showTooltip
                onSelectRow={handleSelectRow}
                onLongPressRow={onLongPressRow}
                canSelectMultiple={canSelectMultiple}
                item={item}
                isDisabled={isRowDeleted(item)}
                onFocus={onFocus}
                isLastItem={index === lastVisibleIndex && !ListFooterComponent}
                delegateAccountID={delegateAccountID}
            />
        </AnimatedExitRow>
    );

    const isSelectAllChecked = selectedItemsLength > 0 && selectedItemsLength === totalItems && hasLoadedAllTransactions;
    const selectAllButtonVisible = canSelectMultiple && !searchTableHeader;

    const selectionTopBar = tableHeaderVisible ? (
        <SelectionTopBar
            isLargeScreenWidth={isLargeScreenWidth}
            shouldSplitGroups={false}
            canSelectMultiple={canSelectMultiple}
            isSelectAllChecked={isSelectAllChecked}
            selectedItemsLength={selectedItemsLength}
            totalItems={totalItems}
            hasLoadedAllTransactions={hasLoadedAllTransactions}
            selectAllButtonVisible={selectAllButtonVisible}
            onAllCheckboxPress={toggleAll}
            SearchTableHeader={searchTableHeader}
        />
    ) : undefined;

    return (
        <SearchListViewLayout
            columns={columns}
            type={type}
            isActionColumnWide={isActionColumnWide}
            columnSizeOptions={columnSizeOptions}
            isHeaderVisible={!!searchTableHeader}
            dataKey={data}
            // Task cells have no text to measure yet, so their columns keep their styled widths.
            data={undefined}
            isKeyboardShown={isKeyboardShown}
            safeAreaPaddingBottomStyle={safeAreaPaddingBottomStyle}
            containerStyle={containerStyle}
        >
            <BaseSearchList
                selectionTopBar={selectionTopBar}
                data={data}
                renderItem={renderItem}
                onSelectRow={handleSelectRow}
                keyExtractor={keyExtractor}
                onScroll={onScroll}
                onViewableItemsChanged={onViewableItemsChanged}
                showsVerticalScrollIndicator={false}
                ref={listRef}
                columns={columns}
                scrollToIndex={scrollToListIndex}
                flattenedItemsLength={data.length}
                onEndReached={onEndReached}
                onEndReachedThreshold={0.75}
                ListFooterComponent={ListFooterComponent}
                onLayout={onLayout}
                contentContainerStyle={contentContainerStyle}
                newTransactions={newTransactions}
            />
        </SearchListViewLayout>
    );
}

export default TaskSearchView;
