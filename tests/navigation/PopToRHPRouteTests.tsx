import {act, render} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import React from 'react';

import TestNavigationContainer from '../utils/TestNavigationContainer';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getIsNarrowLayout', () => jest.fn());

jest.mock('@pages/inbox/sidebar/NavigationTabBarAvatar');

const mockedGetIsNarrowLayout = jest.mocked(getIsNarrowLayout);
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

/**
 * Renders an RHP holding four screens, as when an expense has three nested threads opened on top of it. The test container only
 * registers the Settings RHP screen, and popToRHPRoute finds screens by key, so every screen uses it.
 */
function renderNestedThreadsRHP() {
    render(
        <TestNavigationContainer
            initialState={{
                index: 1,
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 0,
                            routes: [{name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}],
                        },
                    },
                    {
                        name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                        state: {
                            index: 3,
                            routes: [
                                {name: SCREENS.RIGHT_MODAL.SETTINGS, params: {reportID: 'expense'}},
                                {name: SCREENS.RIGHT_MODAL.SETTINGS, params: {reportID: 'thread-one'}},
                                {name: SCREENS.RIGHT_MODAL.SETTINGS, params: {reportID: 'thread-two'}},
                                {name: SCREENS.RIGHT_MODAL.SETTINGS, params: {reportID: 'thread-three'}},
                            ],
                        },
                    },
                ],
            }}
        />,
    );
}

/** Keys of the RHP screens up to the focused one, bottom first */
function getRHPRouteKeys(): string[] {
    const rhpState = navigationRef.current?.getRootState()?.routes.findLast((route) => route.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR)?.state;
    return rhpState?.routes.slice(0, (rhpState.index ?? rhpState.routes.length - 1) + 1).flatMap((route) => (route.key ? [route.key] : [])) ?? [];
}

describe('Navigation.popToRHPRoute', () => {
    beforeEach(() => {
        mockedGetIsNarrowLayout.mockReturnValue(true);
        mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
    });

    it('pops every screen above the given one so it is focused again', () => {
        // Given an expense with three nested threads opened on top of it in the RHP
        renderNestedThreadsRHP();
        const [expenseKey] = getRHPRouteKeys();

        // When returning to the expense from the third thread
        let didPop = false;
        act(() => {
            didPop = Navigation.popToRHPRoute(expenseKey);
        });

        // Then the threads are gone and the expense is the focused screen, so its back button leaves the RHP
        expect(didPop).toBe(true);
        expect(getRHPRouteKeys()).toEqual([expenseKey]);
    });

    it('keeps the stack when the screen is not below the focused one', () => {
        // Given the same nested threads
        renderNestedThreadsRHP();
        const keysBefore = getRHPRouteKeys();
        const focusedKey = keysBefore.at(-1) ?? '';

        // When asked to return to the focused screen itself and to a screen that isn't in the RHP
        let didPopToFocused = true;
        let didPopToUnknown = true;
        act(() => {
            didPopToFocused = Navigation.popToRHPRoute(focusedKey);
            didPopToUnknown = Navigation.popToRHPRoute('unknown-key');
        });

        // Then nothing is popped, so callers can fall back to opening the report
        expect(keysBefore).toHaveLength(4);
        expect(didPopToFocused).toBe(false);
        expect(didPopToUnknown).toBe(false);
        expect(getRHPRouteKeys()).toEqual(keysBefore);
    });
});
