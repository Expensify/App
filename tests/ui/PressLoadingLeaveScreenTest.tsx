/** Checks with real navigators that the work behind a button's spinner starts as soon as the user leaves the button's screen. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import Button from '@components/Button';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNavigationContainerRef, NavigationContainer, StackActions, TabActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

jest.mock('@react-navigation/native', () => jest.requireActual<typeof ReactNavigation>('@react-navigation/native'));

const Root = createPlatformStackNavigator<Record<string, undefined>>();
const Panel = createPlatformStackNavigator<Record<string, undefined>>();
const Flow = createPlatformStackNavigator<Record<string, undefined>>();
const Tabs = createBottomTabNavigator<Record<string, undefined>>();
const navigationRef = createNavigationContainerRef();

const work = jest.fn();
let setIsButtonShown: (isShown: boolean) => void = () => {};

function ButtonScreen() {
    const [isShown, setIsShown] = React.useState(true);
    React.useEffect(() => {
        setIsButtonShown = setIsShown;
    }, []);
    return isShown ? (
        <Button
            shouldShowLoadingImmediatelyOnPress
            sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.SAVE_BUTTON}
            onPress={work}
        >
            <Button.Text>Save</Button.Text>
        </Button>
    ) : null;
}

function TabsScreen() {
    return (
        <Tabs.Navigator>
            <Tabs.Screen
                name="ButtonTab"
                component={ButtonScreen}
            />
            <Tabs.Screen
                name="OtherTab"
                component={View}
            />
        </Tabs.Navigator>
    );
}

function FlowScreen() {
    return (
        <Flow.Navigator>
            <Flow.Screen
                name="FirstStep"
                component={View}
            />
            <Flow.Screen
                name="Button"
                component={ButtonScreen}
            />
            <Flow.Screen
                name="Tabs"
                component={TabsScreen}
            />
        </Flow.Navigator>
    );
}

function PanelScreen() {
    return (
        <Panel.Navigator>
            <Panel.Screen
                name="Flow"
                component={FlowScreen}
            />
            <Panel.Screen
                name="OtherPanel"
                component={View}
            />
        </Panel.Navigator>
    );
}

/** Opens a button in the second step of a flow in the side panel, which is where most of these buttons are */
const openButton = (screenName: string) => {
    render(
        <OnyxListItemProvider>
            <NavigationContainer ref={navigationRef}>
                <Root.Navigator>
                    <Root.Screen
                        name="Home"
                        component={View}
                    />
                    <Root.Screen
                        name="Panel"
                        component={PanelScreen}
                    />
                </Root.Navigator>
            </NavigationContainer>
        </OnyxListItemProvider>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Panel')));
    act(() => navigationRef.dispatch(StackActions.push(screenName)));
};

describe('A press whose spinner is not drawn yet', () => {
    beforeEach(() => {
        jest.useFakeTimers({doNotFake: ['nextTick', 'queueMicrotask']});
        work.mockReset();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it.each([
        {name: 'goes back one step', screenName: 'Button', leave: () => navigationRef.goBack()},
        {name: 'closes the whole panel', screenName: 'Button', leave: () => navigationRef.dispatch({...StackActions.pop(), target: navigationRef.getRootState().key})},
        {name: 'opens another panel on top', screenName: 'Button', leave: () => navigationRef.dispatch(StackActions.push('OtherPanel'))},
        {name: 'opens a screen over the panel', screenName: 'Button', leave: () => navigationRef.dispatch(StackActions.push('Home'))},
        {name: 'closes the panel from a tab', screenName: 'Tabs', leave: () => navigationRef.dispatch({...StackActions.pop(), target: navigationRef.getRootState().key})},
        {name: 'switches tabs', screenName: 'Tabs', leave: () => navigationRef.dispatch(TabActions.jumpTo('OtherTab'))},
        // The browser's Back and Forward put a whole earlier state back
        {name: 'presses Back in the browser', screenName: 'Button', leave: () => navigationRef.resetRoot({routes: [{name: 'Home'}]})},
        {name: 'loses the button without leaving the screen', screenName: 'Button', leave: () => setIsButtonShown(false)},
    ])('starts its work when the user $name', async ({screenName, leave}) => {
        // Given a press that waits for its spinner to be drawn, on a device that is too busy to draw it
        openButton(screenName);
        fireEvent.press(screen.getByText('Save'));
        await act(async () => jest.advanceTimersByTimeAsync(0));
        expect(work).not.toHaveBeenCalled();

        // When the user leaves, without any timer or frame running
        await act(async () => leave());

        // Then the work has started, because what the user does next must find it done, as it was when the work ran inside the press
        expect(work).toHaveBeenCalledTimes(1);

        // And the frame and the time limit it no longer waits for don't start it again
        await act(async () => jest.advanceTimersByTimeAsync(2000));
        expect(work).toHaveBeenCalledTimes(1);
    });
});
