import {renderHook} from '@testing-library/react-native';

import useRootNavigationState from '@hooks/useRootNavigationState';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import useSearchTabEmptyStateSectionID from '@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

jest.mock('@hooks/useRootNavigationState', () => jest.fn());

/** Builds the root state with the given screens in the Search tab, the last one on top, optionally under an RHP. */
function createRootState(searchScreenNames: string[], hasRHPOnTop = false): NavigationState {
    const searchState: NavigationState = {
        key: 'search',
        index: searchScreenNames.length - 1,
        routeNames: searchScreenNames,
        routes: searchScreenNames.map((name, index) => ({key: `${name}-${index}`, name})),
        type: 'stack',
        stale: false,
    };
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
    return {key: 'root', index: rootRoutes.length - 1, routeNames: rootRoutes.map((route) => route.name), routes: rootRoutes, type: 'stack', stale: false};
}

function renderEmptyStateSectionID(state: NavigationState | undefined) {
    jest.mocked(useRootNavigationState).mockImplementation((selector) => selector(state));
    return renderHook(() => useSearchTabEmptyStateSectionID()).result.current;
}

describe('useSearchTabEmptyStateSectionID', () => {
    it('gives Saved while the empty Saved page is on top of the Search tab', () => {
        // Given the empty Saved page opened over a search
        // When the empty state section is read
        const sectionID = renderEmptyStateSectionID(createRootState([SCREENS.SEARCH.ROOT, SCREENS.SEARCH.SAVED_EMPTY]));

        // Then it is Saved, because the search under the page is not the one on screen
        expect(sectionID).toBe(FLAT_NAV.SECTION.SAVED);
    });

    it('gives no section while the Search tab shows a search', () => {
        // Given a search on top of the Search tab
        // When the empty state section is read
        const sectionID = renderEmptyStateSectionID(createRootState([SCREENS.SEARCH.ROOT]));

        // Then there is none, so the search key says where the user is
        expect(sectionID).toBeUndefined();
    });

    it('gives no section once a search is opened over the empty Saved page', () => {
        // Given a search pushed over the empty Saved page, as a tap on the Expenses tab does
        // When the empty state section is read
        const sectionID = renderEmptyStateSectionID(createRootState([SCREENS.SEARCH.ROOT, SCREENS.SEARCH.SAVED_EMPTY, SCREENS.SEARCH.ROOT]));

        // Then there is none, because the empty state page is no longer the one on screen
        expect(sectionID).toBeUndefined();
    });

    it('keeps Saved while an RHP is open over the empty Saved page', () => {
        // Given an RHP opened over the tab navigator, which makes its screen the deepest focused one
        // When the empty state section is read
        const sectionID = renderEmptyStateSectionID(createRootState([SCREENS.SEARCH.ROOT, SCREENS.SEARCH.SAVED_EMPTY], true));

        // Then it is still Saved, because the page under the RHP is still the empty state
        expect(sectionID).toBe(FLAT_NAV.SECTION.SAVED);
    });

    it('gives no section before navigation is ready', () => {
        // Given no root state yet, as before the navigation container is ready
        // When the empty state section is read
        const sectionID = renderEmptyStateSectionID(undefined);

        // Then there is none
        expect(sectionID).toBeUndefined();
    });
});
