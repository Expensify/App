import {renderHook} from '@testing-library/react-native';

import useIsSpendTabHidden from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useSearchPageTitle from '@libs/Navigation/FlatNav/useSearchPageTitle';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';

import createMockSearchContext from '../../../utils/createMockSearchContext';

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: jest.fn(),
}));
jest.mock('@components/Navigation/FlatNavigationBar/useIsSpendTabHidden', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (path: string) => path})}));

const {SEARCH_KEYS} = CONST.SEARCH;

function mockCurrentSearch(query: string, currentSearchKey: SearchKey | undefined) {
    jest.mocked(useSearchQueryContext).mockReturnValue({...createMockSearchContext().state, currentSearchKey, currentSearchQueryJSON: buildSearchQueryJSON(query)});
}

describe('useSearchPageTitle', () => {
    it.each([
        {query: 'type:expense', searchKey: SEARCH_KEYS.EXPENSES, title: 'search.tabs.expenses'},
        {query: 'type:expense-report action:approve', searchKey: SEARCH_KEYS.APPROVE, title: 'common.reports'},
    ])('names the page after the section of $searchKey', ({query, searchKey, title}) => {
        // Given flat navigation and a search that a section lists
        jest.mocked(useIsSpendTabHidden).mockReturnValue(true);
        mockCurrentSearch(query, searchKey);

        // When the title is resolved
        const {result} = renderHook(() => useSearchPageTitle());

        // Then it matches the section highlighted in the navigation bar
        expect(result.current).toBe(title);
    });

    it.each([
        {query: 'type:chat', searchKey: undefined, title: 'common.chats'},
        {query: 'type:task', searchKey: undefined, title: 'common.tasks'},
        {query: 'type:bill', searchKey: SEARCH_KEYS.BILLS, title: 'billPay.bills'},
        {query: 'type:expense group-by:merchant', searchKey: SEARCH_KEYS.TOP_MERCHANTS, title: 'search.tabs.expenses'},
    ])('names the page after the data type when no section lists $query', ({query, searchKey, title}) => {
        // Given flat navigation and a search outside every section
        jest.mocked(useIsSpendTabHidden).mockReturnValue(true);
        mockCurrentSearch(query, searchKey);

        // When the title is resolved
        const {result} = renderHook(() => useSearchPageTitle());

        // Then it says what the page lists instead of naming the Spend tab the user does not have
        expect(result.current).toBe(title);
    });

    it.each(['type:expense', 'type:chat'])('stays Spend for %s while the Spend tab is shown', (query) => {
        // Given the old tab bar, where every search is opened from the Spend tab
        jest.mocked(useIsSpendTabHidden).mockReturnValue(false);
        mockCurrentSearch(query, undefined);

        // When the title is resolved
        const {result} = renderHook(() => useSearchPageTitle());

        // Then it keeps the name of that tab
        expect(result.current).toBe('common.spend');
    });
});
