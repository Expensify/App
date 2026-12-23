/**
 * Turns the mobile selection mode on or off to match the screen size and the table's selection, while the table's
 * screen is focused. It is a separate component so a focus change re-renders only this component and not the table.
 */
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {useIsFocused} from '@react-navigation/native';
import {useEffect} from 'react';

type TableSelectionModeSyncProps = {
    /** Whether the sync keys off the real screen size instead of shouldUseNarrowLayout (for tables inside a narrow pane modal / RHP) */
    shouldEnableSelectionInNarrowPaneModal?: boolean;

    /** Whether the mobile selection mode is on. The mode is app wide, so another screen may have set it */
    isSelectionModeEnabled: boolean;

    /** Sets the app-wide mobile selection mode, which every screen reads */
    setSelectionModeEnabled: (isEnabled: boolean) => void;

    /** The number of selected keys, which can include rows the current search or filters hide */
    selectedCount: number;

    /** The number of rows that can be selected after the search and filters are applied */
    selectableCount: number;

    /** The number of non-disabled items in the original (pre-search/filter) data */
    originalSelectableCount: number;
};

function TableSelectionModeSync({
    shouldEnableSelectionInNarrowPaneModal,
    isSelectionModeEnabled,
    setSelectionModeEnabled,
    selectedCount,
    selectableCount,
    originalSelectableCount,
}: TableSelectionModeSyncProps) {
    // When a table opts into selection inside a narrow pane modal (RHP), the sync keys off the real screen size
    // (isSmallScreenWidth) so it behaves correctly there (shouldUseNarrowLayout is always true in an RHP).
    // Otherwise it keeps the original shouldUseNarrowLayout behavior, so central-pane tables are unaffected.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const selectionUsesNarrowLayout = shouldEnableSelectionInNarrowPaneModal ? isSmallScreenWidth : shouldUseNarrowLayout;
    const isFocused = useIsFocused();

    useEffect(() => {
        // Selection mode is app wide, so a table in a background tab would turn off the mode a focused screen just enabled.
        if (!isFocused) {
            return;
        }

        const isMobileMissingSelectionMode = selectionUsesNarrowLayout && !isSelectionModeEnabled && selectedCount;
        const isDesktopWithoutSelectableKeys = isSelectionModeEnabled && !selectableCount && !selectionUsesNarrowLayout;
        const isSelectionModeEnabledWithoutSelectableKeys = isSelectionModeEnabled && !selectableCount && !originalSelectableCount;

        if (isMobileMissingSelectionMode) {
            setSelectionModeEnabled(true);
        } else if (isDesktopWithoutSelectableKeys || isSelectionModeEnabledWithoutSelectableKeys) {
            setSelectionModeEnabled(false);
        }
        // setSelectionModeEnabled is omitted from the dependencies below because a caller is free to pass an inline
        // callback, and re-running this effect on every render would fight the selection mode it just set.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFocused, selectionUsesNarrowLayout, isSelectionModeEnabled, selectedCount, originalSelectableCount, selectableCount]);

    return null;
}

export default TableSelectionModeSync;
