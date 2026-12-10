/**
 * Connects an editable cell to the table edit session. While edit mode is active the cell reads and writes its value
 * through the session's draft store instead of its local buffer, and nothing is saved until the table's Save.
 */
import {useContext, useState, useSyncExternalStore} from 'react';

import {TableEditContext, TableEditRowContext} from './TableEditContext';

type UntypedCellDraftHandle = {
    value: unknown;
    setValue: (value: unknown) => void;

    /** The value differs from the original, so Save will write it */
    isDirty: boolean;
};

type CellDraftHandle<T> = Omit<UntypedCellDraftHandle, 'value' | 'setValue'> & {value: T; setValue: (value: T) => void};

const noopUnsubscribe = () => {};

/** Method shorthand lets a cell pass a comparison typed for its own value without casts. */
type CellCallbacks = {
    isEqual(value: unknown, originalValue: unknown): boolean;
};

/**
 * Non-generic implementation so React Compiler can memoize the hook.
 * Returns undefined when edit mode is off, the cell has no draft field, or no row scope is above it. The calling hook
 * then behaves exactly as it does without edit mode.
 */
function useCellDraftImpl(draftField: string | undefined, original: unknown, callbacks: CellCallbacks): UntypedCellDraftHandle | undefined {
    const session = useContext(TableEditContext);
    const rowKey = useContext(TableEditRowContext);
    // Primitives only, so the compiler keeps subscribe stable and useSyncExternalStore doesn't resubscribe on every render of every cell.
    const store = session?.isActive && rowKey !== undefined && draftField ? session.store : undefined;

    const subscribe = (listener: () => void) => (store && rowKey !== undefined && draftField ? store.subscribeCell(rowKey, draftField, listener) : noopUnsubscribe);
    const draft = useSyncExternalStore(subscribe, () => (store && rowKey !== undefined && draftField ? store.getDraft(rowKey, draftField) : undefined));
    // Text that matches the original only after normalization, e.g. "Lunch " while typing "Lunch box". It is not an edit,
    // so it stays out of the store, but the input must keep showing it or the controlled value drops the keystroke.
    const [typedOriginal, setTypedOriginal] = useState<{value: unknown; original: unknown}>();

    if (!store || rowKey === undefined || !draftField) {
        // Edit mode ended, so the next session starts from the original value.
        if (typedOriginal) {
            setTypedOriginal(undefined);
        }
        return undefined;
    }

    const setValue = (value: unknown) => {
        // A value equal to the original is not an edit, so it leaves the store and Save skips it.
        if (callbacks.isEqual(value, original)) {
            store.deleteDraft(rowKey, draftField);
            setTypedOriginal(Object.is(value, original) ? undefined : {value, original});
            return;
        }
        setTypedOriginal(undefined);
        store.setDraft(rowKey, draftField, value);
    };

    const typedValue = typedOriginal && Object.is(typedOriginal.original, original) ? typedOriginal.value : original;
    return {value: draft ? draft.value : typedValue, setValue, isDirty: !!draft};
}

/** Pass a draftField only for a cell the user can edit. */
function useCellDraft<T>(draftField: string | undefined, original: T, isEqual: (value: T, originalValue: T) => boolean): CellDraftHandle<T> | undefined {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the store is shared by all fields, so it is untyped; this cell's draft is only ever written through this handle, with the cell's own T
    return useCellDraftImpl(draftField, original, {isEqual}) as CellDraftHandle<T> | undefined;
}

export default useCellDraft;
export type {CellDraftHandle};
