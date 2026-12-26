import EmojiPickerMenuItem from '@components/EmojiPicker/EmojiPickerMenuItem';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import isTextInputFocused from '@components/TextInput/BaseTextInput/isTextInputFocused';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useFocusWithoutPan from '@hooks/useFocusWithoutPan';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExecution from '@hooks/useSingleExecution';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {isMobile} from '@libs/Browser';
import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import {getRemovedSkinToneEmoji, prepareEmojiSearch} from '@libs/EmojiUtils';
import type {EmojiPickerListItem} from '@libs/EmojiUtils';
import isEnterWhileComposition from '@libs/KeyboardShortcut/isEnterWhileComposition';
import {shouldAutoFocusOnKeyPress} from '@libs/ReportUtils';

import CONST from '@src/CONST';

import type {ListRenderItem} from '@shopify/flash-list';
import type {ComponentRef} from 'react';

import throttle from 'lodash/throttle';
import React, {useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';

import type EmojiPickerMenuProps from './types';

import BaseEmojiPickerMenu from './BaseEmojiPickerMenu';
import useEmojiPickerMenu from './useEmojiPickerMenu';

const throttleTime = isMobile() ? 200 : 50;

function EmojiPickerMenu({onEmojiSelected, activeEmoji, ref}: EmojiPickerMenuProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {windowWidth} = useWindowDimensions();
    // The compact search input must be sized by the physical device width, not by `shouldUseNarrowLayout`. Using
    // `shouldUseNarrowLayout` would grow the input to the tall mobile size whenever it is rendered inside an
    // RHP/narrow pane on web/desktop, so `isSmallScreenWidth` is intentionally used here to keep it compact.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const {translate, preferredLocale} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const {
        allEmojis,
        headerEmojis,
        headerRowIndices,
        filteredEmojis,
        headerIndices,
        setFilteredEmojis,
        setHeaderIndices,
        isListFiltered,
        suggestEmojis,
        preferredSkinTone,
        listStyle,
        emojiListRef,
        spacersIndexes,
    } = useEmojiPickerMenu();

    const headerRefs = useRef<Record<number, React.RefObject<ComponentRef<typeof View> | null>>>({});
    const pendingHeaderFocusIndexRef = useRef<number | null>(null);
    const [selectedHeaderIndex, setSelectedHeaderIndex] = useState<number | null>(null);

    const getHeaderRef = useCallback((index: number) => {
        if (!headerRefs.current[index]) {
            headerRefs.current[index] = React.createRef<ComponentRef<typeof View>>();
        }
        return headerRefs.current[index];
    }, []);

    const focusHeaderAtIndex = useCallback((headerIndex: number) => {
        const headerRef = headerRefs.current[headerIndex];
        if (!headerRef?.current) {
            return false;
        }
        pendingHeaderFocusIndexRef.current = null;

        headerRef.current.focus();
        return true;
    }, []);

    const scheduleHeaderFocus = useCallback(
        function schedule(headerIndex: number, attempt = 0) {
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
        },
        [focusHeaderAtIndex],
    );

    const handleHeaderLayout = useCallback(
        (index: number) => {
            if (pendingHeaderFocusIndexRef.current !== index) {
                return;
            }
            focusHeaderAtIndex(index);
        },
        [focusHeaderAtIndex],
    );

    // Ref for the emoji search input
    const searchInputRef = useRef<BaseTextInputRef>(null);
    // Only the bottom-docked picker follows the keyboard itself. An anchored one still needs Safari's pan to stay visible.
    useFocusWithoutPan(searchInputRef, isSmallScreenWidth);

    // We want consistent auto focus behavior on input between native and mWeb so we have some auto focus management code that will
    // prevent auto focus when open picker for mobile device
    const shouldFocusInputOnScreenFocus = canFocusInputOnScreenFocus();

    const [searchText, setSearchText] = useState('');
    const [isLoadingEmojiNames, setIsLoadingEmojiNames] = useState(false);
    const pendingSearchRef = useRef<{text: string} | undefined>(undefined);
    const [arePointerEventsDisabled, setArePointerEventsDisabled] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [isUsingKeyboardMovement, setIsUsingKeyboardMovement] = useState(false);
    const [highlightEmoji, setHighlightEmoji] = useState(false);
    const [highlightFirstEmoji, setHighlightFirstEmoji] = useState(false);

    const mouseMoveHandler = useCallback(() => {
        if (!arePointerEventsDisabled) {
            return;
        }
        setArePointerEventsDisabled(false);
    }, [arePointerEventsDisabled]);

    const onFocusedIndexChange = useCallback(
        (newIndex: number) => {
            if (filteredEmojis.length === 0) {
                return;
            }

            if (highlightFirstEmoji) {
                setHighlightFirstEmoji(false);
            }

            if (!isUsingKeyboardMovement) {
                setIsUsingKeyboardMovement(true);
            }

            // If the input is not focused and the new index is out of range, focus the input
            if (newIndex < 0 && !isTextInputFocused(searchInputRef) && shouldFocusInputOnScreenFocus) {
                searchInputRef.current?.focus();
            }
        },
        [filteredEmojis.length, highlightFirstEmoji, isUsingKeyboardMovement, shouldFocusInputOnScreenFocus],
    );

    const disabledIndexes = useMemo(() => (isListFiltered ? [] : [...headerIndices, ...spacersIndexes]), [headerIndices, isListFiltered, spacersIndexes]);

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        maxIndex: filteredEmojis.length - 1,
        // Spacers indexes need to be disabled so that the arrow keys don't focus them. All headers are hidden when list is filtered
        disabledIndexes,
        itemsPerRow: CONST.EMOJI_NUM_PER_ROW,
        initialFocusedIndex: -1,
        disableCyclicTraversal: true,
        onFocusedIndexChange,
        allowHorizontalArrowKeys: !isFocused,
        // We pass true without checking visibility of the component because if the popover is not visible this picker won't be mounted
        isActive: true,
        allowNegativeIndexes: true,
    });

    const applyFilter = (searchTerm: string) => {
        const [normalizedSearchTerm, newFilteredEmojiList] = searchTerm ? suggestEmojis(searchTerm) : [''];

        emojiListRef.current?.scrollToOffset({offset: 0, animated: false});
        if (normalizedSearchTerm === '') {
            // There are no headers when searching, so we need to re-make them sticky when there is no search term
            setFilteredEmojis(allEmojis);
            setHeaderIndices(headerRowIndices);
            setFocusedIndex(-1);
            setHighlightFirstEmoji(false);
            setHighlightEmoji(false);
            return;
        }
        // Remove sticky header indices. There are no headers while searching and we don't want to make emojis sticky
        setFilteredEmojis(newFilteredEmojiList ?? []);
        setHeaderIndices([]);
        setHighlightFirstEmoji(true);
        setIsUsingKeyboardMovement(false);
    };

    const searchEmojis = async (text: string) => {
        const pendingImport = prepareEmojiSearch(preferredLocale);
        if (!pendingImport) {
            setIsLoadingEmojiNames(false);
            applyFilter(text);
            return;
        }

        // Keep only the latest input and prevent keyboard selection of unrelated catalog items.
        const search = {text};
        pendingSearchRef.current = search;
        setIsLoadingEmojiNames(true);
        setFilteredEmojis([]);
        setHeaderIndices([]);
        const loaded = await pendingImport;
        if (pendingSearchRef.current !== search) {
            return;
        }
        pendingSearchRef.current = undefined;
        setIsLoadingEmojiNames(false);
        if (loaded) {
            applyFilter(search.text);
        }
    };

    // Keep the existing throttle timer while using the latest locale and catalog.
    const filterCallbackRef = useRef<typeof searchEmojis>(undefined);
    useLayoutEffect(() => {
        filterCallbackRef.current = searchEmojis;
    });

    const filterEmojis = useMemo(() => throttle((text: string) => filterCallbackRef.current?.(text), throttleTime), []);

    const updateSearch = (text: string) => {
        setSearchText(text);
        if (!text) {
            // Clear immediately so a queued reset cannot replace a newer search.
            filterEmojis.cancel();
            pendingSearchRef.current = undefined;
            setIsLoadingEmojiNames(false);
            applyFilter('');
            return;
        }
        if (pendingSearchRef.current) {
            pendingSearchRef.current.text = text;
            return;
        }
        filterEmojis(text);
    };

    const refreshLocaleSearch = useEffectEvent(() => {
        if (!searchText) {
            return;
        }
        filterEmojis(searchText);
    });

    useEffect(() => {
        refreshLocaleSearch();
        return () => {
            pendingSearchRef.current = undefined;
            filterEmojis.cancel();
        };
    }, [preferredLocale, filterEmojis]);

    const keyDownHandler = useCallback(
        (keyBoardEvent: KeyboardEvent) => {
            if (keyBoardEvent.key.startsWith('Arrow')) {
                if (!isFocused || keyBoardEvent.key === 'ArrowUp' || keyBoardEvent.key === 'ArrowDown') {
                    keyBoardEvent.preventDefault();
                }

                return;
            }

            // Enable keyboard movement if tab or enter is pressed or if shift is pressed while the input
            // is not focused, so that the navigation and tab cycling can be done using the keyboard without
            // interfering with the input behaviour.
            if (keyBoardEvent.key === 'Tab' || keyBoardEvent.key === 'Enter' || (keyBoardEvent.key === 'Shift' && searchInputRef.current && !isTextInputFocused(searchInputRef))) {
                setIsUsingKeyboardMovement(true);
            }

            // We allow typing in the search box if any key is pressed apart from Arrow keys.
            if (searchInputRef.current && !isTextInputFocused(searchInputRef) && shouldAutoFocusOnKeyPress(keyBoardEvent)) {
                searchInputRef.current.focus();
            }
        },
        [isFocused],
    );

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ENTER,
        (keyBoardEvent) => {
            if (!(keyBoardEvent instanceof KeyboardEvent) || isEnterWhileComposition(keyBoardEvent) || keyBoardEvent.key !== CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey) {
                return;
            }

            // Select the currently highlighted emoji if enter is pressed
            let indexToSelect = focusedIndex;
            if (highlightFirstEmoji) {
                indexToSelect = 0;
            }

            const item = filteredEmojis.at(indexToSelect);
            if (indexToSelect === -1 || !item) {
                return;
            }
            if ('types' in item || 'name' in item) {
                const emoji = typeof preferredSkinTone === 'number' && preferredSkinTone !== -1 && item?.types?.at(preferredSkinTone) ? item.types.at(preferredSkinTone) : item.code;
                onEmojiSelected(emoji ?? '', item, preferredSkinTone);
                // On web, avoid this Enter default input action; otherwise, it will add a new line in the subsequently focused composer.
                keyBoardEvent.preventDefault();
                // On mWeb, avoid propagating this Enter keystroke to Pressable child component; otherwise, it will trigger the onEmojiSelected callback again.
                keyBoardEvent.stopPropagation();
            }
        },
        {shouldPreventDefault: false},
    );

    /**
     * Setup and attach keypress/mouse handlers for highlight navigation.
     */
    const setupEventHandlers = useCallback(() => {
        if (!document) {
            return;
        }

        // Keyboard events are not bubbling on TextInput in RN-Web, Bubbling was needed for this event to trigger
        // event handler attached to document root. To fix this, trigger event handler in Capture phase.
        document.addEventListener('keydown', keyDownHandler, true);

        // Re-enable pointer events and hovering over EmojiPickerItems when the mouse moves
        document.addEventListener('mousemove', mouseMoveHandler);
    }, [keyDownHandler, mouseMoveHandler]);

    /**
     * Cleanup all mouse/keydown event listeners that we've set up
     */
    const cleanupEventHandlers = useCallback(() => {
        if (!document) {
            return;
        }

        document.removeEventListener('keydown', keyDownHandler, true);
        document.removeEventListener('mousemove', mouseMoveHandler);
    }, [keyDownHandler, mouseMoveHandler]);

    useEffect(() => {
        // This callback prop is used by the parent component using the constructor to
        // get a ref to the inner textInput element e.g. if we do
        // <constructor ref={el => this.textInput = el} /> this will not
        // return a ref to the component, but rather the HTML element by default
        if (shouldFocusInputOnScreenFocus && ref && typeof ref === 'function') {
            ref(searchInputRef.current);
        }

        setupEventHandlers();

        return () => {
            cleanupEventHandlers();
        };
    }, [ref, shouldFocusInputOnScreenFocus, cleanupEventHandlers, setupEventHandlers]);

    const scrollToHeader = useCallback(
        (headerIndex: number) => {
            if (!emojiListRef.current) {
                return;
            }

            const calculatedOffset = Math.floor(headerIndex / CONST.EMOJI_NUM_PER_ROW) * CONST.EMOJI_PICKER_HEADER_HEIGHT;
            setSelectedHeaderIndex(headerIndex);
            pendingHeaderFocusIndexRef.current = headerIndex;
            emojiListRef.current?.scrollToOffset({offset: calculatedOffset, animated: true});
            setFocusedIndex(headerIndex);
            setTimeout(() => {
                scheduleHeaderFocus(headerIndex);
            }, CONST.ANIMATED_TRANSITION);
        },
        [emojiListRef, setFocusedIndex, scheduleHeaderFocus],
    );

    /**
     * Given an emoji item object, render a component based on its type.
     * Items with the code "SPACER" return nothing and are used to fill rows up to 8
     * so that the sticky headers function properly.
     *
     */
    const renderItem: ListRenderItem<EmojiPickerListItem> = useCallback(
        ({item, index, target}) => {
            const code = item.code;
            const types = 'types' in item ? item.types : undefined;

            if ('spacer' in item && item.spacer) {
                return null;
            }

            if ('header' in item && item.header) {
                return (
                    <View
                        ref={getHeaderRef(index)}
                        tabIndex={-1}
                        role={CONST.ROLE.HEADING}
                        onLayout={() => handleHeaderLayout(index)}
                        style={[
                            styles.emojiHeaderContainer,
                            styles.emojiHeaderContainerWidth(shouldUseNarrowLayout, windowWidth),
                            target === 'StickyHeader' ? styles.stickyHeaderEmoji : undefined,
                        ]}
                    >
                        <Text style={styles.textLabelSupporting}>{translate(`emojiPicker.headers.${item.code}`)}</Text>
                    </View>
                );
            }

            const emojiCode = typeof preferredSkinTone === 'number' && types?.at(preferredSkinTone) && preferredSkinTone !== -1 ? types.at(preferredSkinTone) : code;

            const isEmojiFocused = index === focusedIndex && isUsingKeyboardMovement;
            const shouldEmojiBeHighlighted = (index === focusedIndex && highlightEmoji) || (!!activeEmoji && getRemovedSkinToneEmoji(emojiCode) === getRemovedSkinToneEmoji(activeEmoji));
            const shouldFirstEmojiBeHighlighted = index === 0 && highlightFirstEmoji;

            return (
                <EmojiPickerMenuItem
                    onPress={singleExecution((emoji) => {
                        if (!('name' in item)) {
                            return;
                        }
                        onEmojiSelected(emoji, item, preferredSkinTone);
                    })}
                    onHoverIn={() => {
                        setHighlightEmoji(false);
                        setHighlightFirstEmoji(false);
                        if (!isUsingKeyboardMovement) {
                            return;
                        }
                        setIsUsingKeyboardMovement(false);
                    }}
                    emoji={emojiCode ?? ''}
                    onFocus={() => setFocusedIndex(index)}
                    isFocused={isEmojiFocused}
                    isHighlighted={shouldFirstEmojiBeHighlighted || shouldEmojiBeHighlighted}
                />
            );
        },
        [
            preferredSkinTone,
            focusedIndex,
            isUsingKeyboardMovement,
            highlightEmoji,
            highlightFirstEmoji,
            singleExecution,
            styles,
            shouldUseNarrowLayout,
            windowWidth,
            translate,
            onEmojiSelected,
            setFocusedIndex,
            activeEmoji,
            getHeaderRef,
            handleHeaderLayout,
        ],
    );

    return (
        <View
            style={[
                styles.emojiPickerContainer,
                StyleUtils.getEmojiPickerStyle(shouldUseNarrowLayout),
                // Disable pointer events so that onHover doesn't get triggered when the items move while we're scrolling
                arePointerEventsDisabled ? styles.pointerEventsNone : styles.pointerEventsAuto,
            ]}
        >
            <View style={[styles.p4, styles.pb3]}>
                <TextInput
                    placeholder={translate('common.search')}
                    placeholderTextColor={theme.textSupporting}
                    accessibilityLabel={translate('common.search')}
                    role={CONST.ROLE.PRESENTATION}
                    // Size is based on device width (isSmallScreenWidth), not shouldUseNarrowLayout, so the search input
                    // stays the compact 34px size on web/desktop and only grows to 46px on mobile.
                    touchableInputWrapperStyle={isSmallScreenWidth ? styles.listSearchInputNarrowWrapper : styles.listSearchInputWideWrapper}
                    textInputContainerStyles={[styles.pb0, isSmallScreenWidth ? styles.ph3 : styles.ph2]}
                    inputStyle={[styles.w100, styles.lineHeightUndefined, isSmallScreenWidth ? undefined : styles.fontSizeLabel]}
                    onChangeText={updateSearch}
                    value={searchText}
                    shouldHideClearButton={false}
                    ref={searchInputRef}
                    autoFocus={shouldFocusInputOnScreenFocus}
                    onFocus={() => {
                        setFocusedIndex(-1);
                        setIsFocused(true);
                        setIsUsingKeyboardMovement(false);
                    }}
                    onBlur={() => setIsFocused(false)}
                    autoCorrect={false}
                    submitBehavior={filteredEmojis.length > 0 ? 'blurAndSubmit' : 'submit'}
                    sentryLabel={CONST.SENTRY_LABEL.EMOJI_PICKER.SEARCH_INPUT}
                    clearButtonSentryLabel={CONST.SENTRY_LABEL.EMOJI_PICKER.SEARCH_INPUT_CLEAR_BUTTON}
                />
            </View>
            <BaseEmojiPickerMenu
                isFiltered={isListFiltered}
                headerEmojis={headerEmojis}
                selectedHeaderIndex={selectedHeaderIndex}
                scrollToHeader={scrollToHeader}
                listWrapperStyle={[listStyle, styles.flexShrink1]}
                ref={emojiListRef}
                data={isLoadingEmojiNames ? undefined : filteredEmojis}
                renderItem={renderItem}
                extraData={[focusedIndex, preferredSkinTone]}
                stickyHeaderIndices={headerIndices}
                searchValue={searchText}
            />
        </View>
    );
}

export default EmojiPickerMenu;
