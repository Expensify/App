import {renderHook} from '@testing-library/react-native';

import useSearchKeyOnScreen from '@components/Navigation/NavigationTabBar/useSearchKeyOnScreen';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import useSearchTabEmptyStateSectionID from '@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID';

import CONST from '@src/CONST';

import createMock from '../utils/createMock';

jest.mock('@components/Search/SearchContext', () => ({useSearchQueryContext: jest.fn()}));
jest.mock('@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID', () => jest.fn());

/** Reads the search on screen while the Search page keeps the Expenses search as its current one. */
function renderSearchKeyOnScreen(isSearchFocused: boolean, emptyStateSectionID?: FlatNavSectionID) {
    jest.mocked(useSearchQueryContext).mockReturnValue(createMock<SearchQueryContextValue>({currentSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
    jest.mocked(useSearchTabEmptyStateSectionID).mockReturnValue(emptyStateSectionID);
    return renderHook(() => useSearchKeyOnScreen(isSearchFocused)).result.current;
}

describe('useSearchKeyOnScreen', () => {
    it('gives the current search while the Search page shows it', () => {
        // Given the Search page on screen with the Expenses search
        // When the search on screen is read
        const searchKey = renderSearchKeyOnScreen(true);

        // Then it is the Expenses search, so a tap on the Expenses tab is a repeated selection
        expect(searchKey).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
    });

    it('gives no search while another tab is on screen', () => {
        // Given another tab on screen while the Search page keeps the search of an earlier visit
        // When the search on screen is read
        const searchKey = renderSearchKeyOnScreen(false);

        // Then there is none, so a tap on the Expenses tab opens it
        expect(searchKey).toBeUndefined();
    });

    it('gives no search on an empty state page', () => {
        // Given the empty Saved page opened over the Expenses search, whose key the Search page keeps
        // When the search on screen is read
        const searchKey = renderSearchKeyOnScreen(true, FLAT_NAV.SECTION.SAVED);

        // Then there is none, because the empty state page shows no search, so a tap on the Expenses tab opens it
        expect(searchKey).toBeUndefined();
    });
});
