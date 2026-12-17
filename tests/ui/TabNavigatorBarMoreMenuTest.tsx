import {render} from '@testing-library/react-native';

import {createMoreMenuCardVisibility} from '@components/Navigation/MoreMenu/moreMenuCardMotion';
import {MoreMenuActionsContext, MoreMenuStateContext} from '@components/Navigation/MoreMenu/MoreMenuContext';
import type {MoreMenuActionsContextValue, MoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import TabNavigatorBarMoreMenu from '@libs/Navigation/AppNavigator/Navigators/TabNavigatorBarMoreMenu';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/Navigation/MoreMenu/MoreMenu', () => jest.fn(() => null));
jest.mock('@components/Search/SearchContext', () => ({useSearchQueryContext: jest.fn()}));
jest.mock('@react-navigation/native', () => ({useIsFocused: jest.fn()}));

const closeMoreMenu = jest.fn();
const moreMenuCard = {openingCount: 1, visibility: createMoreMenuCardVisibility(), focusedTabRouteName: SCREENS.HOME};

type RenderParams = {
    moreMenuState?: MoreMenuState;
    focusedRouteKey?: string;
    currentSearchKey?: SearchQueryContextValue['currentSearchKey'];
    isFocusedTabAtRoot?: boolean;
    areTabsFocused?: boolean;
};

function buildMoreMenu({moreMenuState = 'open', focusedRouteKey = 'home-key', currentSearchKey, isFocusedTabAtRoot = true, areTabsFocused = true}: RenderParams) {
    jest.mocked(useIsFocused).mockReturnValue(areTabsFocused);
    jest.mocked(useSearchQueryContext).mockReturnValue(createMock<SearchQueryContextValue>({currentSearchKey}));
    return (
        <MoreMenuStateContext.Provider value={{moreMenuState, moreMenuCard}}>
            <MoreMenuActionsContext.Provider value={createMock<MoreMenuActionsContextValue>({closeMoreMenu})}>
                <TabNavigatorBarMoreMenu
                    focusedRouteKey={focusedRouteKey}
                    isFocusedTabAtRoot={isFocusedTabAtRoot}
                />
            </MoreMenuActionsContext.Provider>
        </MoreMenuStateContext.Provider>
    );
}

describe('TabNavigatorBarMoreMenu', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('keeps the More menu open while the user stays where they opened it', () => {
        // Given the More menu open over Home
        const {rerender} = render(buildMoreMenu({}));

        // When the bar renders again with Home still in view at its root
        rerender(buildMoreMenu({}));

        // Then the menu is left open
        expect(closeMoreMenu).not.toHaveBeenCalled();
    });

    it.each([
        {reason: 'a screen is pushed over the root of the tab', params: {isFocusedTabAtRoot: false}},
        {reason: 'a screen opens over the tabs', params: {areTabsFocused: false}},
    ])('closes the More menu when $reason', ({params}) => {
        // Given the More menu open over Home
        // When the bar renders after a navigation that did not come from it, such as a deep link
        render(buildMoreMenu(params));

        // Then the menu closes, so it is not left over the screen that navigation opened
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
    });

    it('closes the More menu when another screen comes into view', () => {
        // Given the More menu open over Home
        const {rerender} = render(buildMoreMenu({}));

        // When a navigation that did not come from the bar shows the screen of another tab
        rerender(buildMoreMenu({focusedRouteKey: 'search-key', currentSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));

        // Then the menu closes, so it is not left over that screen
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
    });

    it('closes the More menu when the Search page under it shows another search', () => {
        // Given the More menu open over the Reports search, which the user reached from the Expenses search
        const {rerender} = render(buildMoreMenu({focusedRouteKey: 'search-key', currentSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS}));

        // When the browser goes back to the Expenses search, which the same Search page of the same tab shows
        rerender(buildMoreMenu({focusedRouteKey: 'search-key', currentSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));

        // Then the menu closes, because the tab and its root screen did not change and would have kept it open
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
    });

    it('does not close a More menu that is already closing', () => {
        // Given the More menu closing after a pick
        const {rerender} = render(buildMoreMenu({moreMenuState: 'closingAfterPick'}));

        // When the bar renders with the screen of the picked entry in view
        rerender(buildMoreMenu({moreMenuState: 'closingAfterPick', focusedRouteKey: 'insights-key'}));

        // Then the close is not asked for again, so the menu keeps the More item selected until it is gone
        expect(closeMoreMenu).not.toHaveBeenCalled();
    });

    it('closes the More menu when the narrow bar unmounts', () => {
        // Given the More menu open over Home on a narrow window
        const {unmount} = render(buildMoreMenu({}));

        // When the window widens and the narrow bar unmounts with its menu
        unmount();

        // Then the menu closes, because the provider outlives the bar and would draw the menu again on a narrow window
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
    });
});
