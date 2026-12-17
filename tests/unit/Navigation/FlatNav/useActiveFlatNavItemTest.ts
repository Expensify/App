import {renderHook} from '@testing-library/react-native';

import {useSearchQueryContext} from '@components/Search/SearchContext';

import useRootNavigationState from '@hooks/useRootNavigationState';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import createMockSearchContext from '../../../utils/createMockSearchContext';

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: jest.fn(),
}));

jest.mock('@hooks/useRootNavigationState', () => jest.fn());

const sections: FlatNavSection[] = [
    {
        id: FLAT_NAV.SECTION.REPORTS,
        translationPath: 'common.reports',
        iconName: 'Document',
        items: [
            {
                type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
                key: CONST.SEARCH.SEARCH_KEYS.SUBMIT,
                sectionID: FLAT_NAV.SECTION.REPORTS,
                translationPath: 'search.tabs.submit',
                iconName: 'Pencil',
                searchQuery: 'type:expense-report',
            },
        ],
    },
];

/** Puts the screen at the top of the Search tab, optionally with an RHP opened over the tab navigator. */
function mockFocusedScreen(screenName: string, hasRHPOnTop = false) {
    const searchState: NavigationState = {key: 'search', index: 0, routeNames: [screenName], routes: [{key: screenName, name: screenName}], type: 'stack', stale: false};
    const tabState: NavigationState = {
        key: 'tab',
        index: 0,
        routeNames: [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR],
        routes: [{key: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: searchState}],
        type: 'tab',
        stale: false,
    };
    const rootRoutes: NavigationState['routes'] = [
        {key: NAVIGATORS.TAB_NAVIGATOR, name: NAVIGATORS.TAB_NAVIGATOR, state: tabState},
        ...(hasRHPOnTop ? [{key: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}] : []),
    ];
    const state: NavigationState = {
        key: 'root',
        index: rootRoutes.length - 1,
        routeNames: rootRoutes.map((route) => route.name),
        routes: rootRoutes,
        type: 'stack',
        stale: false,
    };
    jest.mocked(useRootNavigationState).mockImplementation((selector) => selector(state));
}

function mockCurrentSearchKey(currentSearchKey: ReturnType<typeof useSearchQueryContext>['currentSearchKey']) {
    jest.mocked(useSearchQueryContext).mockReturnValue({...createMockSearchContext().state, currentSearchKey});
}

describe('useActiveFlatNavItem', () => {
    beforeEach(() => {
        mockFocusedScreen(SCREENS.SEARCH.ROOT);
    });

    it('should return undefined when the Search page is not the one on screen, even if a search key is left over', () => {
        // Given a search key left over from the last search, and another tab on screen
        mockCurrentSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT);

        // When we render the hook with the Search page unfocused
        const {result} = renderHook(() => useActiveFlatNavItem(sections, false));

        // Then no section is active, otherwise Reports would stay highlighted on the Home tab
        expect(result.current).toBeUndefined();
    });

    it('should follow the current search key when the Search page is focused', () => {
        // Given the Search page on screen with the Drafts search open
        mockCurrentSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        const {result, rerender} = renderHook(() => useActiveFlatNavItem(sections, true));
        expect(result.current).toEqual({sectionID: FLAT_NAV.SECTION.REPORTS, itemKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT});

        // When the user opens a search that Reports does not list
        mockCurrentSearchKey(CONST.SEARCH.SEARCH_KEYS.APPROVE);
        rerender({});

        // Then Reports stays active with no item
        expect(result.current).toEqual({sectionID: FLAT_NAV.SECTION.REPORTS, itemKey: undefined});
    });

    it('should make Saved active with no item while the Saved empty state is on screen', () => {
        // Given a search key left over from the search the user left to open the Saved empty state
        mockCurrentSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        mockFocusedScreen(SCREENS.SEARCH.SAVED_EMPTY);

        // When we render the hook with the Search tab focused
        const {result} = renderHook(() => useActiveFlatNavItem(sections, true));

        // Then Saved is active instead of the section of the leftover search
        expect(result.current).toEqual({sectionID: FLAT_NAV.SECTION.SAVED, itemKey: undefined, isEmptyState: true});
    });

    it('should keep Saved active while an RHP is opened over the Saved empty state', () => {
        // Given the Saved empty state under an RHP, e.g. one the Create button opened, and a search key left over
        mockCurrentSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        mockFocusedScreen(SCREENS.SEARCH.SAVED_EMPTY, true);

        // When we render the hook with the Search tab focused
        const {result} = renderHook(() => useActiveFlatNavItem(sections, true));

        // Then Saved stays active, otherwise the bar would highlight Reports and pressing its row would do nothing
        expect(result.current).toEqual({sectionID: FLAT_NAV.SECTION.SAVED, itemKey: undefined, isEmptyState: true});
    });
});
