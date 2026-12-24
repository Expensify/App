import {render} from '@testing-library/react-native';

import {MoreMenuActionsContext} from '@components/Navigation/MoreMenu/MoreMenuContext';
import type {MoreMenuActionsContextValue} from '@components/Navigation/MoreMenu/MoreMenuContext';
import FlatNavSpendTabButton from '@components/Navigation/NavigationTabBar/FlatNavSpendTabButton';
import {PressableWithFeedback} from '@components/Pressable';

import type {SearchKey} from '@libs/SearchKeyUtils';
import {navigateToSpendTab} from '@libs/SearchNavigationUtils';
import type {SpendTabSearch} from '@libs/SearchNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The pressable is replaced so the route the tab links to can be read, which only a browser renders.
jest.mock('@components/Pressable', () => ({PressableWithFeedback: jest.fn(() => null)}));
jest.mock('@components/Navigation/NavigationTabBar/TabBarItem', () => jest.fn(() => null));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({Receipt: 'receipt', Document: 'document'})}));
jest.mock('@libs/SearchNavigationUtils', () => ({
    getSpendTabSearch: (searchKey: string) => ({searchKey, searchQuery: `canned:${searchKey}`}),
    getSpendTabRoute: ({searchKey}: SpendTabSearch, lastSearchQuery: string | undefined) => `search?key=${searchKey}&last=${lastSearchQuery}`,
    navigateToSpendTab: jest.fn(),
}));
jest.mock('@libs/telemetry/startTabNavigationSpans', () => ({startNavigateToReportsTabSpans: jest.fn()}));
jest.mock('@libs/clearSelectedText/clearSelectedText', () => jest.fn());

const LAST_EXPENSES_QUERY = 'type:expense merchant:coffee';
const MY_REPORTS_SEARCH: SpendTabSearch = {searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, searchQuery: 'type:expense-report from:1'};

const closeMoreMenu = jest.fn();

type RenderParams = {
    searchKey?: typeof CONST.SEARCH.SEARCH_KEYS.EXPENSES | typeof CONST.SEARCH.SEARCH_KEYS.REPORTS;
    search?: SpendTabSearch;
    isSearchFocused?: boolean;
    searchKeyOnScreen?: SearchKey;
};

async function renderButton({searchKey = CONST.SEARCH.SEARCH_KEYS.EXPENSES, search, isSearchFocused = false, searchKeyOnScreen}: RenderParams) {
    render(
        <MoreMenuActionsContext.Provider value={createMock<MoreMenuActionsContextValue>({closeMoreMenu})}>
            <FlatNavSpendTabButton
                searchKey={searchKey}
                search={search}
                isSearchFocused={isSearchFocused}
                searchKeyOnScreen={searchKeyOnScreen}
                isSelected={false}
            />
        </MoreMenuActionsContext.Provider>,
    );
    await waitForBatchedUpdatesWithAct();
}

function getTabProps() {
    return jest.mocked(PressableWithFeedback).mock.lastCall?.[0];
}

function pressTab() {
    getTabProps()?.onPress?.();
}

describe('FlatNavSpendTabButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: undefined, accountID: 1});
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: LAST_EXPENSES_QUERY}});
    });

    it('opens its own search on the query the user last left it with, and closes the More menu', async () => {
        // Given the Expenses tab while the user is on Home
        await renderButton({});

        // When the user taps it
        pressTab();

        // Then the menu closes and Search opens on Expenses with the query the user last left it with
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
        expect(navigateToSpendTab).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, searchQuery: 'canned:expenses'}, LAST_EXPENSES_QUERY, expect.any(Function));
    });

    it('does nothing but close the More menu on a tap on the search already on screen', async () => {
        // Given the Expenses tab while Search shows the Expenses search
        await renderButton({isSearchFocused: true, searchKeyOnScreen: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

        // When the user taps it
        pressTab();

        // Then the menu closes and nothing is opened, as a repeated selection on the native bar opens nothing
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
        expect(navigateToSpendTab).not.toHaveBeenCalled();
    });

    it('opens its search from another search of the Search page', async () => {
        // Given the Expenses tab while Search shows the Reports search
        await renderButton({isSearchFocused: true, searchKeyOnScreen: CONST.SEARCH.SEARCH_KEYS.REPORTS});

        // When the user taps it
        pressTab();

        // Then Search opens on Expenses, because only the search on screen makes the tap a repeated selection
        expect(navigateToSpendTab).toHaveBeenCalledTimes(1);
    });

    it('opens its search from an empty state page', async () => {
        // Given the Expenses tab while Search shows the empty Saved page, which is opened over the Expenses search and shows no search
        await renderButton({isSearchFocused: true, searchKeyOnScreen: undefined});

        // When the user taps it
        pressTab();

        // Then Search opens on Expenses, because the search the user left for the empty state is no longer on screen
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
        expect(navigateToSpendTab).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, searchQuery: 'canned:expenses'}, LAST_EXPENSES_QUERY, expect.any(Function));
    });

    it('opens the search it is given instead of its own', async () => {
        // Given the Reports tab told to open My reports, the search the Reports section remembers
        await renderButton({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS, search: MY_REPORTS_SEARCH, isSearchFocused: true, searchKeyOnScreen: CONST.SEARCH.SEARCH_KEYS.REPORTS});

        // When the user taps it
        pressTab();

        // Then My reports opens, and all reports on screen does not make the tap a repeated selection
        expect(navigateToSpendTab).toHaveBeenCalledWith(MY_REPORTS_SEARCH, undefined, expect.any(Function));
    });

    it('links to the route of its search on the query the user last left it with', async () => {
        // Given the Expenses tab for a signed-in user
        // When it renders
        await renderButton({});

        // Then it links to the Expenses search, so the browser can open it in a new tab
        expect(getTabProps()?.linkRoute).toBe(`search?key=expenses&last=${LAST_EXPENSES_QUERY}`);
    });

    it('asks an anonymous user to sign in and gives them no link', async () => {
        // Given the Expenses tab for an anonymous user
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        await renderButton({});

        // When the user taps it
        pressTab();

        // Then Search is not opened, and the tab has no link that would skip the sign-in in a new browser tab
        expect(navigateToSpendTab).not.toHaveBeenCalled();
        expect(getTabProps()?.linkRoute).toBeUndefined();
    });
});
