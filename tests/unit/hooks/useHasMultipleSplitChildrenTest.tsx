import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContext';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import type {SearchQueryContextValue} from '@components/Search/types';

import useHasMultipleSplitChildren from '@hooks/useHasMultipleSplitChildren';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const originalTransactionID = 'original';
const SEARCH_HASH = 12345;

function buildSplit(transactionID: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction {
    return createMock<Transaction>({
        transactionID,
        reportID,
        comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
        ...overrides,
    });
}

describe('useHasMultipleSplitChildren', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('should return true only once a second split of the original transaction exists', async () => {
        // Given one split of the original transaction and a mounted hook
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, buildSplit('1', 'r1'));
        const {result} = renderHook(() => useHasMultipleSplitChildren(originalTransactionID));
        await waitForBatchedUpdatesWithAct();

        // Then a single split doesn't count as multiple
        expect(result.current).toBe(false);

        // When a second split is added
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}2`, buildSplit('2', 'r2'));
        });

        // Then the hook sees it through the index
        expect(result.current).toBe(true);
    });

    it('should not count splits pending deletion, unreported splits or splits of another original transaction', async () => {
        // Given one valid split next to splits that are each excluded for a different reason
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: buildSplit('1', 'r1'),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}2` as const]: buildSplit('2', 'r2', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3` as const]: buildSplit('3', CONST.REPORT.UNREPORTED_REPORT_ID),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}4` as const]: buildSplit('4', 'r4', {comment: {originalTransactionID: 'other', source: CONST.IOU.TYPE.SPLIT}}),
        });

        // When the hook is called for the original transaction
        const {result} = renderHook(() => useHasMultipleSplitChildren(originalTransactionID));
        await waitForBatchedUpdatesWithAct();

        // Then only one split counts, so there aren't multiple
        expect(result.current).toBe(false);
    });

    it('should count a split without the split source only when its report exists', async () => {
        // Given two splits that don't carry the split source, and only one of their reports in Onyx
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: buildSplit('1', 'r1', {comment: {originalTransactionID}}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}2` as const]: buildSplit('2', 'r2', {comment: {originalTransactionID}}),
            [`${ONYXKEYS.COLLECTION.REPORT}r1` as const]: {reportID: 'r1'},
        });
        const {result} = renderHook(() => useHasMultipleSplitChildren(originalTransactionID));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(false);

        // When the second split's report arrives
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}r2`, {reportID: 'r2'});
        });

        // Then both splits count, because the hook follows the reports of its splits
        expect(result.current).toBe(true);
    });

    it('should read the splits of the Search snapshot when rendered on Search', async () => {
        // Given live data with one split and a Search snapshot with two
        const wrapper = ({children}: PropsWithChildren) => (
            <SearchScopeProvider>
                <SearchQueryContext.Provider value={createMock<SearchQueryContextValue>({currentSearchHash: SEARCH_HASH})}>{children}</SearchQueryContext.Provider>
            </SearchScopeProvider>
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, buildSplit('1', 'r1'));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
            data: {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}7` as const]: buildSplit('7', 'r7'),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}8` as const]: buildSplit('8', 'r8'),
            },
        });

        // When the hook is called on Search
        const {result} = renderHook(() => useHasMultipleSplitChildren(originalTransactionID), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then it counts the snapshot's splits, because the index is built from live data only
        expect(result.current).toBe(true);
    });
});
