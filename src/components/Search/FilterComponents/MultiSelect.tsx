import ActivityIndicator from '@components/ActivityIndicator';
import type {SearchFilterCommonProps} from '@components/Search/types';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import type {ListItem, ListItemProps} from '@components/SelectionList/ListItem/types';
import type {TextInputOptions} from '@components/SelectionList/types';
import Tooltip from '@components/Tooltip';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialValue from '@hooks/useInitialValue';
import useLocalize from '@hooks/useLocalize';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';

import CONST from '@src/CONST';
import type {Icon} from '@src/types/onyx/OnyxCommon';

import type {ReactNode} from 'react';

import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

import ListFilterView from './ListFilterViewWrapper';

// Cover lists such as currencies while keeping large workspace lists off the typing path.
const MAX_LOCAL_OPTIONS_WITHOUT_DEBOUNCE = 250;

type MultiSelectItem<T> = {
    text: string;
    value: T;
    icons?: Icon[];
    leftElement?: ReactNode;
    searchableText?: string;
    isDisabled?: boolean;
    tooltipText?: string;

    /** Overrides the row's spoken label without changing its visible text. */
    accessibilityLabel?: string;

    /** Optional supporting text rendered on a second line beneath `text` */
    alternateText?: string;
};

type MultiSelectProps<T> = SearchFilterCommonProps<Array<MultiSelectItem<T>>> & {
    items: Array<MultiSelectItem<T>>;

    /** Whether the search input should be displayed. */
    isSearchable?: boolean;

    itemHeight?: number;

    /** Search input placeholder. Defaults to 'common.search' when not provided. */
    searchPlaceholder?: string;

    /** Whether the data for the popover is loading */
    loading?: boolean;

    shouldShowLoadingPlaceholder?: boolean;

    /** Called when the scroll position gets near the end of the list */
    onEndReached?: () => void;

    /** How far from the end the bottom edge of the list must be to trigger onEndReached */
    onEndReachedThreshold?: number;

    /** Called when the debounced search term changes */
    onSearchChange?: (searchTerm: string) => void;

    /** Whether more items are being loaded (shows spinner at bottom of list) */
    isLoadingMore?: boolean;

    /** Whether a server search is in progress (shows a centered spinner in the list area) */
    isSearching?: boolean;
};

type MultiSelectFilterListItemData = ListItem & {
    tooltipText?: string;
};

function MultiSelectFilterListItem(props: ListItemProps<MultiSelectFilterListItemData>) {
    // SelectionList leaves selected items enabled for removal, but required items must stay disabled.
    const row = (
        <MultiSelectListItem
            {...props}
            isDisabled={props.isDisabled || !!props.item.isDisabled}
        />
    );
    if (!props.item.tooltipText) {
        return row;
    }

    return (
        <Tooltip
            text={props.item.tooltipText}
            shouldUseNativeHoverEvents
        >
            <View>{row}</View>
        </Tooltip>
    );
}

function MultiSelect<T extends string>({
    loading,
    shouldShowLoadingPlaceholder,
    value,
    items,
    isSearchable,
    isNegatable,
    itemHeight,
    searchPlaceholder,
    selectionListTextInputStyle,
    selectionListStyle,
    autoFocus,
    footer,
    onChange,
    onEndReached,
    onEndReachedThreshold,
    onSearchChange,
    isLoadingMore,
    isSearching,
}: MultiSelectProps<T>) {
    const theme = useTheme();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [selectedItems, setSelectedItems] = useState(value);
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');

    const notifySearchChange = useEffectEvent((term: string) => {
        onSearchChange?.(term);
    });

    const isFirstRender = useRef(true);
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        notifySearchChange(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    // Snapshot the values selected when the filter first opened so they can be floated to the top of a long list on
    // first render without repinning rows that are toggled afterwards.
    // moveInitialSelectionToTop gates on the *unfiltered* items length so the decision doesn't flip as the user types,
    // and reordering before filtering keeps the pinned items on top among the results that still match.
    const initialSelectedValues = useInitialValue(() => value.map((item) => item.value));
    const orderedItems = moveInitialSelectionToTop(items, initialSelectedValues);

    // Keep keyboard selection in sync with the query for small local lists.
    const shouldDebounce = !!onSearchChange || items.length > MAX_LOCAL_OPTIONS_WITHOUT_DEBOUNCE;
    const searchLower = (shouldDebounce ? debouncedSearchTerm : searchTerm).toLowerCase();
    // When onSearchChange is provided, the parent handles filtering (server-side search)
    const filteredItems =
        isSearchable && !onSearchChange
            ? orderedItems.filter((item) => item.text.toLowerCase().includes(searchLower) || item.searchableText?.toLowerCase().includes(searchLower))
            : orderedItems;
    const selectedValues = new Set(selectedItems.map((selectedItem) => selectedItem.value));
    const listData: MultiSelectFilterListItemData[] = filteredItems.map((item) => ({
        text: item.text,
        alternateText: item.alternateText,
        accessibilityLabel: item.accessibilityLabel,
        keyForList: item.value,
        isSelected: selectedValues.has(item.value),
        icons: item.icons,
        leftElement: item.leftElement,
        isDisabled: item.isDisabled,
        tooltipText: item.tooltipText,
        // Without vertical padding a two line title still fits the estimated row height
        itemStyle: item.alternateText ? undefined : styles.pv0,
    }));

    const shouldShowSearchSpinner = isSearching && listData.length === 0;
    const headerMessage = isSearchable && listData.length === 0 && !isSearching ? translate('common.noResultsFound') : undefined;

    const updateSelectedItems = (item: ListItem) => {
        if (item.isDisabled) {
            return;
        }

        if (item.isSelected) {
            const newSelectedItems = selectedItems.filter((i) => i.value !== item.keyForList);
            setSelectedItems(newSelectedItems);
            onChange(newSelectedItems);
            return;
        }

        const newItem = items.find((i) => i.value === item.keyForList);

        if (newItem) {
            const newSelectedItems = [...selectedItems, newItem];
            setSelectedItems(newSelectedItems);
            onChange(newSelectedItems);
        }
    };

    const textInputOptions: TextInputOptions = {
        value: searchTerm,
        label: isSearchable ? (searchPlaceholder ?? translate('common.search')) : undefined,
        onChangeText: setSearchTerm,
        headerMessage,
        style: {
            containerStyle: selectionListTextInputStyle,
        },
        disableAutoFocus: !autoFocus,
    };

    const renderCenteredSpinner = () => (
        <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter, styles.pv4]}>
            <ActivityIndicator
                size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                color={theme.spinner}
            />
        </View>
    );

    const footerContent =
        isLoadingMore || footer ? (
            <>
                {!!isLoadingMore && (
                    <View style={[styles.alignItemsCenter, styles.pv4]}>
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.SMALL}
                            color={theme.spinner}
                        />
                    </View>
                )}
                {footer}
            </>
        ) : undefined;

    return (
        <ListFilterView
            itemCount={listData.length}
            itemHeight={itemHeight}
            isSearchable={isSearchable}
            isNegatable={isNegatable}
        >
            {loading ? (
                renderCenteredSpinner()
            ) : (
                <SelectionList
                    shouldSingleExecuteRowSelect
                    shouldUpdateFocusedIndex
                    shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                    data={listData}
                    ListItem={MultiSelectFilterListItem}
                    titleNumberOfLines={2}
                    onSelectRow={updateSelectedItems}
                    textInputOptions={textInputOptions}
                    style={{contentContainerStyle: [styles.pb0], ...selectionListStyle}}
                    footerContent={footerContent}
                    shouldFooterBeInsideList={shouldFooterBeInsideList}
                    onEndReached={onEndReached}
                    onEndReachedThreshold={onEndReachedThreshold}
                    listEmptyContent={shouldShowSearchSpinner ? renderCenteredSpinner() : undefined}
                    shouldShowListEmptyContent={shouldShowSearchSpinner}
                />
            )}
        </ListFilterView>
    );
}

export type {MultiSelectItem};
export default MultiSelect;
