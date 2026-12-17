import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useCardFeedsForDisplay from '@hooks/useCardFeedsForDisplay';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use} from 'react';
import Onyx from 'react-native-onyx';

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
});
