import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import {useIsListScrollingBothAxes, useListScroller} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import SearchListScrollLockContext, {useSearchListScrollLockStyle} from '@components/Search/SearchListScrollLockContext';
import {TABLE_COLUMN_CONTENT_OVERHANG_DATA_KEY} from '@components/Table/columnResize/columnWidthExpressions';
import FullWidthTableRowCell from '@components/Table/columnResize/FullWidthTableRowCell';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import mergeRefs from '@libs/mergeRefs';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {FlashListRef} from '@shopify/flash-list';
import type {LayoutChangeEvent} from 'react-native';

import {FlashList} from '@shopify/flash-list';
import React, {useContext, useState} from 'react';
import Animated from 'react-native-reanimated';

import type BaseSearchListProps from './types';

import useSearchListFocus from './useSearchListFocus';

const AnimatedFlashListComponent = Animated.createAnimatedComponent(FlashList<SearchListItem>);

/** Sticks the column header above the rows in their shared scroller. */
const STICKY_COLUMN_HEADER_STYLE = toViewStyle({position: 'sticky', top: 0, zIndex: 1});

function BaseSearchList({
    data,
    resultsHash,
    columns,
    renderItem,
    onSelectRow,
    keyExtractor,
    onScroll,
    ref,
    scrollToIndex,
    onEndReached,
    onEndReachedThreshold,
    selectionTopBar,
    ListFooterComponent,
    onViewableItemsChanged,
    onLayout,
    contentContainerStyle,
    flattenedItemsLength,
    newTransactions,
    isAttendeesEnabledForMovingPolicy,
    nonPersonalAndWorkspaceCards,
    stickyHeaderIndices,
    stickyHeaderConfig,
    getItemType,
    disabledIndexes,
    overrideItemLayout,
}: BaseSearchListProps) {
    const styles = useThemeStyles();
    const tabRootScrollProps = useTabRootScrollProps(contentContainerStyle);
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    const listScroller = useListScroller();
    const {pageGutterMarginLeft, pageGutterEdgeToEdgeLeft} = useLayoutSpacing();
    // Chrome ends a drag at the first scroller with `overscroll-behavior` set even when that scroller can't move,
    // so a list shorter than its viewport would keep a pull on its rows from reaching the outer scroller that brings the header back.
    const isUnderScrollAwayHeader = useContext(SearchListScrollLockContext) !== undefined;
    const [listHeight, setListHeight] = useState(0);
    const [listContentHeight, setListContentHeight] = useState(0);
    const scrollLockStyle = useSearchListScrollLockStyle(listContentHeight - listHeight > 1);
    const {getOnFocus} = useSearchListFocus({data, resultsHash, onSelectRow, ref, scrollToIndex, flattenedItemsLength, disabledIndexes});

    const renderItemWithKeyboardFocus = ({item, index}: {item: SearchListItem; index: number}) => renderItem(item, index, getOnFocus(index));

    const handleLayout = (event: LayoutChangeEvent) => {
        if (isUnderScrollAwayHeader) {
            setListHeight(event.nativeEvent.layout.height);
        }
        onLayout?.(event);
    };

    const handleContentSizeChange = isUnderScrollAwayHeader ? (width: number, height: number) => setListContentHeight(height) : undefined;

    const extraData = [columns, newTransactions, nonPersonalAndWorkspaceCards, isAttendeesEnabledForMovingPolicy];

    // The top bar scrolls with the rows under a scroll-away header, and when it holds the sticky column header.
    const isTopBarInList = isUnderScrollAwayHeader || isListScrollingBothAxes;

    const getOverrideProps = () => {
        if (isListScrollingBothAxes) {
            // Reserves the scrollbar's width up front, before the columns are sized. Starts after the page margin, so rows are cut off at the table's edge.
            return {
                style: [scrollLockStyle, styles.overflowXAuto, styles.scrollbarGutterStable, pageGutterMarginLeft],
                dataSet: {...listScroller?.scrollerDataSet, [TABLE_COLUMN_CONTENT_OVERHANG_DATA_KEY]: pageGutterMarginLeft.marginLeft},
            };
        }
        return scrollLockStyle ? {style: scrollLockStyle} : undefined;
    };

    return (
        <>
            {!isTopBarInList && selectionTopBar}
            <AnimatedFlashListComponent
                data={data}
                renderItem={renderItemWithKeyboardFocus}
                keyExtractor={keyExtractor}
                onScroll={onScroll}
                // react-native-web hides both of a scroller's scrollbars when either indicator is off, and the table's sideways one has to stay.
                showsVerticalScrollIndicator={isListScrollingBothAxes}
                ref={mergeRefs<FlashListRef<SearchListItem> | null>(ref, listScroller?.measureScrollbarRef)}
                extraData={extraData}
                onEndReached={onEndReached}
                onEndReachedThreshold={onEndReachedThreshold}
                ListHeaderComponent={isTopBarInList ? selectionTopBar : undefined}
                ListHeaderComponentStyle={isListScrollingBothAxes ? [STICKY_COLUMN_HEADER_STYLE, styles.appBG] : undefined}
                ListFooterComponent={ListFooterComponent}
                onViewableItemsChanged={onViewableItemsChanged}
                onLayout={handleLayout}
                onContentSizeChange={handleContentSizeChange}
                CellRendererComponent={FullWidthTableRowCell}
                removeClippedSubviews
                drawDistance={250}
                {...tabRootScrollProps}
                // Absolutely positioned rows don't widen the scroller's content, so it's held at the table's width. Negative margin cancels the scroller's page margin.
                contentContainerStyle={
                    isListScrollingBothAxes ? [tabRootScrollProps.contentContainerStyle, listScroller?.contentWidthStyle, pageGutterEdgeToEdgeLeft] : tabRootScrollProps.contentContainerStyle
                }
                maintainVisibleContentPosition={{disabled: true}}
                stickyHeaderIndices={stickyHeaderIndices}
                stickyHeaderConfig={stickyHeaderConfig}
                getItemType={getItemType}
                overrideItemLayout={overrideItemLayout}
                overrideProps={getOverrideProps()}
            />
        </>
    );
}

export default BaseSearchList;
