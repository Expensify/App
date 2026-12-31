/**
 * The Search list's keyboard focus: where the arrow keys move it, what Enter does on the focused row, and how a click
 * or Tab moves it.
 */
import {useEditingCellState} from '@components/EditableCell';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';

import useActiveElementRole from '@hooks/useActiveElementRole';
import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useOnyx from '@hooks/useOnyx';
import useStableIndexedHandler from '@hooks/useStableIndexedHandler';
import {isSyncFocusInProgress} from '@hooks/useSyncFocus/useSyncFocusImplementation';

import setSearchRowFocused from '@libs/actions/SearchRowFocus';
import {isMobileChrome} from '@libs/Browser';
import {addKeyDownPressListener, removeKeyDownPressListener} from '@libs/KeyboardShortcut/KeyDownPressListener';
import {isFocusRestoreInProgress} from '@libs/NavigationFocusReturn';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isModalActiveSelector} from '@src/selectors/Modal';

import type {GestureResponderEvent, NativeSyntheticEvent} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef, useState} from 'react';

import type BaseSearchListProps from './types';

type UseSearchListFocusParams = Pick<BaseSearchListProps, 'data' | 'resultsHash' | 'onSelectRow' | 'ref' | 'scrollToIndex' | 'flattenedItemsLength' | 'disabledIndexes'>;

type UseSearchListFocus = {
    /** The focus handler for the row at an index, which stays the same between renders */
    getOnFocus: (index: number) => (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => void;
};

function useSearchListFocus({data, resultsHash, onSelectRow, ref, scrollToIndex, flattenedItemsLength, disabledIndexes}: UseSearchListFocusParams): UseSearchListFocus {
    const hasKeyBeenPressed = useRef(false);
    const isFocused = useIsFocused();
    const activeElementRole = useActiveElementRole();
    const {focusedCellId, isEditingCell} = useEditingCellState();
    const {currentSearchHash} = useSearchQueryContext();
    const [focusSearch, setFocusSearch] = useState({currentSearchHash, resultsHash});
    const {isActive: isTableEditActive} = useExpenseTableEditMode();

    const [isModalVisible] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: isModalActiveSelector});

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
        // In table edit mode the arrows and Enter belong to the editors, and rows never open.
        isActive: isFocused && !isModalVisible && !isTableEditActive,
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

    // A reused expense list can change row order without remounting. Clear its positional cursor when the sort is
    // requested and again when the displayed results change, so a row cannot take focus away from the sort header.
    if (resultsHash !== undefined && (focusSearch.currentSearchHash !== currentSearchHash || focusSearch.resultsHash !== resultsHash)) {
        setFocusSearch({currentSearchHash, resultsHash});
        setFocusedIndex(-1);
    }

    const handleFocusByIndex = (index: number, event: NativeSyntheticEvent<ExtendedTargetedEvent>) => {
        // The focus-return restore shouldn't move the keyboard cursor here, or the row gets highlighted and scrolled into view on back nav. The .focus() still restores DOM focus for screen readers.
        if (isFocusRestoreInProgress()) {
            return;
        }
        // Rows receive focus through Onyx after the index changes. Syncing DOM focus must not write an older index back to the list.
        if (isSyncFocusInProgress()) {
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

    // A checkbox or a column's resize handle can have focus while focusedIndex still points to a row, so Enter must not open that row.
    // Rows are buttons themselves, so a list of every role that handles Enter would also turn this off on a focused row.
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ENTER, selectFocusedOption, {
        // Enter in a text field like the search box belongs to that field, not to the row the list has focused
        captureOnInputs: false,
        shouldBubble: false,
        shouldPreventDefault: false,
        isActive: isFocused && focusedIndex >= 0 && !isModalVisible && activeElementRole !== CONST.ROLE.CHECKBOX && activeElementRole !== CONST.ROLE.SLIDER && !isTableEditActive,
        // Propagation is controlled manually in selectFocusedOption based on editing state
        shouldStopPropagation: false,
    });

    useEffect(() => {
        addKeyDownPressListener(setHasKeyBeenPressed);

        return () => removeKeyDownPressListener(setHasKeyBeenPressed);
    }, [setHasKeyBeenPressed]);

    return {getOnFocus};
}

export default useSearchListFocus;
