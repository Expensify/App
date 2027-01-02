import {render} from '@testing-library/react-native';

import {SearchResultsContext} from '@components/Search/SearchContextDefinitions';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';
import type {SearchResultsContextValue} from '@components/Search/types';

import useSaveSortedReportIDs from '@hooks/useSaveSortedReportIDs';

import CONST from '@src/CONST';

import React, {use} from 'react';

jest.mock('react-native-onyx', () => ({
    __esModule: true,
    ...jest.requireActual<Record<string, unknown>>('react-native-onyx'),
    useOnyx: () => [undefined],
}));

jest.mock('@libs/SearchUIUtils', () => ({
    isTodoSearch: () => false,
    isSearchPending: () => false,
    getTransactionsByReportID: () => ({}),
    getViolationsFromSearchData: () => ({}),
}));

jest.mock('@hooks/useTodoSearchResults', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Search/SearchContext'),
    useSearchQueryContext: () => ({
        currentSearchHash: 1,
        currentSearchKey: undefined,
        currentSearchQueryJSON: undefined,
        suggestedSearches: {},
    }),
}));

let mockResults: SearchResultsContextValue | undefined;

type SearchListItems = Array<{reportID: string}>;

const PREVIOUS_LIST: SearchListItems = [{reportID: '1'}, {reportID: '2'}];
const NEW_LIST: SearchListItems = [{reportID: '3'}, {reportID: '4'}];

function ResultsReader() {
    mockResults = use(SearchResultsContext);
    return null;
}

function SearchList({items}: {items: SearchListItems}) {
    useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, items, 0);
    return null;
}

function renderLists(lists: SearchListItems[]) {
    return (
        <SearchResultsProvider>
            {lists.map((items) => (
                <SearchList
                    key={items.map(({reportID}) => reportID).join(',')}
                    items={items}
                />
            ))}
            <ResultsReader />
        </SearchResultsProvider>
    );
}

describe('SearchResultsProvider sorted report IDs', () => {
    beforeEach(() => {
        mockResults = undefined;
    });

    it('keeps the IDs of the new list when the previous list unmounts after it', () => {
        // Given a results swap that keeps the previous list mounted while the new one publishes its IDs
        const {rerender} = render(renderLists([PREVIOUS_LIST, NEW_LIST]));
        expect(mockResults?.sortedReportIDs).toEqual(['3', '4']);

        // When the previous list unmounts
        rerender(renderLists([NEW_LIST]));

        // Then the new list's IDs stay, because only the list that published the IDs can clear them
        expect(mockResults?.sortedReportIDs).toEqual(['3', '4']);
    });

    it('clears the IDs when the list that published them unmounts', () => {
        // Given a single mounted list that published its IDs
        const {rerender} = render(renderLists([PREVIOUS_LIST]));
        expect(mockResults?.sortedReportIDs).toEqual(['1', '2']);

        // When that list unmounts
        rerender(renderLists([]));

        // Then the IDs are cleared, so the report navigation builds its own list instead of reading one nothing updates
        expect(mockResults?.sortedReportIDs).toEqual([]);
    });
});
