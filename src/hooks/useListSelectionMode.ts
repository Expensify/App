/**
 * Selection mode for a list page whose table lets the user select rows. On a narrow layout, selecting rows puts the app
 * in a "Select multiple" mode that is shared app wide, so every list page has to leave it the same way: the back button
 * ends selection mode before it leaves the page, the selection is dropped when the page loses focus or selection mode
 * ends, and a finished bulk action ends selection mode. Pages used to wire this by hand and drifted apart; this hook is
 * the one place that decides it.
 */
import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import Navigation from '@libs/Navigation/Navigation';

import type {Route} from '@src/ROUTES';

import type {Dispatch, SetStateAction} from 'react';

import useCleanupSelectedOptions from './useCleanupSelectedOptions';
import useMobileSelectionMode from './useMobileSelectionMode';
import useResponsiveLayout from './useResponsiveLayout';
import useSearchBackPress from './useSearchBackPress';

type UseListSelectionModeParams = {
    /** Sets the keys of the selected rows, as the page's selection state setter does */
    setSelectedKeys: Dispatch<SetStateAction<string[]>>;

    /** Where the back button goes when the page is not in selection mode. Without it, the back button goes to the previous screen. */
    backTo?: Route;
};

type ListSelectionMode = {
    /** Whether the page is in "Select multiple" mode on a narrow layout, where the header shows the selection instead of the page's own title and buttons */
    isSelectingOnNarrowLayout: boolean;

    /** Drops the selection and leaves selection mode, for when a bulk action has been applied to the selected rows */
    endSelection: () => void;

    /** Leaves selection mode if the page is in it, otherwise leaves the page */
    goBack: () => void;
};

function useListSelectionMode({setSelectedKeys, backTo}: UseListSelectionModeParams): ListSelectionMode {
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    // The functional update keeps the same array when nothing is selected, so clearing an empty selection doesn't render the page again
    const clearSelection = () => setSelectedKeys((previousKeys) => (previousKeys.length > 0 ? [] : previousKeys));

    const isMobileSelectionModeEnabled = useMobileSelectionMode(clearSelection);
    useCleanupSelectedOptions(clearSelection);

    const endSelection = () => {
        clearSelection();
        turnOffMobileSelectionMode();
    };

    const goBack = () => {
        if (isMobileSelectionModeEnabled) {
            endSelection();
            return;
        }
        Navigation.goBack(backTo);
    };

    useSearchBackPress({
        onClearSelection: clearSelection,
        onNavigationCallBack: () => Navigation.goBack(backTo),
    });

    return {
        isSelectingOnNarrowLayout: isMobileSelectionModeEnabled && shouldUseNarrowLayout,
        endSelection,
        goBack,
    };
}

export default useListSelectionMode;
export type {ListSelectionMode};
