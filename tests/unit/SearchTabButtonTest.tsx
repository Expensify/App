import {fireEvent, render, screen} from '@testing-library/react-native';

import getSearchTabRoute from '@components/Navigation/NavigationTabBar/getSearchTabRoute';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import SearchTabButton from '@components/Navigation/NavigationTabBar/SearchTabButton';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {clearSearchTabContentReady, getIsSearchTabHovered, markSearchTabContentReady, setIsSearchTabHovered} from '@libs/Navigation/helpers/searchTabPreloadStore';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockStartSpan = jest.fn();
const mockNavigate = jest.fn();

let mockRootState: unknown;

type PressableProps = {
    accessibilityLabel: string;
    children: ReactNode | ((state: {hovered: boolean}) => ReactNode);
    onPress: () => void;
    onHoverIn?: () => void;
    onHoverOut?: () => void;
};

type ReactActual = {
    createElement: typeof React.createElement;
};

type ReactNativeActual = {
    View: ComponentType<{accessibilityLabel: string; onPress: () => void; onHoverIn?: () => void; onHoverOut?: () => void; testID: string}>;
};

jest.mock('@components/Pressable', () => {
    const {createElement} = jest.requireActual<ReactActual>('react');
    const {View} = jest.requireActual<ReactNativeActual>('react-native');

    return {
        PressableWithFeedback: ({accessibilityLabel, onPress, onHoverIn, onHoverOut}: PressableProps) =>
            createElement(View, {
                accessibilityLabel,
                onPress,
                onHoverIn,
                onHoverOut,
                testID: 'search-tab-button',
            }),
    };
});

jest.mock('@components/Navigation/NavigationTabBar/TabBarItem', () => () => null);
jest.mock('@components/Navigation/NavigationTabBar/getLastRoute', () => () => undefined);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({ReceiptMultiple: 'receipt-icon'})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({
    flex1: {},
    leftNavigationTabBarItem: {},
    navigationTabBarItem: {},
    navigationTabBarItemHovered: {},
}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@libs/interceptAnonymousUser', () => ({__esModule: true, default: jest.fn((callback: () => void) => callback())}));
jest.mock('@components/Navigation/NavigationTabBar/getSearchTabRoute', () => {
    const actual = jest.requireActual<{default: (...args: unknown[]) => unknown}>('@components/Navigation/NavigationTabBar/getSearchTabRoute');
    return {...actual, __esModule: true, default: jest.fn(actual.default)};
});
jest.mock('@libs/clearSelectedText/clearSelectedText', () => () => {});

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        getRootState: () => mockRootState,
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (route: string) => {
            mockNavigate(route);
        },
    },
}));

jest.mock('@libs/telemetry/activeSpans', () => ({
    startSpan: (...args: unknown[]) => {
        mockStartSpan(...args);
        return undefined;
    },
}));

function buildRootState(preloadedRouteKeys: string[]) {
    return {
        key: 'root-state',
        index: 0,
        routes: [
            {
                key: 'tab-route',
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    key: 'tab-state',
                    index: 0,
                    preloadedRouteKeys,
                    routes: [
                        {key: 'home-route', name: SCREENS.HOME},
                        {key: 'search-route', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
                    ],
                },
            },
        ],
    };
}

describe('SearchTabButton', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    afterEach(() => {
        clearSearchTabContentReady();
        setIsSearchTabHovered(false);
    });

    it.each([
        ['tags the spans of a tap that reveals a built preloaded Spend tab', ['search-route'], true, true],
        // The background build has not put content on screen yet, so the tap still builds the screen itself.
        ['does not tag a tap that lands while the preloaded tab is still building', ['search-route'], false, false],
        ['does not tag a tap that has to build the Spend tab', [], false, false],
    ])('%s', async (_description: string, preloadedRouteKeys: string[], isContentReady: boolean, expectedIsPreloaded: boolean) => {
        // Given the Spend tab is or is not preloaded behind Home, with or without its first content on screen
        mockRootState = buildRootState(preloadedRouteKeys);
        if (isContentReady) {
            markSearchTabContentReady();
        }
        render(
            <SearchTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the user taps the Spend tab
        fireEvent.press(screen.getByTestId('search-tab-button'));
        await waitForBatchedUpdatesWithAct();

        // Then every navigate-to-Reports span carries whether the tap only revealed an already built screen, so dashboards
        // can tell those visits apart from the ones that build the screen on the tap
        const startedSpans = mockStartSpan.mock.calls.map(([spanId, options]: [string, {attributes?: Record<string, unknown>}]) => [spanId, options.attributes]);
        expect(startedSpans).toEqual([
            [CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS, {[CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: expectedIsPreloaded}],
            [CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS_FIRST_PAINT, {[CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: expectedIsPreloaded}],
            [CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS_CONTENT_LOAD, {[CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: expectedIsPreloaded}],
        ]);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
    });

    it('opens the Spend tab on the stored last search for the stored session', async () => {
        // Given a signed in user whose last search and last expenses search are stored, values the tab only needs at the press
        const lastQueryJSON = buildSearchQueryJSON('type:expense-report');
        const lastExpensesQuery = 'type:expense status:all merchant:coffee';
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: 7, email: 'spend@test.com'},
            [ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY]: {queryJSON: lastQueryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS},
            [ONYXKEYS.SEARCH_FILTERS]: {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: lastExpensesQuery, timestamp: '2024-01-01 00:00:00'}},
        });
        mockRootState = buildRootState(['search-route']);
        render(
            <SearchTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the user taps the Spend tab
        fireEvent.press(screen.getByTestId('search-tab-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the stored session goes to the anonymous check, because a signed in user must not be sent to the sign in page
        expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({accountID: 7, email: 'spend@test.com'}));

        // And the route is built from the stored last search and last expenses query, so the tab reopens where the user left it
        expect(getSearchTabRoute).toHaveBeenCalledWith(mockRootState, expect.objectContaining({searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS}), lastExpensesQuery);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
    });

    it('does nothing when the Spend tab is already selected', async () => {
        // Given the Spend tab is on screen
        mockRootState = buildRootState(['search-route']);
        render(
            <SearchTabButton
                selectedTab={NAVIGATION_TABS.SEARCH}
                isWideLayout
            />,
        );

        // When the user taps it again
        fireEvent.press(screen.getByTestId('search-tab-button'));
        await waitForBatchedUpdatesWithAct();

        // Then nothing opens, because a press would only reopen what is on screen
        expect(interceptAnonymousUser).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('reports the pointer resting on the wide-layout button', () => {
        // Given the wide-layout Spend tab button
        mockRootState = buildRootState(['search-route']);
        render(
            <SearchTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the pointer moves onto the button
        fireEvent(screen.getByTestId('search-tab-button'), 'hoverIn');

        // Then the preloaded Spend tab hears about it, so it can catch up on skipped updates before the click
        expect(getIsSearchTabHovered()).toBe(true);

        // And when the pointer leaves, it can freeze again
        fireEvent(screen.getByTestId('search-tab-button'), 'hoverOut');
        expect(getIsSearchTabHovered()).toBe(false);
    });

    it('drops the hover when the button goes away while hovered', () => {
        // Given the pointer rests on the wide-layout Spend tab button
        mockRootState = buildRootState(['search-route']);
        const {unmount} = render(
            <SearchTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );
        fireEvent(screen.getByTestId('search-tab-button'), 'hoverIn');

        // When the button unmounts with no hover out, e.g. on a switch to the narrow layout
        unmount();

        // Then the preloaded Spend tab is no longer kept unfrozen by a pointer that is not there
        expect(getIsSearchTabHovered()).toBe(false);
    });
});
