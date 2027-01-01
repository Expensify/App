import {render, screen} from '@testing-library/react-native';

import ScreenWrapperTopInsetHeaderContext from '@components/ScreenWrapper/ScreenWrapperTopInsetHeaderContext';
import useTopInsetHeaderContextValue, {getTopInsetHeaderContextValue, useTopInsetHeaderRequests} from '@components/ScreenWrapper/useTopInsetHeaderContextValue';

import type StatusRingHeaderLayout from '@hooks/useStatusRingHeaderLayout/types';
import useTopInsetHeaderStyle from '@hooks/useTopInsetHeaderStyle';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

let mockStatusRingHeaderLayout: StatusRingHeaderLayout | undefined;

jest.mock('@hooks/useStatusRingHeaderLayout', () => () => mockStatusRingHeaderLayout);

type TestScreenProps = {
    children: ReactNode;

    /** Sets the test ID that shows whether this screen left the top inset to a header, when screens are nested */
    name?: string;

    /** Whether the screen pads its top inset, which a ScreenWrapper does by default */
    includePaddingTop?: boolean;
};

/**
 * Provides the context the way ScreenWrapper does, and shows whether the screen left the top inset out of its padding
 * so the tests can read it from the rendered output
 */
function TestScreen({children, name = 'screen', includePaddingTop = true}: TestScreenProps) {
    const {isHeaderInTopInset, topInsetHeaderContextValue} = useTopInsetHeaderContextValue(includePaddingTop);
    return (
        <ScreenWrapperTopInsetHeaderContext.Provider value={topInsetHeaderContextValue}>
            {isHeaderInTopInset && <View testID={`${name}HeaderInTopInset`} />}
            {children}
        </ScreenWrapperTopInsetHeaderContext.Provider>
    );
}

type TestModalProps = {
    children: ReactNode;

    /** Whether the modal pads the top inset itself, as a right docked modal does unless a ScreenWrapper inside it pads it */
    isTopInsetPadded: boolean;
};

/** Provides the context the way BaseModal does, which never passes its headers' requests to the screen behind it */
function TestModal({children, isTopInsetPadded}: TestModalProps) {
    const topInsetHeaderRequests = useTopInsetHeaderRequests();
    const {isHeaderInTopInset, topInsetHeaderContextValue} = getTopInsetHeaderContextValue(topInsetHeaderRequests, isTopInsetPadded);
    return (
        <ScreenWrapperTopInsetHeaderContext.Provider value={topInsetHeaderContextValue}>
            {isHeaderInTopInset && <View testID="modalHeaderInTopInset" />}
            {children}
        </ScreenWrapperTopInsetHeaderContext.Provider>
    );
}

function TestHeader({name, headerStyle}: {name: string; headerStyle?: StyleProp<ViewStyle>}) {
    const topInsetHeaderStyle = useTopInsetHeaderStyle(headerStyle);
    return (
        <View
            testID={name}
            style={topInsetHeaderStyle}
        />
    );
}

function isScreenHeaderInTopInset(name = 'screen') {
    return !!screen.queryByTestId(`${name}HeaderInTopInset`);
}

function getHeaderStyle(name: string): unknown {
    return screen.getByTestId(name).props.style;
}

describe('useTopInsetHeaderStyle', () => {
    it('moves the header into the top inset and adds the room for the status ring to its own padding', () => {
        // Given the iPhone Duo open in portrait
        mockStatusRingHeaderLayout = {topOffset: 14, bottomOffset: 4, left: 0, right: 128, height: 82};

        // When a header with its own side padding renders on a screen
        const {rerender} = render(
            <TestScreen>
                <TestHeader
                    name="main"
                    headerStyle={{paddingLeft: 20, paddingRight: 12}}
                />
            </TestScreen>,
        );

        // Then the screen leaves the top inset to the header, which keeps its left padding and gets the ring's room on top
        // of its right padding
        expect(isScreenHeaderInTopInset()).toBe(true);
        expect(getHeaderStyle('main')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 140});

        // When the header goes away
        rerender(<TestScreen>{null}</TestScreen>);

        // Then the screen takes the top inset back into its padding
        expect(isScreenHeaderInTopInset()).toBe(false);
    });

    it('keeps a header further down the screen below the top inset', () => {
        // Given the iPhone Duo open in portrait, and a screen with its header at the top and a second header below it,
        // like the advanced filters header with the date filter's header under it
        mockStatusRingHeaderLayout = {topOffset: 14, bottomOffset: 4, left: 0, right: 128, height: 82};

        // When both headers render
        const {rerender} = render(
            <TestScreen>
                <TestHeader name="main" />
                <TestHeader name="sub" />
            </TestScreen>,
        );

        // Then only the header at the top goes into the inset, so the second one keeps its own height
        expect(getHeaderStyle('main')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 128});
        expect(getHeaderStyle('sub')).toBeUndefined();

        // When the header at the top goes away and the second one stays
        rerender(
            <TestScreen>
                <TestHeader name="sub" />
            </TestScreen>,
        );

        // Then the remaining header is now the top of the screen and takes the inset over
        expect(getHeaderStyle('sub')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 128});
        expect(isScreenHeaderInTopInset()).toBe(true);
    });

    it('gives the top inset of a nested screen to the screen around it, which pads the inset', () => {
        // Given the iPhone Duo open in portrait, and a screen with no header of its own that renders a nested screen with
        // the header, like the wallet setup showing the identity questions
        mockStatusRingHeaderLayout = {topOffset: 14, bottomOffset: 4, left: 0, right: 128, height: 82};

        // When the nested screen's header renders
        render(
            <TestScreen name="outer">
                <TestScreen name="inner">
                    <TestHeader name="main" />
                </TestScreen>
            </TestScreen>,
        );

        // Then the outer screen, which is the one padding the top inset, leaves the inset to the header, so the header sits
        // beside the status ring and not below the outer padding
        expect(isScreenHeaderInTopInset('outer')).toBe(true);
        expect(isScreenHeaderInTopInset('inner')).toBe(true);
        expect(getHeaderStyle('main')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 128});
    });

    it('leaves the header below the top inset on devices without a status ring', () => {
        // Given a device whose status bar takes the whole top inset
        mockStatusRingHeaderLayout = undefined;

        // When a header renders on a screen
        render(
            <TestScreen>
                <TestHeader
                    name="main"
                    headerStyle={{paddingLeft: 20}}
                />
            </TestScreen>,
        );

        // Then the screen keeps its top padding and the header keeps its own style
        expect(isScreenHeaderInTopInset()).toBe(false);
        expect(getHeaderStyle('main')).toBeUndefined();
    });

    it('gives the top inset of a modal that pads it to the header of the screen inside it, not to the screen behind', () => {
        // Given the iPhone Duo open in portrait, and a modal opened from a screen that pads the top inset itself, with a
        // screen inside that adds no top padding, like the list of values a value picker opens
        mockStatusRingHeaderLayout = {topOffset: 14, bottomOffset: 4, left: 0, right: 128, height: 82};

        // When the header of the screen inside the modal renders
        render(
            <TestScreen name="behind">
                <TestModal isTopInsetPadded>
                    <TestScreen
                        name="inner"
                        includePaddingTop={false}
                    >
                        <TestHeader name="main" />
                    </TestScreen>
                </TestModal>
            </TestScreen>,
        );

        // Then the modal leaves the inset to the header, so the header sits beside the status ring like the header of the
        // screen behind, which keeps its own padding
        expect(isScreenHeaderInTopInset('modal')).toBe(true);
        expect(isScreenHeaderInTopInset('behind')).toBe(false);
        expect(getHeaderStyle('main')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 128});
    });

    it('gives the top inset to the screen inside a modal that leaves the padding to it', () => {
        // Given the iPhone Duo open in portrait, and a modal that adds no top padding, with a screen inside that pads the
        // top inset, like the text picker
        mockStatusRingHeaderLayout = {topOffset: 14, bottomOffset: 4, left: 0, right: 128, height: 82};

        // When the header of the screen inside the modal renders
        render(
            <TestModal isTopInsetPadded={false}>
                <TestScreen name="inner">
                    <TestHeader name="main" />
                </TestScreen>
            </TestModal>,
        );

        // Then the screen inside, which pads the inset, leaves it to the header
        expect(isScreenHeaderInTopInset('inner')).toBe(true);
        expect(isScreenHeaderInTopInset('modal')).toBe(false);
        expect(getHeaderStyle('main')).toEqual({paddingTop: 14, paddingBottom: 4, minHeight: 82, paddingRight: 128});
    });
});
