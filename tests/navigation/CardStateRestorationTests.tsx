/** Covers card parameters surviving native removal and restoration of a covered right-hand modal. */
import {act, render} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import navigateToCardTransactions from '@libs/CardNavigationUtils';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import createRightModalNavigator from '@libs/Navigation/AppNavigator/createRightModalNavigator';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import createSplitNavigator from '@libs/Navigation/AppNavigator/createSplitNavigator';
import {clearPreservedNavigatorStates} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ParamListBase, RouteProp} from '@react-navigation/native';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {NavigationContainer} from '@react-navigation/native';
import React, {useEffect} from 'react';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getIsNarrowLayout', () => jest.fn());
jest.mock('@pages/inbox/sidebar/NavigationTabBarAvatar');

const Root = createRootStackNavigator<ParamListBase>();
const Modal = createRightModalNavigator<ParamListBase>();
const Card = createPlatformStackNavigator<ParamListBase>();
const Tabs = createBottomTabNavigator<ParamListBase>();
const Reports = createSplitNavigator<ParamListBase>();
const Search = createPlatformStackNavigator<ParamListBase>();
const cardMounts: unknown[] = [];
const cardUnmount = jest.fn();
const cardID = '1234';

function EmptyPage() {
    return null;
}

function ReportsNavigator({route}: {route: RouteProp<ParamListBase>}) {
    return (
        <Reports.Navigator
            sidebarScreen={SCREENS.INBOX}
            defaultCentralScreen={SCREENS.REPORT}
            parentRoute={route}
        >
            <Reports.Screen
                name={SCREENS.INBOX}
                component={EmptyPage}
            />
            <Reports.Screen
                name={SCREENS.REPORT}
                component={EmptyPage}
            />
        </Reports.Navigator>
    );
}

function SearchNavigator() {
    return (
        <Search.Navigator>
            <Search.Screen
                name={SCREENS.SEARCH.ROOT}
                component={EmptyPage}
            />
        </Search.Navigator>
    );
}

function TabNavigator() {
    return (
        <Tabs.Navigator
            screenOptions={{headerShown: false}}
            backBehavior="fullHistory"
        >
            <Tabs.Screen
                name={SCREENS.HOME}
                component={EmptyPage}
            />
            <Tabs.Screen
                name={NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}
                component={ReportsNavigator}
            />
            <Tabs.Screen
                name={NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}
                component={SearchNavigator}
            />
            <Tabs.Screen
                name={SCREENS.INSIGHTS}
                component={EmptyPage}
            />
            <Tabs.Screen
                name={NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR}
                component={EmptyPage}
            />
            <Tabs.Screen
                name={NAVIGATORS.WORKSPACE_NAVIGATOR}
                component={EmptyPage}
            />
        </Tabs.Navigator>
    );
}

function ObserveCardPage({route}: {route: RouteProp<ParamListBase>}) {
    useEffect(() => {
        cardMounts.push(route.params);
        return () => {
            cardUnmount();
        };
    }, [route.params]);
    return null;
}

function CardNavigator() {
    return (
        <Card.Navigator>
            <Card.Screen
                name={SCREENS.DOMAIN_CARD.DOMAIN_CARD_DETAIL}
                component={ObserveCardPage}
            />
        </Card.Navigator>
    );
}

function ModalNavigator({route}: {route: RouteProp<ParamListBase>}) {
    return (
        <Modal.Navigator parentRoute={route}>
            <Modal.Screen
                name={SCREENS.RIGHT_MODAL.DOMAIN_CARD}
                component={CardNavigator}
            />
        </Modal.Navigator>
    );
}

describe('Card state restoration', () => {
    beforeEach(() => {
        clearPreservedNavigatorStates();
        cardMounts.length = 0;
        cardUnmount.mockClear();
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);
        jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
    });

    it('keeps the linked card through repeated native unmount and back-navigation cycles', () => {
        // Given a parsed card deep link and the real root and right-modal routers.
        render(
            <NavigationContainer
                ref={navigationRef}
                initialState={getAdaptedStateFromPath(ROUTES.SETTINGS_DOMAIN_CARD_DETAIL.getRoute(cardID))}
            >
                <Root.Navigator>
                    <Root.Screen
                        name={NAVIGATORS.TAB_NAVIGATOR}
                        component={TabNavigator}
                    />
                    <Root.Screen
                        name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                        component={ModalNavigator}
                    />
                </Root.Navigator>
            </NavigationContainer>,
        );
        expect(cardMounts.at(-1)).toEqual(expect.objectContaining({cardID}));

        for (const reportID of ['4568', '4569', '4570']) {
            // When fullscreen transactions and a report cover the modal, native slicing unmounts it.
            const unmountCount = cardUnmount.mock.calls.length;
            const rootRouteCount = navigationRef.current?.getRootState().routes.length ?? 0;
            act(() => navigateToCardTransactions(cardID));
            act(() => Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportID)));
            expect(cardUnmount).toHaveBeenCalledTimes(unmountCount + 1);

            // Then backing out of the fullscreen routes remounts the same selected card every time.
            const maxBackSteps = 12;
            for (let step = 0; step < maxBackSteps && (navigationRef.current?.getRootState().routes.length ?? 0) > rootRouteCount; step++) {
                act(() => Navigation.goBack());
            }
            expect(navigationRef.current?.getRootState().routes).toHaveLength(rootRouteCount);
            expect(cardMounts.at(-1)).toEqual(expect.objectContaining({cardID}));
        }
        expect(cardMounts).toHaveLength(4);
    });
});
