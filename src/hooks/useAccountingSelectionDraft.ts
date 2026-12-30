/**
 * Stage accounting settings locally while retaining the original rows for Save.
 */
import type {ListItem} from '@components/SelectionList/types';

import {useRef, useState} from 'react';

import useLocalize from './useLocalize';

/** What onSave reports: false means the save did not go through and can be retried */
type SelectionDraftSaveResult = void | boolean;

/**
 * Return false from onSave (or resolve a returned promise with false) when validation, a cancelled warning or an upgrade prevents completing the save.
 * isSelectionChanged is an optional check for pages where tapping the already ticked row is still a change,
 * like clearing a per-card override that equals the default.
 */
function useAccountingSelectionDraft<T extends ListItem>(
    data: T[],
    onSave: (row: T) => SelectionDraftSaveResult | Promise<SelectionDraftSaveResult>,
    allData: T[] = data,
    isSelectionChanged?: (row: T) => boolean,
) {
    const {translate} = useLocalize();
    const [draftKey, setDraftKey] = useState<string>();
    const didSubmit = useRef(false);
    const savedKey = allData.find((row) => row.isSelected)?.keyForList;
    const selectedKey = draftKey ?? savedKey;
    const selectedRow = selectedKey === undefined ? undefined : allData.find((row) => row.keyForList === selectedKey);
    const hasChanges =
        !!selectedRow &&
        !selectedRow.isDisabled &&
        selectedRow.isInteractive !== false &&
        (isSelectionChanged ? draftKey !== undefined && isSelectionChanged(selectedRow) : selectedKey !== savedKey);

    const selectRow = (row: ListItem) => {
        setDraftKey(row.keyForList);
    };

    const saveSelection = () => {
        if (!hasChanges || !selectedRow || didSubmit.current) {
            return;
        }

        didSubmit.current = true;
        let didSave = false;
        try {
            const result = onSave(selectedRow);
            if (result instanceof Promise) {
                // Stay locked while the save is being decided, then unlock if it did not go through so Save can be pressed again.
                didSave = true;
                result.then(
                    (asyncResult) => {
                        didSubmit.current = asyncResult !== false;
                    },
                    () => {
                        didSubmit.current = false;
                    },
                );
            } else {
                didSave = result !== false;
            }
        } finally {
            // Failed validation and cancelled upgrades must leave the draft available to retry.
            didSubmit.current = didSave;
        }
    };

    return {
        data: data.map((row) => ({...row, isSelected: selectedKey !== undefined && row.keyForList === selectedKey})),
        selectRow,
        confirmButtonOptions: {
            showButton: allData.length > 0,
            text: translate('common.save'),
            isDisabled: !hasChanges,
            onConfirm: saveSelection,
        },
    };
}

export default useAccountingSelectionDraft;
export type {SelectionDraftSaveResult};
