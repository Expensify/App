import {act, render, screen} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import createSplitNavigator from '@libs/Navigation/AppNavigator/createSplitNavigator';
import {clearPreservedNavigatorStates, getPreservedNavigatorState} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import navigationRef from '@libs/Navigation/navigationRef';
import ScreenActivityWrapper from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent/ScreenActivityWrapper';
import ScreenFreezeWrapper from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent/ScreenFreezeWrapper';

import CONST from '@src/CONST';

import {NavigationContainer} from '@react-navigation/native';
import React, {useEffect} from 'react';
import {View} from 'react-native';

import findAncestorByType from '../../../utils/findAncestorByType';

const SIDEBAR = 'Sidebar';
const COVERED_CENTRAL = 'CoveredCentral';
const TOP_CENTRAL = 'TopCentral';

type TestSplitNavigatorParamList = {
    [SIDEBAR]: undefined;
    [COVERED_CENTRAL]: undefined;
    [TOP_CENTRAL]: undefined;
};

const Split = createSplitNavigator<TestSplitNavigatorParamList>();

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getIsNarrowLayout', () => jest.fn());

const mockedGetIsNarrowLayout = jest.mocked(getIsNarrowLayout);
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

const onSidebarMount = jest.fn();

function SidebarScreen() {
    useEffect(() => {
        onSidebarMount();
    }, []);
    return <View testID="sidebar-content" />;
}

function CoveredCentralScreen() {
    return <View testID="covered-content" />;
}

function TopCentralScreen() {
    return <View testID="top-content" />;
}

const INITIAL_STATE = {
    index: 2,
    routes: [{name: SIDEBAR}, {name: COVERED_CENTRAL}, {name: TOP_CENTRAL}],
};

/**
 * Walks up from a screen's content to the wrapper the navigator picked for it, so the assertions read the behavior
 * that survived the whole option resolution instead of a hand-built descriptor.
 */
function getNonTopScreenWrapperOf(testID: string) {
    const node = findAncestorByType(screen.getByTestId(testID, {includeHiddenElements: true}), [ScreenFreezeWrapper, ScreenActivityWrapper]);
    if (!node) {
        return undefined;
    }
    return {wrapper: node.type, isScreenBlurred: typeof node.props.isScreenBlurred === 'boolean' ? node.props.isScreenBlurred : undefined};
}

function renderSplitNavigator() {
    render(
        <NavigationContainer
            ref={navigationRef}
            initialState={INITIAL_STATE}
        >
            <Split.Navigator
                sidebarScreen={SIDEBAR}
                defaultCentralScreen={COVERED_CENTRAL}
                parentRoute={CONST.NAVIGATION_TESTS.DEFAULT_PARENT_ROUTE}
            >
                <Split.Screen
                    name={SIDEBAR}
                    component={SidebarScreen}
                />
                <Split.Screen
                    name={COVERED_CENTRAL}
                    component={CoveredCentralScreen}
                    options={{nonTopScreenBehavior: 'activity'}}
                />
                <Split.Screen
                    name={TOP_CENTRAL}
                    component={TopCentralScreen}
                    options={{nonTopScreenBehavior: 'activity'}}
                />
            </Split.Navigator>
        </NavigationContainer>,
    );
}

beforeEach(() => {
    jest.clearAllMocks();
    clearPreservedNavigatorStates();
    mockedGetIsNarrowLayout.mockReturnValue(false);
    mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: false});
});

describe('SplitNavigator non-top screen behavior', () => {
    it('freezes the covered screen that took the navigator default', () => {
        // Given a split navigator whose sidebar picked no behavior of its own
        // When it is rendered with a central screen on top of the sidebar
        renderSplitNavigator();

        // Then the sidebar falls back to the navigator default, which is still the freeze behavior
        expect(getNonTopScreenWrapperOf('sidebar-content')).toEqual({wrapper: ScreenFreezeWrapper, isScreenBlurred: true});
    });

    it('lets a screen override the navigator default and marks only the covered one as blurred', () => {
        // Given two central screens that both picked the activity behavior
        // When they are rendered with only one of them on top
        renderSplitNavigator();

        // Then both take the picked wrapper instead of the navigator default, and only the covered one is blurred
        expect(getNonTopScreenWrapperOf('covered-content')).toEqual({wrapper: ScreenActivityWrapper, isScreenBlurred: true});
        expect(getNonTopScreenWrapperOf('top-content')).toEqual({wrapper: ScreenActivityWrapper, isScreenBlurred: false});
    });

    describe('on the narrow layout', () => {
        beforeEach(() => {
            mockedGetIsNarrowLayout.mockReturnValue(true);
            mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
        });

        it('keeps the sidebar mounted under two central screens and marks it as covered', () => {
            // Given a narrow split navigator with two central screens over the sidebar
            // When it is rendered
            renderSplitNavigator();

            // Then the sidebar is still there, and its freeze wrapper knows it is covered, so it does not keep re-rendering
            expect(getNonTopScreenWrapperOf('sidebar-content')).toEqual({wrapper: ScreenFreezeWrapper, isScreenBlurred: true});
        });

        it('does not build the sidebar again when going back to the first central screen', () => {
            // Given a narrow split navigator with two central screens over the sidebar
            renderSplitNavigator();
            expect(onSidebarMount).toHaveBeenCalledTimes(1);

            // When the user goes back from the top central screen
            act(() => {
                navigationRef.current?.goBack();
            });

            // Then the covered central screen is on top, and the sidebar below it was not mounted a second time
            expect(screen.queryByTestId('top-content', {includeHiddenElements: true})).toBeNull();
            expect(getNonTopScreenWrapperOf('covered-content')).toEqual({wrapper: ScreenActivityWrapper, isScreenBlurred: false});
            expect(onSidebarMount).toHaveBeenCalledTimes(1);
        });

        it('preserves the sidebar in the saved navigator state', () => {
            // Given a narrow split navigator with two central screens over the sidebar
            // When it is rendered and its state is saved for a later remount
            renderSplitNavigator();

            // Then the saved state still starts with the sidebar, so a restored stack can go back to it
            const preservedState = getPreservedNavigatorState(CONST.NAVIGATION_TESTS.DEFAULT_PARENT_ROUTE.key);
            expect(preservedState?.routes.map((route) => route.name)).toEqual([SIDEBAR, COVERED_CENTRAL, TOP_CENTRAL]);
        });
    });
});
