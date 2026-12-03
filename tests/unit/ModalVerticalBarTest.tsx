import {fireEvent, render, screen} from '@testing-library/react-native';

import ModalVerticalBar from '@components/Modal/ModalVerticalBar/index.ios';
import ModalVerticalBarContext from '@components/Modal/ModalVerticalBar/ModalVerticalBarContext';

import variables from '@styles/variables';

import type {ReactNode} from 'react';
import type ReactNative from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import type {EdgeInsets} from 'react-native-safe-area-context';
import type {ScreenStackHeaderConfigProps} from 'react-native-screens';

import React, {useContext, useEffect} from 'react';
import {StyleSheet} from 'react-native';

let mockHasVerticalBar = true;
let mockInsets: EdgeInsets = {top: 0, right: 84, bottom: 34, left: 0};

jest.mock('@hooks/useHasVerticalBar', () => () => mockHasVerticalBar);
jest.mock('@hooks/useSafeAreaInsets', () => () => mockInsets);
jest.mock('@components/VerticalBarBackButton', () => {
    const {Pressable: MockPressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onPress}: {onPress: () => void}) => (
        <MockPressable
            testID="verticalBarBackButton"
            role="button"
            accessibilityLabel="Back"
            onPress={onPress}
        />
    );
});
// The native stack is only a host for the bar here, so it renders the views it is given, and what its bar holds.
jest.mock('react-native-screens', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        ScreenStack: ({children, style}: {children: ReactNode; style: StyleProp<ViewStyle>}) => (
            <MockView
                testID="modalVerticalBarStack"
                style={style}
            >
                {children}
            </MockView>
        ),
        ScreenStackItem: ({children, headerConfig}: {children: ReactNode; headerConfig: ScreenStackHeaderConfigProps}) => (
            <>
                {headerConfig.children}
                {children}
            </>
        ),
        ScreenStackHeaderLeftView: ({children}: {children: ReactNode}) => children,
    };
});

/** Stands in for a header in the modal that has a back button. */
function Header({goBack}: {goBack: () => void}) {
    const modalVerticalBar = useContext(ModalVerticalBarContext);
    useEffect(() => modalVerticalBar?.addBackButton(goBack), [modalVerticalBar, goBack]);
    return null;
}

describe('ModalVerticalBar', () => {
    beforeEach(() => {
        mockHasVerticalBar = true;
        mockInsets = {top: 0, right: 84, bottom: 34, left: 0};
    });

    it('shows a back button in a bar over the vertical bar while a header in the modal has one, and presses go to the header shown last', () => {
        // Given a modal on a foldable iPhone whose vertical bar is on the right, with a header that has a back button
        const goBackFromFirst = jest.fn();
        const goBackFromSecond = jest.fn();
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={goBackFromFirst} />
            </ModalVerticalBar>,
        );

        // When the button is pressed, and a second header mounts over the first and the button is pressed again
        fireEvent.press(screen.getByTestId('verticalBarBackButton'));
        rerender(
            <ModalVerticalBar>
                <Header goBack={goBackFromFirst} />
                <Header goBack={goBackFromSecond} />
            </ModalVerticalBar>,
        );
        fireEvent.press(screen.getByTestId('verticalBarBackButton'));

        // Then the bar covers the right edge, a little wider than the vertical bar so UIKit keeps the button at its size,
        // and each press went to the header shown at the time
        expect(StyleSheet.flatten(screen.getByTestId('modalVerticalBarStack').props.style)).toEqual(
            expect.objectContaining({right: 0, width: variables.iosVerticalBarNavigationBarMinWidth}),
        );
        expect(goBackFromFirst).toHaveBeenCalledTimes(1);
        expect(goBackFromSecond).toHaveBeenCalledTimes(1);
    });

    it('puts the bar on the left edge when the vertical bar is there', () => {
        // Given a folded iPhone in landscape, whose vertical bar is on the left
        mockInsets = {top: 0, right: 0, bottom: 21, left: 84};

        // When a header in the modal has a back button
        render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // Then the bar covers the left edge
        expect(StyleSheet.flatten(screen.getByTestId('modalVerticalBarStack').props.style)).toEqual(expect.objectContaining({left: 0}));
    });

    it('removes the bar once no header in the modal has a back button', () => {
        // Given a modal with a header that has a back button
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // When the header unmounts
        rerender(<ModalVerticalBar>{null}</ModalVerticalBar>);

        // Then the modal has no bar, so nothing covers its edge
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });

    it('keeps the button while the modal closes, so the vertical bar is not left empty, and ignores presses on it', () => {
        // Given a modal with a header that has a back button
        const goBack = jest.fn();
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={goBack} />
            </ModalVerticalBar>,
        );

        // When the modal starts closing, which drops its content and the header with it, while it still covers the screen,
        // and the button is pressed
        rerender(<ModalVerticalBar isClosing>{null}</ModalVerticalBar>);
        fireEvent.press(screen.getByTestId('verticalBarBackButton'));

        // Then the button stays until the modal is gone, and the press does not go back a second time
        expect(screen.getByTestId('modalVerticalBarStack')).toBeTruthy();
        expect(goBack).not.toHaveBeenCalled();
    });

    it('gives headers no bar without a vertical bar, so they keep their own back button', () => {
        // Given a window without a vertical bar
        mockHasVerticalBar = false;
        const onRead = jest.fn<void, [React.ContextType<typeof ModalVerticalBarContext>]>();
        function Reader() {
            onRead(useContext(ModalVerticalBarContext));
            return null;
        }

        // When a header in the modal reads what the modal gives it
        render(
            <ModalVerticalBar>
                <Reader />
            </ModalVerticalBar>,
        );

        // Then the modal gives it no bar, and draws none
        expect(onRead).toHaveBeenLastCalledWith(undefined);
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });

    it('gives headers no bar in Split View, where the modal lays its content over the vertical bar', () => {
        // Given the left half of Split View, whose window has a vertical bar but leaves it out of its safe area
        mockInsets = {top: 0, right: 0, bottom: 34, left: 0};
        const onRead = jest.fn<void, [React.ContextType<typeof ModalVerticalBarContext>]>();
        function Reader() {
            onRead(useContext(ModalVerticalBarContext));
            return null;
        }

        // When a header in the modal reads what the modal gives it
        render(
            <ModalVerticalBar>
                <Reader />
            </ModalVerticalBar>,
        );

        // Then the modal gives it no bar, so it keeps its own button rather than one floating over the content
        expect(onRead).toHaveBeenLastCalledWith(undefined);
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });
});
