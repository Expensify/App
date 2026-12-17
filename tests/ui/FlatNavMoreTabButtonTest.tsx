import {fireEvent, render, screen} from '@testing-library/react-native';

import Icon from '@components/Icon';
import {MoreMenuActionsContext, MoreMenuStateContext} from '@components/Navigation/MoreMenu/MoreMenuContext';
import type {MoreMenuActionsContextValue, MoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import FlatNavMoreTabButton from '@components/Navigation/NavigationTabBar/FlatNavMoreTabButton';
import TabBarItemIcon from '@components/Navigation/NavigationTabBar/TabBarItemIcon';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/Navigation/NavigationTabBar/TabBarItemIcon', () => jest.fn(() => null));
jest.mock('@components/Icon', () => jest.fn(() => null));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({CaretUpDown: 'caret-up-down', Connect: 'connect', Bookmark: 'bookmark', PieChart: 'pie-chart', Buildings: 'buildings'}),
}));
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => ({indicatorColor: 'danger', status: undefined}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));

const openMoreMenu = jest.fn();
const closeMoreMenu = jest.fn();

function buildButton(isSelected: boolean, moreTabItemID: MoreMenuItemID | undefined, moreMenuState: MoreMenuState = 'closed') {
    return (
        <MoreMenuStateContext.Provider value={{moreMenuState, moreMenuCard: undefined}}>
            <MoreMenuActionsContext.Provider value={createMock<MoreMenuActionsContextValue>({openMoreMenu, closeMoreMenu})}>
                <FlatNavMoreTabButton
                    isSelected={isSelected}
                    moreTabItemID={moreTabItemID}
                    focusedTabRouteName={SCREENS.HOME}
                />
            </MoreMenuActionsContext.Provider>
        </MoreMenuStateContext.Provider>
    );
}

function renderButton(isSelected: boolean, moreTabItemID: MoreMenuItemID | undefined, moreMenuState: MoreMenuState = 'closed') {
    render(buildButton(isSelected, moreTabItemID, moreMenuState));
}

describe('FlatNavMoreTabButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('shows the entry the user is on with the More chevron beside it', () => {
        // Given the user on Workspaces, which More stands for
        // When the More tab renders
        renderButton(true, MORE_MENU.ITEM.WORKSPACES);

        // Then the item draws the Workspaces icon, with the chevron beside it
        expect(jest.mocked(TabBarItemIcon).mock.lastCall?.[0].icon).toBe('buildings');
        expect(jest.mocked(Icon).mock.lastCall?.[0].src).toBe('caret-up-down');
    });

    it('shows the chevron alone when no entry is on screen', () => {
        // Given the user on a tab More does not stand for
        // When the More tab renders
        renderButton(false, undefined);

        // Then the item draws only the chevron, with no second chevron beside it
        expect(jest.mocked(TabBarItemIcon).mock.lastCall?.[0].icon).toBe('caret-up-down');
        expect(Icon).not.toHaveBeenCalled();
    });

    it('opens the More menu on a tap, through the sign-in check for anonymous users', () => {
        // Given the More tab over Home, with the menu closed
        renderButton(false, undefined);

        // When the user taps it
        fireEvent.press(screen.getByRole(CONST.ROLE.TAB));

        // Then the menu opens over Home, as anonymous users get the sign-in instead
        expect(interceptAnonymousUser).toHaveBeenCalledTimes(1);
        expect(openMoreMenu).toHaveBeenCalledWith(SCREENS.HOME);
        expect(closeMoreMenu).not.toHaveBeenCalled();
    });

    it('closes the open More menu on a tap', () => {
        // Given the More tab with the menu open, which keeps the tab selected
        renderButton(true, undefined, 'open');

        // When the user taps it
        fireEvent.press(screen.getByRole(CONST.ROLE.TAB));

        // Then the menu closes rather than opening again, as a tap on the More item of the native bar does
        expect(closeMoreMenu).toHaveBeenCalledTimes(1);
        expect(openMoreMenu).not.toHaveBeenCalled();
    });

    it('tells a screen reader whether the More menu is open', () => {
        // Given the More tab with the menu closed
        const {rerender} = render(buildButton(false, undefined));
        expect(screen.getByRole(CONST.ROLE.TAB).props.accessibilityState).toMatchObject({expanded: false});

        // When the menu opens
        rerender(buildButton(true, undefined, 'open'));

        // Then the tab is announced as expanded, because being selected alone does not say that a menu is up
        expect(screen.getByRole(CONST.ROLE.TAB).props.accessibilityState).toMatchObject({expanded: true});
    });
});
