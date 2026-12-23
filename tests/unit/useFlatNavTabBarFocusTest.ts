import {renderHook} from '@testing-library/react-native';

import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import useFlatNavTabBarFocus from '@components/Navigation/NavigationTabBar/useFlatNavTabBarFocus';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import useCanSendInvoice from '@hooks/useCanSendInvoice';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import useSearchTabEmptyStateSectionID from '@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import createMock from '../utils/createMock';

jest.mock('@components/Search/SearchContext', () => ({useSearchQueryContext: jest.fn()}));
jest.mock('@hooks/useCanSendInvoice', () => jest.fn());
jest.mock('@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID', () => jest.fn());

function renderFocus(selectedTab: ValueOf<typeof NAVIGATION_TABS>, currentSearchKey?: SearchKey, canSendInvoice = true, emptyStateSectionID?: FlatNavSectionID) {
    jest.mocked(useSearchTabEmptyStateSectionID).mockReturnValue(emptyStateSectionID);
    jest.mocked(useSearchQueryContext).mockReturnValue(createMock<SearchQueryContextValue>({currentSearchKey}));
    jest.mocked(useCanSendInvoice).mockReturnValue(canSendInvoice);
    return renderHook(() => useFlatNavTabBarFocus(selectedTab)).result.current;
}

describe('useFlatNavTabBarFocus', () => {
    it.each([
        {selectedTab: NAVIGATION_TABS.HOME, routeName: SCREENS.HOME},
        {selectedTab: NAVIGATION_TABS.INBOX, routeName: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
        {selectedTab: NAVIGATION_TABS.SEARCH, routeName: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
        {selectedTab: NAVIGATION_TABS.INSIGHTS, routeName: SCREENS.INSIGHTS},
        {selectedTab: NAVIGATION_TABS.WORKSPACES, routeName: NAVIGATORS.WORKSPACE_NAVIGATOR},
    ])('gives the tab route of the $selectedTab tab', ({selectedTab, routeName}) => {
        // Given the bar, which is told the selected tab and not its route
        // When the focus is read
        const focus = renderFocus(selectedTab);

        // Then it names the route of that tab, which the slot and the More menu are resolved from
        expect(focus.focusedTabRouteName).toBe(routeName);
    });

    it('gives the section of the search the Search page shows', () => {
        // Given Search on a search of the Reports section
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.SEARCH, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);

        // Then it carries that section, which selects the Reports item
        expect(focus.activeFlatNavSectionID).toBe(FLAT_NAV.SECTION.REPORTS);
    });

    it('ignores the search of the Search page while another tab is selected', () => {
        // Given Home selected while the Search page keeps the search of an earlier visit
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.HOME, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);

        // Then it carries no section, so the section left over does not select an item
        expect(focus.activeFlatNavSectionID).toBeUndefined();
    });

    it('gives Saved on the empty Saved page', () => {
        // Given Search on the empty Saved page, opened over the Expenses search, whose key the Search page keeps
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.SEARCH, CONST.SEARCH.SEARCH_KEYS.EXPENSES, true, FLAT_NAV.SECTION.SAVED);

        // Then it carries the Saved section, so the bar selects More with the Saved entry and not Expenses
        expect(focus.activeFlatNavSectionID).toBe(FLAT_NAV.SECTION.SAVED);
    });

    it('ignores the empty state while another tab is selected', () => {
        // Given Home selected while the Search tab keeps the empty Saved page of an earlier visit
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.HOME, CONST.SEARCH.SEARCH_KEYS.EXPENSES, true, FLAT_NAV.SECTION.SAVED);

        // Then it carries no section, so the empty state left over does not select More
        expect(focus.activeFlatNavSectionID).toBeUndefined();
    });

    it('takes Saved from the search key alone', () => {
        // Given Search on a saved search
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.SEARCH, savedSearchIDToSearchKey('123'));

        // Then it carries the Saved section whether or not the section is listed, as on the native bar
        expect(focus.activeFlatNavSectionID).toBe(FLAT_NAV.SECTION.SAVED);
    });

    it('keeps Invoices for a user who can send invoices', () => {
        // Given Search on the Invoices search for a user who can send invoices
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.SEARCH, CONST.SEARCH.SEARCH_KEYS.INVOICES, true);

        // Then it carries the Invoices section, which the More menu lists for them
        expect(focus.activeFlatNavSectionID).toBe(FLAT_NAV.SECTION.INVOICES);
    });

    it('drops Invoices for a user who cannot send invoices', () => {
        // Given Search on an Invoices key that arrived through a link, for a user who cannot send invoices
        // When the focus is read
        const focus = renderFocus(NAVIGATION_TABS.SEARCH, CONST.SEARCH.SEARCH_KEYS.INVOICES, false);

        // Then it carries no section, so the bar selects Expenses instead of More with no entry marked, as on the native bar
        expect(focus.activeFlatNavSectionID).toBeUndefined();
    });
});
