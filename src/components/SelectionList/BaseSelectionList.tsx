import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardState from '@hooks/useKeyboardState';
import useRecordScrollForFrameDrops from '@hooks/useRecordScrollForFrameDrops';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useScrollEnabled from '@hooks/useScrollEnabled';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {FlashListRef, ListRenderItem, ListRenderItemInfo} from '@shopify/flash-list';
import type {ComponentRef} from 'react';

import {useIsFocused} from '@react-navigation/native';
import {FlashList} from '@shopify/flash-list';
import {deepEqual} from 'fast-equals';
import React, {useContext, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';

import type {DataDetailsType, ListItem, SelectionListProps} from './types';

import Footer from './components/Footer';
import ListHeader from './components/ListHeader';
import SelectionListEmptyState from './components/SelectionListEmptyState';
import TextInput from './components/TextInput';
import useSearchFocusSync from './hooks/useSearchFocusSync';
import useSelectedItemFocusSync from './hooks/useSelectedItemFocusSync';
import useSelectionListKeyboardFocus from './hooks/useSelectionListKeyboardFocus';
import useSelectionListScroll from './hooks/useSelectionListScroll';
import useSelectionListShortcuts from './hooks/useSelectionListShortcuts';
import useSelectionListTextInput from './hooks/useSelectionListTextInput';
import ListItemRenderer from './ListItem/ListItemRenderer';
import {getListboxRole} from './utils/getListboxRole';

const ANIMATED_HIGHLIGHT_DURATION =
    CONST.ANIMATED_HIGHLIGHT_ENTRY_DELAY +
    CONST.ANIMATED_HIGHLIGHT_ENTRY_DURATION +
    CONST.ANIMATED_HIGHLIGHT_START_DELAY +
    CONST.ANIMATED_HIGHLIGHT_START_DURATION +
    CONST.ANIMATED_HIGHLIGHT_END_DELAY +
    CONST.ANIMATED_HIGHLIGHT_END_DURATION;

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function BaseSelectionListImpl({
    data,
    ref,
    ListItem,
    textInputOptions,
    searchValueForFocusSync,
    initiallyFocusedItemKey,
    onSelectRow,
    onSelectAll,
    onSelectionButtonPress,
    onScrollBeginDrag,
    onDismissError,
    onEndReached,
    onEndReachedThreshold,
    confirmButtonOptions,
    children,
    customListHeader,
    customListHeaderContent,
    customLoadingPlaceholder,
    footerContent,
    listEmptyContent,
    listFooterContent,
    alternateNumberOfSupportedLines,
    selectedItems = getEmptyArray<string>(),
    style,
    isSelected,
    isDisabled = false,
    isSmallScreenWidth,
    isLoadingNewOptions,
    titleNumberOfLines,
    addBottomSafeAreaPadding,
    shouldShowListEmptyContent = true,
    shouldShowLoadingPlaceholder,
    showScrollIndicator = true,
    canSelectMultiple = false,
    disableKeyboardShortcuts = false,
    disableMaintainingScrollPosition = false,
    shouldUseUserSkeletonView,
    shouldShowTooltips = true,
    shouldIgnoreFocus = false,
    shouldStopPropagation = false,
    shouldHeaderBeInsideList = false,
    shouldFooterBeInsideList = false,
    selectAllAccessibilityLabel,
    shouldScrollToFocusedIndex = true,
    shouldScrollToFocusedIndexOnMount = true,
    shouldHighlightInitiallyFocusedItem = false,
    shouldDebounceScrolling = false,
    shouldUpdateFocusedIndex = false,
    shouldSingleExecuteRowSelect = false,
    shouldPreventDefaultFocusOnSelectRow = false,
    shouldShowTextInput: shouldShowTextInputProp,
    shouldClearInputOnSelect = false,
    shouldDisableHoverStyle = false,
    selectionButtonPosition,
    setShouldDisableHoverStyle = () => {},
    shouldUseOptionRole = true,
}: SelectionListProps<ListItem>) {
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const scrollEnabled = useScrollEnabled();
    const recordScrollForFrameDrops = useRecordScrollForFrameDrops();
    const {singleExecution} = useSingleExecution();
    const {isKeyboardShown} = useKeyboardState();

    // In edge-to-edge mode the screen only avoids the keyboard above the bottom safe area, so the list has to keep its padding.
    const isKeyboardOffsettingBottomSafeAreaPadding = useContext(ScreenWrapperStatusContext)?.isKeyboardOffsettingBottomSafeAreaPadding ?? false;
    const shouldDropSafeAreaPaddingForKeyboard = isKeyboardShown && !isKeyboardOffsettingBottomSafeAreaPadding;
    const {safeAreaPaddingBottomStyle} = useSafeAreaPaddings();

    // Kept out of the destructuring default so the `!!` doesn't bail the component out of React Compiler.
    const shouldShowTextInput = shouldShowTextInputProp ?? !!textInputOptions?.label;

    const listRef = useRef<FlashListRef<ListItem> | null>(null);
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    const {scrollToIndex, debouncedScrollToIndex} = useSelectionListScroll(listRef, data);
    const itemFocusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const keyboardListenerRef = useRef<ReturnType<typeof Keyboard.addListener> | null>(null);

    const initialFocusedIndex = data.findIndex((i) => i.keyForList === initiallyFocusedItemKey);
    const [itemsToHighlight, setItemsToHighlight] = useState<Set<string> | null>(null);

    const isItemSelected = (item: ListItem) => item.isSelected ?? ((isSelected?.(item) ?? selectedItems.includes(item.keyForList)) && canSelectMultiple);

    const hasFooter = !!footerContent || confirmButtonOptions?.showButton;

    // Without a footer, the list itself has to stay clear of the bottom safe area and of the sticky offline indicator.
    const paddingBottomStyle = useBottomSafeSafeAreaPaddingStyle({
        addOfflineIndicatorBottomSafeAreaPadding: !!addBottomSafeAreaPadding && !hasFooter,
        style: shouldDropSafeAreaPaddingForKeyboard ? undefined : safeAreaPaddingBottomStyle,
    });

    const {disabledIndexes, disabledArrowKeyIndexes, selectedOptions, disabledSelectedIndexes} = data.reduce(
        (
            acc: {
                disabledIndexes: number[];
                disabledArrowKeyIndexes: number[];
                selectedOptions: ListItem[];
                disabledSelectedIndexes: number[];
            },
            item: ListItem,
            idx: number,
        ) => {
            const itemIsSelected = isItemSelected(item);
            const isItemDisabled = isDisabled || (!!item?.isDisabled && !itemIsSelected);
            const isEffectivelyDisabled = isItemDisabled || !!item?.isDisabledCheckbox;
            if (itemIsSelected && (canSelectMultiple || acc.selectedOptions.length === 0)) {
                acc.selectedOptions.push(item);
            }
            // A row that does nothing on press is not an arrow-key stop
            if (item?.isInteractive === false && !isItemDisabled) {
                acc.disabledArrowKeyIndexes.push(idx);
            }
            if (!isEffectivelyDisabled) {
                return acc;
            }
            acc.disabledIndexes.push(idx);
            if (isItemDisabled) {
                acc.disabledArrowKeyIndexes.push(idx);
            }
            if (itemIsSelected) {
                acc.disabledSelectedIndexes.push(idx);
            }
            return acc;
        },
        {
            disabledIndexes: [],
            disabledArrowKeyIndexes: [],
            selectedOptions: [],
            disabledSelectedIndexes: [],
        },
    );
    const totalSelectable = data.length - disabledIndexes.length;
    const selectableSelectedCount = selectedOptions.length - disabledSelectedIndexes.length;
    const allSelected = selectableSelectedCount > 0 && selectableSelectedCount === totalSelectable;
    const someSelected = selectableSelectedCount > 0 && selectableSelectedCount < totalSelectable;
    const dataDetails: DataDetailsType<ListItem> = {
        data,
        allSelected,
        someSelected,
        selectedOptions,
        disabledIndexes,
        disabledArrowKeyIndexes,
    };

    const {focusedIndex, setFocusedIndex, isKeyboardNavigating, setHasKeyBeenPressed} = useSelectionListKeyboardFocus({
        initialFocusedIndex,
        maxIndex: data.length - 1,
        disabledIndexes: dataDetails.disabledArrowKeyIndexes,
        isActive: isFocused,
        isFocused,
        shouldScrollToFocusedIndex,
        shouldDebounceScrolling,
        scrollToIndex,
        debouncedScrollToIndex,
        announceProgrammaticScroll: () => listRef.current?.announceProgrammaticScroll(),
        setShouldDisableHoverStyle,
        containerRef,
    });

    const {innerTextInputRef, isTextInputFocusedRef, focusTextInput, textInputKeyPress} = useSelectionListTextInput(setHasKeyBeenPressed);

    // extraData helps FlashList detect when data changes significantly (e.g., during filtering)
    // Including data.length ensures FlashList resets its layout cache when the list size changes
    // This prevents "index out of bounds" errors when filtering reduces the list size
    const extraData = [data.length];
    const syncedSearchValue = searchValueForFocusSync ?? textInputOptions?.value;

    const selectRow = (item: ListItem, indexToFocus?: number) => {
        if (!isFocused) {
            return;
        }
        if (canSelectMultiple) {
            if (shouldShowTextInput && shouldClearInputOnSelect) {
                textInputOptions?.onChangeText?.('');
            } else if (isSmallScreenWidth) {
                if (!item.isDisabledCheckbox) {
                    onSelectionButtonPress?.(item);
                }
                return;
            }
        }
        if (shouldUpdateFocusedIndex && typeof indexToFocus === 'number') {
            setFocusedIndex(indexToFocus);
        }
        onSelectRow(item);

        if (shouldShowTextInput && shouldPreventDefaultFocusOnSelectRow) {
            focusTextInput();
        }
    };

    let focusedOption;
    if (focusedIndex < 0 || focusedIndex >= data.length) {
        focusedOption = undefined;
    } else {
        const option = data.at(focusedIndex);
        if (!option || (option.isDisabled && !isItemSelected(option))) {
            focusedOption = undefined;
        } else {
            focusedOption = option;
        }
    }

    const selectFocusedOption = () => {
        if (!focusedOption || focusedOption.isInteractive === false) {
            return;
        }
        selectRow(focusedOption);
    };

    const hasSelectedItems = dataDetails.selectedOptions.length > 0;
    const isFooterConfirmEnabled = confirmButtonOptions?.isFooterConfirmEnabled ?? hasSelectedItems;
    const isCustomFooterConfirmEnabled = isFooterConfirmEnabled && confirmButtonOptions?.isDisabled !== true && confirmButtonOptions?.isFooterConfirmEnterKeyEnabled !== false;
    // Whether Enter should trigger an enabled confirm button instead of the list.
    // Footer renders footerContent in place of the built-in button, so the two paths are mutually
    // exclusive; custom footers count only if they are Enter-capable and enabled. Owners can
    // override the enabled state when selection persists outside the currently rendered rows.
    const hasEnabledEnterConfirm =
        (!footerContent && !!confirmButtonOptions?.showButton && !confirmButtonOptions?.isDisabled) || (!!footerContent && !!confirmButtonOptions?.onConfirm && isCustomFooterConfirmEnabled);
    // Whether the focused row should handle plain Enter.
    // Enter selects the row when keyboard navigation/search is active, propagation should stop,
    // or there is no enabled Enter-capable confirm control that should handle the keypress instead.
    const shouldSelectOnEnter = isKeyboardNavigating || !!syncedSearchValue?.trim() || !hasEnabledEnterConfirm || shouldStopPropagation;

    useSelectionListShortcuts({
        selectFocusedItem: selectFocusedOption,
        getFocusedOption: () => focusedOption,
        confirmButtonOptions,
        isActive: isFocused,
        focusedIndex: shouldSelectOnEnter ? focusedIndex : -1,
        disableKeyboardShortcuts,
        shouldStopPropagation,
        shouldBubble: !focusedOption,
    });

    const textInputComponent = ({shouldBeInsideList}: {shouldBeInsideList?: boolean}) => {
        if (shouldBeInsideList !== (textInputOptions?.shouldBeInsideList ?? false)) {
            return null;
        }

        return (
            <TextInput
                ref={innerTextInputRef}
                focusTextInput={focusTextInput}
                shouldShowTextInput={shouldShowTextInput}
                onKeyPress={textInputKeyPress}
                accessibilityLabel={textInputOptions?.label}
                options={textInputOptions}
                onSubmit={selectFocusedOption}
                dataLength={data.length}
                isLoading={isLoadingNewOptions}
                onFocusChange={(v: boolean) => (isTextInputFocusedRef.current = v)}
                shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                isLoadingNewOptions={isLoadingNewOptions}
            />
        );
    };

    const renderItem: ListRenderItem<ListItem> = ({item, index}: ListRenderItemInfo<ListItem>) => {
        const selected = isItemSelected(item);
        const isItemDisabled = isDisabled || (!!item.isDisabled && !selected);
        const isItemFocused = (!isDisabled || selected) && focusedIndex === index;
        const isItemVisuallyFocused = isItemFocused && (shouldHighlightInitiallyFocusedItem || isKeyboardNavigating);
        const isItemHighlighted = !!itemsToHighlight?.has(item.keyForList);

        return (
            <ListItemRenderer
                ListItem={ListItem}
                selectRow={selectRow}
                showTooltip={shouldShowTooltips}
                item={{
                    shouldAnimateInHighlight: isItemHighlighted,
                    isSelected: selected,
                    ...item,
                }}
                setFocusedIndex={setFocusedIndex}
                index={index}
                isFocused={isItemFocused}
                isFocusVisible={isItemVisuallyFocused}
                isDisabled={isItemDisabled}
                canSelectMultiple={canSelectMultiple}
                onDismissError={onDismissError}
                onSelectionButtonPress={onSelectionButtonPress}
                shouldSingleExecuteRowSelect={shouldSingleExecuteRowSelect}
                titleNumberOfLines={titleNumberOfLines}
                alternateTextNumberOfLines={alternateNumberOfSupportedLines}
                shouldIgnoreFocus={shouldIgnoreFocus}
                singleExecution={singleExecution}
                shouldSyncFocus={!isTextInputFocusedRef.current && isKeyboardNavigating}
                shouldDisableHoverStyle={shouldDisableHoverStyle}
                isFirstItem={index === 0}
                isLastItem={index === data.length - 1}
                shouldPreventEnterKeySubmit={!disableKeyboardShortcuts}
                selectionButtonPosition={selectionButtonPosition}
                shouldUseOptionRole={shouldUseOptionRole}
            />
        );
    };

    const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (keyboardListenerRef.current) {
                keyboardListenerRef.current.remove();
                keyboardListenerRef.current = null;
            }
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
                scrollTimeoutRef.current = null;
            }
        };
    }, []);

    // The function scrolls to the focused input to prevent keyboard occlusion.
    // It ensures the entire list item is visible, not just the input field.
    // Added specifically for SplitExpensePage
    const scrollToFocusedInput = (item: ListItem) => {
        if (!listRef.current) {
            return;
        }

        // Clear any existing timer and listener before starting new ones
        if (scrollTimeoutRef.current) {
            clearTimeout(scrollTimeoutRef.current);
        }
        if (keyboardListenerRef.current) {
            keyboardListenerRef.current.remove();
        }

        const performScroll = () => {
            const index = data.findIndex((dataItem) => dataItem.keyForList === item.keyForList);
            if (index === -1) {
                return;
            }
            // Use scrollToIndex with viewPosition 0.5 to center the item in the visible area
            // This ensures the item is visible above the keyboard
            listRef.current?.scrollToIndex({index, animated: true, viewPosition: 0.5});
        };

        // Wait for keyboard to fully appear, then scroll
        keyboardListenerRef.current = Keyboard.addListener('keyboardDidShow', () => {
            keyboardListenerRef.current?.remove();
            keyboardListenerRef.current = null;
            // Clear fallback timeout since keyboard event fired
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
                scrollTimeoutRef.current = null;
            }
            // Add small delay after keyboard is shown for layout to settle
            scrollTimeoutRef.current = setTimeout(performScroll, CONST.ANIMATION_IN_TIMING);
        });

        // Fallback timeout in case keyboard event doesn't fire (e.g., keyboard already open)
        scrollTimeoutRef.current = setTimeout(() => {
            keyboardListenerRef.current?.remove();
            keyboardListenerRef.current = null;
            performScroll();
        }, CONST.ANIMATED_TRANSITION);
    };

    const scrollAndHighlightItem = (items: string[]) => {
        const newItemsToHighlight = new Set<string>(items);

        if (deepEqual(itemsToHighlight, newItemsToHighlight)) {
            return;
        }

        const index = data.findIndex((option) => newItemsToHighlight.has(option.keyForList));
        scrollToIndex(index);
        setItemsToHighlight(newItemsToHighlight);

        if (itemFocusTimeoutRef.current) {
            clearTimeout(itemFocusTimeoutRef.current);
        }
        itemFocusTimeoutRef.current = setTimeout(() => {
            setItemsToHighlight(null);
        }, ANIMATED_HIGHLIGHT_DURATION);
    };

    const updateFocusedIndex = (newFocusedIndex: number, shouldScroll = false) => {
        if (newFocusedIndex < 0 || newFocusedIndex >= data.length) {
            return;
        }
        setFocusedIndex(newFocusedIndex);
        if (shouldScroll) {
            scrollToIndex(newFocusedIndex);
        }
    };

    useSelectedItemFocusSync({
        data,
        initiallyFocusedItemKey,
        isItemSelected,
        focusedIndex,
        searchValue: syncedSearchValue,
        setFocusedIndex,
    });

    // A search input inside the list sits in the list header above the first row, so scrolling to that row would move the
    // input off screen while the user types in it.
    const scrollToTop = textInputOptions?.shouldBeInsideList ? () => listRef.current?.scrollToOffset({offset: 0, animated: false}) : undefined;

    useSearchFocusSync({
        searchValue: syncedSearchValue,
        data,
        selectedOptionsCount: dataDetails.selectedOptions.length,
        isItemSelected,
        canSelectMultiple,
        shouldUpdateFocusedIndex,
        scrollToIndex,
        setFocusedIndex,
        scrollToTop,
    });

    useEffect(() => {
        if (!itemFocusTimeoutRef.current) {
            return;
        }
        clearTimeout(itemFocusTimeoutRef.current);
    }, []);

    const handleSelectAll = () => {
        onSelectAll?.();
        if (shouldShowTextInput && shouldPreventDefaultFocusOnSelectRow) {
            focusTextInput();
        }
    };

    useImperativeHandle(ref, () => ({scrollAndHighlightItem, scrollToIndex, updateFocusedIndex, scrollToFocusedInput, focusTextInput}), [
        focusTextInput,
        scrollAndHighlightItem,
        scrollToIndex,
        scrollToFocusedInput,
        updateFocusedIndex,
    ]);

    const header = (
        <ListHeader
            dataDetails={dataDetails}
            customListHeader={customListHeader}
            canSelectMultiple={canSelectMultiple}
            onSelectAll={handleSelectAll}
            headerStyle={style?.listHeaderWrapperStyle}
            selectAllTextStyle={style?.listHeaderSelectAllTextStyle}
            shouldShowSelectAllButton={!!onSelectAll}
            shouldPreventDefaultFocusOnSelectRow={shouldPreventDefaultFocusOnSelectRow}
            selectAllAccessibilityLabel={selectAllAccessibilityLabel}
            selectionButtonPosition={selectionButtonPosition}
        />
    );

    const footer = (
        <Footer<ListItem>
            footerContent={footerContent}
            confirmButtonOptions={confirmButtonOptions}
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
        />
    );

    const shouldShowEmptyState = data.length === 0 && (!!shouldShowLoadingPlaceholder || shouldShowListEmptyContent);
    const isFooterInsideList = shouldFooterBeInsideList && !shouldShowEmptyState;

    return (
        <View
            ref={containerRef}
            style={[styles.flex1, addBottomSafeAreaPadding && !hasFooter && paddingBottomStyle, style?.containerStyle]}
        >
            {textInputComponent({shouldBeInsideList: false})}
            {shouldShowEmptyState ? (
                <SelectionListEmptyState
                    shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                    customLoadingPlaceholder={customLoadingPlaceholder}
                    shouldUseUserSkeletonView={shouldUseUserSkeletonView}
                    shouldShowListEmptyContent={shouldShowListEmptyContent}
                    listEmptyContent={listEmptyContent}
                />
            ) : (
                <>
                    {!shouldHeaderBeInsideList && header}
                    <FlashList
                        role={shouldUseOptionRole ? getListboxRole(canSelectMultiple) : undefined}
                        data={data}
                        renderItem={renderItem}
                        ref={listRef}
                        // FlashList can pass a stale index here while its render stack syncs after the dataset shrinks, so item can be undefined.
                        keyExtractor={(item, index) => item?.keyForList ?? index.toString()}
                        extraData={extraData}
                        ListFooterComponent={
                            isFooterInsideList ? (
                                <>
                                    {listFooterContent}
                                    {footer}
                                </>
                            ) : (
                                listFooterContent
                            )
                        }
                        ListFooterComponentStyle={style?.listFooterContentStyle}
                        scrollEnabled={scrollEnabled}
                        indicatorStyle="white"
                        keyboardShouldPersistTaps="always"
                        showsVerticalScrollIndicator={showScrollIndicator}
                        onEndReached={onEndReached}
                        onEndReachedThreshold={onEndReachedThreshold}
                        testID="selection-list"
                        style={style?.listStyle}
                        contentContainerStyle={[styles.pb3, style?.contentContainerStyle]}
                        initialScrollIndex={shouldScrollToFocusedIndexOnMount ? initialFocusedIndex : undefined}
                        onScrollBeginDrag={onScrollBeginDrag}
                        onScroll={recordScrollForFrameDrops}
                        maintainVisibleContentPosition={{disabled: disableMaintainingScrollPosition}}
                        ListHeaderComponent={
                            <>
                                {customListHeaderContent}
                                {textInputComponent({shouldBeInsideList: true})}
                                {shouldHeaderBeInsideList && header}
                            </>
                        }
                    />
                    {children}
                </>
            )}

            {!isFooterInsideList && footer}
        </View>
    );
}

function BaseSelectionList<TItem extends ListItem>(props: SelectionListProps<TItem>) {
    return <BaseSelectionListImpl {...(props as unknown as SelectionListProps<ListItem>)} />;
}

export default BaseSelectionList;
