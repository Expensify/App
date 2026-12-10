import {act, renderHook} from '@testing-library/react-native';

import useExpenseTableEditCellDraft from '@hooks/useExpenseTableEditCellDraft';

import {startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TRANSACTION_ID = 'transaction-1';
const ORIGINAL_MERCHANT = 'Coffee shop';

function useMerchantDraft(transactionID: string | undefined) {
    return useExpenseTableEditCellDraft(transactionID, 'merchant', ORIGINAL_MERCHANT, (value, original) => value.trim() === original.trim());
}

function flushOnyx() {
    return act(() => waitForBatchedUpdates());
}

async function getDrafts() {
    return (await Onyx.get(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT))?.drafts;
}

describe('useExpenseTableEditCellDraft', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, ramOnlyKeys: [ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT]});
    });

    beforeEach(async () => {
        await Onyx.clear();
        startExpenseTableEdit();
        await waitForBatchedUpdates();
    });

    it('shows every keystroke right away, before Onyx has the draft', async () => {
        // Given a merchant cell in edit mode
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));

        // When the user types faster than Onyx applies the writes
        act(() => result.current?.setValue('B'));
        act(() => result.current?.setValue('Ba'));
        act(() => result.current?.setValue('Bak'));

        // Then the input already shows all of it, and Onyx ends up with the last value
        expect(result.current?.value).toBe('Bak');
        await flushOnyx();
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'Bak'}});
    });

    it('keeps a draft after its cell unmounts and shows it when the cell mounts again', async () => {
        // Given a merchant cell with a typed draft
        const firstMount = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => firstMount.result.current?.setValue('Bakery'));
        await flushOnyx();

        // When the virtualized list unmounts the row while scrolling and mounts it again
        firstMount.unmount();
        const secondMount = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        await flushOnyx();

        // Then the remounted cell shows the typed merchant, and Save will still write it
        expect(secondMount.result.current?.value).toBe('Bakery');
        expect(secondMount.result.current?.isDirty).toBe(true);
    });

    it('drops the draft when the value is changed back to the original', async () => {
        // Given a merchant cell with a draft
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => result.current?.setValue('Bakery'));
        await flushOnyx();

        // When the user types the original merchant again
        act(() => result.current?.setValue(ORIGINAL_MERCHANT));
        await flushOnyx();

        // Then nothing is left for Save to write
        expect(result.current?.isDirty).toBe(false);
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {}});
    });

    it('keeps showing typed text that only differs from the original by whitespace', async () => {
        // Given a merchant cell that ignores surrounding whitespace when comparing to the original
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));

        // When the user types a space after the original merchant, on the way to typing "Coffee shop 2"
        act(() => result.current?.setValue(`${ORIGINAL_MERCHANT} `));
        await flushOnyx();

        // Then the input keeps the space so the next keystroke appends to it, and nothing counts as an edit yet
        expect(result.current?.value).toBe(`${ORIGINAL_MERCHANT} `);
        expect(result.current?.isDirty).toBe(false);
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {}});
    });

    it('leaves the cell on its own editing when edit mode is off', () => {
        // Given a cell whose row is not in edit mode, so it gets no transactionID
        // When the cell asks for its draft
        const {result} = renderHook(() => useMerchantDraft(undefined));

        // Then it gets none, so inline editing behaves exactly as without edit mode
        expect(result.current).toBeUndefined();
    });
});
