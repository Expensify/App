import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type * as SearchContext from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {navigateToSearch} from '@libs/SearchNavigationUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';

import useResolvedSavedSearchTitles from '@pages/Search/hooks/useResolvedSavedSearchTitles';
import SavedSearchList from '@pages/Search/SavedSearchList';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearch} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockMenuItemListRender = jest.fn();
const mockRenderedTitles: Array<Array<string | undefined>> = [];
let mockIsVisuallyCollapsed = false;

jest.mock('@components/MenuItemList', () => {
    const {Text} = jest.requireActual<{Text: React.ComponentType<{children?: React.ReactNode; onPress?: () => void}>}>('react-native');
    return {
        __esModule: true,
        default: ({menuItems}: {menuItems: Array<{key?: string; title?: string; onPress?: () => void}>}) => {
            mockMenuItemListRender();
            mockRenderedTitles.push(menuItems.map((item) => item.title));
            return (
                <>
                    {menuItems.map((item) => (
                        <Text
                            key={item.key}
                            onPress={item.onPress}
                        >
                            {item.title}
                        </Text>
                    ))}
                </>
            );
        },
    };
});

jest.mock('@pages/Search/hooks/useResolvedSavedSearchTitles', () => {
    const actual = jest.requireActual<{default: typeof useResolvedSavedSearchTitles}>('@pages/Search/hooks/useResolvedSavedSearchTitles');
    return {
        __esModule: true,
        default: jest.fn(actual.default),
    };
});

jest.mock('@components/Navigation/SearchSidebarCollapseStore', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Navigation/SearchSidebarCollapseStore'),
    useSearchSidebarCollapse: () => ({isVisuallyCollapsed: mockIsVisuallyCollapsed}),
}));

jest.mock('@libs/SearchNavigationUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SearchNavigationUtils'),
    navigateToSearch: jest.fn(),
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

const searchContext: SearchQueryContextValue = {
    currentSearchHash: -1,
    currentSimilarSearchHash: -1,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    suggestedSearches: getSuggestedSearches(),
    shouldResetSearchQuery: false,
};

const STARBUCKS_QUERY = 'type:expense merchant:Starbucks';
const REPORT_QUERY = 'type:expense in:12345';

function Wrapper({children}: {children: React.ReactNode}) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

async function renderSavedSearchList(savedSearches: SaveSearch) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, savedSearches);
    });
    render(
        <Wrapper>
            <SavedSearchList />
        </Wrapper>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('SavedSearchList', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(useSearchQueryContext).mockReturnValue(searchContext);
    });

    afterEach(async () => {
        mockIsVisuallyCollapsed = false;
        mockRenderedTitles.length = 0;
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
    });

    it('does not resolve titles when every saved search has a custom name', async () => {
        // Given saved searches that all have a custom name
        await renderSavedSearchList({coffee: {name: 'Coffee runs', query: STARBUCKS_QUERY}});
        await waitForBatchedUpdatesWithAct();
        const rowRendersBeforeWrite = mockMenuItemListRender.mock.calls.length;

        // When an unrelated report is written to Onyx
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', reportName: 'Some report'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the name is shown, the title data was never read, and the rows were not rebuilt by the write
        expect(screen.getByText('Coffee runs')).toBeTruthy();
        expect(useResolvedSavedSearchTitles).not.toHaveBeenCalled();
        expect(mockMenuItemListRender.mock.calls.length).toBe(rowRendersBeforeWrite);
    });

    it('shows a resolved title for a saved search named after its query', async () => {
        // Given a saved search whose name is its raw query
        await renderSavedSearchList({coffee: {name: STARBUCKS_QUERY, query: STARBUCKS_QUERY}});

        // When the list is rendered with the saved search already in Onyx
        // Then the title is resolved from the query instead of showing the raw query
        expect(screen.queryByText(STARBUCKS_QUERY)).toBeNull();
        expect(screen.getByText(/Starbucks/)).toBeTruthy();
    });

    it('does not rebuild the rows when a write changes no title', async () => {
        // Given a saved search that needs a resolved title
        await renderSavedSearchList({coffee: {name: STARBUCKS_QUERY, query: STARBUCKS_QUERY}});
        const rowRendersBeforeWrite = mockMenuItemListRender.mock.calls.length;
        jest.mocked(useResolvedSavedSearchTitles).mockClear();

        // When a report that no title depends on is written to Onyx
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', reportName: 'Some report'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the title data was read again, but the rows were not rebuilt because the resolver hands the body the same titles map
        expect(useResolvedSavedSearchTitles).toHaveBeenCalled();
        expect(mockMenuItemListRender.mock.calls.length).toBe(rowRendersBeforeWrite);
    });

    it('stops reading title data once the last unnamed saved search is renamed', async () => {
        // Given a saved search that needs a resolved title
        await renderSavedSearchList({coffee: {name: STARBUCKS_QUERY, query: STARBUCKS_QUERY}});

        // When it is renamed, then a report is written
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SAVED_SEARCHES, {coffee: {name: 'Coffee runs'}});
        });
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useResolvedSavedSearchTitles).mockClear();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', reportName: 'Some report'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the custom name shows, and the title data is no longer read
        expect(screen.getByText('Coffee runs')).toBeTruthy();
        expect(useResolvedSavedSearchTitles).not.toHaveBeenCalled();
    });

    it('shows the new title when a write changes what a title resolves to', async () => {
        // Given a saved search named after a query that filters on a report which is not in Onyx yet
        await renderSavedSearchList({lunch: {name: REPORT_QUERY, query: REPORT_QUERY}});
        expect(screen.queryByText(/Team lunch/)).toBeNull();

        // When that report arrives in Onyx
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}12345`, {reportID: '12345', reportName: 'Team lunch', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the title is rebuilt with the report name, so skipping rebuilds can't hide a real title change
        expect(screen.getByText(/Team lunch/)).toBeTruthy();
    });

    it('resolves titles for saved searches that load after the list mounted', async () => {
        // Given the list was rendered before any saved search existed
        render(
            <Wrapper>
                <SavedSearchList />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a saved search named after its query arrives in Onyx
        await act(async () => {
            await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {coffee: {name: STARBUCKS_QUERY, query: STARBUCKS_QUERY}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then its title is resolved instead of showing the raw query, and the raw query was not shown on any render in between
        expect(screen.queryByText(STARBUCKS_QUERY)).toBeNull();
        expect(screen.getByText(/Starbucks/)).toBeTruthy();
        expect(mockRenderedTitles.flat()).not.toContain(STARBUCKS_QUERY);
    });

    it('opens a saved search with the query it was last left with', async () => {
        // Given a saved search that was last used with a different query than the one it was saved with
        const lastQuery = 'type:expense merchant:Starbucks status:all';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[savedSearchIDToSearchKey('coffee')]: {query: lastQuery, timestamp: '2026-01-01 00:00:00'}});
        });
        await renderSavedSearchList({coffee: {name: 'Coffee runs', query: STARBUCKS_QUERY}});

        // When the row is pressed
        fireEvent.press(screen.getByText('Coffee runs'));
        await waitForBatchedUpdatesWithAct();

        // Then navigation uses the last query, which is read when pressing instead of kept subscribed
        expect(navigateToSearch).toHaveBeenCalledWith({query: lastQuery, name: 'Coffee runs', searchKey: savedSearchIDToSearchKey('coffee')});
    });

    it('does not rebuild the rows when a last-used query is written', async () => {
        // Given a list of custom-named saved searches, and last-used queries that already exist as they do after any visit
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {expenses: {query: 'type:expense status:all', timestamp: '2026-01-01 00:00:00'}});
        });
        await renderSavedSearchList({coffee: {name: 'Coffee runs', query: STARBUCKS_QUERY}});
        const rowRendersBeforeWrite = mockMenuItemListRender.mock.calls.length;

        // When the last-used query of some search is written, which happens when a search is visited
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {approve: {query: 'type:expense-report action:approve', timestamp: '2026-01-01 00:00:00'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the rows are left alone, since nothing displayed depends on it
        expect(mockMenuItemListRender.mock.calls.length).toBe(rowRendersBeforeWrite);
    });

    it('opens a saved search from the collapsed sidebar with the query it was last left with', async () => {
        // Given the sidebar is collapsed and a saved search was last used with a different query than it was saved with
        mockIsVisuallyCollapsed = true;
        const lastQuery = 'type:expense merchant:Starbucks status:all';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[savedSearchIDToSearchKey('coffee')]: {query: lastQuery, timestamp: '2026-01-01 00:00:00'}});
        });
        await renderSavedSearchList({coffee: {name: 'Coffee runs', query: STARBUCKS_QUERY}});

        // When its collapsed row is pressed
        fireEvent.press(screen.getByRole('tab', {name: 'Coffee runs'}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then navigation uses the last query, the same as from the expanded list
        expect(navigateToSearch).toHaveBeenCalledWith({query: lastQuery, name: 'Coffee runs', searchKey: savedSearchIDToSearchKey('coffee')});
    });

    it('opens a saved search with the query written after the list mounted', async () => {
        // Given the list is mounted and a saved search was last used with one query
        const firstQuery = 'type:expense merchant:Starbucks status:all';
        const secondQuery = 'type:expense merchant:Starbucks status:approved';
        const savedSearchKey = savedSearchIDToSearchKey('coffee');
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[savedSearchKey]: {query: firstQuery, timestamp: '2026-01-01 00:00:00'}});
        });
        await renderSavedSearchList({coffee: {name: 'Coffee runs', query: STARBUCKS_QUERY}});
        fireEvent.press(screen.getByText('Coffee runs'));
        await waitForBatchedUpdatesWithAct();
        expect(navigateToSearch).toHaveBeenLastCalledWith({query: firstQuery, name: 'Coffee runs', searchKey: savedSearchKey});

        // When another query is written for it after mounting, and the row is pressed again
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[savedSearchKey]: {query: secondQuery, timestamp: '2026-01-02 00:00:00'}});
        });
        fireEvent.press(screen.getByText('Coffee runs'));
        await waitForBatchedUpdatesWithAct();

        // Then the newer query is used, not the one that was there when the list mounted
        expect(navigateToSearch).toHaveBeenLastCalledWith({query: secondQuery, name: 'Coffee runs', searchKey: savedSearchKey});
    });
});
