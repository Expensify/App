import {fireEvent, render, screen} from '@testing-library/react-native';

import ModalVerticalBar from '@components/Modal/ModalVerticalBar/index.ios';
import ModalVerticalBarContext from '@components/Modal/ModalVerticalBar/ModalVerticalBarContext';

import variables from '@styles/variables';

import type {VerticalBarEdge} from '@expensify/nitro-utils';
import type {ReactNode} from 'react';
import type ReactNative from 'react-native';
import type {Insets, StyleProp, ViewStyle} from 'react-native';
import type {EdgeInsets} from 'react-native-safe-area-context';
import type {ScreenStackHeaderConfigProps} from 'react-native-screens';

import React, {useContext, useEffect, useId} from 'react';
import {StyleSheet} from 'react-native';

let mockVerticalBarEdge: VerticalBarEdge = 'trailing';
let mockInsets: EdgeInsets = {top: 0, right: 84, bottom: 34, left: 0};

const mockUseVerticalBarEdge = jest.fn(() => mockVerticalBarEdge);
let mockLastHeaderConfig: ScreenStackHeaderConfigProps | undefined;

jest.mock('@hooks/useVerticalBarEdge', () => () => mockUseVerticalBarEdge());
jest.mock('@hooks/useHasVerticalBar', () => () => mockVerticalBarEdge !== 'unspecified');
jest.mock('@hooks/useSafeAreaInsets', () => () => mockInsets);
jest.mock('@hooks/useVerticalBarBackButtonAppearance', () => () => ({
    accessibilityLabel: 'Back',
    arrowImageName: 'VerticalBarBackArrowDark',
    tintColor: '#244C3B',
}));
jest.mock('@libs/telemetry/frameDrops/frameDropTimeline', () => ({recordPress: jest.fn()}));
// The native stack is only a host for the bar here, so it renders the views it is given, and the buttons UIKit would
// draw in its bar.
jest.mock('react-native-screens', () => {
    const {View: MockView, Pressable: MockPressable} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        ScreenStack: ({children, style, hitSlop}: {children: ReactNode; style: StyleProp<ViewStyle>; hitSlop: Insets}) => (
            <MockView
                testID="modalVerticalBarStack"
                style={style}
                hitSlop={hitSlop}
            >
                {children}
            </MockView>
        ),
        ScreenStackItem: ({children, headerConfig}: {children: ReactNode; headerConfig: ScreenStackHeaderConfigProps}) => {
            mockLastHeaderConfig = headerConfig;
            return (
                <>
                    {headerConfig.headerLeftBarButtonItems?.map((item) =>
                        item.type === 'button' ? (
                            <MockPressable
                                key="verticalBarBackButton"
                                testID="verticalBarBackButton"
                                role="button"
                                accessibilityLabel={item.accessibilityLabel}
                                onPress={item.onPress}
                            />
                        ) : null,
                    )}
                    {children}
                </>
            );
        },
    };
});

/** Stands in for a header in the modal that has a back button. */
function Header({goBack}: {goBack: () => void}) {
    const modalVerticalBar = useContext(ModalVerticalBarContext);
    const headerID = useId();
    useEffect(() => modalVerticalBar?.addBackButton(headerID, goBack), [modalVerticalBar, headerID, goBack]);
    return null;
}

describe('ModalVerticalBar', () => {
    beforeEach(() => {
        mockVerticalBarEdge = 'trailing';
        mockInsets = {top: 0, right: 84, bottom: 34, left: 0};
        mockLastHeaderConfig = undefined;
    });

    it("lets UIKit draw the button with the arrow and glass of the back button in a screen's bar, so the two look the same", () => {
        // Given a modal on a foldable iPhone with a header that has a back button
        // When the modal shows its bar
        render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // Then the bar holds one prominent item with the arrow from the asset catalog and the glass tint the screen's
        // bar uses, rather than a view React Native draws, which would look different from the screen's button
        expect(mockLastHeaderConfig?.children).toBeUndefined();
        expect(mockLastHeaderConfig?.headerLeftBarButtonItems).toEqual([
            expect.objectContaining({
                type: 'button',
                accessibilityLabel: 'Back',
                icon: {type: 'xcasset', name: 'VerticalBarBackArrowDark'},
                variant: 'prominent',
                tintColor: '#244C3B',
            }),
        ]);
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
        // but takes touches only over the vertical bar, and each press went to the header shown at the time
        const stack = screen.getByTestId('modalVerticalBarStack');
        expect(StyleSheet.flatten(stack.props.style)).toEqual(expect.objectContaining({right: 0, width: variables.iosVerticalBarNavigationBarMinWidth}));
        expect(stack.props.hitSlop).toEqual({left: 84 - variables.iosVerticalBarNavigationBarMinWidth});
        expect(goBackFromFirst).toHaveBeenCalledTimes(1);
        expect(goBackFromSecond).toHaveBeenCalledTimes(1);
    });

    it('puts the bar on the edge UIKit names for the vertical bar, whatever the other side inset is', () => {
        // Given a folded iPhone in landscape, whose vertical bar is on the left, and a right inset as large as the left one
        mockVerticalBarEdge = 'leading';
        mockInsets = {top: 0, right: 84, bottom: 21, left: 84};

        // When a header in the modal has a back button
        render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // Then the bar covers the left edge, and takes touches only over the vertical bar
        const stack = screen.getByTestId('modalVerticalBarStack');
        expect(StyleSheet.flatten(stack.props.style)).toEqual(expect.objectContaining({left: 0}));
        expect(stack.props.hitSlop).toEqual({right: 84 - variables.iosVerticalBarNavigationBarMinWidth});
    });

    it('keeps a header under the headers that came after it when it adds its button again', () => {
        // Given a modal with a second page over the first, each with a header that has a back button
        const goBackFromFirst = jest.fn();
        const goBackFromSecond = jest.fn();
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={goBackFromFirst} />
                <Header goBack={goBackFromSecond} />
            </ModalVerticalBar>,
        );

        // When the covered first header adds its button again, as it does when what its effect depends on changes, and
        // the button is pressed
        const newGoBackFromFirst = jest.fn();
        rerender(
            <ModalVerticalBar>
                <Header goBack={newGoBackFromFirst} />
                <Header goBack={goBackFromSecond} />
            </ModalVerticalBar>,
        );
        fireEvent.press(screen.getByTestId('verticalBarBackButton'));

        // Then the press still goes back from the second page, the one shown
        expect(goBackFromSecond).toHaveBeenCalledTimes(1);
        expect(goBackFromFirst).not.toHaveBeenCalled();
        expect(newGoBackFromFirst).not.toHaveBeenCalled();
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

    it('shows no button while the modal closes when no header in it had one left', () => {
        // Given a modal whose header had a back button, then moved to a page whose header has none
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );
        rerender(<ModalVerticalBar>{null}</ModalVerticalBar>);

        // When the modal starts closing
        rerender(<ModalVerticalBar isClosing>{null}</ModalVerticalBar>);

        // Then the button the modal had earlier does not come back
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });

    it("does not read the vertical bar's edge while no header in the modal has a back button", () => {
        // Given a modal whose content has no header with a back button, as most modals, and every modal off a foldable iPhone
        mockUseVerticalBarEdge.mockClear();

        // When the modal renders
        render(<ModalVerticalBar>{null}</ModalVerticalBar>);

        // Then it neither watches the edge of the vertical bar nor draws a bar
        expect(mockUseVerticalBarEdge).not.toHaveBeenCalled();
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });

    it('draws no bar once the window has no vertical bar, before the header takes its button back', () => {
        // Given a modal with a header that has a back button
        const {rerender} = render(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // When the window loses its vertical bar, as when the phone unfolds in portrait, and the modal renders again
        mockVerticalBarEdge = 'unspecified';
        rerender(
            <ModalVerticalBar>
                <Header goBack={jest.fn()} />
            </ModalVerticalBar>,
        );

        // Then the modal draws no bar over its content
        expect(screen.queryByTestId('modalVerticalBarStack')).toBeNull();
    });

    it('gives headers no bar on a device without a vertical bar, even when a rotation gives the window side insets', () => {
        // Given an iPhone that doesn't fold, in landscape, whose notch gives the window side insets
        mockVerticalBarEdge = 'unspecified';
        mockInsets = {top: 0, right: 59, bottom: 21, left: 59};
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

        // Then the modal gives it no bar, so the header keeps its own button and isn't rendered again by the rotation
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
