import {useSearchQueryContext} from '@components/Search/SearchContext';

import {flushExpenseTableEditDrafts, setExpenseTableEditDraft} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpenseTableEditDraft} from '@src/types/onyx/ExpenseTableEdit';

import {useEffect, useState} from 'react';

import useOnyx from './useOnyx';

/** The draft of one expense table cell in edit mode, which holds the cell's value until the table saves */
function useExpenseTableEditCellDraft(transactionID: string, field: keyof ExpenseTableEditDraft, original: string, isEqual: (value: string, originalValue: string) => boolean) {
    const {currentSearchHash} = useSearchQueryContext();
    const [savedDraft] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {selector: (tableEdit) => tableEdit?.drafts?.[transactionID]?.[field]});
    const [lastInput, setLastInput] = useState<{value: string; original: string}>();

    // A cell the list unmounts or recycles mid-debounce writes its draft, so the cell that mounts next reads it from Onyx.
    useEffect(() => flushExpenseTableEditDrafts, []);

    const setValue = (value: string) => {
        setLastInput({value, original});
        setExpenseTableEditDraft(transactionID, field, isEqual(value, original) ? null : value, currentSearchHash);
    };

    // When the original changes under the cell, e.g. from Pusher, a real edit lives on in Onyx and normalization-only text is dropped.
    const value = lastInput?.original === original ? lastInput.value : (savedDraft ?? original);
    return {value, setValue};
}

export default useExpenseTableEditCellDraft;
