import {act, renderHook} from '@testing-library/react-native';

import useExpenseTableEditCellDraft from '@hooks/useExpenseTableEditCellDraft';

import {exitExpenseTableEdit, startExpenseTableEdit, waitForExpenseTableEditDrafts} from '@libs/actions/ExpenseTableEdit';

import CONST from '@src/CONST';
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

    afterEach(() => {
        jest.useRealTimers();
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

    it('writes the draft only after the user pauses typing, not on every keystroke', async () => {
        // Given a merchant cell in edit mode
        jest.useFakeTimers();
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));

        // When the user types
        act(() => result.current.setValue('Bakery'));

        // Then storage isn't written right away, but once the debounce passes
        expect(await getDrafts()).toBeUndefined();
        act(() => jest.advanceTimersByTime(CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME));
        await flushOnyx();
        expect(await getDrafts()).toEqual({[TRANSACTION_ID]: {merchant: 'Bakery'}});
    });

    it('drops a pending draft on Discard, so it does not land after edit mode ended', async () => {
        // Given a typed draft that hasn't been written yet
        const {result} = renderHook(() => useMerchantDraft(TRANSACTION_ID));
        act(() => result.current.setValue('Bakery'));

        // When the user discards before the debounce passes
        exitExpenseTableEdit();
        await writeDrafts();

        // Then the draft is gone instead of being written after the session
        expect(await getDrafts()).toBeUndefined();
    });
});
