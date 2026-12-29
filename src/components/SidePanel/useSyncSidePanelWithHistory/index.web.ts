import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useSidePanelState from '@hooks/useSidePanelState';

import {isModalHistorySentinel} from '@libs/Navigation/AppNavigator/routerExtensions/addRootHistoryRouterExtensionUtils';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import CONST from '@src/CONST';

import {useNavigationState} from '@react-navigation/native';
import {useEffect} from 'react';

function toggleSidePanelWithHistory(isVisible: boolean) {
    Navigation.isNavigationReady().then(() => {
        navigationRef.dispatch({
            type: CONST.NAVIGATION.ACTION_TYPE.TOGGLE_SIDE_PANEL_WITH_HISTORY,
            payload: {isVisible},
        });
    });
}

export default function useSyncSidePanelWithHistory() {
    const {shouldHideSidePanel} = useSidePanelState();
    const {closeSidePanel, openSidePanel} = useSidePanelActions();
    const {isExtraLargeScreenWidth} = useResponsiveLayout();
    // A modal opened from the panel adds its own history entry, which must not read as the panel having been closed.
    const lastHistoryEntry = useNavigationState((state) => state?.history?.findLast((entry) => !isModalHistorySentinel(entry)));
    const previousLastHistoryEntry = usePrevious(lastHistoryEntry);

    useEffect(() => {
        // On a wide window the panel sits beside the page and is not synced with the history, so its entry is removed.
        if (!shouldHideSidePanel && isExtraLargeScreenWidth) {
            toggleSidePanelWithHistory(false);
            return;
        }

        // When shouldHideSidePanel changes, synchronize the side panel with the browser history.
        toggleSidePanelWithHistory(!shouldHideSidePanel);
    }, [shouldHideSidePanel, isExtraLargeScreenWidth]);

    useEffect(() => {
        // The side panel is synced with the browser history only when displayed in RHP.
        if (isExtraLargeScreenWidth) {
            return;
        }

        const hasHistoryChanged = previousLastHistoryEntry !== lastHistoryEntry;

        // If nothing has changed in the browser history, do nothing.
        if (!hasHistoryChanged) {
            return;
        }

        const hasSidePanelBeenClosed = previousLastHistoryEntry === CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_SIDE_PANEL;

        // If the side panel history entry is not the last one and the modal is displayed, close it.
        if (hasSidePanelBeenClosed && !shouldHideSidePanel) {
            closeSidePanel();
            return;
        }

        const hasSidePanelBeenOpened = lastHistoryEntry === CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_SIDE_PANEL;

        // If the side panel history entry is the last one and the modal is not displayed, open it.
        if (hasSidePanelBeenOpened && shouldHideSidePanel) {
            openSidePanel();
        }
    }, [closeSidePanel, lastHistoryEntry, previousLastHistoryEntry, openSidePanel, shouldHideSidePanel, isExtraLargeScreenWidth]);
}
