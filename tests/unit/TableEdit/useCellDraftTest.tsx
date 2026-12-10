import {act, renderHook} from '@testing-library/react-native';

import createTableEditStore from '@components/TableEdit/createTableEditStore';
import type {TableEditStore} from '@components/TableEdit/createTableEditStore';
import {TableEditContext, TableEditRowContext} from '@components/TableEdit/TableEditContext';
import useCellDraft from '@components/TableEdit/useCellDraft';

import type {ReactNode} from 'react';

import React from 'react';

const ROW_KEY = 'transaction-1';
const ORIGINAL_MERCHANT = 'Coffee shop';

function createWrapper(store: TableEditStore, isActive: boolean) {
    const session = {store, isAvailable: true, isActive};
    return ({children}: {children: ReactNode}) => (
        <TableEditContext.Provider value={session}>
            <TableEditRowContext.Provider value={ROW_KEY}>{children}</TableEditRowContext.Provider>
        </TableEditContext.Provider>
    );
}

function useMerchantDraft() {
    return useCellDraft<string>('merchant', ORIGINAL_MERCHANT, Object.is);
}

describe('useCellDraft', () => {
    it('keeps a draft after its cell unmounts and shows it when the cell mounts again', () => {
        // Given a merchant cell in an active edit session
        const store = createTableEditStore();
        const wrapper = createWrapper(store, true);
        const firstMount = renderHook(useMerchantDraft, {wrapper});

        // When the user types a new merchant and the virtualized list unmounts the row while scrolling
        act(() => firstMount.result.current?.setValue('Bakery'));
        firstMount.unmount();
        const secondMount = renderHook(useMerchantDraft, {wrapper});

        // Then the remounted cell shows the typed merchant, and Save will still write it
        expect(secondMount.result.current?.value).toBe('Bakery');
        expect(secondMount.result.current?.isDirty).toBe(true);
        expect(store.getDraft(ROW_KEY, 'merchant')).toEqual({value: 'Bakery'});
    });

    it('drops the draft when the value is changed back to the original', () => {
        // Given a merchant cell with a draft
        const store = createTableEditStore();
        const {result} = renderHook(useMerchantDraft, {wrapper: createWrapper(store, true)});
        act(() => result.current?.setValue('Bakery'));

        // When the user types the original merchant again
        act(() => result.current?.setValue(ORIGINAL_MERCHANT));

        // Then nothing is left for Save to write
        expect(result.current?.isDirty).toBe(false);
        expect(store.getValues().size).toBe(0);
    });

    it('keeps showing typed text that only differs from the original by whitespace', () => {
        // Given a merchant cell that ignores surrounding whitespace when comparing to the original
        const store = createTableEditStore();
        const {result} = renderHook(() => useCellDraft<string>('merchant', ORIGINAL_MERCHANT, (value, original) => value.trim() === original.trim()), {
            wrapper: createWrapper(store, true),
        });

        // When the user types a space after the original merchant, on the way to typing "Coffee shop 2"
        act(() => result.current?.setValue(`${ORIGINAL_MERCHANT} `));

        // Then the input keeps the space so the next keystroke appends to it, and nothing counts as an edit yet
        expect(result.current?.value).toBe(`${ORIGINAL_MERCHANT} `);
        expect(result.current?.isDirty).toBe(false);
        expect(store.getValues().size).toBe(0);
    });

    it('leaves the cell on its own editing when edit mode is off', () => {
        // Given a table whose edit mode has not been started
        const store = createTableEditStore();

        // When a cell asks for its draft
        const {result} = renderHook(useMerchantDraft, {wrapper: createWrapper(store, false)});

        // Then it gets none, so inline editing behaves exactly as without edit mode
        expect(result.current).toBeUndefined();
    });
});
