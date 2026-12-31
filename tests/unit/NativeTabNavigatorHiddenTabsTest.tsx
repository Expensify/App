import {render} from '@testing-library/react-native';

import TabNavigator from '@libs/Navigation/AppNavigator/Navigators/TabNavigator.native';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import React from 'react';

import createMock from '../utils/createMock';

type ScreenOptionsGetter = (props: {route: {name: string}; navigation: {getState: () => NavigationState}}) => {lazy?: boolean};

const TAB_STATE = createMock<NavigationState>({
    stale: false,
    type: 'tab',
    key: 'tab-navigator',
    index: 0,
    routeNames: [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR],
    routes: [{key: 'inbox', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, state: {index: 1, routes: [{name: SCREENS.INBOX}, {name: SCREENS.REPORT}]}}],
});

const mockTabNavigatorName = NAVIGATORS.TAB_NAVIGATOR;
const mockTabState = TAB_STATE;
let mockIsFlatNavEnabled = false;
let mockRouteKeysBelow: string[] = [];
let mockScreenOptions: ScreenOptionsGetter | undefined;

jest.mock('@react-navigation/bottom-tabs/unstable', () => ({
    createNativeBottomTabNavigator: () => ({
        Navigator: ({screenOptions}: {screenOptions: ScreenOptionsGetter}) => {
            mockScreenOptions = screenOptions;
            return null;
        },
        Screen: () => null,
    }),
}));
jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => ({key: 'top-tab-navigator'}),
        useNavigationState: (selector: (state: unknown) => unknown) =>
            selector({
                routes: [...mockRouteKeysBelow.map((key) => ({key, name: mockTabNavigatorName})), {key: 'top-tab-navigator', name: mockTabNavigatorName, state: mockTabState}],
            }),
    };
});
jest.mock('@components/FullScreenBlockingViewContextProvider', () => ({
    useFullScreenBlockingViewState: () => ({isBlockingViewVisible: false}),
}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions', () => ({__esModule: true, default: true}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => mockIsFlatNavEnabled}));
jest.mock('@hooks/useHasVerticalBar', () => () => false);
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@hooks/useInboxTabIndicatorStatus', () => () => ({indicatorColor: undefined}));
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => ({indicatorColor: undefined, status: undefined}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useIsWorkspacesTabRestored', () => () => false);
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions', () => ({
    __esModule: true,
    default: () => ({screenOptions: {tabBarStyle: {}}, getTabOptions: () => ({})}),
}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/TabRootGestureController', () => () => null);
jest.mock('@libs/Navigation/AppNavigator/Navigators/ReportsSplitNavigator', () => () => null);
jest.mock('@libs/Navigation/AppNavigator/Navigators/SearchFullscreenNavigator', () => () => null);
jest.mock('@libs/Navigation/AppNavigator/Navigators/SettingsSplitNavigator', () => () => null);
jest.mock('@libs/Navigation/AppNavigator/Navigators/WorkspaceNavigator', () => () => null);
jest.mock('@pages/home/HomePage', () => () => null);
jest.mock('@pages/Insights/InsightsPage', () => () => null);

function getLazyOption(routeName: string) {
    return mockScreenOptions?.({route: {name: routeName}, navigation: {getState: () => TAB_STATE}}).lazy;
}

describe('NativeTabNavigator hidden tabs', () => {
    beforeEach(() => {
        mockScreenOptions = undefined;
        mockRouteKeysBelow = [];
        mockIsFlatNavEnabled = false;
    });

    // Home has an item in the bar and Account has none, and the two get their options separately.
    it.each([SCREENS.HOME, NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR])('mounts %s along with the first tab navigator', (routeName) => {
        // Given the app started on a chat, in its only tab navigator
        render(<TabNavigator />);

        // When the tab navigator asks for the options of a tab that isn't shown
        const lazy = getLazyOption(routeName);

        // Then the tab mounts in the background, because going back shows this tab bar and its tabs must be ready
        expect(lazy).toBe(false);
    });

    it.each([SCREENS.HOME, NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR])('does not mount %s along with a pushed tab navigator', (routeName) => {
        // Given a chat opened from another tab, which pushes a second tab navigator
        mockRouteKeysBelow = ['first-tab-navigator'];
        render(<TabNavigator />);

        // When the tab navigator asks for the options of a tab that isn't shown
        const lazy = getLazyOption(routeName);

        // Then the tab waits until it is preloaded or opened, because the chat covers it and mounting it would block taps
        expect(lazy).toBe(true);
    });

    it.each([SCREENS.NATIVE_TAB_ITEM.EXPENSES, SCREENS.NATIVE_TAB_ITEM.REPORTS])('mounts the %s placeholder along with a pushed tab navigator', (routeName) => {
        // Given a pushed tab navigator with the flat nav bar
        mockIsFlatNavEnabled = true;
        mockRouteKeysBelow = ['first-tab-navigator'];
        render(<TabNavigator />);

        // When the tab navigator asks for the options of a placeholder, which is never focused or preloaded
        const lazy = getLazyOption(routeName);

        // Then it still mounts, because the native bar shows its skeleton at the tap, before Search is ready
        expect(lazy).toBe(false);
    });
});
