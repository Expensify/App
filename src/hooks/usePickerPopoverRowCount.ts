/**
 * Keeps an above-anchor popover from moving its search box when options change during a search.
 */
import {useState} from 'react';

type PickerSection = {data: readonly unknown[]; title?: string};

function countListRows(sections: readonly PickerSection[] | undefined) {
    if (!sections) {
        return 0;
    }
    let rowCount = 0;
    for (const section of sections) {
        rowCount += section.data.length;
        if (section.title) {
            rowCount += 1;
        }
    }
    return rowCount;
}

function usePickerPopoverRowCount<TSections extends readonly PickerSection[]>(getUnfilteredSections: (() => TSections) | undefined, searchKey: number | string) {
    const [scope, setScope] = useState({searchKey, generation: 0});
    const [searchRowCountSnapshot, setSearchRowCountSnapshot] = useState<{generation: number; rowCount?: number}>();
    const generation = scope.searchKey === searchKey ? scope.generation : scope.generation + 1;
    const currentSnapshot = searchRowCountSnapshot?.generation === generation ? searchRowCountSnapshot : undefined;
    const frozenRowCount = currentSnapshot?.rowCount;
    const unfilteredSections = frozenRowCount === undefined ? getUnfilteredSections?.() : undefined;
    const rowCount = frozenRowCount ?? countListRows(unfilteredSections);

    if (scope.searchKey !== searchKey) {
        // Queued query updates from a previous list must stay invalid even if its key appears again.
        setScope({searchKey, generation});
    } else if (currentSnapshot && frozenRowCount === undefined) {
        // A data refresh can commit before the query transition. Freeze the height for the data that is now rendered.
        setSearchRowCountSnapshot({generation, rowCount});
    }

    const setRowCountFrozen = (shouldFreezeRowCount: boolean) => {
        // Query transitions may batch several edits before this popover renders again.
        setSearchRowCountSnapshot((snapshot) => {
            if (!shouldFreezeRowCount) {
                return undefined;
            }
            // If clear and retype commit together, the popover never showed the unfiltered height.
            return snapshot?.generation === generation ? snapshot : {generation, rowCount: frozenRowCount};
        });
    };

    return {rowCount, setRowCountFrozen, unfilteredSections};
}

export default usePickerPopoverRowCount;
