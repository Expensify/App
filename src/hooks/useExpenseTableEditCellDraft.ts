import type {CellDraft} from '@components/EditableCell/useInlineEditState';

import {setExpenseTableEditDraft} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import {useState} from 'react';

import useOnyx from './useOnyx';

/**
 * The draft of one expense table cell in edit mode. Pass a transactionID only while edit mode is active and the cell is
 * editable; without one the cell edits inline as usual and this returns undefined.
 */
function useExpenseTableEditCellDraft(
    transactionID: string | undefined,
    field: keyof ExpenseTableEditDraft,
    original: string,
    isEqual: (value: string, originalValue: string) => boolean,
): CellDraft<string> | undefined {
    const [savedDraft] = useOnyx(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {selector: (tableEdit) => (transactionID ? tableEdit?.drafts?.[transactionID]?.[field] : undefined)});
    // The input shows what was typed rather than the Onyx draft, which lands a few ticks later and would drop fast
    // keystrokes or move the caret. Onyx only seeds the cell when it mounts, e.g. a row the list scrolls back in.
    // It also keeps text that matches the original only after normalization, like "Lunch " on the way to "Lunch box":
    // that is no draft, but the input must keep the space.
    const [typed, setTyped] = useState<{value: string; original: string}>();

    if (!transactionID) {
        // Edit mode ended, so the next session starts from the original value.
        if (typed) {
            setTyped(undefined);
        }
        return undefined;
    }

    const setValue = (value: string) => {
        setTyped({value, original});
        setExpenseTableEditDraft(transactionID, field, isEqual(value, original) ? null : value);
    };

    // When the original changes under the cell, e.g. from Pusher, a real edit lives on in Onyx and normalization-only text is dropped.
    const value = typed?.original === original ? typed.value : (savedDraft ?? original);
    return {value, setValue, isDirty: !isEqual(value, original)};
}

export default useExpenseTableEditCellDraft;
