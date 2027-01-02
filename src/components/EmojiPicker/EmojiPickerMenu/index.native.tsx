import EmojiPickerMenuItem from '@components/EmojiPicker/EmojiPickerMenuItem';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useShouldShowBottomDockedModalAsCard from '@hooks/useShouldShowBottomDockedModalAsCard';
import useSingleExecution from '@hooks/useSingleExecution';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {EmojiPickerListItem} from '@libs/EmojiUtils';
import {getRemovedSkinToneEmoji} from '@libs/EmojiUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ListRenderItem} from '@shopify/flash-list';
import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {AccessibilityInfo, View} from 'react-native';

import type EmojiPickerMenuProps from './types';

import BaseEmojiPickerMenu from './BaseEmojiPickerMenu';
import useEmojiPickerMenu, {useEmojiSearch} from './useEmojiPickerMenu';

function EmojiPickerMenu({onEmojiSelected, activeEmoji}: EmojiPickerMenuProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {windowWidth} = useWindowDimensions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const shouldShowBottomDockedModalAsCard = useShouldShowBottomDockedModalAsCard();
    const {translate} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const {catalogSize, headerEmojis, filteredEmojis, headerIndices, setSearchResults, isListFiltered, preferredSkinTone, listStyle, emojiListRef} = useEmojiPickerMenu();
    const StyleUtils = useStyleUtils();
    const insets = useSafeAreaInsets();
    const hasVerticalBar = useHasVerticalBar();
    const {paddingLeft: safeAreaPaddingLeft, paddingRight: safeAreaPaddingRight} = StyleUtils.getPlatformSafeAreaPadding(insets, {hasVerticalBar});
    // The list and its category headers take their width as a number, so it is worked out from the modal the picker sits
    // in rather than measured: the modal shrinks to fit its content, so a measured width would hold it at that width, and
    // a card shown in landscape would stay a card after rotating to portrait.
    const listWidth = shouldShowBottomDockedModalAsCard ? variables.wideMobileBottomDockedModalMaxWidth : Math.floor(windowWidth - safeAreaPaddingLeft - safeAreaPaddingRight);

    const headerRefs = useRef<Record<number, React.RefObject<ComponentRef<typeof View> | null>>>({});
    const pendingHeaderFocusIndexRef = useRef<number | null>(null);
    const [selectedHeaderIndex, setSelectedHeaderIndex] = useState<number | null>(null);

    const getHeaderRef = (index: number) => {
        if (!headerRefs.current[index]) {
            headerRefs.current[index] = React.createRef<ComponentRef<typeof View>>();
        }
        return headerRefs.current[index];
    };

    const focusHeaderAtIndex = (headerIndex: number) => {
        const headerRef = headerRefs.current[headerIndex];
        if (!headerRef?.current) {
            return false;
        }
        pendingHeaderFocusIndexRef.current = null;
        AccessibilityInfo.sendAccessibilityEvent(headerRef.current, 'focus');
        return true;
    };

    const scheduleHeaderFocus = function schedule(headerIndex: number, attempt = 0) {
        if (pendingHeaderFocusIndexRef.current !== headerIndex) {
            return;
        }
        if (focusHeaderAtIndex(headerIndex)) {
            return;
        }
        if (attempt >= 2) {
            return;
        }
        setTimeout(() => schedule(headerIndex, attempt + 1), CONST.ANIMATED_TRANSITION);
    };

    const handleHeaderLayout = (index: number) => {
        if (pendingHeaderFocusIndexRef.current !== index) {
            return;
        }
        focusHeaderAtIndex(index);
    };

    const {searchText, updateSearch, isLoadingEmojiNames} = useEmojiSearch({
        catalogSize,
        delay: 300,
        onResults: (results) => {
            setSearchResults(results);
            requestAnimationFrame(() => {
                emojiListRef.current?.scrollToOffset({offset: 0, animated: false});
            });
        },
    });

    const scrollToHeader = (headerIndex: number) => {
        const calculatedOffset = Math.floor(headerIndex / CONST.EMOJI_NUM_PER_ROW) * CONST.EMOJI_PICKER_HEADER_HEIGHT;
        setSelectedHeaderIndex(headerIndex);
        pendingHeaderFocusIndexRef.current = headerIndex;
        emojiListRef.current?.scrollToOffset({offset: calculatedOffset, animated: true});
        scheduleHeaderFocus(headerIndex);
    };

    /**
     * Given an emoji item object, render a component based on its type.
     * Items with the code "SPACER" return nothing and are used to fill rows up to 8
     * so that the sticky headers function properly.
     */
    const renderItem: ListRenderItem<EmojiPickerListItem> = ({item, target, index}) => {
        const code = item.code;
        const types = 'types' in item ? item.types : undefined;

        if ('spacer' in item && item.spacer) {
            return null;
        }

        if ('header' in item && item.header) {
            return (
                <View
                    ref={getHeaderRef(index)}
                    accessible
                    accessibilityRole="header"
                    accessibilityLabel={translate(`emojiPicker.headers.${item.code}`)}
                    style={[styles.emojiHeaderContainer, target === 'StickyHeader' ? styles.mh4 : StyleUtils.getWidthStyle(listWidth)]}
                    onLayout={() => handleHeaderLayout(index)}
                >
                    <Text style={styles.textLabelSupporting}>{translate(`emojiPicker.headers.${item.code}`)}</Text>
                </View>
            );
        }

        const emojiCode = typeof preferredSkinTone === 'number' && preferredSkinTone !== -1 && types?.at(preferredSkinTone) ? types.at(preferredSkinTone) : code;
        const shouldEmojiBeHighlighted = !!activeEmoji && getRemovedSkinToneEmoji(emojiCode) === getRemovedSkinToneEmoji(activeEmoji);

        return (
            <EmojiPickerMenuItem
                onPress={singleExecution((emoji) => {
                    if (!('name' in item)) {
                        return;
                    }
                    onEmojiSelected(emoji, item, preferredSkinTone);
                })}
                emoji={emojiCode ?? ''}
                isHighlighted={shouldEmojiBeHighlighted}
            />
        );
    };

    return (
        <View style={[styles.emojiPickerContainer, StyleUtils.getEmojiPickerStyle(shouldUseNarrowLayout)]}>
            <View style={[styles.p4, styles.pb3]}>
                <TextInput
                    placeholder={translate('common.search')}
                    placeholderTextColor={theme.textSupporting}
                    accessibilityLabel={translate('common.search')}
                    role={CONST.ROLE.PRESENTATION}
                    touchableInputWrapperStyle={styles.listSearchInputNarrowWrapper}
                    textInputContainerStyles={[styles.pb0, styles.ph3]}
                    inputStyle={[styles.lineHeightUndefined]}
                    onChangeText={updateSearch}
                    value={searchText}
                    shouldHideClearButton={false}
                    submitBehavior={!isLoadingEmojiNames && filteredEmojis.length > 0 ? 'blurAndSubmit' : 'submit'}
                    sentryLabel={CONST.SENTRY_LABEL.EMOJI_PICKER.SEARCH_INPUT}
                    clearButtonSentryLabel={CONST.SENTRY_LABEL.EMOJI_PICKER.SEARCH_INPUT_CLEAR_BUTTON}
                />
            </View>
            <BaseEmojiPickerMenu
                isFiltered={isLoadingEmojiNames || isListFiltered}
                headerEmojis={headerEmojis}
                selectedHeaderIndex={selectedHeaderIndex}
                scrollToHeader={scrollToHeader}
                listWrapperStyle={[listStyle, StyleUtils.getWidthStyle(listWidth)]}
                ref={emojiListRef}
                data={isLoadingEmojiNames ? undefined : filteredEmojis}
                renderItem={renderItem}
                extraData={[filteredEmojis, preferredSkinTone]}
                stickyHeaderIndices={isLoadingEmojiNames ? [] : headerIndices}
                alwaysBounceVertical={filteredEmojis.length !== 0}
                onMomentumScrollEnd={() => {
                    if (pendingHeaderFocusIndexRef.current == null) {
                        return;
                    }
                    scheduleHeaderFocus(pendingHeaderFocusIndexRef.current);
                }}
                searchValue={searchText}
            />
        </View>
    );
}

export default EmojiPickerMenu;
