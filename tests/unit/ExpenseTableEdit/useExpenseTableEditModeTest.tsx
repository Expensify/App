import {act, render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchQueryContext, SearchResultsContext} from '@components/Search/SearchContext';
import ExpenseTableEditToolbar from '@components/Search/SearchPageHeader/ExpenseTableEditToolbar';

import useDiscardExpenseTableEditOnLeave from '@hooks/useDiscardExpenseTableEditOnLeave';
import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';

import {startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React, {useContext, useState} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/useIsInlineEditLayout', () => jest.fn(() => true));

let mockIsFocused = true;
let mockBlurListeners: Array<() => void> = [];
const mockNavigation = {
    isFocused: () => mockIsFocused,
    addListener: (event: string, listener: () => void) => {
        mockBlurListeners.push(listener);
        return () => {
            mockBlurListeners = mockBlurListeners.filter((registered) => registered !== listener);
        };
    },
};
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
}));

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

describe('ExpenseTableEditToolbar.EditButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;

    it.each([
        {name: 'results that have not loaded', data: undefined, isShown: false},
        {name: 'no matching expenses', data: {}, isShown: false},
        {
            name: 'only an expense that is being deleted',
            data: {[transactionKey]: {transactionID: '1', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
            isShown: false,
        },
        {name: 'an expense', data: {[transactionKey]: {transactionID: '1'}}, isShown: true},
    ])('offers editing according to $name', async ({data, isShown}) => {
        // Given the flat list of expenses, where the account has expenses even if this search matches none
        const queryJSON = buildSearchQueryJSON('type:expense');
        const results = data && createMock<SearchResults>({search: {type: 'expense', hasResults: true}, data});

        function Wrapper({children}: {children: ReactNode}) {
            const defaultQueryContext = useContext(SearchQueryContext);
            const defaultResultsContext = useContext(SearchResultsContext);
            const [queryContext] = useState(() => ({...defaultQueryContext, currentSearchQueryJSON: queryJSON}));
            const [resultsContext] = useState(() => ({...defaultResultsContext, currentSearchResults: results}));
            return (
                <SearchQueryContext.Provider value={queryContext}>
                    <SearchResultsContext.Provider value={resultsContext}>{children}</SearchResultsContext.Provider>
                </SearchQueryContext.Provider>
            );
        }

        // When the toolbar renders
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, Wrapper]}>
                <ExpenseTableEditToolbar.EditButton />
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();

        // Then Edit shows only when there is a row to edit
        expect(!!screen.queryByText('Edit')).toBe(isShown);
    });
});

describe('useDiscardExpenseTableEditOnLeave', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockIsFocused = true;
        mockBlurListeners = [];
        await Onyx.clear();
        startExpenseTableEdit(getRecentSearchHash('type:expense') ?? 0);
        await waitForBatchedUpdates();
    });

    it('keeps the session on the search it started on', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When the Spend page shows that search sorted differently
        renderHook(() => useDiscardExpenseTableEditOnLeave(getRecentSearchHash('type:expense sortBy:merchant')));
        await waitForBatchedUpdates();

        // Then the session and its drafts stay
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.isActive).toBe(true);
    });

    it('discards the session when the Spend page shows another search', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When the user switches to "My expenses", which can drop drafted expenses from the results
        renderHook(() => useDiscardExpenseTableEditOnLeave(getRecentSearchHash('type:expense from:me')));
        await waitForBatchedUpdates();

        // Then the session ends as if the user pressed Discard, so Save can't count drafts it no longer shows
        expect(await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT)).toBeUndefined();
    });

    it('keeps the session while the Spend tab has not been shown yet', async () => {
        // Given edit mode was started on the flat list of all expenses
        // When a focused Spend page has no search to compare against yet
        renderHook(() => useDiscardExpenseTableEditOnLeave(undefined));
        await waitForBatchedUpdates();

        // Then the session stays
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.isActive).toBe(true);
    });

    it('discards the session when the Spend page loses focus', async () => {
        // Given edit mode on the search it started on
        renderHook(() => useDiscardExpenseTableEditOnLeave(getRecentSearchHash('type:expense')));
        await waitForBatchedUpdates();

        // When another tab, an RHP or the search router takes the page's focus
        await act(async () => {
            for (const listener of mockBlurListeners) {
                listener();
            }
        });
        await waitForBatchedUpdates();

        // Then the session ends as if the user pressed Discard
        expect(await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT)).toBeUndefined();
    });

    it('discards a saved session when the Spend page mounts without focus', async () => {
        // Given a saved session and a reload that landed on another tab, so the preloaded Spend page mounts unfocused and never blurs
        mockIsFocused = false;

        // When the page mounts
        renderHook(() => useDiscardExpenseTableEditOnLeave(undefined));
        await waitForBatchedUpdates();

        // Then the session is dropped instead of coming back the next time the user opens Spend
        expect(await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT)).toBeUndefined();
    });
});
