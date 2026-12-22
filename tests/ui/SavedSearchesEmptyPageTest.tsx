/** Checks the Saved empty state shows how to save a search and sends the user to Expenses to do it. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import {navigateToSpendTab} from '@libs/SearchNavigationUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';
import {cancelNavigateToReportsSpans} from '@libs/telemetry/navigateToReportsSpans';

import SavedSearchesEmptyPage from '@pages/Search/SavedSearchesEmptyPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ScrollViewProps, View as NativeView} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockClearSelectedTransactions = jest.fn();

jest.mock('@components/ScreenWrapper', () => jest.requireActual<{View: typeof NativeView}>('react-native').View);
jest.mock('@components/ScrollView', () => jest.requireActual<{ScrollView: React.ComponentType<ScrollViewProps>}>('react-native').ScrollView);
jest.mock('@components/Navigation/TopBar', () => () => null);
jest.mock('@components/Navigation/TabBarBottomContent/TabRootScrollViewMarker', () => jest.requireActual<{View: typeof NativeView}>('react-native').View);
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps', () => () => ({}));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScrollProps', () => (contentContainerStyle: unknown) => ({contentContainerStyle}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
}));
jest.mock('@hooks/useDocumentTitle', () => jest.fn());
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@libs/SearchNavigationUtils', () => ({
    navigateToSpendTab: jest.fn(),
    getSpendTabSearch: (searchKey: string) => ({searchKey, searchQuery: 'type:expense'}),
    getCannedSpendSearchRoute: (searchKey: string, searchQuery: string, lastSearchQuery: string | undefined) => `search?q=${lastSearchQuery ?? searchQuery}&searchKey=${searchKey}`,
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/Navigation/FlatNav/useFlatNavNavigation', () => () => ({getItemRoute: (item: {savedSearchID: string}) => `search?q=saved&id=${item.savedSearchID}`}));
jest.mock('@components/FullscreenLoadingIndicator', () => () => null);
jest.mock('@libs/telemetry/activeSpans', () => ({cancelSpan: jest.fn()}));
jest.mock('@libs/telemetry/navigateToReportsSpans', () => ({cancelNavigateToReportsSpans: jest.fn()}));

let mockIsFocused = true;
// Runs a focus effect like an effect while the screen is focused, and not at all while it is not.
jest.mock('@react-navigation/native', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
        useIsFocused: () => mockIsFocused,
        useFocusEffect: (callback: () => void) => {
            useEffect(() => {
                if (!mockIsFocused) {
                    return;
                }
                callback();
            });
        },
    };
});

const LAST_EXPENSES_QUERY = 'type:expense status:drafts';

describe('SavedSearchesEmptyPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockIsFocused = true;
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.FLAT_NAV]);
    });

    it('should explain how to save a view', async () => {
        // Given a user without saved searches who opens Saved
        // When the empty state renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it names what is missing and how to add one, so the user knows what Saved is for
        expect(screen.getByText('search.savedSearchesEmptyState.title')).toBeOnTheScreen();
        expect(screen.getByText('search.savedSearchesEmptyState.subtitle')).toBeOnTheScreen();
    });

    it('should open Expenses on the query the user last left it with', async () => {
        // Given the query the user last left Expenses with
        await Onyx.set(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: LAST_EXPENSES_QUERY, timestamp: '2026-12-14 00:00:00'}});
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // When the user presses Go to expenses
        fireEvent.press(screen.getByText('search.savedSearchesEmptyState.goToExpenses'));

        // Then Expenses opens the way its own row would, so the user lands where they can filter and save a view
        expect(navigateToSpendTab).toHaveBeenCalledWith({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, searchQuery: 'type:expense'}, LAST_EXPENSES_QUERY, mockClearSelectedTransactions);
    });

    it('should stay on the empty state while the only saved search waits to be deleted', async () => {
        // Given a saved search the user just deleted, which cannot be opened anymore
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {savedA: {name: 'Mine', query: 'type:expense', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});

        // When the empty state renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it stays, since there is nothing to hand over to
        expect(screen.getByText('search.savedSearchesEmptyState.title')).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('should hand over to the saved search the Saved row opens, without painting the empty state', async () => {
        // Given the page opened by URL or history while the user has saved searches
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {savedZ: {name: 'Zeta', query: 'type:expense'}, savedA: {name: 'Alpha', query: 'type:invoice'}});

        // When the page renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it never shows "No saved views" and replaces itself with the first saved search by name, like the Saved row
        expect(screen.queryByText('search.savedSearchesEmptyState.title')).not.toBeOnTheScreen();
        expect(Navigation.navigate).toHaveBeenCalledWith('search?q=saved&id=savedA', {forceReplace: true});
    });

    it('should cancel the Spend tab spans the Saved press started, since no Search list will end them', async () => {
        // Given a user without saved searches who pressed Saved from another tab, which started the Spend tab spans
        // When the empty state renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the spans are canceled, so they do not time how long the user stays on the page
        expect(cancelSpan).toHaveBeenCalledWith(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS);
        expect(cancelNavigateToReportsSpans).toHaveBeenCalled();
    });

    it('should keep the Spend tab spans when handing over to a saved search', async () => {
        // Given a saved search the page hands over to, whose Search list ends the spans
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {savedA: {name: 'Alpha', query: 'type:invoice'}});

        // When the page renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the spans keep running for the Search list to end
        expect(cancelSpan).not.toHaveBeenCalled();
        expect(cancelNavigateToReportsSpans).not.toHaveBeenCalled();
    });

    it('should not hand over to a saved search while another screen is focused', async () => {
        // Given the page sits under another tab, e.g. a saved search synced from another device while the user is in Inbox
        mockIsFocused = false;
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {savedA: {name: 'Alpha', query: 'type:invoice'}});

        // When the page renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it does not navigate, so the user is not pulled into Search
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('should keep the empty state rather than a spinner while an RHP covers it', async () => {
        // Given a saved search synced while an RHP is open over the empty state, so the page is not focused
        mockIsFocused = false;
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {savedA: {name: 'Alpha', query: 'type:invoice'}});

        // When the page renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the empty state stays under the RHP, because the hand-over waits for focus and a spinner would last until the RHP closes
        expect(screen.getByText('search.savedSearchesEmptyState.title')).toBeOnTheScreen();
    });

    it('should open Expenses instead of the empty state without flat nav', async () => {
        // Given flat nav is off, so there is no Saved entry, and the page opened by URL or history
        await Onyx.set(ONYXKEYS.BETAS, []);
        await Onyx.set(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: LAST_EXPENSES_QUERY, timestamp: '2026-12-14 00:00:00'}});

        // When the page renders
        render(<SavedSearchesEmptyPage />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it replaces itself with Expenses on the last query and never paints the empty state
        expect(screen.queryByText('search.savedSearchesEmptyState.title')).not.toBeOnTheScreen();
        expect(Navigation.navigate).toHaveBeenCalledWith(`search?q=${LAST_EXPENSES_QUERY}&searchKey=${CONST.SEARCH.SEARCH_KEYS.EXPENSES}`, {forceReplace: true});
    });
});
