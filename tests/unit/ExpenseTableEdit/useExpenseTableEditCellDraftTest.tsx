import {act, renderHook} from '@testing-library/react-native';

import useExpenseTableEditCellDraft from '@hooks/useExpenseTableEditCellDraft';

import {exitExpenseTableEdit, startExpenseTableEdit, waitForExpenseTableEditDrafts} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TRANSACTION_ID = 'transaction-1';
const ORIGINAL_MERCHANT = 'Coffee shop';

function useMerchantDraft(transactionID: string) {
    return useExpenseTableEditCellDraft(transactionID, 'merchant', ORIGINAL_MERCHANT, (value, original) => value.trim() === original.trim());
}

function flushOnyx() {
    return act(() => waitForBatchedUpdates());
}

/** Writes the debounced drafts now, as Save does, so a test doesn't wait out the debounce */
function writeDrafts() {
    return act(() => waitForExpenseTableEditDrafts());
}

async function getDrafts() {
    return (await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.drafts;
}

describe('useExpenseTableEditCellDraft', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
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
        act(() => result.current.setValue('B'));
        act(() => result.current.setValue('Ba'));
        act(() => result.current.setValue('Bak'));

        // Then the input already shows all of it, and Onyx ends up with the last value
        expect(result.current.value).toBe('Bak');
        await writeDrafts();
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'Bak'}});
    });

    it('keeps a draft after its cell unmounts and shows it when the cell mounts again', async () => {
        // Given a merchant cell with a typed draft
        const firstMount = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => firstMount.result.current.setValue('Bakery'));

        // When the virtualized list unmounts the row before the debounced write and mounts it again
        firstMount.unmount();
        const secondMount = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        await flushOnyx();

        // Then the remounted cell shows the typed merchant, and Save will still write it
        expect(secondMount.result.current.value).toBe('Bakery');
        expect(secondMount.result.current.isChanged).toBe(true);
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'Bakery'}});
    });

    it('drops the draft when the value is changed back to the original', async () => {
        // Given a merchant cell with a draft
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => result.current.setValue('Bakery'));
        await writeDrafts();

        // When the user types the original merchant again
        act(() => result.current.setValue(ORIGINAL_MERCHANT));
        await writeDrafts();

        // Then nothing is left for Save to write, and the cell no longer shows as changed
        expect(result.current.isChanged).toBe(false);
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {}});
    });

    it('keeps showing typed text that only differs from the original by whitespace', async () => {
        // Given a merchant cell that ignores surrounding whitespace when comparing to the original
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));

        // When the user types a space after the original merchant, on the way to typing "Coffee shop 2"
        act(() => result.current.setValue(`${ORIGINAL_MERCHANT} `));
        await writeDrafts();

        // Then the input keeps the space so the next keystroke appends to it, and nothing counts as an edit yet
        expect(result.current.value).toBe(`${ORIGINAL_MERCHANT} `);
        expect(result.current.isChanged).toBe(false);
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {}});
    });

    it('writes the first change right away and later keystrokes only after the user pauses typing', async () => {
        // Given a merchant cell in edit mode
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));

        // When the user types the first letter
        act(() => result.current.setValue('B'));
        await flushOnyx();

        // Then it is written right away, so the toolbar can enable Save
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'B'}});

        // When the user keeps typing
        act(() => result.current.setValue('Bakery'));
        await flushOnyx();

        // Then storage isn't written on every keystroke: the rest waits for the debounce
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'B'}});
    });

    it('drops the draft right away when the value is changed back to the original', async () => {
        // Given a merchant cell with a written draft
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => result.current.setValue('Bakery'));
        await flushOnyx();

        // When the user types the original merchant back
        act(() => result.current.setValue(ORIGINAL_MERCHANT));
        await flushOnyx();

        // Then the draft is gone without waiting for the debounce, so the toolbar can disable Save
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {}});
    });

    it('drops a pending draft on Discard, so it does not land after edit mode ended', async () => {
        // Given a typed draft that hasn't been written yet. The first letter is written right away, the rest waits for the debounce.
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => result.current.setValue('B'));
        await flushOnyx();
        act(() => result.current.setValue('Bakery'));

        // When the user discards before the debounce passes
        exitExpenseTableEdit();
        await writeDrafts();

        // Then the draft is gone instead of being written after the session
        expect(await getDrafts()).toBeUndefined();
    });
});
