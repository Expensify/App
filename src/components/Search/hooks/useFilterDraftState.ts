import type {Dispatch, SetStateAction} from 'react';

/** Keeps filter edits local while notifying the owning submission boundary of every edit. */
import {useContext, useState} from 'react';

import SearchFilterDraftContext from './SearchFilterDraftContext';

function useFilterDraftState<T>(initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>];
function useFilterDraftState<T = undefined>(): [T | undefined, Dispatch<SetStateAction<T | undefined>>];
function useFilterDraftState<T>(initial?: T | (() => T)) {
    const [value, setValue] = useState(initial);
    const markDraftChanged = useContext(SearchFilterDraftContext);
    function updateValue(next: SetStateAction<T | undefined>) {
        markDraftChanged();
        setValue(next);
    }
    return [value, updateValue];
}

export default useFilterDraftState;
