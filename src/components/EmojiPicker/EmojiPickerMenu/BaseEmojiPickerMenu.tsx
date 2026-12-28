import CategoryShortcutBar from '@components/EmojiPicker/CategoryShortcutBar';
import EmojiSkinToneList from '@components/EmojiPicker/EmojiSkinToneList';
import Text from '@components/Text';

import useDebouncedAccessibilityAnnouncement from '@hooks/useDebouncedAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {EmojiPickerList, EmojiPickerListItem, HeaderIndices} from '@libs/EmojiUtils';

import CONST from '@src/CONST';

import type {FlashListRef, ListRenderItem} from '@shopify/flash-list';
import type {ForwardedRef} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {FlashList} from '@shopify/flash-list';
import React from 'react';
import {View} from 'react-native';

type BaseEmojiPickerMenuProps = {
    /** Indicates if the emoji list is filtered or not */
    isFiltered: boolean;

    headerEmojis: HeaderIndices[];

    /** Function to scroll to a specific header in the emoji list */
    scrollToHeader: (headerIndex: number) => void;

    /** The index of the currently selected category header */
    selectedHeaderIndex?: number | null;

    listWrapperStyle?: StyleProp<ViewStyle>;
    data: EmojiPickerList;

    /** Distance beyond the viewport that FlashList renders in advance, in dp on native and px on web. */
    drawDistance?: number;

    renderItem: ListRenderItem<EmojiPickerListItem>;
    extraData?: Array<EmojiPickerList | OnyxEntry<string | number> | ((skinTone: number) => void)>;
    stickyHeaderIndices?: number[];
    alwaysBounceVertical?: boolean;
    onMomentumScrollEnd?: () => void;

    /** The current search input value, used for accessibility re-announcements */
    searchValue?: string;

    ref?: ForwardedRef<FlashListRef<EmojiPickerListItem>>;
};

/**
 * Improves FlashList's recycling when there are different types of items
 */
const getItemType = (item: EmojiPickerListItem): string | undefined => {
    // item is undefined only when list is empty
    if (!item) {
        return;
    }

    if ('name' in item && item.name) {
        return CONST.EMOJI_PICKER_ITEM_TYPES.EMOJI;
    }
    if ('header' in item && item.header) {
        return CONST.EMOJI_PICKER_ITEM_TYPES.HEADER;
    }

    return CONST.EMOJI_PICKER_ITEM_TYPES.SPACER;
};

/**
 * Return a unique key for each emoji item
 *
 */
const keyExtractor = (item: EmojiPickerListItem, index: number): string => `emoji_picker_${item.code}_${index}`;

/**
 * Renders the list empty component
 */
function ListEmptyComponent({searchValue}: {searchValue?: string}) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const noResultsFoundText = translate('common.noResultsFound');

    useDebouncedAccessibilityAnnouncement(noResultsFoundText, true, searchValue ?? '');

    return (
        <Text
            style={[styles.textLabel, styles.colorMuted]}
            aria-hidden
        >
            {noResultsFoundText}
        </Text>
    );
}

function BaseEmojiPickerMenu({
    headerEmojis,
    scrollToHeader,
    selectedHeaderIndex = null,
    isFiltered,
    listWrapperStyle = [],
    data,
    drawDistance = CONST.EMOJI_DRAW_AMOUNT,
    renderItem,
    stickyHeaderIndices = [],
    extraData = [],
    alwaysBounceVertical = false,
    onMomentumScrollEnd,
    searchValue,
    ref,
}: BaseEmojiPickerMenuProps) {
    const styles = useThemeStyles();
    return (
        <>
            {!isFiltered && (
                <CategoryShortcutBar
                    headerEmojis={headerEmojis}
                    selectedIndex={selectedHeaderIndex}
                    onPress={scrollToHeader}
                />
            )}
            <View style={listWrapperStyle}>
                <FlashList
                    ref={ref}
                    keyboardShouldPersistTaps="handled"
                    data={data}
                    drawDistance={drawDistance}
                    renderItem={renderItem}
                    keyExtractor={keyExtractor}
                    numColumns={CONST.EMOJI_NUM_PER_ROW}
                    stickyHeaderIndices={stickyHeaderIndices}
                    ListEmptyComponent={<ListEmptyComponent searchValue={searchValue} />}
                    alwaysBounceVertical={alwaysBounceVertical}
                    contentContainerStyle={styles.ph4}
                    extraData={extraData}
                    getItemType={getItemType}
                    onMomentumScrollEnd={onMomentumScrollEnd}
                    overrideProps={{
                        // scrollPaddingTop set to consider sticky header while scrolling, https://github.com/Expensify/App/issues/36883
                        style: {
                            minHeight: 1,
                            minWidth: 1,
                            scrollPaddingTop: isFiltered ? 0 : CONST.EMOJI_PICKER_ITEM_HEIGHT,
                        },
                    }}
                    scrollEnabled={data.length > 0}
                />
            </View>
            <EmojiSkinToneList />
        </>
    );
}

export default BaseEmojiPickerMenu;
