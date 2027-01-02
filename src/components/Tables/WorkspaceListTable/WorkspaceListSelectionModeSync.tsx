/**
 * Turns the mobile selection mode off while the Workspaces list is focused and nothing can be selected for it. It is a
 * separate component so a focus change re-renders only this component and not the page or the table.
 */
import type {TableData} from '@components/Table';
import {useTableContext} from '@components/Table/TableContext';

import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';

import ONYXKEYS from '@src/ONYXKEYS';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

function WorkspaceListSelectionModeSync() {
    const {processedData, hasSearchString, selectedKeys, tableMethods} = useTableContext<TableData>();
    const [isSelectionModeEnabled = false] = useOnyx(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE);
    const isFocused = useIsFocused();
    const wasFocused = usePrevious(isFocused);

    // Rows hidden by a search still count, since clearing the search brings them back.
    const hasNoSelectableRow = !hasSearchString && !processedData.some((row) => !row.disabled && !row.isSelectionDisabled);

    // Another screen can leave selection mode on, for example when an iOS swipe back skips its back button.
    const isReturnWithoutSelection = !wasFocused && selectedKeys.length === 0;

    // An effect event, so the effect doesn't re-run on every render for the table methods object.
    const exitSelectionMode = useEffectEvent(() => {
        // The table turns selection mode back on while a key is still selected, so the selection is cleared too.
        if (selectedKeys.length > 0) {
            tableMethods.clearSelection();
        }
        turnOffMobileSelectionMode();
    });

    useEffect(() => {
        if (!isFocused || !isSelectionModeEnabled || (!hasNoSelectableRow && !isReturnWithoutSelection)) {
            return;
        }
        exitSelectionMode();
    }, [isFocused, isSelectionModeEnabled, hasNoSelectableRow, isReturnWithoutSelection]);

    return null;
}

export default WorkspaceListSelectionModeSync;
