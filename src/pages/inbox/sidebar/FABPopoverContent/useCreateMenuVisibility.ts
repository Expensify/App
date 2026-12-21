import useDragoverDismiss from '@hooks/useDragoverDismiss';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {useFocusEffect, useIsFocused} from '@react-navigation/native';
import {useState} from 'react';

/** Whether a create menu is open, with the way to change that, as `useState` gives it. */
type CreateMenuActiveState = [isCreateMenuActive: boolean, setIsCreateMenuActive: (isCreateMenuActive: boolean) => void];

/**
 * Open state of the create menu, shared by every button that opens it so they open and close it the same way.
 *
 * @param externalActiveState - Where the state is kept, for a menu that has to outlive the button that opens it. Defaults to the state of the calling component.
 */
function useCreateMenuVisibility(externalActiveState?: CreateMenuActiveState) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isFocused = useIsFocused();
    const ownActiveState = useState(false);
    const [isCreateMenuActive, setIsCreateMenuActive] = externalActiveState ?? ownActiveState;

    const showCreateMenu = () => {
        if (!isFocused && shouldUseNarrowLayout) {
            return;
        }
        setIsCreateMenuActive(true);
    };

    const hideCreateMenu = () => {
        setIsCreateMenuActive(false);
    };

    /** Closes an open menu, otherwise opens it. */
    const toggleCreateMenu = () => {
        if (isCreateMenuActive) {
            hideCreateMenu();
            return;
        }
        showCreateMenu();
    };

    // Close the menu when the screen loses focus (e.g. navigating away)
    useFocusEffect(() => {
        return () => hideCreateMenu();
    });

    // Close menu on dragover, so the popover does not stay open during file drag
    useDragoverDismiss(isCreateMenuActive, hideCreateMenu);

    return {
        isCreateMenuActive,
        isCreateMenuVisible: isCreateMenuActive && (!shouldUseNarrowLayout || isFocused),
        showCreateMenu,
        hideCreateMenu,
        toggleCreateMenu,
    };
}

export default useCreateMenuVisibility;
export type {CreateMenuActiveState};
