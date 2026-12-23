import {render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';

import CONST from '@src/CONST';

import type {ColorValue, PressableStateCallbackType, StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

const PRESSED_STYLE: ViewStyle = {backgroundColor: '#pressed'};
const WRAPPER_STYLE: ViewStyle = {backgroundColor: '#wrapper'};

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        NewWindow: () => null,
    })),
}));

type RowProps = {
    /** Whether the row is the selected one */
    focused?: boolean;

    /** Whether the row drops its background */
    shouldRemoveBackground?: boolean;
};

function Row({focused = false, shouldRemoveBackground = false}: RowProps) {
    return (
        <LocaleContextProvider>
            {/* eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- The flat navigation bar's sidebars render rows with the legacy MenuItem, so its pressedStyle is what this tests. */}
            <MenuItem
                title="Members"
                onPress={() => {}}
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                wrapperStyle={WRAPPER_STYLE}
                pressedStyle={PRESSED_STYLE}
                focused={focused}
                shouldRemoveBackground={shouldRemoveBackground}
            />
        </LocaleContextProvider>
    );
}

/** Tells whether the pressable's style is the callback MenuItem passes, which depends on the pressed state */
function isPressableStyleCallback(style: unknown): style is (state: PressableStateCallbackType) => StyleProp<ViewStyle> {
    return typeof style === 'function';
}

/** The pressed state is resolved inside the pressable and the test renderer cannot hold a press, so the style callback MenuItem passes is called with the state instead */
function getRowBackgroundColor(pressed: boolean): ColorValue | undefined {
    const style: unknown = screen.UNSAFE_getByType(PressableWithSecondaryInteraction).props.style;
    if (!isPressableStyleCallback(style)) {
        throw new Error('MenuItem is expected to pass a style callback to its pressable');
    }
    return StyleSheet.flatten(style({pressed, hovered: false, focused: false, isScreenReaderActive: false, isDisabled: false}))?.backgroundColor;
}

describe('MenuItem pressedStyle', () => {
    it('applies the pressed style over the wrapper style while a row that is not focused is pressed', () => {
        // Given a row that is not focused, with a pressed style, as the flat navigation bar's sidebars render their rows that are not selected
        render(<Row />);

        // When the row is pressed
        const backgroundColor = getRowBackgroundColor(true);

        // Then it takes the pressed background, which comes last so neither the default pressed background nor the wrapper's covers it
        expect(backgroundColor).toBe(PRESSED_STYLE.backgroundColor);
    });

    it('does not apply the pressed style while the row is not pressed', () => {
        // Given a row that is not focused, with a pressed style
        render(<Row />);

        // When the row is not pressed
        const backgroundColor = getRowBackgroundColor(false);

        // Then it keeps the wrapper's background, as the pressed style is only for the time the row is held
        expect(backgroundColor).toBe(WRAPPER_STYLE.backgroundColor);
    });

    it('does not apply the pressed style to a focused row', () => {
        // Given a focused row, as a sidebar's selected row is
        render(<Row focused />);

        // When the row is pressed
        const backgroundColor = getRowBackgroundColor(true);

        // Then it keeps the wrapper's background, so a selected row keeps its selected background while pressed
        expect(backgroundColor).toBe(WRAPPER_STYLE.backgroundColor);
    });

    it('does not apply the pressed style to a row that removes its background', () => {
        // Given a row that removes its background
        render(<Row shouldRemoveBackground />);

        // When the row is pressed
        const backgroundColor = getRowBackgroundColor(true);

        // Then the pressed style does not bring a background back
        expect(backgroundColor).toBe(WRAPPER_STYLE.backgroundColor);
    });
});
