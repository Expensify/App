import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import Footer from '@components/SelectionList/components/Footer';
import SelectionListEmptyState from '@components/SelectionList/components/SelectionListEmptyState';
import TextInput from '@components/SelectionList/components/TextInput';
import useFlattenedSections, {isItemSelected, shouldTreatItemAsDisabled} from '@components/SelectionList/hooks/useFlattenedSections';
import useScrollToFocusedInput from '@components/SelectionList/hooks/useScrollToFocusedInput';
import useSearchFocusSync from '@components/SelectionList/hooks/useSearchFocusSync';
import useSelectedItemFocusSync from '@components/SelectionList/hooks/useSelectedItemFocusSync';
import useSelectionListKeyboardFocus from '@components/SelectionList/hooks/useSelectionListKeyboardFocus';
import useSelectionListScroll from '@components/SelectionList/hooks/useSelectionListScroll';
import useSelectionListShortcuts from '@components/SelectionList/hooks/useSelectionListShortcuts';
import useSelectionListTextInput from '@components/SelectionList/hooks/useSelectionListTextInput';
import ListItemRenderer from '@components/SelectionList/ListItem/ListItemRenderer';
import focusTextInputRef from '@components/SelectionList/utils/focusTextInputRef';
import {getListboxRole} from '@components/SelectionList/utils/getListboxRole';
import Text from '@components/Text';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardState from '@hooks/useKeyboardState';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useScrollEnabled from '@hooks/useScrollEnabled';
import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

import type {FlashListRef, ListRenderItemInfo} from '@shopify/flash-list';
import type {ValueOf} from 'type-fest';

import {useIsFocused} from '@react-navigation/native';
import {FlashList} from '@shopify/flash-list';
import React, {useContext, useImperativeHandle, useRef} from 'react';
import {TextInput as RNTextInput, View} from 'react-native';

import type {FlattenedItem, ListItem, SelectionListWithSectionsProps} from './types';

import {SelectionListViewportContext} from './SelectionListRoot';

function getItemType(item: FlattenedItem<ListItem>): ValueOf<typeof CONST.SECTION_LIST_ITEM_TYPE> {
    return item?.type ?? CONST.SECTION_LIST_ITEM_TYPE.ROW;
}

/**
 * FlashList can pass a stale index here while its render stack syncs after the dataset shrinks, so item can be undefined.
 * This happens e.g. when the data shrinks while the list is hidden by <Activity>, because the hidden list's disposed
 * RecyclerViewManager keeps its old engaged indices.
 */
function keyExtractor(item: FlattenedItem<ListItem> | undefined, index: number): string {
    if (!item) {
        return index.toString();
    }
    return 'flatListKey' in item ? item.flatListKey : item.keyForList;
}

/**
 * FlashList paints its first frame in batches of `initialDrawBatchSize ** ceil(pass / 5)` rows, re-measuring every
 * mounted row on each pass. Rows stay at opacity 0 until that ends, so a bigger batch only means fewer passes.
 */
const FLASH_LIST_OVERRIDE_PROPS = {initialDrawBatchSize: 8};

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function BaseSelectionListWithSectionsImpl({
    sections,
    ref,
    ListItem,
    textInputOptions,
    searchValueForFocusSync,
    initiallyFocusedItemKey,
    confirmButtonOptions,
    initialScrollIndex,
    onLayout,
    onSelectRow,
    onDismissError,
    onScroll,
    onScrollBeginDrag,
    keyboardShouldPersistTaps = 'always',
    onEndReached,
    onEndReachedThreshold,
    customListHeaderContent,
    customHeaderContent,
    listEmptyContent,
    footerContent,
    listFooterContent,
    style,
    addBottomSafeAreaPadding,
    isLoadingNewOptions,
    canSelectMultiple = false,
    shouldShowLoadingPlaceholder = false,
    shouldShowListEmptyContent = true,
    shouldShowTooltips = true,
    disableKeyboardShortcuts = false,
    shouldShowTextInput,
    shouldIgnoreFocus = false,
    shouldStopPropagation = false,
    shouldDebounceScrolling = false,
    shouldUpdateFocusedIndex = false,
    shouldScrollToFocusedIndex = true,
    shouldHighlightInitiallyFocusedItem = false,
    shouldClearInputOnSelect = true,
    shouldSingleExecuteRowSelect = false,
    shouldPreventDefaultFocusOnSelectRow = false,
    shouldPreventAutoScrollOnSelect = false,
    shouldAllowArrowUpToSearchInput = false,
    titleNumberOfLines,
    shouldDisableHoverStyle,
    selectionButtonPosition,
    shouldFooterBeInsideList = false,
    setShouldDisableHoverStyle = () => {},
    shouldUseOptionRole = true,
}: SelectionListWithSectionsProps<ListItem>) {
    const interactionRefs = useContext(SelectionListViewportContext);
    const styles = useThemeStyles();
    const isScreenFocused = useIsFocused();
    const scrollEnabled = useScrollEnabled();
    const {singleExecution} = useSingleExecution();
    const {isKeyboardShown} = useKeyboardState();

    // In edge-to-edge mode the screen only avoids the keyboard above the bottom safe area, so the list has to keep its padding.
    const isKeyboardOffsettingBottomSafeAreaPadding = useContext(ScreenWrapperStatusContext)?.isKeyboardOffsettingBottomSafeAreaPadding ?? false;
    const shouldDropSafeAreaPaddingForKeyboard = isKeyboardShown && !isKeyboardOffsettingBottomSafeAreaPadding;
    const {safeAreaPaddingBottomStyle} = useSafeAreaPaddings();
    const triggerScrollEvent = useScrollEventEmitter();
    const hasFooter = !!footerContent || !!confirmButtonOptions?.showButton;

    // Without a footer, the list itself has to stay clear of the bottom safe area and of the sticky offline indicator.
    const paddingBottomStyle = useBottomSafeSafeAreaPaddingStyle({
        addOfflineIndicatorBottomSafeAreaPadding: !!addBottomSafeAreaPadding && !hasFooter,
        style: shouldDropSafeAreaPaddingForKeyboard || hasFooter ? undefined : safeAreaPaddingBottomStyle,
    });

    const {flattenedData, disabledIndexes, itemsCount, selectedItems, initialFocusedIndex, firstFocusableIndex} = useFlattenedSections(sections, initiallyFocusedItemKey);

    // FlashList treats any defined initialScrollIndex as a scroll target and recomputes every layout on each
    // progressive pass. `initialFocusedIndex` is -1 when nothing is focused, which is not a scroll target.
    const targetScrollIndex = initialScrollIndex ?? (initialFocusedIndex < 0 ? undefined : initialFocusedIndex);
    const listRef = useRef<FlashListRef<FlattenedItem<ListItem>> | null>(null);
    const {scrollToIndex, debouncedScrollToIndex} = useSelectionListScroll(listRef, flattenedData);
    const {containerRef, trackScrollOffset, scrollInputIntoView, scrollToReveal} = useScrollToFocusedInput(listRef);

    const {
        focusedIndex: keyboardFocusedIndex,
        setFocusedIndex,
        isKeyboardNavigating,
        setHasKeyBeenPressed,
    } = useSelectionListKeyboardFocus({
        initialFocusedIndex,
        maxIndex: flattenedData.length - 1,
        disabledIndexes,
        isActive: isScreenFocused && itemsCount > 0,
        isFocused: isScreenFocused,
        shouldScrollToFocusedIndex,
        shouldDebounceScrolling,
        scrollToIndex,
        debouncedScrollToIndex,
        announceProgrammaticScroll: () => listRef.current?.announceProgrammaticScroll(),
        setShouldDisableHoverStyle,
        shouldAllowArrowUpToSearchInput,
        onArrowUpToSearchInput: focusSearchInputFromList,
        // The search field is a sibling of the viewport in a compound list.
        containerRef: interactionRefs?.rootRef ?? containerRef,
    });

    const syncedSearchValue = searchValueForFocusSync ?? textInputOptions?.value;
    useSelectedItemFocusSync({
        data: flattenedData,
        initiallyFocusedItemKey,
        isItemSelected,
        focusedIndex: keyboardFocusedIndex,
        searchValue: syncedSearchValue,
        setFocusedIndex,
    });

    const searchFocusedIndex = useSearchFocusSync({
        searchValue: syncedSearchValue,
        data: flattenedData,
        selectedOptionsCount: selectedItems.length,
        isItemSelected,
        canSelectMultiple,
        shouldUpdateFocusedIndex,
        scrollToIndex,
        setFocusedIndex,
        firstFocusableIndex,
    });
    const focusedIndex = (interactionRefs ? searchFocusedIndex : undefined) ?? keyboardFocusedIndex;

    const {innerTextInputRef, isTextInputFocusedRef: isLegacyInputFocusedRef, focusTextInput: focusLegacyInput, textInputKeyPress} = useSelectionListTextInput(setHasKeyBeenPressed);
    const isTextInputFocusedRef = interactionRefs?.isTextInputFocusedRef ?? isLegacyInputFocusedRef;

    function focusTextInput() {
        if (interactionRefs) {
            focusTextInputRef(interactionRefs.inputRef.current);
            return;
        }
        focusLegacyInput();
    }

    // A Tab-focused row keeps DOM focus after ArrowUp clears the focused index, so move it back to the search input
    function focusSearchInputFromList() {
        focusTextInput();
    }

    const getFocusedItem = (): ListItem | undefined => {
        if (focusedIndex < 0 || focusedIndex >= flattenedData.length) {
            return;
        }
        const item = flattenedData.at(focusedIndex);
        if (!item || shouldTreatItemAsDisabled(item)) {
            return;
        }
        return item;
    };

    const selectRow = (item: ListItem, indexToFocus?: number) => {
        if (!isScreenFocused) {
            return;
        }
        if (canSelectMultiple) {
            if (!shouldPreventAutoScrollOnSelect && sections.length > 1 && !isItemSelected(item)) {
                scrollToIndex(0);
            }

            if (shouldShowTextInput && shouldClearInputOnSelect) {
                textInputOptions?.onChangeText?.('');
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

    const selectFocusedItem = () => {
        const focusedItem = getFocusedItem();
        if (!isScreenFocused || !focusedItem || focusedItem.isInteractive === false) {
            return false;
        }
        selectRow(focusedItem);
        return true;
    };

    const submitSearchResult = (submittedQuery?: string) => {
        const inputQuery = submittedQuery ?? interactionRefs?.inputQueryRef.current;
        // The input commits ahead of the viewport; don't select a row from the earlier query.
        if (inputQuery !== undefined && inputQuery !== (syncedSearchValue ?? '')) {
            return;
        }
        const input = interactionRefs?.inputRef.current;
        if (selectFocusedItem() && input && 'blur' in input && typeof input.blur === 'function') {
            input.blur();
        }
    };

    useImperativeHandle(interactionRefs?.viewportRef, () => ({
        submitFocusedRow: submitSearchResult,
        handleSearchKeyPress: textInputKeyPress,
    }));

    const clearInputAfterSelect = () => {
        textInputOptions?.onChangeText?.('');
    };

    const updateAndScrollToFocusedIndex = (index: number, shouldScroll = true) => {
        setFocusedIndex(index);
        if (shouldScroll) {
            scrollToIndex(index);
        }
    };

    /**
     * Handles isTextInputFocusedRef value when using external TextInput, so external TextInput does not lose focus when typing in it.
     */
    const updateExternalTextInputFocus = (isTextInputFocused: boolean) => {
        isLegacyInputFocusedRef.current = isTextInputFocused;
    };

    useImperativeHandle(
        ref,
        () => ({
            focusTextInput,
            scrollToIndex,
            clearInputAfterSelect,
            updateAndScrollToFocusedIndex,
            updateExternalTextInputFocus,
            getFocusedOption: getFocusedItem,
            scrollInputIntoView,
            scrollToReveal,
        }),
        [focusTextInput, scrollToIndex, clearInputAfterSelect, updateAndScrollToFocusedIndex, updateExternalTextInputFocus, getFocusedItem, scrollInputIntoView, scrollToReveal],
    );

    const hasSelectedItems = selectedItems.length > 0;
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
    const viewportRef = interactionRefs?.viewportRef;
    // A desktop shortcut subscribed before a transition can still run after the new rows commit.
    const submitCommittedFocusedRow = () => viewportRef?.current?.submitFocusedRow();
    const isSearchInputTarget = (event: WebKeyboardEvent | undefined) => {
        const input = interactionRefs?.inputRef.current;
        if (event && 'target' in event) {
            return !!input && event.target === input;
        }
        // Native hardware shortcuts do not carry a DOM event. Ask the input whether it owns focus.
        if (input && RNTextInput.State.currentlyFocusedInput() === input) {
            return true;
        }
        return interactionRefs?.isTextInputFocusedRef.current ?? false;
    };

    useSelectionListShortcuts({
        selectFocusedItem: viewportRef ? submitCommittedFocusedRow : selectFocusedItem,
        getFocusedOption: getFocusedItem,
        confirmButtonOptions,
        isActive: isScreenFocused,
        focusedIndex: shouldSelectOnEnter ? focusedIndex : -1,
        isSearchInputTarget: interactionRefs ? isSearchInputTarget : undefined,
        disableKeyboardShortcuts,
        shouldStopPropagation,
        shouldBubble: itemsCount > 0 && !getFocusedItem(),
    });

    const textInputComponent = () => {
        if (!shouldShowTextInput) {
            return null;
        }
        return (
            <TextInput
                ref={innerTextInputRef}
                focusTextInput={focusLegacyInput}
                shouldShowTextInput={shouldShowTextInput}
                onKeyPress={textInputKeyPress}
                accessibilityLabel={textInputOptions?.label}
                options={textInputOptions}
                onSubmit={selectFocusedItem}
                onPress={shouldAllowArrowUpToSearchInput ? () => setFocusedIndex(-1) : undefined}
                dataLength={itemsCount}
                isLoading={isLoadingNewOptions}
                onFocusChange={updateExternalTextInputFocus}
                shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                isLoadingNewOptions={isLoadingNewOptions}
            />
        );
    };

    const renderItem = ({item, index}: ListRenderItemInfo<FlattenedItem<ListItem>>) => {
        if (!item) {
            return null;
        }

        switch (item.type) {
            case CONST.SECTION_LIST_ITEM_TYPE.HEADER: {
                if (item.customHeader) {
                    return item.customHeader;
                }

                return (
                    <View style={[styles.optionsListSectionHeader, styles.justifyContentCenter]}>
                        <Text style={[styles.ph5, styles.textLabelSupporting, style?.sectionTitleStyles]}>{item.title}</Text>
                    </View>
                );
            }
            case CONST.SECTION_LIST_ITEM_TYPE.ROW: {
                const isItemFocused = index === focusedIndex;
                const isItemVisuallyFocused = isItemFocused && (shouldHighlightInitiallyFocusedItem || isKeyboardNavigating);
                const isDisabled = !!item.isDisabled && !item.isSelected;

                return (
                    <ListItemRenderer
                        ListItem={ListItem}
                        selectRow={selectRow}
                        showTooltip={shouldShowTooltips}
                        item={item}
                        index={index}
                        normalizedIndex={index}
                        isFocused={isItemFocused}
                        isFocusVisible={isItemVisuallyFocused}
                        isDisabled={isDisabled}
                        canSelectMultiple={canSelectMultiple}
                        shouldSingleExecuteRowSelect={shouldSingleExecuteRowSelect}
                        onDismissError={onDismissError}
                        setFocusedIndex={setFocusedIndex}
                        singleExecution={singleExecution}
                        shouldSyncFocus={!isTextInputFocusedRef.current && isKeyboardNavigating}
                        shouldIgnoreFocus={shouldIgnoreFocus}
                        titleNumberOfLines={titleNumberOfLines}
                        shouldDisableHoverStyle={shouldDisableHoverStyle}
                        selectionButtonPosition={selectionButtonPosition}
                        shouldPreventEnterKeySubmit={!disableKeyboardShortcuts}
                        shouldUseOptionRole={shouldUseOptionRole}
                    />
                );
            }
            default:
                return null;
        }
    };

    // Footer renders nothing when there is no footer content and no confirm button
    const footer = (
        <Footer<ListItem>
            footerContent={footerContent}
            confirmButtonOptions={confirmButtonOptions}
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
        />
    );

    const shouldShowEmptyState = itemsCount === 0 && (shouldShowLoadingPlaceholder || shouldShowListEmptyContent);
    const isFooterInsideList = shouldFooterBeInsideList && !shouldShowEmptyState;

    const content = (
        <View
            ref={containerRef}
            style={[styles.flex1, addBottomSafeAreaPadding && paddingBottomStyle, style?.containerStyle]}
            onLayout={onLayout}
        >
            {textInputComponent()}
            {customHeaderContent}
            {shouldShowEmptyState ? (
                <SelectionListEmptyState
                    shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                    shouldShowListEmptyContent={shouldShowListEmptyContent}
                    listEmptyContent={listEmptyContent}
                />
            ) : (
                <FlashList
                    role={shouldUseOptionRole ? getListboxRole(canSelectMultiple) : undefined}
                    data={flattenedData}
                    renderItem={renderItem}
                    ref={listRef}
                    extraData={flattenedData.length}
                    getItemType={getItemType}
                    initialScrollIndex={targetScrollIndex}
                    overrideProps={FLASH_LIST_OVERRIDE_PROPS}
                    keyExtractor={keyExtractor}
                    onEndReached={onEndReached}
                    onEndReachedThreshold={onEndReachedThreshold}
                    onScrollBeginDrag={onScrollBeginDrag}
                    scrollEnabled={scrollEnabled}
                    onScroll={(event) => {
                        trackScrollOffset(event);
                        onScroll?.();
                        triggerScrollEvent();
                    }}
                    indicatorStyle="white"
                    showsVerticalScrollIndicator
                    keyboardShouldPersistTaps={keyboardShouldPersistTaps}
                    ListHeaderComponent={customListHeaderContent}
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
                    style={style?.listStyle}
                    contentContainerStyle={style?.contentContainerStyle}
                    maintainVisibleContentPosition={{disabled: true}}
                />
            )}
            {!isFooterInsideList && footer}
        </View>
    );
    // Rows may render a legacy list of their own; it must not register as this viewport.
    return interactionRefs ? <SelectionListViewportContext.Provider value={null}>{content}</SelectionListViewportContext.Provider> : content;
}

// Expose the caller's row type while keeping the implementation non-generic for React Compiler.
const BaseSelectionListWithSections = BaseSelectionListWithSectionsImpl as <TItem extends ListItem>(props: SelectionListWithSectionsProps<TItem>) => React.JSX.Element;

export default BaseSelectionListWithSections;
