import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import getPlatform from '@libs/getPlatform';
import {isTransactionGroupListItemType, splitGroupsIntoPairs} from '@libs/SearchUIUtils';
import {isTransactionPendingDelete} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';

import type {NativeSyntheticEvent} from 'react-native';

import React, {useState} from 'react';

import type {SearchListFocusStop} from './SearchList/BaseSearchList/types';
import type {SearchListItem} from './SearchList/ListItem/types';
import type {CommonSearchViewProps, TransactionViewExtras} from './searchViewProps';
import type {SearchQueryJSON, SelectedTransactions} from './types';

import useOpenGroupsRefetch, {fetchGroupFirstPage} from './hooks/useOpenGroupsRefetch';
import {NO_OPEN_GROUPS} from './hooks/useOpenGroupsRegistry';
import useSearchListViewState from './hooks/useSearchListViewState';
import AnimatedExitRow from './primitives/AnimatedExitRow';
import SelectionTopBar from './primitives/SelectionTopBar';
import BaseSearchList from './SearchList/BaseSearchList';
import {buildGroupedFocusStops, getFocusableExpenses, isGroupedFocusStop, resolveGroupedFocusStopIndex} from './SearchList/groupedFocusStops';
import getGroupRowActivation from './SearchList/ListItem/getGroupRowActivation';
import GroupChildrenContainer from './SearchList/ListItem/GroupChildrenContainer';
import GroupHeader from './SearchList/ListItem/GroupHeader';
import shouldCollapseExpandedGroupAfterPendingDelete from './SearchList/ListItem/shouldCollapseExpandedGroupAfterPendingDelete';
import TransactionGroupListItem from './SearchList/ListItem/TransactionGroupListItem';
import {isGroupChildrenContainerItem, isGroupHeaderItem} from './SearchList/ListItem/types';
import useOpenGroupsForShiftRange from './SearchList/ListItem/useOpenGroupsForShiftRange';
import SearchListViewLayout from './SearchListViewLayout';

type ExpenseGroupedSearchViewProps = CommonSearchViewProps & TransactionViewExtras;

const keyExtractor = (item: SearchListItem, index: number) => item.keyForList ?? `${index}`;

const isRowDeleted = (item: SearchListItem) => item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

const isRowSelected = (key: string | undefined, selectedTransactions: SelectedTransactions) => !!(key && selectedTransactions[key]?.isSelected);

/** A "Show more" pressed with Enter, waiting for the page it loads */
type PendingShowMore = {
    groupKey: string;

    /** The position in the group of the first expense the page will add */
    ordinal: number;
};

/** Whether the page a pending "Show more" asked for has arrived, or will no longer arrive for the group to show */
function isPendingShowMoreSettled(pendingShowMore: PendingShowMore, data: SearchListItem[], expandedGroups: ReadonlySet<string>, isOffline: boolean) {
    if (isOffline || !expandedGroups.has(pendingShowMore.groupKey)) {
        return true;
    }
    const group = data.find((item) => item.keyForList === pendingShowMore.groupKey);
    if (!group || !isTransactionGroupListItemType(group)) {
        return true;
    }
    if (group.isLoadingTransactions) {
        return false;
    }
    return getFocusableExpenses(group, isOffline).length > pendingShowMore.ordinal || !group.hasMoreTransactions;
}

/**
 * The grouped-expense Search list (expense search with a valid group-by).
 *
 * Rendered by `<Search>` as a child of the selection providers. Shared list state and interactions come from
 * `useSearchListViewState`, and the surrounding chrome from `SearchListViewLayout`. This view owns the group
 * machinery: on wide web it splits each group into a sticky `GroupHeader` plus an expandable
 * `GroupChildrenContainer` (`shouldSplitGroups`); otherwise each group renders through `TransactionGroupListItem`.
 * Selection counts are report-aware (flattened over child transactions plus empty groups).
 */
function ExpenseGroupedSearchView({
    queryJSON,
    data: sourceData,
    columns,
    canSelectMultiple,
    isActionColumnWide,
    columnSizeOptions,
    isAttendeesEnabledForMovingPolicy,
    nonPersonalAndWorkspaceCards,
    isMobileSelectionModeEnabled,
    SearchTableHeader: searchTableHeader,
    tableHeaderVisible,
    hasLoadedAllTransactions,
    newTransactions,
    onSelectRow,
    ListFooterComponent,
    onEndReached,
    onLayout,
    onScroll,
    onViewableItemsChanged,
    contentContainerStyle,
    containerStyle,
}: ExpenseGroupedSearchViewProps) {
    const {type, groupBy} = queryJSON;
    const {isLargeScreenWidth} = useResponsiveLayout();
    const {isOffline} = useNetwork();

    // Deleting every expense in a group flags the group's own snapshot entry. Online, drop the row from the list on
    // that same render so it pops out rather than playing FadeOutUp. Offline the row stays put with its pending-delete
    // styling, as elsewhere.
    const data = isOffline ? sourceData : sourceData.filter((item) => !isRowDeleted(item));

    // Read once for the whole list and handed to each GroupHeader, rather than each of them subscribing on its own:
    // a group header is a recycled row, and it already pays for a useWindowDimensions inside useResponsiveLayout.
    const {windowWidth} = useWindowDimensions();

    // Wide web layouts split each group into a sticky header row plus an expandable children-container row.
    // Computed here (not from the shared hook) because the split list feeds back into the hook as `listData`.
    const shouldSplit = !!groupBy && isLargeScreenWidth && getPlatform() === CONST.PLATFORM.WEB;
    const {splitData: listData, stickyHeaderIndices} = shouldSplit ? splitGroupsIntoPairs(data) : {splitData: data, stickyHeaderIndices: undefined};

    const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
    // Fetch on open here rather than in the row, because the list reuses rows as it scrolls, and a reused row that lands
    // on an open group would fetch it again.
    const toggleGroup = (key: string, transactionsQueryJSON: SearchQueryJSON | undefined) => {
        if (!expandedGroups.has(key) && transactionsQueryJSON) {
            fetchGroupFirstPage(transactionsQueryJSON);
        }
        setExpandedGroups((prev) => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    if (expandedGroups.size > 0) {
        const nextExpandedGroups = new Set(expandedGroups);
        let didCollapseGroup = false;
        for (const item of data) {
            if (!isTransactionGroupListItemType(item) || !item.keyForList || !nextExpandedGroups.has(item.keyForList)) {
                continue;
            }
            const remainingChildrenCount = item.transactions.filter((transaction) => !isTransactionPendingDelete(transaction)).length;
            if (
                !shouldCollapseExpandedGroupAfterPendingDelete({
                    isExpanded: true,
                    groupPendingAction: item.pendingAction,
                    loadedChildrenCount: item.transactions.length,
                    remainingChildrenCount,
                })
            ) {
                continue;
            }
            nextExpandedGroups.delete(item.keyForList);
            didCollapseGroup = true;
        }
        if (didCollapseGroup) {
            setExpandedGroups(nextExpandedGroups);
        }
    }

    // Only the split layout renders children as their own rows.
    useOpenGroupsForShiftRange(shouldSplit ? expandedGroups : NO_OPEN_GROUPS);

    const [pendingShowMore, setPendingShowMore] = useState<PendingShowMore>();
    if (pendingShowMore && isPendingShowMoreSettled(pendingShowMore, data, expandedGroups, isOffline)) {
        setPendingShowMore(undefined);
    }
    const focusStops = buildGroupedFocusStops({listData, expandedGroups, isOffline, pendingShowMoreGroupKey: pendingShowMore?.groupKey});
    const waitForShowMorePage = (stop: SearchListFocusStop) => {
        if (!isGroupedFocusStop(stop) || stop.kind !== 'showMore' || !stop.groupKey) {
            return;
        }
        setPendingShowMore({groupKey: stop.groupKey, ordinal: stop.ordinal ?? 0});
    };

    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});

    const {
        isKeyboardShown,
        safeAreaPaddingBottomStyle,
        toggle,
        toggleAll,
        selectedTransactions,
        listRef,
        hasItemsBeingRemoved,
        lastPaymentMethod,
        personalPolicyID,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        handleUndelete,
        onLongPressRow,
        handleSelectRow,
    } = useSearchListViewState({data, isMobileSelectionModeEnabled, onSelectRow});

    // Enter on the focused row must do what clicking it does, and a group that isn't a report has no page to open.
    const activateFocusedRow = (item: SearchListItem) => {
        if (!isTransactionGroupListItemType(item)) {
            handleSelectRow(item);
            return;
        }

        // A split header row carries a prefixed key, but selection and open state are tracked by the group's own key.
        const groupKey = isGroupHeaderItem(item) ? item.groupKeyForList : item.keyForList;
        const {shouldSelect, shouldToggle} = getGroupRowActivation(item, type);
        if (shouldSelect) {
            handleSelectRow({...item, keyForList: groupKey});
        }
        if (shouldToggle && groupKey) {
            toggleGroup(groupKey, item.transactionsQueryJSON);
        }
    };

    useOpenGroupsRefetch({data, expandedGroups, newTransactions, groupBy});

    // Selection is tracked per child transaction (plus empty groups), so flatten each group's transactions.
    const groupItems = data.filter(isTransactionGroupListItemType);
    const flattenedTransactions = groupItems.flatMap((item) => item.transactions);
    const emptyReports = groupItems.filter((item) => item.transactions.length === 0 && !!item.keyForList);
    const selectedItemsLength =
        flattenedTransactions.reduce((acc, item) => acc + (isRowSelected(item.keyForList, selectedTransactions) ? 1 : 0), 0) +
        emptyReports.reduce((acc, item) => acc + (isRowSelected(item.keyForList, selectedTransactions) ? 1 : 0), 0);
    const totalItems = flattenedTransactions.filter((item) => !isRowDeleted(item)).length + emptyReports.filter((item) => !isRowDeleted(item)).length;

    // Visibility is computed over the rendered (possibly split) list.
    const isItemVisible = (item: SearchListItem) => !isRowDeleted(item) || isOffline;
    const firstVisibleIndex = listData.findIndex(isItemVisible);
    const lastVisibleIndex = listData.findLastIndex(isItemVisible);

    const getItemType = (item: SearchListItem) => {
        if (!shouldSplit) {
            return undefined;
        }
        if (isGroupHeaderItem(item) || isGroupChildrenContainerItem(item)) {
            return item.listItemType;
        }
        return 'default';
    };

    const overrideItemLayout = (layout: {size?: number; span?: number}, item: SearchListItem) => {
        if (!isGroupHeaderItem(item)) {
            return;
        }
        // FlashList requires mutating the layout object passed to overrideItemLayout.
        // eslint-disable-next-line no-param-reassign -- FlashList overrideItemLayout API
        layout.size = variables.tableRowHeight;
    };

    const stickyHeaderConfig = shouldSplit ? {hideRelatedCell: true, useNativeDriver: true, zIndex: 2} : undefined;

    const renderItem = (item: SearchListItem, index: number, onFocus?: (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => void) => {
        if (isGroupHeaderItem(item)) {
            const originalKey = item.groupKeyForList;
            return (
                <GroupHeader
                    item={item}
                    groupBy={groupBy}
                    searchType={type}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isExpanded={expandedGroups.has(originalKey)}
                    onToggle={() => toggleGroup(originalKey, item.transactionsQueryJSON)}
                    onSelectRow={handleSelectRow}
                    onCheckboxPress={toggle}
                    onLongPressRow={onLongPressRow}
                    onFocus={onFocus}
                    isFirstItem={index === firstVisibleIndex}
                    // A collapsed group's children container is mounted but empty, so the header has to paint the table's bottom radius itself.
                    // Split rows come in header/children pairs, which is why there is an offset. `>=` also covers a trailing container that isn't visible.
                    isLastItem={index + 1 >= lastVisibleIndex && !ListFooterComponent}
                    lastPaymentMethod={lastPaymentMethod}
                    personalPolicyID={personalPolicyID}
                    userBillingGracePeriodEnds={userBillingGracePeriodEnds}
                    ownerBillingGracePeriodEnd={ownerBillingGracePeriodEnd}
                    visibleColumns={visibleColumns}
                    windowWidth={windowWidth}
                />
            );
        }

        if (isGroupChildrenContainerItem(item)) {
            const originalKey = item.groupKeyForList;
            return (
                <GroupChildrenContainer
                    item={item}
                    isExpanded={expandedGroups.has(originalKey)}
                    groupBy={groupBy}
                    searchType={type}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    onSelectRow={handleSelectRow}
                    onCheckboxPress={toggle}
                    onLongPressRow={onLongPressRow}
                    nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                    onUndelete={handleUndelete}
                    isFirstItem={index - 1 === firstVisibleIndex}
                    isLastItem={index === lastVisibleIndex && !ListFooterComponent}
                />
            );
        }

        // Non-split group rows: TransactionGroupListItem renders the whole group (header + children).
        const groupKey = item.keyForList;
        return (
            <AnimatedExitRow
                shouldApplyAnimation={type === CONST.SEARCH.DATA_TYPES.EXPENSE && index < listData.length - 1}
                hasItemsBeingRemoved={hasItemsBeingRemoved}
                isRowExiting={isRowDeleted(item)}
            >
                <TransactionGroupListItem
                    showTooltip
                    onSelectRow={handleSelectRow}
                    onLongPressRow={onLongPressRow}
                    onSelectionButtonPress={toggle}
                    canSelectMultiple={canSelectMultiple}
                    item={item}
                    columns={columns}
                    isDisabled={isRowDeleted(item)}
                    groupBy={groupBy}
                    searchType={type}
                    lastPaymentMethod={lastPaymentMethod}
                    personalPolicyID={personalPolicyID}
                    userBillingGracePeriodEnds={userBillingGracePeriodEnds}
                    ownerBillingGracePeriodEnd={ownerBillingGracePeriodEnd}
                    nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                    onFocus={onFocus}
                    isExpanded={!!groupKey && expandedGroups.has(groupKey)}
                    onToggle={() => {
                        if (!groupKey) {
                            return;
                        }
                        toggleGroup(groupKey, isTransactionGroupListItemType(item) ? item.transactionsQueryJSON : undefined);
                    }}
                    onUndelete={handleUndelete}
                    isFirstItem={index === firstVisibleIndex}
                    isLastItem={index === lastVisibleIndex && !ListFooterComponent}
                />
            </AnimatedExitRow>
        );
    };

    const isSelectAllChecked = selectedItemsLength > 0 && selectedItemsLength === totalItems && hasLoadedAllTransactions;
    const selectAllButtonVisible = canSelectMultiple && !searchTableHeader;

    const selectionTopBar = tableHeaderVisible ? (
        <SelectionTopBar
            isLargeScreenWidth={isLargeScreenWidth}
            shouldSplitGroups={shouldSplit}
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
            isKeyboardShown={isKeyboardShown}
            safeAreaPaddingBottomStyle={safeAreaPaddingBottomStyle}
            containerStyle={containerStyle}
        >
            <BaseSearchList
                selectionTopBar={selectionTopBar}
                data={listData}
                renderItem={renderItem}
                onSelectRow={activateFocusedRow}
                keyExtractor={keyExtractor}
                onScroll={onScroll}
                onViewableItemsChanged={onViewableItemsChanged}
                showsVerticalScrollIndicator={false}
                ref={listRef}
                columns={columns}
                flattenedItemsLength={listData.length}
                focusStops={focusStops}
                resolveFocusStopIndex={resolveGroupedFocusStopIndex}
                onSelectFocusStop={waitForShowMorePage}
                onEndReached={onEndReached}
                onEndReachedThreshold={0.75}
                ListFooterComponent={ListFooterComponent}
                onLayout={onLayout}
                contentContainerStyle={contentContainerStyle}
                newTransactions={newTransactions}
                isAttendeesEnabledForMovingPolicy={isAttendeesEnabledForMovingPolicy}
                nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                stickyHeaderIndices={stickyHeaderIndices}
                getItemType={getItemType}
                stickyHeaderConfig={stickyHeaderConfig}
                overrideItemLayout={shouldSplit ? overrideItemLayout : undefined}
            />
        </SearchListViewLayout>
    );
}

export default ExpenseGroupedSearchView;
