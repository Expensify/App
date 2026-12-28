import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type * as SearchContext from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import type * as SearchTypeMenuSections from '@hooks/useSearchTypeMenuSections';

import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';

import StaticSearchTypeMenu from '@pages/Search/SearchPageNarrow/StaticSearchTypeMenu';
import SearchTypeMenuNarrow from '@pages/Search/SearchTypeMenuNarrow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import {useNavigation} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useTodoCounts', () => ({
    __esModule: true,
    default: jest.fn(() => ({counts: {}})),
}));

jest.mock('@hooks/useSearchTypeMenuSections', () => ({
    ...jest.requireActual<typeof SearchTypeMenuSections>('@hooks/useSearchTypeMenuSections'),
    useSearchTypeMenuSectionsForNavigation: jest.fn(),
}));

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useNavigation: jest.fn(() => ({dispatch: jest.fn()})),
        useIsFocused: jest.fn(() => true),
    };
});

jest.mock('@components/Search/SearchContext', () => {
    const actualSearchContext: typeof SearchContext = jest.requireActual('@components/Search/SearchContext');
    return {
        __esModule: true,
        ...actualSearchContext,
        useSearchQueryContext: jest.fn(),
    };
});

const mockedUseSearchQueryContext = jest.mocked(useSearchQueryContext);
const ACCOUNT_ID = 1;

const defaultSearchContext: SearchQueryContextValue = {
    currentSearchHash: -1,
    currentSimilarSearchHash: -1,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    suggestedSearches: getSuggestedSearches(),
    shouldResetSearchQuery: false,
};

function Wrapper({children}: {children: React.ReactNode}) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

describe('Search saved-search tab highlight', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(useNavigation).mockReturnValue({dispatch: jest.fn()});
        jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([{translationPath: 'search.savedSearchesMenuItemTitle', menuItems: []}]);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
    });

    it('restores the edited Approve query when pressing its narrow-menu tab', async () => {
        // Given Approve has a stored query with To removed and another tab is active
        const editedQuery = 'type:expense-report action:approve status:approved policyID:456';
        const dispatch = jest.fn();
        jest.mocked(useNavigation).mockReturnValue({dispatch});
        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS});
        jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([
            {
                translationPath: 'search.tabs.expenseReports',
                menuItems: [
                    {
                        ...getSuggestedSearches()[CONST.SEARCH.SEARCH_KEYS.APPROVE],
                        searchQuery: 'type:expense-report action:approve to:123',
                    },
                ],
            },
        ]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.APPROVE]: {query: editedQuery, timestamp: '2026-01-01 00:00:00'}});
        });

        // When returning to Approve through the interactive narrow menu
        render(
            <Wrapper>
                <SearchTypeMenuNarrow />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole('tab', {name: 'Needs approval'}));

        // Then navigation retains the edited query rather than restoring the default To restriction
        await waitFor(() =>
            expect(dispatch).toHaveBeenCalledWith({
                type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
                payload: {params: {q: normalizeDatePresetsInQuery(editedQuery), name: undefined, rawQuery: undefined, searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE}},
            }),
        );
    });

    it("keeps saved search selected in static narrow menu when it's selected", async () => {
        const baseQuery = 'type:expense status:all';
        const savedQueryString = `${baseQuery} sortBy:amount`;
        const savedQueryJSON = buildSearchQueryJSON(savedQueryString);

        if (!savedQueryJSON) {
            throw new Error('Failed to build saved query JSON');
        }

        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: savedSearchIDToSearchKey(savedQueryJSON.hash.toString())});

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SAVED_SEARCHES, {
                [savedQueryJSON.hash]: {
                    name: 'My saved search',
                    query: savedQueryString,
                },
            });
        });

        render(
            <Wrapper>
                <StaticSearchTypeMenu queryJSON={savedQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByRole('tab', {name: 'My saved search', selected: true})).toBeTruthy();
    });

    it('selects the My expenses tab in the static narrow menu while My expenses is the open search', async () => {
        // Given the user is on My expenses, which has no saved search behind it
        const myExpensesQueryJSON = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES].searchQueryJSON;
        if (!myExpensesQueryJSON) {
            throw new Error('Failed to build My expenses query JSON');
        }
        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES});

        // When the static menu is shown while the interactive one loads
        render(
            <Wrapper>
                <StaticSearchTypeMenu queryJSON={myExpensesQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then My expenses is a tab and the selected one, instead of the menu falling back to Reports
        expect(screen.getByRole('tab', {name: 'My expenses', selected: true})).toBeTruthy();
        expect(screen.getByRole('tab', {name: 'Reports', selected: false})).toBeTruthy();
    });

    it('does not show a My expenses tab in the static narrow menu while another search is open', async () => {
        // Given the user is on Expenses
        const expensesQueryJSON = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.EXPENSES].searchQueryJSON;
        if (!expensesQueryJSON) {
            throw new Error('Failed to build Expenses query JSON');
        }
        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

        // When the static menu is shown
        render(
            <Wrapper>
                <StaticSearchTypeMenu queryJSON={expensesQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the menu has no My expenses tab, because the static menu can't tell whether the user has it
        expect(screen.queryByRole('tab', {name: 'My expenses'})).toBeNull();
    });

    it('selects the My reports tab in the static narrow menu while My reports is the open search', async () => {
        // Given the user is on My reports, which has no saved search behind it
        const myReportsQueryJSON = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS].searchQueryJSON;
        if (!myReportsQueryJSON) {
            throw new Error('Failed to build My reports query JSON');
        }
        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // When the static menu is shown while the interactive one loads
        render(
            <Wrapper>
                <StaticSearchTypeMenu queryJSON={myReportsQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then My reports is a tab and the selected one, instead of the menu falling back to Reports
        expect(screen.getByRole('tab', {name: 'My reports', selected: true})).toBeTruthy();
        expect(screen.getByRole('tab', {name: 'Reports', selected: false})).toBeTruthy();
    });

    it('does not show a My reports tab in the static narrow menu while another search is open', async () => {
        // Given the user is on Reports
        const reportsQueryJSON = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.REPORTS].searchQueryJSON;
        if (!reportsQueryJSON) {
            throw new Error('Failed to build Reports query JSON');
        }
        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS});

        // When the static menu is shown
        render(
            <Wrapper>
                <StaticSearchTypeMenu queryJSON={reportsQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the menu has no My reports tab, because the static menu can't tell whether the user has it
        expect(screen.queryByRole('tab', {name: 'My reports'})).toBeNull();
    });

    it("keeps saved search selected in interactive narrow menu when it's selected", async () => {
        const baseQuery = 'type:expense status:all';
        const savedQueryString = `${baseQuery} sortBy:amount`;
        const savedQueryJSON = buildSearchQueryJSON(savedQueryString);

        if (!savedQueryJSON) {
            throw new Error('Failed to build saved query JSON');
        }

        mockedUseSearchQueryContext.mockReturnValue({...defaultSearchContext, currentSearchKey: savedSearchIDToSearchKey(savedQueryJSON.hash.toString())});

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SAVED_SEARCHES, {
                [savedQueryJSON.hash]: {
                    name: 'My saved search',
                    query: savedQueryString,
                },
            });
        });

        render(
            <Wrapper>
                <SearchTypeMenuNarrow queryJSON={savedQueryJSON} />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByRole('tab', {name: 'My saved search', selected: true})).toBeTruthy();
    });
});
