import {act, render, screen, within} from '@testing-library/react-native';

import ScreenWrapperContainer from '@components/ScreenWrapper/ScreenWrapperContainer';
import {KeyboardStateContext} from '@components/withKeyboardState';

import {bottomTabScreenLayoutWrapper} from '@libs/Navigation/PlatformStackNavigation/ScreenLayout';

import type {View} from 'react-native';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import React from 'react';

// Keyboard avoidance itself needs a device, so this mock only shows whether the view was asked to follow the keyboard.
jest.mock('@components/KeyboardAvoidingView', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    const {View: RNView} = jest.requireActual<{View: typeof View}>('react-native');
    function MockKeyboardAvoidingView({children, enabled}: {children?: React.ReactNode; enabled?: boolean}) {
        return ReactActual.createElement(RNView, {testID: enabled ? 'keyboard-avoiding-view-on' : 'keyboard-avoiding-view-off'}, children);
    }
    return {
        __esModule: true,
        default: MockKeyboardAvoidingView,
    };
});

jest.mock('@hooks/useThemeStyles', () => () => new Proxy({}, {get: (_target, key) => (key === 'screenWrapperContainerMinHeight' ? () => ({}) : {})}));
jest.mock('@hooks/useSafeAreaPaddings', () => () => ({paddingTop: 0, paddingBottom: 0, unmodifiedPaddings: {top: 0, bottom: 0}}));
jest.mock('@hooks/useBottomSafeSafeAreaPaddingStyle', () => () => ({}));
jest.mock('react-native-picker-select', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-picker-select'),
    PickerAvoidingView: ({children}: {children?: React.ReactNode}) => children,
}));

type TestTabParamList = {
    First: undefined;
    Second: undefined;
};

const Tab = createBottomTabNavigator<TestTabParamList>();
const navigationRef = createNavigationContainerRef<TestTabParamList>();

const KEYBOARD_CLOSED = {isKeyboardShown: false, isKeyboardActive: false, keyboardHeight: 0, keyboardActiveHeight: 0, isKeyboardAnimatingRef: {current: false}};
const KEYBOARD_OPEN = {isKeyboardShown: true, isKeyboardActive: true, keyboardHeight: 300, keyboardActiveHeight: 300, isKeyboardAnimatingRef: {current: false}};

function FirstTab() {
    return <ScreenWrapperContainer testID="FirstTab">{null}</ScreenWrapperContainer>;
}

function SecondTab() {
    return <ScreenWrapperContainer testID="SecondTab">{null}</ScreenWrapperContainer>;
}

function getTabs(keyboardState: typeof KEYBOARD_CLOSED) {
    return (
        <KeyboardStateContext.Provider value={keyboardState}>
            <NavigationContainer ref={navigationRef}>
                <Tab.Navigator
                    screenLayout={bottomTabScreenLayoutWrapper}
                    // Both tabs stay mounted, as the app's bottom tabs do once they have been visited
                    screenOptions={{lazy: false}}
                >
                    <Tab.Screen
                        name="First"
                        component={FirstTab}
                    />
                    <Tab.Screen
                        name="Second"
                        component={SecondTab}
                    />
                </Tab.Navigator>
            </NavigationContainer>
        </KeyboardStateContext.Provider>
    );
}

function isFollowingKeyboard(screenTestID: string) {
    const screenView = screen.getByTestId(screenTestID, {includeHiddenElements: true});
    return within(screenView).queryByTestId('keyboard-avoiding-view-on', {includeHiddenElements: true}) !== null;
}

describe('ScreenWrapperContainer in bottom tabs', () => {
    it('follows the keyboard only in the selected tab', () => {
        render(getTabs(KEYBOARD_CLOSED));

        expect(isFollowingKeyboard('FirstTab')).toBe(true);
        expect(isFollowingKeyboard('SecondTab')).toBe(false);
    });

    it('moves the keyboard avoidance to the tab that is selected next', () => {
        render(getTabs(KEYBOARD_CLOSED));

        act(() => {
            navigationRef.navigate('Second');
        });

        expect(isFollowingKeyboard('FirstTab')).toBe(false);
        expect(isFollowingKeyboard('SecondTab')).toBe(true);
    });

    it('keeps a tab that is left while the keyboard is open following the keyboard until it has closed', () => {
        const {rerender} = render(getTabs(KEYBOARD_OPEN));

        act(() => {
            navigationRef.navigate('Second');
        });

        // The tab that was left follows the keyboard down, so it is not left with the padding it had
        expect(isFollowingKeyboard('FirstTab')).toBe(true);
        expect(isFollowingKeyboard('SecondTab')).toBe(true);

        rerender(getTabs(KEYBOARD_CLOSED));

        expect(isFollowingKeyboard('FirstTab')).toBe(false);
        expect(isFollowingKeyboard('SecondTab')).toBe(true);
    });

    it('leaves screens outside the bottom tabs and screens that turn keyboard avoidance off as they were', () => {
        render(
            <>
                <ScreenWrapperContainer testID="OutsideTabs">{null}</ScreenWrapperContainer>
                <ScreenWrapperContainer
                    testID="TurnedOff"
                    shouldEnableKeyboardAvoidingView={false}
                >
                    {null}
                </ScreenWrapperContainer>
            </>,
        );

        expect(isFollowingKeyboard('OutsideTabs')).toBe(true);
        expect(isFollowingKeyboard('TurnedOff')).toBe(false);
    });
});
