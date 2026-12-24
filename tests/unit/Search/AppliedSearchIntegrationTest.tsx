import {act, renderHook} from '@testing-library/react-native';

import type {AppliedSearchCoordinator} from '@components/Search/hooks/useAppliedSearch';
import {useSearchQueryActions, useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import SearchQueryProvider from '@components/Search/SearchQueryProvider';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';

import createAppliedSearchCoordinator from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchTransport} from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchCommit} from '@libs/AppliedSearch/types';
import Growl from '@libs/Growl';
import type * as NavigationModule from '@libs/Navigation/Navigation';
import {buildFilterFormValuesFromQuery as mockBuildFilterFormValuesFromQuery, buildSearchQueryJSON as mockBuildSearchQueryJSON} from '@libs/SearchQueryUtils';

import SearchAdvancedFiltersProvider, {SearchAdvancedFiltersActionContext, SearchAdvancedFiltersContext} from '@pages/Search/SearchAdvancedFiltersProvider';

import type NAVIGATORS from '@src/NAVIGATORS';
import type ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {createContext, useContext as mockUseContext, useState} from 'react';

const initialQuery = 'type:expense merchant:Original';
const mockTabContext = createContext({accountID: 1, query: initialQuery, searchKey: 'expenses', workspace: '', routeKey: 'search-a', activeScreen: 'Search'});
const mockSnapshots = new Map<number, Record<string, unknown>>();

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: mockUseContext(mockTabContext).accountID, email: ''}),
}));
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: (selector: (state: unknown) => unknown) => {
        const tab = mockUseContext(mockTabContext);
        const {default: navigators} = jest.requireActual<{default: typeof NAVIGATORS}>('@src/NAVIGATORS');
        const {default: screens} = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS');
        return selector({
            index: tab.activeScreen === 'Search' ? 0 : 1,
            routes: [
                {
                    name: navigators.TAB_NAVIGATOR,
                    state: {
                        routes: [
                            {
                                name: navigators.SEARCH_FULLSCREEN_NAVIGATOR,
                                state: {
                                    key: `navigator-${tab.routeKey}`,
                                    routes: [{key: tab.routeKey, name: screens.SEARCH.ROOT, params: {q: tab.query, searchKey: tab.searchKey, searchWorkspace: tab.workspace}}],
                                },
                            },
                        ],
                    },
                },
                ...(tab.activeScreen === 'Search' ? [] : [{name: tab.activeScreen, key: `screen-${tab.activeScreen}`}]),
            ],
        });
    },
}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => ({getState: () => undefined}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    getDeepestFocusedScreen: jest.requireActual<typeof NavigationModule>('@libs/Navigation/Navigation').getDeepestFocusedScreen,
    default: {setParams: jest.fn(), dismissModal: jest.fn()},
}));
jest.mock('@components/Search/hooks/useSearchKeyParam', () => ({
    __esModule: true,
    default: () => ({
        currentSearchKey: mockUseContext(mockTabContext).searchKey,
        currentDefaultSearchQueryJSON: undefined,
        getSearchKeyForQuery: () => 'expenses',
        isSearchKeyConfirmed: false,
    }),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => {
        const tab = mockUseContext(mockTabContext);
        const {default: onyxKeys} = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS');
        if (key === onyxKeys.FORMS.SEARCH_ADVANCED_FILTERS_FORM) {
            const parsed = mockBuildSearchQueryJSON(tab.query);
            return [parsed ? mockBuildFilterFormValuesFromQuery(parsed, undefined, {}, undefined, undefined, undefined, {}) : undefined];
        }
        return [undefined];
    },
}));
jest.mock('react-native-onyx', () => ({
    __esModule: true,
    ...jest.requireActual<Record<string, unknown>>('react-native-onyx'),
    useOnyx: (key: string) => {
        const {default: onyxKeys} = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS');
        return [mockSnapshots.get(Number(key.replace(onyxKeys.COLLECTION.SNAPSHOT, '')))];
    },
}));
jest.mock('@hooks/useCardFeedsForDisplay', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useNonPersonalAndWorkspaceCardList', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useLoadSearchCategoryData', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useShouldReturnTripRooms', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabledOrUnknown: () => false})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn()}}));
jest.mock('@hooks/useTodoSearchResults', () => ({__esModule: true, default: () => undefined}));
jest.mock('@libs/Navigation/FlatNav/useRememberFlatNavSectionSearch', () => ({__esModule: true, default: () => undefined}));
jest.mock('@libs/actions/Search', () => ({setSearchContext: jest.fn()}));

function createSharedTransport() {
    const commits = new Map<string, AppliedSearchCommit>();
    const subscribers = new Set<(scope?: string) => void>();
    const write = jest.fn<ReturnType<AppliedSearchTransport['write']>, Parameters<AppliedSearchTransport['write']>>(async (scope, query) => {
        const commit = {...query, scope, revision: (commits.get(scope)?.revision ?? 0) + 1};
        commits.set(scope, commit);
        for (const notify of subscribers) {
            notify(scope);
        }
        return commit;
    });
    const transport: AppliedSearchTransport = {
        read: async (scope) => commits.get(scope),
        write,
        subscribe: (listener) => {
            subscribers.add(listener);
            return () => {
                subscribers.delete(listener);
            };
        },
        clear: async () => {
            commits.clear();
        },
    };
    return {transport, write};
}

function renderTab(coordinator: AppliedSearchCoordinator, overrides: Partial<React.ContextType<typeof mockTabContext>> = {}) {
    const tab = {accountID: 1, query: initialQuery, searchKey: 'expenses', workspace: '', routeKey: 'search-a', activeScreen: 'Search', ...overrides};
    let updateTab: React.Dispatch<React.SetStateAction<typeof tab>> = () => {};
    const rendered = renderHook(
        () => {
            const query = useSearchQueryContext();
            const form = query.currentSearchQueryJSON ? mockBuildFilterFormValuesFromQuery(query.currentSearchQueryJSON, undefined, {}, undefined, undefined, undefined, {}) : {};
            return {
                ...query,
                ...useSearchQueryActions(),
                ...useSearchResultsContext(),
                ...mockUseContext(SearchAdvancedFiltersContext),
                ...mockUseContext(SearchAdvancedFiltersActionContext),
                chips: form,
            };
        },
        {
            wrapper: function TabWrapper({children}) {
                const [currentTab, setCurrentTab] = useState(tab);
                updateTab = setCurrentTab;
                return (
                    <mockTabContext.Provider value={currentTab}>
                        <SearchQueryProvider appliedSearchCoordinator={coordinator}>
                            <SearchResultsProvider>
                                <SearchAdvancedFiltersProvider>{children}</SearchAdvancedFiltersProvider>
                            </SearchResultsProvider>
                        </SearchQueryProvider>
                    </mockTabContext.Provider>
                );
            },
        },
    );
    return {...rendered, navigate: (next: Partial<typeof tab>) => act(() => updateTab((previous) => ({...previous, ...next})))};
}

describe('live applied Search integration across independent tab coordinators', () => {
    beforeEach(() => {
        mockSnapshots.clear();
        jest.mocked(Growl.error).mockClear();
    });

    it('ignores persistence failure after leaving Search and returning with its preserved destination', async () => {
        // Given a submission whose underlying Search route will remain in the navigation tree
        const {transport} = createSharedTransport();
        let rejectWrite!: (error: Error) => void;
        jest.mocked(transport.write).mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    rejectWrite = reject;
                }),
        );
        const tab = renderTab(createAppliedSearchCoordinator(transport));
        let completion!: ReturnType<NonNullable<typeof tab.result.current.applySearchQuery>>;
        act(() => {
            completion = tab.result.current.applySearchQuery?.({q: 'type:expense merchant:Pending'}) ?? Promise.reject(new Error('Missing action'));
        });
        // When navigation leaves Search and comes back without replacing its route or logical scope
        tab.navigate({activeScreen: 'Inbox'});
        tab.navigate({activeScreen: 'Search'});
        await act(async () => {
            rejectWrite(new Error('Delayed failure'));
            await completion;
        });
        // Then this lifecycle transition, not just destination identity, suppresses the stale feedback
        await expect(completion).resolves.toMatchObject({status: 'superseded'});
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('moves the query, chip projection and selected result snapshot together without publishing adoption', async () => {
        // Given two mounted Search provider trees with independent coordinators and one shared authority
        const {transport, write} = createSharedTransport();
        const a = renderTab(createAppliedSearchCoordinator(transport));
        const b = renderTab(createAppliedSearchCoordinator(transport), {routeKey: 'search-b'});
        const q = 'type:expense merchant:Amazon amount:1000';
        const hash = mockBuildSearchQueryJSON(q)?.hash ?? 0;
        const snapshot = {search: {hash, hasResults: true}, data: {}};
        mockSnapshots.set(hash, snapshot);

        // When A explicitly applies a complete query bundle
        await act(async () => {
            await a.result.current.applySearchQuery?.({q, searchKey: 'expenses'});
        });

        // Then both real query/results providers select that query and the matching chip form, not old rows
        for (const tab of [a, b]) {
            expect(tab.result.current.currentSearchHash).toBe(hash);
            expect(tab.result.current.chips.merchant).toBe('Amazon');
            expect(tab.result.current.currentSearchResults).toBe(snapshot);
        }
        expect(write).toHaveBeenCalledTimes(1);
    });

    it('keeps unapplied panel edits and their full baseline local while remote applied state advances', async () => {
        // Given B has edited its panel, but has not applied it
        const {transport, write} = createSharedTransport();
        const a = renderTab(createAppliedSearchCoordinator(transport));
        const b = renderTab(createAppliedSearchCoordinator(transport), {routeKey: 'search-b'});
        act(() => {
            b.result.current.setDraftFilters({merchant: 'Unapplied'});
        });
        expect(write).not.toHaveBeenCalled();
        expect(a.result.current.currentDraftFilters.merchant).toBe('Original');

        // When another tab applies a new search
        await act(async () => {
            await a.result.current.applySearchQuery?.({q: 'type:expense merchant:Remote amount:2000', searchKey: 'expenses'});
        });

        // Then B's applied chips and results query follow, while its dirty panel and baseline remain intact
        expect(b.result.current.chips.merchant).toBe('Remote');
        expect(b.result.current.currentSearchResults).toBeUndefined();
        expect(b.result.current.currentDraftFilters.merchant).toBe('Unapplied');
        expect(b.result.current.isDraftStale).toBe(true);
        expect(write).toHaveBeenCalledTimes(1);

        // When B explicitly applies its draft, it becomes a new complete commit rather than a remote merge
        await act(async () => {
            b.result.current.applyFilters();
        });
        expect(a.result.current.chips.merchant).toBe('Unapplied');
        expect(a.result.current.chips.amountEqualTo).toBeUndefined();
        expect(write).toHaveBeenCalledTimes(2);
    });

    it('does not redirect another logical scope, account or explicit workspace', async () => {
        // Given otherwise identical queries in independent logical destinations
        const {transport} = createSharedTransport();
        const a = renderTab(createAppliedSearchCoordinator(transport));
        const others = [
            renderTab(createAppliedSearchCoordinator(transport), {searchKey: 'reports'}),
            renderTab(createAppliedSearchCoordinator(transport), {accountID: 2}),
            renderTab(createAppliedSearchCoordinator(transport), {workspace: 'workspace-2'}),
        ];
        // When the Expenses scope is applied in account 1
        await act(async () => {
            await a.result.current.applySearchQuery?.({q: 'type:expense merchant:Remote'});
        });
        // Then none of those destinations adopts it
        for (const tab of others) {
            expect(tab.result.current.chips.merchant).toBe('Original');
        }
    });

    it('keeps an explicit unconverted navigation when returning to a previously committed scope', async () => {
        // Given Expenses has an accepted query and the tab subsequently opens Reports
        const {transport, write} = createSharedTransport();
        const tab = renderTab(createAppliedSearchCoordinator(transport));
        await act(async () => {
            await tab.result.current.applySearchQuery?.({q: 'type:expense merchant:Accepted'});
        });
        tab.navigate({searchKey: 'reports', query: 'type:expense-report'});
        // When a legacy entry point explicitly opens a different Expenses query
        tab.navigate({searchKey: 'expenses', query: 'type:expense merchant:Explicit'});
        // Then the cached revision cannot replace that query, and navigation has not published a commit
        expect(tab.result.current.chips.merchant).toBe('Explicit');
        expect(write).toHaveBeenCalledTimes(1);
    });
});
