import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import {useIsListScrollingBothAxes, useListScroller} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import SearchListScrollLockContext, {useSearchListScrollLockStyle} from '@components/Search/SearchListScrollLockContext';

import useThemeStyles from '@hooks/useThemeStyles';

import mergeRefs from '@libs/mergeRefs';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {FlashListRef} from '@shopify/flash-list';
import type {ComponentRef} from 'react';
import type {LayoutChangeEvent, StyleProp, ViewProps, ViewStyle} from 'react-native';

import {FlashList} from '@shopify/flash-list';
import React, {useContext, useState} from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

import type BaseSearchListProps from './types';

import SearchListFocusTargetContext from './SearchListFocusTargetContext';
import useSearchListFocus from './useSearchListFocus';

const AnimatedFlashListComponent = Animated.createAnimatedComponent(FlashList<SearchListItem>);

/** Sticks the column header above the rows in their shared scroller. */
const STICKY_COLUMN_HEADER_STYLE = toViewStyle({position: 'sticky', top: 0, zIndex: 1});

type CellRendererComponentProps = ViewProps & {
    ref?: React.Ref<ComponentRef<typeof View>>;
    style?: StyleProp<ViewStyle>;
};

function CellRendererComponent({children, ref, style, ...props}: CellRendererComponentProps) {
    const styles = useThemeStyles();

    return (
        <View
            ref={ref}
            {...props}
            // Keep the FlashList cell itself tracking the animated search pane width.
            style={[style, styles.w100]}
        >
            {children}
        </View>
    );
}

function BaseSearchList({
    data,
    columns,
    renderItem,
    onSelectRow,
    keyExtractor,
    onScroll,
    ref,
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
    overrideItemLayout,
    focusStops,
    resolveFocusStopIndex,
    onActivateNestedStop,
}: BaseSearchListProps) {
    const styles = useThemeStyles();
    const tabRootScrollProps = useTabRootScrollProps(contentContainerStyle);
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    const listScroller = useListScroller();
    // Chrome ends a drag at the first scroller with `overscroll-behavior` set even when that scroller can't move,
    // so a list shorter than its viewport would keep a pull on its rows from reaching the outer scroller that brings the header back.
    const isUnderScrollAwayHeader = useContext(SearchListScrollLockContext) !== undefined;
    const [listHeight, setListHeight] = useState(0);
    const [listContentHeight, setListContentHeight] = useState(0);
    const scrollLockStyle = useSearchListScrollLockStyle(listContentHeight - listHeight > 1);

    const {getOnFocus, focusTargetContextValue} = useSearchListFocus({
        data,
        onSelectRow,
        ref,
        contentContainerStyle,
        flattenedItemsLength,
        focusStops,
        resolveFocusStopIndex,
        onActivateNestedStop,
    });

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
            // Reserves the scrollbar's width up front, before the columns are sized.
            return {style: [scrollLockStyle, styles.overflowXAuto, styles.scrollbarGutterStable], dataSet: listScroller?.scrollerDataSet};
        }
        return scrollLockStyle ? {style: scrollLockStyle} : undefined;
    };

    return (
        <SearchListFocusTargetContext.Provider value={focusTargetContextValue}>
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
                CellRendererComponent={CellRendererComponent}
                removeClippedSubviews
                drawDistance={250}
                {...tabRootScrollProps}
                // Absolutely positioned rows don't widen the scroller's content, so it's held at the table's width.
                contentContainerStyle={isListScrollingBothAxes ? [tabRootScrollProps.contentContainerStyle, listScroller?.contentWidthStyle] : tabRootScrollProps.contentContainerStyle}
                maintainVisibleContentPosition={{disabled: true}}
                stickyHeaderIndices={stickyHeaderIndices}
                stickyHeaderConfig={stickyHeaderConfig}
                getItemType={getItemType}
                overrideItemLayout={overrideItemLayout}
                overrideProps={getOverrideProps()}
            />
        </SearchListFocusTargetContext.Provider>
    );
}

export default BaseSearchList;
