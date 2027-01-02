import emojis from '@assets/emojis';

import {useDebounceWithControls} from '@hooks/useDebounce';
import type {UseDebounceOptions} from '@hooks/useDebounce';
import useKeyboardState from '@hooks/useKeyboardState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePreferredEmojiSkinTone from '@hooks/usePreferredEmojiSkinTone';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useStyleUtils from '@hooks/useStyleUtils';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {EmojiPickerList, EmojiPickerListItem} from '@libs/EmojiUtils';
import {getHeaderEmojis, getSpacersIndexes, mergeEmojisWithFrequentlyUsedEmojis, prepareEmojiSearch, processFrequentlyUsedEmojis, suggestEmojis} from '@libs/EmojiUtils';
import isInLandscapeModeUtil from '@libs/isInLandscapeMode';

import ONYXKEYS from '@src/ONYXKEYS';
import calculateModalHeightInLandscapeMode from '@src/utils/calculateModalHeightInLandscapeMode';

import type {FlashListRef} from '@shopify/flash-list';

import {useEffect, useEffectEvent, useRef, useState} from 'react';

const useEmojiPickerMenu = () => {
    const emojiListRef = useRef<FlashListRef<EmojiPickerListItem>>(null);
    const [frequentlyUsedEmojis] = useOnyx(ONYXKEYS.FREQUENTLY_USED_EMOJIS);

    const allEmojis = mergeEmojisWithFrequentlyUsedEmojis(emojis, processFrequentlyUsedEmojis(frequentlyUsedEmojis));
    const headerEmojis = getHeaderEmojis(allEmojis);
    const headerRowIndices = headerEmojis.map((headerEmoji) => headerEmoji.index);
    const spacersIndexes = getSpacersIndexes(allEmojis);
    const [searchResults, setSearchResults] = useState<EmojiPickerList>();
    const isListFiltered = searchResults !== undefined;
    const filteredEmojis = searchResults ?? allEmojis;
    const headerIndices = isListFiltered ? [] : headerRowIndices;
    const [preferredSkinTone] = usePreferredEmojiSkinTone();
    const {windowHeight, windowWidth} = useWindowDimensions();
    const StyleUtils = useStyleUtils();
    const {keyboardActiveHeight} = useKeyboardState();
    const isInLandscapeMode = isInLandscapeModeUtil(windowWidth, windowHeight);
    const {top: topSafeAreaInset} = useSafeAreaInsets();

    /**
     * The EmojiPicker sets the `innerContainerStyle` with `maxHeight: '95%'` in `styles.popoverInnerContainer`
     * to prevent the list from being cut off when the list height exceeds the container's height.
     * To calculate the available list height, we subtract the keyboard height from the `windowHeight`
     * to ensure the list is properly adjusted when the keyboard is visible.
     */
    const listStyle = StyleUtils.getEmojiPickerListHeight(
        isListFiltered,
        isInLandscapeMode ? calculateModalHeightInLandscapeMode(windowHeight, topSafeAreaInset, keyboardActiveHeight) : (windowHeight - topSafeAreaInset) * 0.95 - keyboardActiveHeight,
    );

    return {
        catalogSize: allEmojis.length,
        headerEmojis,
        filteredEmojis,
        headerIndices,
        setSearchResults,
        isListFiltered,
        preferredSkinTone,
        listStyle,
        emojiListRef,
        spacersIndexes,
    };
};

type EmojiSearchOptions = {
    catalogSize: number;
    delay: number;
    debounceOptions?: UseDebounceOptions;
    onResults: (results: EmojiPickerList | undefined) => void;
};

// Keep the timer stable across renders while each input supplies its own lookup.
function runSearch(search: () => Promise<void>) {
    return search();
}

function useEmojiSearch({catalogSize, delay, debounceOptions, onResults}: EmojiSearchOptions) {
    const {preferredLocale} = useLocalize();
    const [searchText, setSearchText] = useState('');
    const [isLoadingEmojiNames, setIsLoadingEmojiNames] = useState(false);
    const searchIDRef = useRef(0);
    const {invoke, cancel} = useDebounceWithControls(runSearch, delay, debounceOptions);

    const filter = async (term: string) => {
        const pendingImport = prepareEmojiSearch(preferredLocale);
        const searchID = searchIDRef.current;
        if (pendingImport) {
            setIsLoadingEmojiNames(true);
        }
        const loaded = pendingImport ? await pendingImport : true;
        if (searchIDRef.current !== searchID) {
            return;
        }
        setIsLoadingEmojiNames(false);
        onResults(loaded ? (suggestEmojis(`:${term}`, preferredLocale, catalogSize) ?? []) : []);
    };

    const updateSearch = (text: string) => {
        setSearchText(text);
        const term = text.replaceAll(':', '').trim().toLowerCase();
        // An older import can finish before the debounce for this edit fires.
        searchIDRef.current += 1;
        if (!term) {
            cancel();
            setIsLoadingEmojiNames(false);
            onResults(undefined);
            return;
        }
        invoke(() => filter(term));
    };

    const refreshSearch = useEffectEvent(() => {
        if (!searchText) {
            return;
        }
        updateSearch(searchText);
    });
    useEffect(() => {
        refreshSearch();
        return () => {
            searchIDRef.current += 1;
            cancel();
        };
    }, [preferredLocale, cancel]);

    return {searchText, updateSearch, isLoadingEmojiNames};
}

export {useEmojiSearch};
export default useEmojiPickerMenu;
