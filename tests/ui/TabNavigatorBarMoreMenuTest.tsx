import {render} from '@testing-library/react-native';

import {createMoreMenuCardVisibility} from '@components/Navigation/MoreMenu/moreMenuCardMotion';
import {MoreMenuActionsContext, MoreMenuStateContext} from '@components/Navigation/MoreMenu/MoreMenuContext';
import type {MoreMenuActionsContextValue, MoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';

import TabNavigatorBarMoreMenu from '@libs/Navigation/AppNavigator/Navigators/TabNavigatorBarMoreMenu';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/Navigation/MoreMenu/MoreMenu', () => jest.fn(() => null));
jest.mock('@react-navigation/native', () => ({useIsFocused: jest.fn()}));

const closeMoreMenu = jest.fn();

type RenderParams = {
    moreMenuState?: MoreMenuState;
    focusedTabRouteName?: string;
    isFocusedTabAtRoot?: boolean;
    areTabsFocused?: boolean;
};

/** Renders the menu of the narrow web bar with the More menu opened over Home. */
function renderMoreMenu({moreMenuState = 'open', focusedTabRouteName = SCREENS.HOME, isFocusedTabAtRoot = true, areTabsFocused = true}: RenderParams) {
    jest.mocked(useIsFocused).mockReturnValue(areTabsFocused);
    render(
        <MoreMenuStateContext.Provider value={{moreMenuState, moreMenuCard: {openingCount: 1, visibility: createMoreMenuCardVisibility(), focusedTabRouteName: SCREENS.HOME}}}>
            <MoreMenuActionsContext.Provider value={createMock<MoreMenuActionsContextValue>({closeMoreMenu})}>
                <TabNavigatorBarMoreMenu
                    focusedTabRouteName={focusedTabRouteName}
                    isFocusedTabAtRoot={isFocusedTabAtRoot}
                />
            </MoreMenuActionsContext.Provider>
        </MoreMenuStateContext.Provider>,
    );
}

describe('TabNavigatorBarMoreMenu', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('keeps the More menu open while the user stays where they opened it', () => {
        // Given the More menu open over Home
        // When the bar renders with Home still focused at its root and the tabs in view
        renderMoreMenu({});

        // Then the menu is left open
        expect(closeMoreMenu).not.toHaveBeenCalled();
    });

    it.each([
        {reason: 'another tab is focused', params: {focusedTabRouteName: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}},
        {reason: 'a screen is pushed over the root of the tab', params: {isFocusedTabAtRoot: false}},
        {reason: 'a screen opens over the tabs', params: {areTabsFocused: false}},
    ])('closes the More menu when $reason', ({params}) => {
        // Given the More menu open over Home
        // When the bar renders after a navigation that did not come from it, such as a deep link
        renderMoreMenu(params);

        // Then the menu closes, so it is not left over the screen that navigation opened
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
    });

    it('does not close a More menu that is already closing', () => {
        // Given the More menu closing after a pick
        // When the bar renders with the tab of the picked entry focused
        renderMoreMenu({moreMenuState: 'closingAfterPick', focusedTabRouteName: SCREENS.INSIGHTS});

        // Then the close is not asked for again, so the menu keeps the More item selected until it is gone
        expect(closeMoreMenu).not.toHaveBeenCalled();
    });
});
