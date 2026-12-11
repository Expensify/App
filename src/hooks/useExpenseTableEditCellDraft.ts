import {setExpenseTableEditDraft} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import {useState} from 'react';

import useOnyx from './useOnyx';

/** The draft of one expense table cell in edit mode, which holds the cell's value until the table saves */
function useExpenseTableEditCellDraft(transactionID: string, field: keyof ExpenseTableEditDraft, original: string, isEqual: (value: string, originalValue: string) => boolean) {
    const [savedDraft] = useOnyx(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {selector: (tableEdit) => tableEdit?.drafts?.[transactionID]?.[field]});
    // The input shows what was typed rather than the Onyx draft, which lands a few ticks later and would drop fast
    // keystrokes or move the caret. Onyx only seeds the cell when it mounts, e.g. a row the list scrolls back in.
    // It also keeps text that matches the original only after normalization, like "Lunch " on the way to "Lunch box":
    // that is no draft, but the input must keep the space.
    const [lastInput, setLastInput] = useState<{value: string; original: string}>();

    const setValue = (value: string) => {
        setLastInput({value, original});
        setExpenseTableEditDraft(transactionID, field, isEqual(value, original) ? null : value);
    };

    // When the original changes under the cell, e.g. from Pusher, a real edit lives on in Onyx and normalization-only text is dropped.
    const value = lastInput?.original === original ? lastInput.value : (savedDraft ?? original);
    return {value, setValue};
}

export default useExpenseTableEditCellDraft;
