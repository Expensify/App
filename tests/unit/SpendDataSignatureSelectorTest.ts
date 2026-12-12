import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Transaction} from '@src/types/onyx';

import type {SpendDataSignature} from '@selectors/SpendDataSignature';
import type {OnyxCollection} from 'react-native-onyx';

import {getSpendDataSignature} from '@selectors/SpendDataSignature';

import createRandomCard from '../utils/collections/card';
import createRandomTransaction from '../utils/collections/transaction';

const CARD_ID = 11111;
const OTHER_CARD_ID = 99999;
const ACCOUNT_ID = 1;
const OTHER_ACCOUNT_ID = 2;

const cardList: CardList = {[CARD_ID]: {...createRandomCard(CARD_ID), cardID: CARD_ID}};

function makeTransaction(transactionID: string, cardID?: number): Transaction {
    return {...createRandomTransaction(Number(transactionID)), transactionID, cardID};
}

function transactionKey(transactionID: string) {
    return `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
}

/** Reads an empty snapshot and then the given one, so the test starts from its own expenses and not the previous test's. */
function readFirst(transactions: OnyxCollection<Transaction>): SpendDataSignature {
    getSpendDataSignature({}, cardList, ACCOUNT_ID);
    return getSpendDataSignature(transactions, cardList, ACCOUNT_ID);
}

function getMoves(before: SpendDataSignature, after: SpendDataSignature) {
    return {expenses: after.expenses !== before.expenses, cardExpenses: after.cardExpenses !== before.cardExpenses};
}

describe('getSpendDataSignature', () => {
    it('moves only the expense counter when an expense that is not on a card changes', () => {
        // Given a stored expense that is not on a card
        const before = readFirst({[transactionKey('1')]: makeTransaction('1')});

        // When its amount changes
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1'), amount: 9999}}, cardList, ACCOUNT_ID);

        // Then only the expense counter moves, so the card totals don't refetch
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: false});
    });

    it('moves both counters when the expense is on one of the user`s cards', () => {
        // Given a stored expense charged to a card the user holds
        const before = readFirst({[transactionKey('1')]: makeTransaction('1', CARD_ID)});

        // When its amount changes
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', CARD_ID), amount: 9999}}, cardList, ACCOUNT_ID);

        // Then the card counter moves too, so the card totals know they are stale
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    it('leaves the card counter alone for a card the user does not hold', () => {
        // Given a stored expense on someone else's card
        const before = readFirst({[transactionKey('1')]: makeTransaction('1', OTHER_CARD_ID)});

        // When its amount changes
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', OTHER_CARD_ID), amount: 9999}}, cardList, ACCOUNT_ID);

        // Then the card totals are not refetched for a card that is not on the page
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: false});
    });

    it('returns the same object when a write leaves the counted fields alone', () => {
        // Given a stored expense
        const stored = makeTransaction('1', CARD_ID);
        const before = readFirst({[transactionKey('1')]: stored});

        // When the same expense is written again with no change to a counted field, which is what merely opening it in the RHP does
        const after = getSpendDataSignature({[transactionKey('1')]: {...stored, comment: {comment: 'Viewed'}}}, cardList, ACCOUNT_ID);

        // Then consumers get the previous object, so viewing an expense costs no render and no search
        expect(after).toBe(before);
    });

    it('returns the same object for every read of one snapshot', () => {
        // Given a snapshot where an expense changed, read once
        readFirst({[transactionKey('1')]: makeTransaction('1')});
        const edited = {[transactionKey('1')]: {...makeTransaction('1'), amount: 9999}};
        const first = getSpendDataSignature(edited, cardList, ACCOUNT_ID);

        // When another consumer reads the same snapshot
        const second = getSpendDataSignature(edited, cardList, ACCOUNT_ID);

        // Then it gets the same object, so the change is counted once however many consumers are mounted
        expect(second).toBe(first);
    });

    it('moves both counters when an expense is edited, which lands in the modified fields', () => {
        // Given a stored card expense
        const before = readFirst({[transactionKey('1')]: makeTransaction('1', CARD_ID)});

        // When the user edits the amount, which Onyx records as `modifiedAmount` rather than `amount`
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', CARD_ID), modifiedAmount: 7777}}, cardList, ACCOUNT_ID);

        // Then the cards know they are stale, even though `amount` never changed
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    // Awaiting approval and Repaid filter on reimbursable; Top merchants, Top categories and Recently added show the rest.
    it.each([
        ['marked non-reimbursable', {reimbursable: false}],
        ['given a new merchant', {modifiedMerchant: 'New merchant'}],
        ['given a new category', {category: 'New category'}],
    ])('moves only the expense counter when a card expense is %s', (_, change) => {
        // Given a stored reimbursable card expense
        const expense: Transaction = {...makeTransaction('1', CARD_ID), reimbursable: true};
        const before = readFirst({[transactionKey('1')]: expense});

        // When a field that the card totals do not read is edited
        const after = getSpendDataSignature({[transactionKey('1')]: {...expense, ...change}}, cardList, ACCOUNT_ID);

        // Then the expense counter moves, because the other cards are stale, but the card totals do not refetch
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: false});
    });

    it('moves only the expense counter again when the server accepts a new card expense', () => {
        // Given a card expense created offline, stored while it was still pending
        const pending: Transaction = {...makeTransaction('1', CARD_ID), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        const before = readFirst({[transactionKey('1')]: pending});

        // When the write is replayed and the server clears `pendingAction`
        const after = getSpendDataSignature({[transactionKey('1')]: {...pending, pendingAction: null}}, cardList, ACCOUNT_ID);

        // Then the expense counter moves, because a chart refetch sent with the replay may have been answered before
        // the server saw the expense, but the card totals wait for writes and do not refetch
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: false});
    });

    it('moves only the expense counter again when the server accepts an edit', () => {
        // Given an expense edited offline, which marks only the edited field as pending, not the whole expense
        const pending: Transaction = {...makeTransaction('1', CARD_ID), modifiedAmount: 7777, pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
        const before = readFirst({[transactionKey('1')]: pending});

        // When the edit is replayed and the server clears the pending field, leaving every other field as it was
        const after = getSpendDataSignature({[transactionKey('1')]: {...pending, pendingFields: {amount: null}}}, cardList, ACCOUNT_ID);

        // Then the expense counter moves, because a chart refetch sent with the replay may show the old amount
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: false});
    });

    it('moves both counters when a card expense is deleted', () => {
        // Given a stored card expense
        const before = readFirst({[transactionKey('1')]: makeTransaction('1', CARD_ID)});

        // When it is deleted, so it is gone from the collection
        const after = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // Then the card total also knows it is out of date, because it counted that expense
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    it('does not count a delete again on the next write', () => {
        // Given a card expense that was deleted after it was stored
        readFirst({[transactionKey('1')]: makeTransaction('1', CARD_ID)});
        const afterDelete = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // When an unrelated write produces a new snapshot that still lacks it
        const after = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // Then nothing moves, because the delete was already counted
        expect(after).toBe(afterDelete);
    });

    it('does not move when only the card list changes', () => {
        // Given a stored card expense
        const stored = {[transactionKey('1')]: makeTransaction('1', CARD_ID)};
        const before = readFirst(stored);

        // When only the card list is written, so no transaction changed
        const after = getSpendDataSignature(stored, {...cardList}, ACCOUNT_ID);

        // Then nothing moves and consumers get the previous object
        expect(after).toBe(before);
    });

    it('does not move the counters when an expense is loaded for the first time', () => {
        // Given an expense the cards only know from their snapshot, so it was never in the collection
        const before = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // When opening it in the RHP writes it to Onyx for the first time
        const after = getSpendDataSignature({[transactionKey('1')]: makeTransaction('1', CARD_ID)}, cardList, ACCOUNT_ID);

        // Then nothing moves, so closing the RHP costs no search
        expect(after).toBe(before);
    });

    it('moves the counters when an expense loaded for the first time is later edited', () => {
        // Given an expense that was first loaded by opening it
        const before = readFirst({[transactionKey('1')]: makeTransaction('1', CARD_ID)});

        // When its amount is then edited
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', CARD_ID), amount: 9999}}, cardList, ACCOUNT_ID);

        // Then both counters move, because the first load is what the edit is compared with
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    it('moves the counters when the user creates an expense', () => {
        // Given no expenses
        const before = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // When a new card expense is created on this device, which Onyx writes with a pending add
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', CARD_ID), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}, cardList, ACCOUNT_ID);

        // Then both counters move, so the new expense shows up on the cards
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    it('moves the counters when an expense the server just stored arrives for the first time', () => {
        // Given no expenses
        const before = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // When a new card expense is pushed from the server, like a statement import or a member's expense, with no pending add
        const after = getSpendDataSignature({[transactionKey('1')]: {...makeTransaction('1', CARD_ID), inserted: DateUtils.getDBTime()}}, cardList, ACCOUNT_ID);

        // Then both counters move, so the new expense shows up on the cards
        expect(getMoves(before, after)).toEqual({expenses: true, cardExpenses: true});
    });

    it('does not move the counters when an older expense is loaded for the first time', () => {
        // Given no expenses
        const before = getSpendDataSignature({}, cardList, ACCOUNT_ID);

        // When an expense the server stored a day ago is written to Onyx for the first time, so opening it is only a load
        const after = getSpendDataSignature(
            {[transactionKey('1')]: {...makeTransaction('1', CARD_ID), inserted: DateUtils.getDBTime(Date.now() - 24 * 60 * 60 * 1000)}},
            cardList,
            ACCOUNT_ID,
        );

        // Then nothing moves
        expect(after).toBe(before);
    });

    it('does not count expenses that load from disk after a read made before the session loaded', () => {
        // Given a read while Onyx is still loading from disk, where the collection reads as empty and there is no session yet
        const before = getSpendDataSignature({}, cardList, undefined);

        // When the stored data loads, with an expense created offline that is still pending
        const pending = {...makeTransaction('1', CARD_ID), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        const after = getSpendDataSignature({[transactionKey('1')]: pending}, cardList, ACCOUNT_ID);

        // Then nothing moves, because the empty collection was not recorded as a snapshot without that expense
        expect(after).toBe(before);
    });

    it('drops the previous account`s expenses when Onyx is cleared on sign-out', () => {
        // Given a stored card expense, then a sign-out that clears Onyx and the session
        const stored = makeTransaction('1', CARD_ID);
        const before = readFirst({[transactionKey('1')]: stored});
        getSpendDataSignature({}, cardList, undefined);

        // When the same account signs in again and the expense comes back with another amount
        const after = getSpendDataSignature({[transactionKey('1')]: {...stored, amount: 9999}}, cardList, ACCOUNT_ID);

        // Then nothing moves: the cleared data is not counted as a delete, and the expense reads as a first load rather
        // than an edit, because the expenses from before the sign-out were dropped
        expect(after).toBe(before);
    });

    it('starts a new baseline when another account signs in', () => {
        // Given a stored card expense read for one account
        const stored = makeTransaction('1', CARD_ID);
        const before = readFirst({[transactionKey('1')]: stored});

        // When another account's data is read, which no longer holds that expense
        const after = getSpendDataSignature({[transactionKey('2')]: makeTransaction('2', CARD_ID)}, cardList, OTHER_ACCOUNT_ID);

        // Then nothing moves, because the first read for an account is a load and not a delete of the other account's expenses
        expect(after).toBe(before);
    });
});
