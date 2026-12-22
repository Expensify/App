import {render} from '@testing-library/react-native';

import FlatNavReportsTabButton from '@components/Navigation/NavigationTabBar/FlatNavReportsTabButton';
import FlatNavSpendTabButton from '@components/Navigation/NavigationTabBar/FlatNavSpendTabButton';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import useFlatNavSectionRows from '@libs/Navigation/FlatNav/useFlatNavSectionRows';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildMyReportsSearchQuery} from '@libs/SearchSuggestionUtils';
import type * as SearchUIUtils from '@libs/SearchUIUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Navigation/NavigationTabBar/FlatNavSpendTabButton', () => jest.fn(() => null));
jest.mock('@components/Search/SearchContext', () => ({useSearchQueryContext: jest.fn()}));
// The searches the Reports section lists, which the Spend menu decides
let mockReportsSectionSearchKeys: Array<keyof ReturnType<typeof getSuggestedSearches>> = [];
jest.mock('@libs/Navigation/FlatNav/useFlatNavSectionRows', () =>
    jest.fn(() => {
        const suggestedSearches = jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils').getSuggestedSearches(1);
        const createItem = (key: keyof typeof suggestedSearches) => ({type: 'cannedSearch', key, sectionID: 'reports', searchQuery: suggestedSearches[key].searchQuery});
        return [
            {
                id: 'reports',
                rowItem: createItem('reports'),
                items: mockReportsSectionSearchKeys.map(createItem),
            },
        ];
    }),
);

const ACCOUNT_ID = 1;

type RenderParams = {
    lastSearchKey?: SearchKey;
    isSearchFocused?: boolean;
    currentSearchKey?: SearchKey;
};

/** Renders the Reports tab and returns the search it tells the tab to open, undefined for the tab's own search, all reports. */
async function renderButtonAndGetSearch({lastSearchKey, isSearchFocused = false, currentSearchKey}: RenderParams) {
    jest.mocked(useSearchQueryContext).mockReturnValue(createMock<SearchQueryContextValue>({currentSearchKey}));
    if (lastSearchKey) {
        await Onyx.merge(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: lastSearchKey});
    }
    render(
        <FlatNavReportsTabButton
            isSearchFocused={isSearchFocused}
            isSelected={false}
        />,
    );
    await waitForBatchedUpdatesWithAct();
    const props = jest.mocked(FlatNavSpendTabButton).mock.lastCall?.[0];
    expect(props?.searchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
    return props?.search;
}

describe('FlatNavReportsTabButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockReportsSectionSearchKeys = [];
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
    });

    it('opens all reports while the Reports section remembers no search', async () => {
        // Given a user who has not opened a search of the Reports section yet
        // When the Reports tab renders
        const search = await renderButtonAndGetSearch({});

        // Then the tab opens its own search, without building the sections to resolve one
        expect(search).toBeUndefined();
        expect(useFlatNavSectionRows).not.toHaveBeenCalled();
    });

    it('opens My reports while it is the remembered search', async () => {
        // Given a user who last had My reports open in the Reports section
        // When the Reports tab renders while the user is on another tab
        const search = await renderButtonAndGetSearch({lastSearchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // Then the tab opens My reports, which every user has, so the sections are not built for it
        expect(search).toEqual({searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, searchQuery: buildMyReportsSearchQuery(ACCOUNT_ID)});
        expect(useFlatNavSectionRows).not.toHaveBeenCalled();
    });

    it('opens another remembered search while the Reports section still lists it', async () => {
        // Given a user who last had Needs approval open, which the Reports section still lists
        mockReportsSectionSearchKeys = [CONST.SEARCH.SEARCH_KEYS.APPROVE];

        // When the Reports tab renders while the user is on another tab
        const search = await renderButtonAndGetSearch({lastSearchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE});

        // Then the tab opens Needs approval, as the Reports item of the native bar does
        expect(search).toEqual({searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, searchQuery: getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.APPROVE].searchQuery});
    });

    it('falls back to all reports once the remembered search is no longer listed', async () => {
        // Given a user who last had Needs approval open, which the Reports section no longer lists
        // When the Reports tab renders
        const search = await renderButtonAndGetSearch({lastSearchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE});

        // Then the tab opens all reports, because a search the user can no longer open would show nothing
        expect(search?.searchKey).toBe(CONST.SEARCH.SEARCH_KEYS.REPORTS);
    });

    it.each([CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, CONST.SEARCH.SEARCH_KEYS.APPROVE])(
        'opens all reports while Search shows a search of the Reports section and %s is remembered',
        async (lastSearchKey) => {
            // Given a remembered search of the Reports section, with that search on screen
            mockReportsSectionSearchKeys = [CONST.SEARCH.SEARCH_KEYS.APPROVE];

            // When the Reports tab renders
            const search = await renderButtonAndGetSearch({lastSearchKey, isSearchFocused: true, currentSearchKey: lastSearchKey});

            // Then the tab opens all reports, which no other item of the section lists, so it stays reachable
            expect(search).toBeUndefined();
        },
    );

    it('opens the remembered search while Search shows a search of another section', async () => {
        // Given My reports remembered while Search shows the Expenses search
        // When the Reports tab renders
        const search = await renderButtonAndGetSearch({lastSearchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, isSearchFocused: true, currentSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES});

        // Then the tab opens My reports, because only a search of the Reports section on screen resets it to all reports
        expect(search?.searchKey).toBe(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
    });
});
