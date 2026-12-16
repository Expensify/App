import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useSpendDataSignature from '@hooks/useSpendDataSignature';

import ONYXKEYS from '@src/ONYXKEYS';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import {getSpendDataSignature} from '@selectors/SpendDataSignature';
import React, {use} from 'react';
import Onyx from 'react-native-onyx';

import createRandomCard from '../utils/collections/card';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CARD_ID = 11111;
const SEARCH_HASH = 42;
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
const STORED_TRANSACTION = {...createRandomTransaction(1), transactionID: '1', cardID: CARD_ID};
const CARD_LIST = {[CARD_ID]: {...createRandomCard(CARD_ID), cardID: CARD_ID}};

function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    return React.createElement(SearchScopeProvider, null, React.createElement(SearchQueryContext.Provider, {value: {...queryContext, currentSearchHash: SEARCH_HASH}}, children));
}

describe('useSpendDataSignature', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.CARD_LIST, CARD_LIST);
        await Onyx.set(TRANSACTION_KEY, STORED_TRANSACTION);
        await waitForBatchedUpdates();
    });

    it('moves both counters when a card expense is edited', async () => {
        // Given a mounted consumer and a stored card expense
        const {result} = renderHook(() => useSpendDataSignature());
        const before = result.current;

        // When the expense amount is edited
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {modifiedAmount: 7777});
            await waitForBatchedUpdates();
        });

        // Then both counters move, so the Home cards refetch
        expect(result.current.expenses).not.toBe(before.expenses);
        expect(result.current.cardExpenses).not.toBe(before.cardExpenses);
    });

    it('keeps the same object when a write leaves the counted fields alone', async () => {
        // Given a mounted consumer and a stored card expense
        const {result} = renderHook(() => useSpendDataSignature());
        const before = result.current;

        // When the expense is written with a change to a field the cards don't read, and the card list is written too
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {comment: {comment: 'Viewed'}});
            await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {nameValuePairs: {cardTitle: 'Renamed'}}});
            await waitForBatchedUpdates();
        });

        // Then consumers get the previous object, so they don't re-render or refetch
        expect(result.current).toBe(before);
    });

    it('follows live data on a Search screen', async () => {
        // Given a consumer on a Search screen, whose snapshot holds no expenses
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {}});
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useSpendDataSignature(), {wrapper: SearchScreen});
        const before = result.current;

        // When the live expense is edited
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {modifiedAmount: 7777});
            await waitForBatchedUpdates();
        });

        // Then the counters move, as the derived value did, since the snapshot never sees local edits
        expect(result.current.expenses).not.toBe(before.expenses);
    });

    it('drops the stored expenses once the last consumer unmounts', async () => {
        // Given a mounted consumer that recorded the stored card expense
        const {result, unmount} = renderHook(() => useSpendDataSignature());
        const before = result.current;

        // When the last consumer unmounts, like leaving Home while no other card is on screen
        unmount();
        await waitForBatchedUpdates();

        // Then an edited copy of that expense is read as a first load, because the old collection is no longer kept
        expect(getSpendDataSignature({[TRANSACTION_KEY]: {...STORED_TRANSACTION, modifiedAmount: 7777}}, CARD_LIST, 1)).toBe(before);
    });
});
