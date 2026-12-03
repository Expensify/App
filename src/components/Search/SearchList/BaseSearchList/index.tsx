import {useEditingCellState} from '@components/EditableCell';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import {useIsListScrollingBothAxes, useListScroller} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import SearchListScrollLockContext, {useSearchListScrollLockStyle} from '@components/Search/SearchListScrollLockContext';
import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';
import {TABLE_COLUMN_CONTENT_OVERHANG_DATA_KEY} from '@components/Table/columnResize/columnWidthExpressions';

import useActiveElementRole from '@hooks/useActiveElementRole';
import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useOnyx from '@hooks/useOnyx';
import useStableIndexedHandler from '@hooks/useStableIndexedHandler';
import useThemeStyles from '@hooks/useThemeStyles';

import setSearchRowFocused from '@libs/actions/SearchRowFocus';
import {isMobileChrome} from '@libs/Browser';
import {addKeyDownPressListener, removeKeyDownPressListener} from '@libs/KeyboardShortcut/KeyDownPressListener';
import mergeRefs from '@libs/mergeRefs';
import {isFocusRestoreInProgress} from '@libs/NavigationFocusReturn';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isModalActiveSelector} from '@src/selectors/Modal';

import type {FlashListRef} from '@shopify/flash-list';
import type {ComponentRef} from 'react';
import type {GestureResponderEvent, LayoutChangeEvent, NativeSyntheticEvent, StyleProp, ViewProps, ViewStyle} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {FlashList} from '@shopify/flash-list';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

import type BaseSearchListProps from './types';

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
    const hasKeyBeenPressed = useRef(false);
    const isFocused = useIsFocused();
    const activeElementRole = useActiveElementRole();
    const {focusedCellId, isEditingCell} = useEditingCellState();

    const [isModalVisible] = useOnyx(ONYXKEYS.MODAL, {selector: isModalActiveSelector});

    const setHasKeyBeenPressed = () => {
        if (hasKeyBeenPressed.current) {
            return;
        }
        // We need to track whether a key has been pressed to enable focus syncing only if a key has been pressed.
        // This is to avoid the default behavior of web showing blue border on click of items after a page refresh.
        hasKeyBeenPressed.current = true;
    };

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        initialFocusedIndex: -1,
        maxIndex: flattenedItemsLength - 1,
        isActive: isFocused && !isModalVisible,
        onFocusedIndexChange: (index: number) => {
            scrollToIndex?.(index);
        },
        onArrowUpDownCallback: () => {
            ref?.current?.announceProgrammaticScroll();
        },
        setHasKeyBeenPressed,
        isFocused,
        captureOnInputs: false,
        ...(disabledIndexes ? {disabledIndexes} : {}),
    });

    const handleFocusByIndex = (index: number, event: NativeSyntheticEvent<ExtendedTargetedEvent>) => {
        // The focus-return restore shouldn't move the keyboard cursor here, or the row gets highlighted and scrolled into view on back nav. The .focus() still restores DOM focus for screen readers.
        if (isFocusRestoreInProgress()) {
            return;
        }
        // Prevent unexpected scrolling on mobile Chrome after the context menu closes by ignoring programmatic focus not triggered by direct user interaction.
        if (isMobileChrome() && event.nativeEvent) {
            if (!event.nativeEvent.sourceCapabilities) {
                return;
            }
            // Ignore the focus if it's caused by a touch event on mobile chrome.
            // For example, a long press will trigger a focus event on mobile chrome
            if (event.nativeEvent.sourceCapabilities.firesTouchEvents) {
                return;
            }
        }
        setFocusedIndex(index);
    };
    const getOnFocus = useStableIndexedHandler(handleFocusByIndex);

    // Rows read their own focus by key, so a focus change doesn't invalidate every FlashList cell.
    const focusedKeyForList = focusedIndex >= 0 ? data.at(focusedIndex)?.keyForList : undefined;
    useEffect(() => {
        if (!focusedKeyForList) {
            return;
        }
        setSearchRowFocused(focusedKeyForList, true);
        return () => setSearchRowFocused(focusedKeyForList, false);
    }, [focusedKeyForList]);

    const renderItemWithKeyboardFocus = ({item, index}: {item: SearchListItem; index: number}) => renderItem(item, index, getOnFocus(index));

    const selectFocusedOption = (event?: GestureResponderEvent | KeyboardEvent) => {
        // Allow event propagation during cell editing so Enter can trigger TextInput.onSubmitEditing.
        // When not editing, stop propagation to prevent unintended button activation and handle row selection.
        if (isEditingCell) {
            return;
        }

        // If a cell has keyboard focus (via Tab), let the Enter event propagate to trigger the cell's onPress
        if (focusedCellId) {
            return;
        }

        event?.stopPropagation();

        const focusedItem = data.at(focusedIndex);

        if (!focusedItem) {
            return;
        }

        onSelectRow(focusedItem);
    };

    // A checkbox can have focus while focusedIndex still points to an expense row.
    // Disable row activation so Enter on the checkbox cannot open that remembered expense.
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ENTER, selectFocusedOption, {
        captureOnInputs: true,
        shouldBubble: false,
        shouldPreventDefault: false,
        isActive: isFocused && focusedIndex >= 0 && !isModalVisible && activeElementRole !== CONST.ROLE.CHECKBOX,
        // Propagation is controlled manually in selectFocusedOption based on editing state
        shouldStopPropagation: false,
    });

    useEffect(() => {
        addKeyDownPressListener(setHasKeyBeenPressed);

        return () => removeKeyDownPressListener(setHasKeyBeenPressed);
    }, [setHasKeyBeenPressed]);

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
                CellRendererComponent={CellRendererComponent}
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
