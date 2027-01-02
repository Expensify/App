import {useLayoutEffect} from 'react';

import type {FABMenuContextType} from './FABMenuContext';

import {useFABMenuContext} from './FABMenuContext';

type FABMenuItemResult = {
    itemIndex: number;
    isFocused: boolean;
    shouldShowIconTiles: boolean;
    setFocusedIndex: (index: number) => void;
    onItemPress: FABMenuContextType['onItemPress'];
};

/**
 * Handles registration of a FAB menu item for arrow-key focus management.
 * Pass `isVisible` for items that conditionally render — registration mirrors visibility.
 * Returns itemIndex, isFocused, shouldShowIconTiles, setFocusedIndex, and onItemPress — everything
 * a menu item needs to render and interact, with no direct context access required.
 */
function useFABMenuItem(itemId: string, isVisible = true): FABMenuItemResult {
    const {registerItem, unregisterItem, registeredItems, focusedIndex, setFocusedIndex, onItemPress, shouldShowIconTiles} = useFABMenuContext();

    useLayoutEffect(() => {
        if (!isVisible) {
            return;
        }
        registerItem(itemId);
        return () => unregisterItem(itemId);
    }, [isVisible, itemId, registerItem, unregisterItem]);

    const itemIndex = registeredItems.indexOf(itemId);
    const isFocused = focusedIndex !== -1 && focusedIndex === itemIndex;

    return {itemIndex, isFocused, shouldShowIconTiles, setFocusedIndex, onItemPress};
}

export default useFABMenuItem;
