/**
 * Keeps the user's in-page choice separate from the persisted value, so a page can tell whether Save has anything to save.
 */
import {useState} from 'react';

type UseDraftSelectionResult<T> = {
    /** The draft once the user picked a row, otherwise the persisted value, which can be missing before the data loads */
    selected: T | undefined;

    setDraft: (value: T) => void;

    /** True when the selection differs from the persisted value */
    hasChanges: boolean;
};

function useDraftSelection<T>(current: T | undefined): UseDraftSelectionResult<T> {
    // The draft stays undefined until the user picks a row, so the page keeps following the persisted value
    // (which may arrive from Onyx after the first render) until then.
    const [draft, setDraft] = useState<T | undefined>(undefined);
    const selected = draft ?? current;

    return {selected, setDraft, hasChanges: selected !== current};
}

export default useDraftSelection;
