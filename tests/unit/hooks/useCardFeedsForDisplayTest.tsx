import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useCardFeedsForDisplay from '@hooks/useCardFeedsForDisplay';

import {deactivateCard} from '@libs/actions/Card';
import {openSearch} from '@libs/actions/Search';
import {READ_COMMANDS} from '@libs/API/types';
import registerMiddlewares from '@libs/Middleware/register';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use} from 'react';
import Onyx from 'react-native-onyx';

import {createRandomExpensifyCard} from '../../utils/collections/card';
import {setupGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const SEARCH_HASH = 42;
const ACTIVE_POLICY_ID = 'A';
const ACTIVE_POLICY_ACCOUNT_ID = 123;
const OTHER_POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}B` as const;
const OTHER_EXPENSIFY_FEED = `456_${CONST.EXPENSIFY_CARD.BANK}`;

function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    return (
        <LocaleContextProvider>
            <SearchScopeProvider>
                <SearchQueryContext value={{...queryContext, currentSearchHash: SEARCH_HASH}}>{children}</SearchQueryContext>
            </SearchScopeProvider>
        </LocaleContextProvider>
    );
}

describe('useCardFeedsForDisplay', () => {
    const mockFetch = setupGlobalFetchMock();

    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
    });

    it.each([CONST.EXPENSIFY_CARD.BANK, 'vcf'])('prefers the active workspace’s %s feed even when its policy is absent from the snapshot', async (feed) => {
        // Given a live workspace policy that owns a visible feed, and a busier Expensify Card feed elsewhere
        const activeWorkspaceFeed = `${ACTIVE_POLICY_ACCOUNT_ID}_${feed}`;
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: ACTIVE_POLICY_ID,
                [ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA]: true,
                [ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED]: {[activeWorkspaceFeed]: 1, [OTHER_EXPENSIFY_FEED]: 20},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {id: ACTIVE_POLICY_ID, policyAccountID: ACTIVE_POLICY_ACCOUNT_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${ACTIVE_POLICY_ACCOUNT_ID}`, {settings: {companyCards: {vcf: {}}}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[OTHER_POLICY_KEY]: {id: 'B', policyAccountID: 456}}});
        });

        // When Search resolves its default feed using a snapshot that only includes the other workspace
        const {result} = renderHook(() => useCardFeedsForDisplay(), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then the live policy gives the active workspace’s feed priority
        expect(result.current.defaultCardFeed?.id).toBe(activeWorkspaceFeed);
    });

    it('changes the default to the busiest feed after a card is deactivated in the same session', async () => {
        // Given Search already loaded its counts and the other workspace has the busiest feed
        registerMiddlewares();
        const secondFeed = `${ACTIVE_POLICY_ACCOUNT_ID}_${CONST.EXPENSIFY_CARD.BANK}`;
        await Onyx.multiSet({
            [ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA]: true,
            [ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED]: {[OTHER_EXPENSIFY_FEED]: 2, [secondFeed]: 1},
        });
        const {result} = renderHook(() => useCardFeedsForDisplay(), {wrapper: LocaleContextProvider});
        await waitForBatchedUpdatesWithAct();
        expect(result.current.defaultCardFeed?.id).toBe(OTHER_EXPENSIFY_FEED);

        // When one of its cards is deactivated and the write succeeds
        const card = createRandomExpensifyCard(1, {fundID: '456', state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        act(() => deactivateCard(456, card));
        await waitForBatchedUpdatesWithAct();

        // Then the old counts cannot select a default while Search waits for the refresh
        expect(result.current.isWaitingForCardFeedData).toBe(true);
        expect(result.current.defaultCardFeed).toBeUndefined();

        // When Search reopens, the response now has a tie. The second feed wins by its ID.
        mockFetch.mockAPICommand(READ_COMMANDS.OPEN_SEARCH_PAGE, () => ({
            onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED, value: {[OTHER_EXPENSIFY_FEED]: 1, [secondFeed]: 1}}],
        }));
        act(() => openSearch());
        await waitForBatchedUpdatesWithAct();

        // Then reopening selects the new default without signing out or clearing the cache
        expect(result.current.defaultCardFeed?.id).toBe(secondFeed);
    });
});
