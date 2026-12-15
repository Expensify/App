import {flushExpenseTableEditDrafts, setExpenseTableEditDraft} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import {useEffect, useState} from 'react';

import useOnyx from './useOnyx';

/** The draft of one expense table cell in edit mode, which holds the cell's value until the table saves */
function useExpenseTableEditCellDraft(transactionID: string, field: keyof ExpenseTableEditDraft, original: string, isEqual: (value: string, originalValue: string) => boolean) {
    const [savedDraft] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {selector: (tableEdit) => tableEdit?.drafts?.[transactionID]?.[field]});
    // The input shows what was typed rather than the Onyx draft, which is written debounced and would drop fast
    // keystrokes or move the caret. Onyx only seeds the cell when it mounts, e.g. a row the list scrolls back in.
    // It also keeps text that matches the original only after normalization, like "Lunch " on the way to "Lunch box":
    // that is no draft, but the input must keep the space.
    const [lastInput, setLastInput] = useState<{value: string; original: string}>();

    // A cell the list unmounts or recycles mid-debounce writes its draft, so the cell that mounts next reads it from Onyx.
    useEffect(() => flushExpenseTableEditDrafts, []);

    // When the original changes under the cell, e.g. from Pusher, a real edit lives on in Onyx and normalization-only text is dropped.
    const value = lastInput?.original === original ? lastInput.value : (savedDraft ?? original);
    // The value differs from the original, so the table's Save will write it
    const isChanged = !isEqual(value, original);

    const setValue = (nextValue: string) => {
        const isNextChanged = !isEqual(nextValue, original);
        setLastInput({value: nextValue, original});
        setExpenseTableEditDraft(transactionID, field, isNextChanged ? nextValue : null);
        // The toolbar enables Save from the written drafts, so the first change and the revert skip the debounce.
        if (isNextChanged !== isChanged) {
            flushExpenseTableEditDrafts();
        }
    };

    return {value, setValue, isChanged};
}

export default useExpenseTableEditCellDraft;
