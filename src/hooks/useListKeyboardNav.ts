import addFocusWithinListeners from '@libs/addFocusWithinListeners';

import type {ComponentRef} from 'react';
import type React from 'react';
import type {View} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';

import useArrowKeyFocusManager from './useArrowKeyFocusManager';

type UseListKeyboardNavConfig<T extends ComponentRef<typeof View> | HTMLElement> = {
    isActive: boolean;
    itemKeys: string[];
    disabledIndexes: readonly number[];
    containerRef: React.RefObject<T | null>;
};

/**
 * Manages keyboard navigation (arrow keys + focus tracking) for a list of items.
 * Selection (Enter/Space) is NOT handled here — dnd-kit sets role="button" on sortable
 * items, so the browser handles Enter natively and SortableItem forwards it to the
 * inner pressable. Space is reserved for dnd-kit drag initiation.
 */
function useListKeyboardNav<T extends ComponentRef<typeof View> | HTMLElement>({isActive, itemKeys, disabledIndexes, containerRef}: UseListKeyboardNavConfig<T>) {
    const isFocused = useIsFocused();
    const [hasFocus, setHasFocus] = useState(false);
    const [hasBeenFocused, setHasBeenFocused] = useState(false);

    const itemKeysRef = useRef(itemKeys);
    // useLayoutEffect so the ref is updated before SortableItem's useEffect calls .focus()
    useLayoutEffect(() => {
        itemKeysRef.current = itemKeys;
    });

    const isArrowKeyActive = isActive && (hasFocus || (isFocused && !hasBeenFocused));

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        initialFocusedIndex: -1,
        maxIndex: itemKeys.length - 1,
        disabledIndexes,
        isActive: isArrowKeyActive,
    });

    useEffect(() => {
        if (!isActive) {
            return;
        }
        return addFocusWithinListeners(containerRef.current, {
            onFocusIn: (focusedElementID) => {
                setHasBeenFocused(true);
                setHasFocus(true);
                if (!focusedElementID) {
                    return;
                }
                const index = itemKeysRef.current.indexOf(focusedElementID);
                if (index >= 0) {
                    setFocusedIndex(index);
                }
            },
            onFocusOut: (hasNewTarget) => {
                setHasFocus(false);
                // Without a new target, the focused element was destroyed by a React re-render.
                // Preserve focusedIndex so the item at the same position can be refocused.
                if (hasNewTarget) {
                    setFocusedIndex(-1);
                }
            },
        });
    }, [isActive, setFocusedIndex, containerRef]);

    useEffect(() => {
        if (!isActive || focusedIndex < 0) {
            return;
        }

        let newIndex = focusedIndex;

        if (newIndex > itemKeys.length - 1) {
            newIndex = Math.max(itemKeys.length - 1, -1);
        }

        while (newIndex >= 0 && newIndex < itemKeys.length && disabledIndexes.includes(newIndex)) {
            newIndex++;
        }

        // Overshot the end — scan backward from the original position
        if (newIndex >= itemKeys.length) {
            newIndex = focusedIndex - 1;
            while (newIndex >= 0 && disabledIndexes.includes(newIndex)) {
                newIndex--;
            }
            if (newIndex < 0) {
                newIndex = -1;
            }
        }

        if (newIndex !== focusedIndex) {
            setFocusedIndex(newIndex);
        }
    }, [itemKeys.length, focusedIndex, setFocusedIndex, isActive, disabledIndexes]);

    return {focusedIndex, setFocusedIndex};
}

export default useListKeyboardNav;
