import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useSaveExpenseTableEdit from '@hooks/useSaveExpenseTableEdit';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {flushExpenseTableEditDrafts, setExpenseTableEditDraft, startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import Growl from '@libs/Growl';
import showInlineEditError from '@libs/showInlineEditError';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type ExpenseTableEdit from '@src/types/onyx/ExpenseTableEdit';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/Accessibility/blurActiveElement', () => jest.fn());
jest.mock('@libs/showInlineEditError', () => jest.fn());
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn(), success: jest.fn()}}));
jest.mock('@libs/actions/IOU/BulkEdit', () => ({updateMultipleMoneyRequests: jest.fn()}));

const CURRENT_HASH = 2;
const SORTED_AWAY_HASH = 1;

function buildSnapshotData(transactionIDs: string[]) {
    return Object.fromEntries(transactionIDs.map((transactionID) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {transactionID, reportID: '0'}]));
}

// The page currently shows these expenses, sorted with CURRENT_HASH.
let mockCurrentSnapshotData: ReturnType<typeof buildSnapshotData>;
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: CURRENT_HASH}),
    useSearchResultsContext: () => ({currentSearchResults: {data: mockCurrentSnapshotData}}),
}));

async function startWithDrafts(drafts: ExpenseTableEdit['drafts'], snapshotHashes?: ExpenseTableEdit['snapshotHashes']) {
    await Onyx.set(ONYXKEYS.EXPENSE_TABLE_EDIT, {isActive: true, drafts, snapshotHashes});
}

function getTableEdit() {
    return Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT);
}

function renderSave() {
    return renderHook(() => useSaveExpenseTableEdit(), {wrapper: LocaleContextProvider});
}

function getSentChanges() {
    return jest.mocked(updateMultipleMoneyRequests).mock.calls.at(0)?.[0].changesByTransactionID;
}

describe('useSaveExpenseTableEdit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCurrentSnapshotData = buildSnapshotData(['expense1', 'expense2', 'expense3']);
        jest.mocked(updateMultipleMoneyRequests).mockImplementation(({changesByTransactionID}) => Object.keys(changesByTransactionID ?? {}));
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
        jest.mocked(blurActiveElement).mockImplementationOnce(() => setExpenseTableEditDraft('expense1', 'merchant', 'Bakery', CURRENT_HASH));
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the cleaned-up merchant is sent, not the one Onyx held before the blur
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery'}});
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

    it('shows an error and leaves edit mode when building the update fails', async () => {
        // Given a save that throws
        await startWithDrafts({expense1: {merchant: 'Bakery'}});
        jest.mocked(updateMultipleMoneyRequests).mockImplementationOnce(() => {
            throw new Error('Building the update failed');
        });
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then an error toast shows, and edit mode doesn't come back, because a pressed Save never returns to editing
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(Growl.success).not.toHaveBeenCalled();
        expect(await getTableEdit()).toBeUndefined();
    });

    it('saves an expense a sort moved off the loaded page, from the snapshot it was edited in', async () => {
        // Given expense2 was edited, then the user sorted and the new first page no longer holds it, while the snapshot of the old sort still does
        mockCurrentSnapshotData = buildSnapshotData(['expense1']);
        const sortedAwayTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}expense2` as const;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SORTED_AWAY_HASH}`, {data: {[sortedAwayTransactionKey]: {transactionID: 'expense2', reportID: '0'}}});
        await startWithDrafts({expense1: {merchant: 'Bakery'}, expense2: {merchant: 'Florist'}}, {expense1: CURRENT_HASH, expense2: SORTED_AWAY_HASH});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then each expense is saved against its own snapshot, so the hidden one isn't added to the sorted page, and both count
        const calls = jest.mocked(updateMultipleMoneyRequests).mock.calls.map(([params]) => params);
        expect(calls).toHaveLength(2);
        expect(calls.find((params) => params.hash === CURRENT_HASH)?.changesByTransactionID).toEqual({expense1: {merchant: 'Bakery'}});
        const sortedAwayCall = calls.find((params) => params.hash === SORTED_AWAY_HASH);
        expect(sortedAwayCall?.changesByTransactionID).toEqual({expense2: {merchant: 'Florist'}});
        expect(sortedAwayCall?.transactions?.[sortedAwayTransactionKey]).toBeDefined();
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: '2 expenses updated'}));
        expect(await getTableEdit()).toBeUndefined();
    });

    it('saves what it can and shows an error for an expense it could not find', async () => {
        // Given expense2's snapshot is gone from storage and Onyx has no copy of it
        mockCurrentSnapshotData = buildSnapshotData(['expense1']);
        await startWithDrafts({expense1: {merchant: 'Bakery'}, expense2: {merchant: 'Florist'}}, {expense1: CURRENT_HASH, expense2: SORTED_AWAY_HASH});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then expense1 is sent and counted, an error shows for expense2, and edit mode doesn't come back
        expect(updateMultipleMoneyRequests).toHaveBeenCalledTimes(1);
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery'}});
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: '1 expense updated'}));
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(await getTableEdit()).toBeUndefined();
    });

    it('counts only the expenses an update was sent for', async () => {
        // Given two drafts, one of which already matches the expense's current value, so no update is sent for it
        await startWithDrafts({expense1: {merchant: 'Bakery'}, expense2: {merchant: 'Florist'}});
        jest.mocked(updateMultipleMoneyRequests).mockImplementationOnce(() => ['expense1']);
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the toast counts one expense
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: '1 expense updated'}));
    });

    it('leaves a session the user started while the save was still running alone', async () => {
        // Given a save that is still sending when the user starts a new edit session and drafts another merchant, as after a Discard during the save
        await startWithDrafts({expense1: {merchant: 'Bakery'}});
        jest.mocked(updateMultipleMoneyRequests).mockImplementationOnce(({changesByTransactionID}) => {
            startExpenseTableEdit(CURRENT_HASH);
            setExpenseTableEditDraft('expense2', 'merchant', 'Florist', CURRENT_HASH);
            flushExpenseTableEditDrafts();
            return Object.keys(changesByTransactionID ?? {});
        });
        const {result} = renderSave();

        // When the first save finishes
        await act(() => result.current());
        await waitForBatchedUpdates();

        // Then it sent only its own draft, and the new session keeps edit mode and its draft
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery'}});
        expect(await getTableEdit()).toEqual(expect.objectContaining({isActive: true, queryHash: CURRENT_HASH, drafts: {expense2: {merchant: 'Florist'}}}));
    });

    it('cleans up drafts the way blur does before sending them', async () => {
        // Given a merchant restored after a reload with spaces around it, which its editor never blurred to trim
        await startWithDrafts({expense1: {merchant: '  Bakery '}});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the merchant is sent trimmed
        expect(getSentChanges()).toEqual({expense1: {merchant: 'Bakery'}});
    });

    it('sends nothing and stays in edit mode while a draft is invalid', async () => {
        // Given a valid draft and a merchant past the limit, restored after a reload, so no blur showed its error
        const tooLongMerchant = 'M'.repeat(CONST.MERCHANT_NAME_MAX_BYTES + 1);
        await startWithDrafts({expense1: {merchant: 'Bakery'}, expense2: {merchant: tooLongMerchant}});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then the error shows, nothing is sent, and both drafts stay so the user can fix the invalid one
        expect(showInlineEditError).toHaveBeenCalledTimes(1);
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
        expect(await getTableEdit()).toEqual(expect.objectContaining({isActive: true, drafts: {expense1: {merchant: 'Bakery'}, expense2: {merchant: tooLongMerchant}}}));
    });

    it('leaves an emptied merchant unchanged, as its blur does', async () => {
        // Given a merchant emptied and restored after a reload, so its blur never put the old merchant back
        await startWithDrafts({expense1: {merchant: ' '}, expense2: {merchant: 'Bakery'}});
        const {result} = renderSave();

        // When the user saves
        await act(() => result.current());

        // Then only the other expense is sent, because edit mode never clears a merchant
        expect(getSentChanges()).toEqual({expense2: {merchant: 'Bakery'}});
    });
});
