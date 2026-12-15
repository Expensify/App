import {fireEvent, render, screen} from '@testing-library/react-native';

import NativeTabBarCreateAndScanButtons from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/NativeTabBarCreateAndScanButtons';
import type VerticalBarActionItemsProps from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/VerticalBarActionItems/types';

import type ReactNative from 'react-native';

import React from 'react';

const mockCreateMenuTestID = 'create-menu';
const mockFloatingCreateButtonTestID = 'floating-create-button';
const mockVerticalBarCreateButtonTestID = 'vertical-bar-create-button';

let mockHasVerticalBar = false;

jest.mock('@hooks/useHasVerticalBar', () => () => mockHasVerticalBar);
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));
jest.mock('@hooks/useDragoverDismiss', () => () => {});
jest.mock('@react-navigation/native', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    return {
        useIsFocused: () => true,
        // React Navigation runs the cleanup of a focus effect when the screen blurs or the component unmounts.
        useFocusEffect: (effect: () => (() => void) | undefined) => MockReact.useEffect(() => effect(), []),
    };
});
jest.mock('@components/FloatingCameraButton', () => () => null);
// The menu and the buttons stand in for the real ones, which need Onyx. Only who opens the menu and whether it is open matters here.
jest.mock('@pages/inbox/sidebar/FABPopoverContent/CreateMenuPopover', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return ({isVisible}: {isVisible: boolean}) => (isVisible ? MockReact.createElement(View, {testID: mockCreateMenuTestID}) : null);
});
jest.mock('@pages/inbox/sidebar/FABPopoverContent/FABButtons', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {Pressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onPress}: {onPress: () => void}) => MockReact.createElement(Pressable, {testID: mockFloatingCreateButtonTestID, onPress});
});
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/VerticalBarActionItems', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {Pressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onCreateButtonPress}: VerticalBarActionItemsProps) => MockReact.createElement(Pressable, {testID: mockVerticalBarCreateButtonTestID, onPress: onCreateButtonPress});
});

describe('NativeTabBarCreateAndScanButtons', () => {
    beforeEach(() => {
        mockHasVerticalBar = false;
    });

    it('keeps the create menu open while a turn of a foldable iPhone moves the create button into the vertical bar and back', () => {
        // Given the create menu opened from the floating create button
        const {rerender} = render(<NativeTabBarCreateAndScanButtons />);
        fireEvent.press(screen.getByTestId(mockFloatingCreateButtonTestID));
        expect(screen.getByTestId(mockCreateMenuTestID)).toBeOnTheScreen();

        // When the phone turns to landscape, where the create button is an item of the vertical bar
        mockHasVerticalBar = true;
        rerender(<NativeTabBarCreateAndScanButtons />);

        // Then the menu is still open, because it belongs to neither button, and the button in the bar is the one that closes it
        expect(screen.queryByTestId(mockFloatingCreateButtonTestID)).not.toBeOnTheScreen();
        expect(screen.getByTestId(mockCreateMenuTestID)).toBeOnTheScreen();
        fireEvent.press(screen.getByTestId(mockVerticalBarCreateButtonTestID));
        expect(screen.queryByTestId(mockCreateMenuTestID)).not.toBeOnTheScreen();

        // When the menu is opened from the bar and the phone turns back to portrait
        fireEvent.press(screen.getByTestId(mockVerticalBarCreateButtonTestID));
        mockHasVerticalBar = false;
        rerender(<NativeTabBarCreateAndScanButtons />);

        // Then the menu is open over the floating buttons too
        expect(screen.getByTestId(mockFloatingCreateButtonTestID)).toBeOnTheScreen();
        expect(screen.getByTestId(mockCreateMenuTestID)).toBeOnTheScreen();
    });

    it('closes the create menu when the buttons leave the screen with the tab bar', () => {
        // Given an open create menu, whose state is kept outside of the buttons
        const {unmount} = render(<NativeTabBarCreateAndScanButtons />);
        fireEvent.press(screen.getByTestId(mockFloatingCreateButtonTestID));

        // When the tab bar hides, and later comes back
        unmount();
        render(<NativeTabBarCreateAndScanButtons />);

        // Then the menu is closed, because a menu left open would cover the screen as soon as the tab bar is back
        expect(screen.queryByTestId(mockCreateMenuTestID)).not.toBeOnTheScreen();
    });
});
