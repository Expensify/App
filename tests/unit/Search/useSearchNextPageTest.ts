import {act, renderHook} from '@testing-library/react-native';

import useSearchNextPage from '@components/Search/hooks/useSearchNextPage';
import type {SearchQueryJSON} from '@components/Search/types';

import {search} from '@libs/actions/Search';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import type SearchResults from '@src/types/onyx/SearchResults';
import type {SearchResultsInfo} from '@src/types/onyx/SearchResults';

jest.mock('@libs/actions/Search', () => ({
    search: jest.fn(),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

jest.mock('@hooks/useShouldReturnTripRooms', () => ({
    __esModule: true,
    default: () => false,
}));

const mockSearch = jest.mocked(search);

const builtQueryJSON = buildSearchQueryJSON('type:expense-report');
if (!builtQueryJSON) {
    throw new Error('The expense report query must parse');
}
const queryJSON: Readonly<SearchQueryJSON> = builtQueryJSON;

type HookProps = {searchResults: SearchResults | undefined; shouldUseLiveData: boolean};

const SEARCH_INFO: SearchResultsInfo = {
    offset: 0,
    hash: queryJSON.hash,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    hasMoreResults: true,
    hasResults: true,
    isLoading: false,
    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
    count: 0,
    total: 0,
    currency: undefined,
};

const makeSearchResults = (searchInfo: Partial<SearchResultsInfo>): SearchResults => ({search: {...SEARCH_INFO, ...searchInfo}, data: {}});

const renderNextPage = (initialProps: HookProps) =>
    renderHook(({searchResults, shouldUseLiveData}: HookProps) => useSearchNextPage({queryJSON, searchKey: undefined, searchResults, shouldUseLiveData}), {initialProps});

const requestedOffsets = () => mockSearch.mock.calls.map(([params]) => params.offset);

describe('useSearchNextPage', () => {
    beforeEach(() => {
        mockSearch.mockClear();
    });

    it('asks for the next page of a live search after reports leave it', () => {
        // Given a to-do search with two pages answered, where approving a report left 99 rows
        const {result} = renderNextPage({searchResults: makeSearchResults({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}), shouldUseLiveData: true});

        // When the next page is asked for
        act(() => {
            result.current.loadNextPage({rowCount: 99});
        });

        // Then the page after the answered ones is requested, because rows leaving a live search are not a missing page
        expect(requestedOffsets()).toEqual([CONST.SEARCH.RESULTS_PAGE_SIZE * 2]);
    });

    it('asks again for a snapshot page that failed', () => {
        // Given a snapshot search whose second page request failed, which leaves its offset on that page
        const {result} = renderNextPage({
            searchResults: makeSearchResults({offset: CONST.SEARCH.RESULTS_PAGE_SIZE, responseJsonCode: CONST.JSON_CODE.NO_RESPONSE}),
            shouldUseLiveData: false,
        });

        // When the next page is asked for
        expect(result.current.nextPageState.didLastPageFail).toBe(true);
        act(() => {
            result.current.loadNextPage({rowCount: CONST.SEARCH.RESULTS_PAGE_SIZE});
        });

        // Then the failed page is requested again, because the results only hold the first page
        expect(result.current.nextPageState.loadedOffset).toBe(0);
        expect(requestedOffsets()).toEqual([CONST.SEARCH.RESULTS_PAGE_SIZE]);
    });

    it('does not count a snapshot page as answered while its request runs', () => {
        // Given a snapshot search whose second page request is running, which already moved its offset to that page
        const {result, rerender} = renderNextPage({
            searchResults: makeSearchResults({offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING}),
            shouldUseLiveData: false,
        });

        // When the page is still running
        // Then only the first page counts as answered, so a list built now is not taken as holding the second page
        expect(result.current.nextPageState.loadedOffset).toBe(CONST.SEARCH.RESULTS_PAGE_SIZE);
        expect(result.current.nextPageState.answeredOffset).toBe(0);

        // And once its response lands the second page counts as answered
        rerender({searchResults: makeSearchResults({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}), shouldUseLiveData: false});
        expect(result.current.nextPageState.answeredOffset).toBe(CONST.SEARCH.RESULTS_PAGE_SIZE);
    });

    it('does not take the cursor of the previous search', () => {
        // Given a query change where the results still belong to a previous search that loaded three pages
        const {result, rerender} = renderNextPage({
            searchResults: makeSearchResults({hash: queryJSON.hash + 1, offset: CONST.SEARCH.RESULTS_PAGE_SIZE * 2}),
            shouldUseLiveData: true,
        });

        // When the first page of the new search arrives
        rerender({searchResults: makeSearchResults({offset: 0}), shouldUseLiveData: true});
        act(() => {
            result.current.loadNextPage({rowCount: CONST.SEARCH.RESULTS_PAGE_SIZE});
        });

        // Then its second page is requested, because the new search has only answered its first page
        expect(result.current.nextPageState.loadedOffset).toBe(0);
        expect(requestedOffsets()).toEqual([CONST.SEARCH.RESULTS_PAGE_SIZE]);
    });
});
