import {render} from '@testing-library/react-native';

import ScreenSafeAreaInsets, {NavigationStackSideSafeAreaInsets, WindowSafeAreaInsets} from '@components/ScreenSafeAreaInsets/index.ios';

import type {EdgeInsets, SafeAreaListenerProps} from 'react-native-safe-area-context';

import React, {useContext} from 'react';
// eslint-disable-next-line no-restricted-imports -- The test reads the insets the components put in the library's own context.
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

// The app in the left half of Split View on a foldable iPhone: the window has no left inset, while UIKit gives the screen
// the width of the vertical bar.
const WINDOW_INSETS: EdgeInsets = {top: 0, right: 0, bottom: 34, left: 0};
const STACK_SCREEN_INSETS: EdgeInsets = {top: 0, right: 0, bottom: 34, left: 84};
let mockScreenInsets = STACK_SCREEN_INSETS;

// The listener reports the insets of its native view, i.e. the screen's, once it lays out.
jest.mock('react-native-safe-area-context', () => {
    const {createContext, useEffect} = jest.requireActual<typeof React>('react');
    return {
        SafeAreaInsetsContext: createContext<EdgeInsets | null>(null),
        SafeAreaListener: ({onChange, children}: SafeAreaListenerProps) => {
            useEffect(() => onChange({insets: mockScreenInsets, frame: {x: 0, y: 0, width: 469, height: 669}}), [onChange]);
            return children;
        },
    };
});

function Reader({onRead}: {onRead: (insets: EdgeInsets | null) => void}) {
    onRead(useContext(SafeAreaInsetsContext));
    return null;
}

describe('ScreenSafeAreaInsets', () => {
    beforeEach(() => {
        mockScreenInsets = STACK_SCREEN_INSETS;
    });

    it('gives a full-height modal opened from a sheet the side insets of the screen, not the ones the sheet set', () => {
        // Given a screen in Split View with a sheet opened from it, which covers the vertical bar, like the date picker
        const onReadInSheet = jest.fn<void, [EdgeInsets | null]>();
        const onReadInNestedModal = jest.fn<void, [EdgeInsets | null]>();

        // When a full-height modal opens from the sheet, like the date picker's month list
        render(
            <SafeAreaInsetsContext.Provider value={WINDOW_INSETS}>
                <ScreenSafeAreaInsets>
                    <WindowSafeAreaInsets>
                        <Reader onRead={onReadInSheet} />
                        <WindowSafeAreaInsets shouldKeepScreenSideInsets>
                            <Reader onRead={onReadInNestedModal} />
                        </WindowSafeAreaInsets>
                    </WindowSafeAreaInsets>
                </ScreenSafeAreaInsets>
            </SafeAreaInsetsContext.Provider>,
        );

        // Then the sheet keeps the window's insets, while the nested modal leaves room for its bar like the screen does
        expect(onReadInSheet).toHaveBeenLastCalledWith(WINDOW_INSETS);
        expect(onReadInNestedModal).toHaveBeenLastCalledWith({...WINDOW_INSETS, left: 84});
    });

    it('gives a screen presented as a modal over the whole window the side insets of the screens in the navigation stack', () => {
        // Given a screen in the navigation stack in Split View, which UIKit gives the width of the vertical bar
        render(
            <SafeAreaInsetsContext.Provider value={WINDOW_INSETS}>
                <ScreenSafeAreaInsets>{null}</ScreenSafeAreaInsets>
            </SafeAreaInsetsContext.Provider>,
        );
        const onReadInModalScreen = jest.fn<void, [EdgeInsets | null]>();

        // When a screen is presented over it as a native modal, like onboarding, which UIKit gives only the window's insets
        mockScreenInsets = WINDOW_INSETS;
        render(
            <SafeAreaInsetsContext.Provider value={WINDOW_INSETS}>
                <ScreenSafeAreaInsets isInNavigationStack={false}>
                    <NavigationStackSideSafeAreaInsets>
                        <Reader onRead={onReadInModalScreen} />
                    </NavigationStackSideSafeAreaInsets>
                </ScreenSafeAreaInsets>
            </SafeAreaInsetsContext.Provider>,
        );

        // Then the modal screen leaves room for its bar like the stack's screens do, and its own insets don't replace theirs
        expect(onReadInModalScreen).toHaveBeenLastCalledWith({...WINDOW_INSETS, left: 84});
    });
});
