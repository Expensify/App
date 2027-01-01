import {act, renderHook} from '@testing-library/react-native';

import {useSearchResultsActions, useSearchResultsContext} from '@components/Search/SearchContext';
import type * as SearchContextDefinitions from '@components/Search/SearchContextDefinitions';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';

import useSaveSortedReportIDs from '@hooks/useSaveSortedReportIDs';

import CONST from '@src/CONST';

import React from 'react';

type Snapshot = {search: Record<string, unknown>; data: Record<string, unknown>};

let mockSnapshot: Snapshot = {search: {}, data: {}};
let mockReportIDs: string[] = [];
let mockProviderRenderCount = 0;
const mockListeners = new Set<() => void>();
const mockSubscribe = (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
};

jest.mock('react-native-onyx', () => {
    const {useSyncExternalStore} = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        ...jest.requireActual<Record<string, unknown>>('react-native-onyx'),
        useOnyx: () => {
            mockProviderRenderCount++;
            return [useSyncExternalStore(mockSubscribe, () => mockSnapshot)];
        },
    };
});

jest.mock('@libs/SearchUIUtils', () => ({
    isTodoSearch: () => false,
    getTransactionsByReportID: () => new Map(),
    getViolationsFromSearchData: () => ({}),
}));

jest.mock('@hooks/useTodoSearchResults', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useReconciledBillTodoSnapshot', () => ({
    __esModule: true,
    default: (searchKey: unknown, snapshot: unknown) => snapshot,
}));

jest.mock('@components/Search/SearchContext', () => {
    const definitions = jest.requireActual<typeof SearchContextDefinitions>('@components/Search/SearchContextDefinitions');
    const {use} = jest.requireActual<typeof React>('react');
    return {
        useSearchQueryContext: () => ({currentSearchHash: 1, currentSearchKey: undefined, currentSearchQueryJSON: {recentSearchHash: 1}, suggestedSearches: {}}),
        useSearchResultsContext: () => use(definitions.SearchResultsContext),
        useSearchResultsActions: () => use(definitions.SearchResultsActionsContext),
    };
});

/** Stands in for an Onyx write to the snapshot, which rebuilds the rows even when the reports stay the same. */
function writeSnapshot(reportIDs = mockReportIDs) {
    mockReportIDs = reportIDs;
    mockSnapshot = {search: {}, data: {}};
    for (const listener of mockListeners) {
        listener();
    }
}

/** Reads the results the way Search does and saves the order of its reports. */
function useSearchPage() {
    const {currentSearchResults, sortedReportIDs} = useSearchResultsContext();
    const items = currentSearchResults ? mockReportIDs.map((reportID) => ({reportID})) : [];
    useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, items);
    return {sortedReportIDs, actions: useSearchResultsActions()};
}

function renderSearchPage() {
    return renderHook(() => useSearchPage(), {
        wrapper: ({children}: {children: React.ReactNode}) => <SearchResultsProvider>{children}</SearchResultsProvider>,
    });
}

describe('SearchResultsProvider sorted report IDs', () => {
    beforeEach(() => {
        mockListeners.clear();
        mockReportIDs = ['1', '2'];
        mockSnapshot = {search: {}, data: {}};
        mockProviderRenderCount = 0;
    });

    it('saves the new order when the reports change', () => {
        // Given a search that saved the order of its reports
        const {result} = renderSearchPage();
        expect(result.current.sortedReportIDs).toEqual(['1', '2']);

        // When a write changes that order
        act(() => writeSnapshot(['2', '1', '3']));

        // Then the arrows of an open report read the new order
        expect(result.current.sortedReportIDs).toEqual(['2', '1', '3']);
    });

    it('renders once for a write that leaves the reports as they were', () => {
        // Given a search that saved the order of its reports, after one write so React can't skip the next state update early
        renderSearchPage();
        act(() => writeSnapshot());
        mockProviderRenderCount = 0;

        // When another write rebuilds the rows with the same reports
        act(() => writeSnapshot());

        // Then saving the same order schedules nothing, because that leftover render is what React counts as a nested update
        expect(mockProviderRenderCount).toBe(1);
    });
});
