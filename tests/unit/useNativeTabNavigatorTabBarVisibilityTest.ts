import {act, renderHook} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import useNativeTabNavigator from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabNavigator';

import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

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

// The state `useNavigationState` hands the hook, which React Navigation updates one commit after the tab navigator
// renders the new state.
let mockCommittedTabState = TAB_STATE_AT_ROOT;
let mockIsBlockingViewVisible = false;
let mockDoesTabBarJoinStackTransitions = true;

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => ({key: 'tab-navigator-route'}),
        useNavigationState: (selector: (state: unknown) => unknown) => selector({index: 0, routes: [{key: 'tab-navigator-route', name: 'TabNavigator', state: mockCommittedTabState}]}),
    };
});
jest.mock('@components/FullScreenBlockingViewContextProvider', () => ({
    useFullScreenBlockingViewState: () => ({isBlockingViewVisible: mockIsBlockingViewVisible}),
}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions', () => ({
    __esModule: true,
    get default() {
        return mockDoesTabBarJoinStackTransitions;
    },
}));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@hooks/useInboxTabIndicatorStatus', () => () => ({indicatorColor: undefined}));
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => ({indicatorColor: undefined, status: undefined}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useIsWorkspacesTabRestored', () => () => false);

function mockLayout(shouldUseNarrowLayout: boolean) {
    jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout}));
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    mockCommittedTabState = TAB_STATE_AT_ROOT;
    mockIsBlockingViewVisible = false;
    mockDoesTabBarJoinStackTransitions = true;
    mockLayout(true);
    await Onyx.clear();
});

describe('useNativeTabNavigator tab bar visibility', () => {
    it('hides the bar in the commit that pushes a screen, before the hook itself hears of the push', () => {
        // Given the hook rendered while the Inbox tab is at its root
        const {result} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders a state with a chat pushed, which the hook only receives one commit later
        const shouldShowNativeTabBar = result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT);

        // Then the bar is already hidden, because the native bar joins the push only if it is told to hide before the
        // push starts, and with the hook's own state it would be told a commit too late
        expect(shouldShowNativeTabBar).toBe(false);
    });

    it('keeps the bar until the push has committed when the bar takes no part in stack transitions', () => {
        // Given a bar that hides in place, as on Android, and the hook rendered while the Inbox tab is at its root
        mockDoesTabBarJoinStackTransitions = false;
        const {result, rerender} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders a state with a chat pushed
        const shouldShowWhilePushing = result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT);

        // Then the bar is still shown, as it was before the bar of iOS started to join the push
        expect(shouldShowWhilePushing).toBe(true);

        // When the push has committed and the hook receives the new state
        mockCommittedTabState = TAB_STATE_WITH_CHAT;
        rerender({});

        // Then the bar is hidden
        expect(result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT)).toBe(false);
    });

    it('shows the bar at the root of a tab', () => {
        // Given the hook rendered while the Inbox tab is at its root
        const {result} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders that same state
        const shouldShowNativeTabBar = result.current.getShouldShowNativeTabBar(TAB_STATE_AT_ROOT);

        // Then the bar is shown
        expect(shouldShowNativeTabBar).toBe(true);
    });

    it('shows the bar in the commit that pops back to the root, before the hook itself hears of the pop', () => {
        // Given the hook rendered while a chat is pushed in the Inbox tab
        mockCommittedTabState = TAB_STATE_WITH_CHAT;
        const {result} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders the state popped back to the root
        const shouldShowNativeTabBar = result.current.getShouldShowNativeTabBar(TAB_STATE_AT_ROOT);

        // Then the bar is already shown, so the native bar comes back with the pop that a header back button starts
        expect(shouldShowNativeTabBar).toBe(true);
    });

    it('shows the bar over a pushed screen only while the root is revealing', () => {
        // Given the hook rendered while a chat is pushed in the Inbox tab
        mockCommittedTabState = TAB_STATE_WITH_CHAT;
        const {result} = renderHook(() => useNativeTabNavigator());
        expect(result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT)).toBe(false);

        // When the root starts coming back into view, as during the iOS swipe-back gesture
        act(() => result.current.setIsTabRootRevealing(true));

        // Then the bar is shown although the state still points at the chat
        expect(result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT)).toBe(true);

        // When the gesture is cancelled
        act(() => result.current.setIsTabRootRevealing(false));

        // Then the bar is hidden again
        expect(result.current.getShouldShowNativeTabBar(TAB_STATE_WITH_CHAT)).toBe(false);
    });

    it('hides the bar under a full screen blocking view', () => {
        // Given a blocking view shown while the Inbox tab is at its root
        mockIsBlockingViewVisible = true;
        const {result} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders the root
        const shouldShowNativeTabBar = result.current.getShouldShowNativeTabBar(TAB_STATE_AT_ROOT);

        // Then the bar is hidden, since the blocking view takes the whole screen
        expect(shouldShowNativeTabBar).toBe(false);
    });

    it('hides the native bar on a wide layout', () => {
        // Given a wide layout, which draws the JS side bar instead
        mockLayout(false);
        const {result} = renderHook(() => useNativeTabNavigator());

        // When the tab navigator renders the root
        const shouldShowNativeTabBar = result.current.getShouldShowNativeTabBar(TAB_STATE_AT_ROOT);

        // Then the native bar is hidden
        expect(shouldShowNativeTabBar).toBe(false);
    });
});
