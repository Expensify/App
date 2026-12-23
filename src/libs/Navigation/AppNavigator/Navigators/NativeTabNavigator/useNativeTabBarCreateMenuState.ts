/**
 * Whether the create menu of the native tab bar is open, kept outside of React. On a foldable iPhone the button that
 * opens the menu moves between the floating buttons and the vertical bar when the phone turns or folds. The two are
 * drawn in different parts of the tree, so neither can hold the state for the other, and an open menu has to stay open
 * through the move.
 */
import type {CreateMenuActiveState} from '@pages/inbox/sidebar/FABPopoverContent/useCreateMenuVisibility';

import {useSyncExternalStore} from 'react';

let isCreateMenuActive = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getIsCreateMenuActive() {
    return isCreateMenuActive;
}

function setIsCreateMenuActive(isActive: boolean) {
    if (isActive === isCreateMenuActive) {
        return;
    }
    isCreateMenuActive = isActive;
    for (const listener of listeners) {
        listener();
    }
}

/** Calls the listener each time the create menu opens, and returns the function that stops it. */
function addCreateMenuOpenListener(listener: () => void) {
    return subscribe(() => {
        if (!isCreateMenuActive) {
            return;
        }
        listener();
    });
}

function useNativeTabBarCreateMenuState(): CreateMenuActiveState {
    return [useSyncExternalStore(subscribe, getIsCreateMenuActive), setIsCreateMenuActive];
}

export default useNativeTabBarCreateMenuState;
export {addCreateMenuOpenListener};
