import {render} from '@testing-library/react-native';

import ScreenSafeAreaInsets from '@components/ScreenSafeAreaInsets/index.ios';

import type {EdgeInsets, SafeAreaListenerProps} from 'react-native-safe-area-context';

import React, {useContext} from 'react';
// eslint-disable-next-line no-restricted-imports -- The test reads the insets the component puts in the library's own context.
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

// A foldable iPhone folded in portrait: the window's insets, and the ones UIKit gives the screen, whose shown native bar
// moves its top inset 24pt down although the bar takes no room.
const WINDOW_INSETS: EdgeInsets = {top: 0, right: 84, bottom: 34, left: 0};
const SCREEN_INSETS_WITH_NATIVE_BAR: EdgeInsets = {top: 24, right: 84, bottom: 34, left: 0};

// The listener reports the insets of its native view, i.e. the screen's, once it lays out.
jest.mock('react-native-safe-area-context', () => {
    const {createContext, useEffect} = jest.requireActual<typeof React>('react');
    return {
        SafeAreaInsetsContext: createContext<EdgeInsets | null>(null),
        SafeAreaListener: ({onChange, children}: SafeAreaListenerProps) => {
            useEffect(() => onChange({insets: SCREEN_INSETS_WITH_NATIVE_BAR, frame: {x: 0, y: 0, width: 469, height: 669}}), [onChange]);
            return children;
        },
    };
});

function Reader({onRead}: {onRead: (insets: EdgeInsets | null) => void}) {
    onRead(useContext(SafeAreaInsetsContext));
    return null;
}

describe('ScreenSafeAreaInsets', () => {
    it('does not give the screen the top inset of the native bar that holds the vertical bar items', () => {
        // Given a foldable iPhone folded in portrait, where the shown native bar moves the top inset of the screen 24pt down although it takes no room
        const onReadInScreen = jest.fn<void, [EdgeInsets | null]>();

        // When a screen reads its insets
        render(
            <SafeAreaInsetsContext.Provider value={WINDOW_INSETS}>
                <ScreenSafeAreaInsets>
                    <Reader onRead={onReadInScreen} />
                </ScreenSafeAreaInsets>
            </SafeAreaInsetsContext.Provider>,
        );

        // Then the top is the window's, so the screen starts where a modal opened from it does
        expect(onReadInScreen).toHaveBeenLastCalledWith(WINDOW_INSETS);
    });
});
