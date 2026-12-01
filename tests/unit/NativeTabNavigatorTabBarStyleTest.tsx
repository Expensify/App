import {render} from '@testing-library/react-native';

import TabNavigator from '@libs/Navigation/AppNavigator/Navigators/TabNavigator.native';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import React from 'react';

import createMock from '../utils/createMock';

type ScreenOptionsGetter = (props: {route: {name: string}; navigation: {getState: () => NavigationState}}) => {tabBarStyle?: {display?: string}};

/** The tab navigator's state with the Inbox tab focused, at its root or with a chat pushed over it. */
function buildTabState(inboxScreens: string[]): NavigationState {
    return createMock<NavigationState>({
        stale: false,
        type: 'tab',
        key: 'tab-navigator',
        index: 1,
        routeNames: [SCREENS.HOME, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR],
        routes: [
            {key: 'home', name: SCREENS.HOME},
            {
                key: 'inbox',
                name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                state: {index: inboxScreens.length - 1, routes: inboxScreens.map((name) => ({name}))},
            },
        ],
    });
}

const TAB_STATE_AT_ROOT = buildTabState([SCREENS.INBOX]);
const TAB_STATE_WITH_CHAT = buildTabState([SCREENS.INBOX, SCREENS.REPORT]);
let mockCommittedTabState = TAB_STATE_AT_ROOT;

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
// React Navigation hands `useNavigationState` the state one commit after the tab navigator renders it, so the committed
// state still shows the screens from before a push or a pop while the rendering state already has them changed.
jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => ({key: 'tab-navigator-route'}),
        useNavigationState: (selector: (state: unknown) => unknown) => selector({index: 0, routes: [{key: 'tab-navigator-route', name: 'TabNavigator', state: mockCommittedTabState}]}),
    };
});
jest.mock('@components/FullScreenBlockingViewContextProvider', () => ({
    useFullScreenBlockingViewState: () => ({isBlockingViewVisible: false}),
}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions', () => ({__esModule: true, default: true}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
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

function getTabBarDisplay(renderingTabState: NavigationState) {
    return mockScreenOptions?.({route: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}, navigation: {getState: () => renderingTabState}}).tabBarStyle?.display;
}

describe('NativeTabNavigator tab bar style', () => {
    beforeEach(() => {
        mockScreenOptions = undefined;
        mockCommittedTabState = TAB_STATE_AT_ROOT;
    });

    it('hides the bar in the commit that pushes a chat, before the pushed state reaches useNavigationState', () => {
        // Given the tab navigator rendered while useNavigationState still holds Inbox at its root
        render(<TabNavigator />);

        // When the tab navigator asks for the options of a tab while rendering the state with a chat pushed over Inbox
        const display = getTabBarDisplay(TAB_STATE_WITH_CHAT);

        // Then the bar is hidden right away, so UIKit hears of it before the push starts and the bar can join the push
        expect(display).toBe('none');
    });

    it('shows the bar in the commit that pops back to the tab root, before the popped state reaches useNavigationState', () => {
        // Given the tab navigator rendered while useNavigationState still holds the chat pushed over Inbox
        mockCommittedTabState = TAB_STATE_WITH_CHAT;
        render(<TabNavigator />);

        // When the tab navigator asks for the options of a tab while rendering Inbox at its root
        const display = getTabBarDisplay(TAB_STATE_AT_ROOT);

        // Then the bar is shown right away, so it comes back with the pop instead of a commit later
        expect(display).toBe('flex');
    });
});
