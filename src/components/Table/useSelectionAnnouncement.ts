/**
 * Tells screen readers how many rows are selected while no bulk action bar is on screen to say it. The focus stays on the
 * row when its selection changes, so without this a key that selects rows would seem to do nothing.
 */
import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';

import {useIsFocused} from '@react-navigation/native';
import {useState} from 'react';

import {useTableContext} from './TableContext';

function useSelectionAnnouncement() {
    const {selectedKeys, isBulkActionBarVisible} = useTableContext();
    const {translate} = useLocalize();
    const isFocused = useIsFocused();
    const selectedCount = selectedKeys.length;

    // The count the user already knows, from when they came to this screen or from the bar. It is dropped once the selection
    // changes with nothing else to say so, which keeps opening a table or returning to selected rows quiet.
    const [knownCount, setKnownCount] = useState<number | undefined>(selectedCount);
    const nextKnownCount = !isFocused || isBulkActionBarVisible || knownCount === selectedCount ? selectedCount : undefined;
    if (knownCount !== nextKnownCount) {
        setKnownCount(nextKnownCount);
    }

    useAccessibilityAnnouncement(translate('workspace.common.selected', {count: selectedCount}), nextKnownCount === undefined, {
        shouldAnnounceOnWeb: true,
        // iOS announces unless it is told not to.
        shouldAnnounceOnNative: false,
        politeness: 'polite',
    });
}

export default useSelectionAnnouncement;
