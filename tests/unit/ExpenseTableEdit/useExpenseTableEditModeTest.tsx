import {renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContext';

import useDiscardExpenseTableEditOnSearchChange from '@hooks/useDiscardExpenseTableEditOnSearchChange';
import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';

import {startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode} from 'react';

import React, {useContext, useState} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/useIsInlineEditLayout', () => jest.fn(() => true));

function getRecentSearchHash(query: string) {
    return buildSearchQueryJSON(query)?.recentSearchHash;
}

function renderForQuery(query: string) {
    function Wrapper({children}: {children: ReactNode}) {
        const defaultSearchQueryContext = useContext(SearchQueryContext);
        const [searchQueryContext] = useState(() => ({...defaultSearchQueryContext, currentSearchQueryJSON: buildSearchQueryJSON(query)}));
        return <SearchQueryContext.Provider value={searchQueryContext}>{children}</SearchQueryContext.Provider>;
    }
    return renderHook(() => useExpenseTableEditMode(), {wrapper: Wrapper});
}

describe('useExpenseTableEditMode', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        startExpenseTableEdit(getRecentSearchHash('type:expense') ?? 0);
        await waitForBatchedUpdates();
    });

    it('is active on the flat list of expenses it started on', () => {
        // Given edit mode was started on the flat list of all expenses
        // When the Spend page shows that list
        const {result} = renderForQuery('type:expense');

        // Then its rows and toolbar are in edit mode
        expect(result.current).toEqual({isAvailable: true, isActive: true});
    });

    it('stays active when the list is sorted', () => {
        // Given edit mode was started on the flat list of all expenses
        // When the user sorts that list by merchant
        const {result} = renderForQuery('type:expense sortBy:merchant sortOrder:asc');

        // Then sorting reorders the same expenses, so the drafts stay in edit mode
        expect(result.current).toEqual({isAvailable: true, isActive: true});
    });

    it('is inactive on another search, before the session is discarded', () => {
        // Given edit mode was started on the flat list of all expenses
        // When the Spend page shows a narrower flat list, e.g. from a deep link, and the discard hasn't run yet
        const {result} = renderForQuery('type:expense from:me');

        // Then the drafts of the first search don't show on these results, though a session can start here
        expect(result.current).toEqual({isAvailable: true, isActive: false});
    });
});

describe('useDiscardExpenseTableEditOnSearchChange', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        startExpenseTableEdit(getRecentSearchHash('type:expense') ?? 0);
        await waitForBatchedUpdates();
    });

    it('keeps the session on the search it started on', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When the Spend page shows that search sorted differently
        renderHook(() => useDiscardExpenseTableEditOnSearchChange(getRecentSearchHash('type:expense sortBy:merchant')));
        await waitForBatchedUpdates();

        // Then the session and its drafts stay
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.isActive).toBe(true);
    });

    it('discards the session when the Spend page shows another search', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When the user switches to "My expenses", which can drop drafted expenses from the results
        renderHook(() => useDiscardExpenseTableEditOnSearchChange(getRecentSearchHash('type:expense from:me')));
        await waitForBatchedUpdates();

        // Then the session ends as if the user pressed Discard, so Save can't count drafts it no longer shows
        expect(await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT)).toBeUndefined();
    });

    it('keeps the session while the Spend tab has not been shown yet', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When a preloaded Spend tab has no search to compare against yet
        renderHook(() => useDiscardExpenseTableEditOnSearchChange(undefined));
        await waitForBatchedUpdates();

        // Then the session stays for when the user opens Spend
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.isActive).toBe(true);
    });
});
