import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useSaveExpenseTableEdit from '@hooks/useSaveExpenseTableEdit';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {setExpenseTableEditDraft} from '@libs/actions/ExpenseTableEdit';
import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import Growl from '@libs/Growl';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type ExpenseTableEdit from '@src/types/onyx/ExpenseTableEdit';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/Accessibility/blurActiveElement', () => jest.fn());
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn(), success: jest.fn()}}));
jest.mock('@libs/actions/IOU/BulkEdit', () => ({updateMultipleMoneyRequests: jest.fn()}));

async function startWithDrafts(drafts: ExpenseTableEdit['drafts']) {
    await Onyx.set(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {isActive: true, drafts});
}

function getTableEdit() {
    return Onyx.get(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT);
}

function renderSave() {
    return renderHook(() => useSaveExpenseTableEdit(), {wrapper: LocaleContextProvider});
}

function getSentChanges() {
    return jest.mocked(updateMultipleMoneyRequests).mock.calls.at(0)?.[0].changesByTransactionID;
}

describe('useSaveExpenseTableEdit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, ramOnlyKeys: [ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT]});
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('sends one update per expense, reports the number of expenses and leaves edit mode', async () => {
        // Given an edit session where one expense changed two fields, another changed one, and a third was changed back
        await startWithDrafts({expense1: {merchant: 'Bakery', comment: 'Lunch'}, expense2: {merchant: 'Florist'}, expense3: {}});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then all edits go out in one call with each expense's own changes, the toast counts expenses, and the drafts are gone
        expect(updateMultipleMoneyRequests).toHaveBeenCalledTimes(1);
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery', comment: 'Lunch'}, expense2: {merchant: 'Florist'}});
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: '2 expenses updated'}));
        expect(await getTableEdit()).toBeUndefined();
    });

    it('sends the draft the focused editor cleans up on blur', async () => {
        // Given a merchant still focused with surrounding spaces, which its blur cleanup trims through an Onyx merge
        await startWithDrafts({expense1: {merchant: '  Bakery '}});
        jest.mocked(blurActiveElement).mockImplementationOnce(() => setExpenseTableEditDraft('expense1', 'merchant', 'Bakery'));
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the cleaned-up merchant is sent, not the one Onyx held before the blur
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery'}});
    });

    it('saves a cleared merchant as "(none)"', async () => {
        // Given an unreported expense whose optional merchant the user cleared
        await startWithDrafts({expense1: {merchant: ''}});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the merchant goes out as the placeholder inline editing uses, because the bulk update skips an empty merchant
        expect(getSentChanges()).toEqual({expense1: {merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT}});
    });

    it('leaves edit mode without writing when nothing changed', async () => {
        // Given an edit session with no drafts
        await startWithDrafts(undefined);
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then nothing is written or announced, and edit mode ends
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
        expect(Growl.success).not.toHaveBeenCalled();
        expect(await getTableEdit()).toBeUndefined();
    });

    it('ignores a second Save press while the first one is still writing', async () => {
        // Given an edit session with a draft
        await startWithDrafts({expense1: {merchant: 'Bakery'}});
        const {result} = renderSave();

        // When the user presses Save twice before the first save finishes
        await act(() => Promise.all([result.current(), result.current()]));

        // Then the drafts are written only once
        expect(updateMultipleMoneyRequests).toHaveBeenCalledTimes(1);
    });

    it('stays in edit mode with the drafts when the save fails', async () => {
        // Given a save that throws
        await startWithDrafts({expense1: {merchant: 'Bakery'}});
        jest.mocked(updateMultipleMoneyRequests).mockImplementationOnce(() => {
            throw new Error('Building the update failed');
        });
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then an error toast shows, and the user can retry because edit mode and its draft are kept
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(Growl.success).not.toHaveBeenCalled();
        expect(await getTableEdit()).toEqual({isActive: true, drafts: {expense1: {merchant: 'Bakery'}}});
    });
});
