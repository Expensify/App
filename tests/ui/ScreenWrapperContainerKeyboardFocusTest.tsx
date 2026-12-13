import {act, render, renderHook, screen} from '@testing-library/react-native';

import ScreenWrapperContainer from '@components/ScreenWrapper/ScreenWrapperContainer';

import useFollowKeyboardAfterBlur from '@hooks/useFollowKeyboardAfterBlur';

import type {View} from 'react-native';
import type * as RNKeyboardController from 'react-native-keyboard-controller';
import type {KeyboardEventData} from 'react-native-keyboard-controller';

import React from 'react';
import {KeyboardController} from 'react-native-keyboard-controller';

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

type KeyboardListener = (event: KeyboardEventData) => void;

// The keyboard's hide listeners that are subscribed, so a test can close the keyboard and see who stopped listening
const mockHideListeners = new Set<KeyboardListener>();

jest.mock('react-native-keyboard-controller', () => {
    const keyboardControllerMock = jest.requireActual<typeof RNKeyboardController>('react-native-keyboard-controller/jest');
    return {
        ...keyboardControllerMock,
        KeyboardEvents: {
            addListener: jest.fn((name: string, listener: KeyboardListener) => {
                if (name === 'keyboardDidHide') {
                    mockHideListeners.add(listener);
                }
                return {
                    remove: () => {
                        mockHideListeners.delete(listener);
                    },
                };
            }),
        },
    };
});

function closeKeyboard(height = 0) {
    act(() => {
        for (const listener of mockHideListeners) {
            listener({height, duration: 250, timestamp: 0, target: -1, type: 'default', appearance: 'light'});
        }
    });
}

function getScreen({isFocused, shouldEnableKeyboardAvoidingView}: {isFocused?: boolean; shouldEnableKeyboardAvoidingView?: boolean}) {
    return (
        <ScreenWrapperContainer
            testID="Screen"
            isFocused={isFocused}
            shouldEnableKeyboardAvoidingView={shouldEnableKeyboardAvoidingView}
        >
            {null}
        </ScreenWrapperContainer>
    );
}

function isFollowingKeyboard() {
    return screen.queryByTestId('keyboard-avoiding-view-on', {includeHiddenElements: true}) !== null;
}

beforeEach(() => {
    mockHideListeners.clear();
    jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
});

describe('ScreenWrapperContainer keyboard avoidance and focus', () => {
    it('follows the keyboard on a focused screen', () => {
        // Given a focused screen, which is the one the user sees and types in
        // When it renders
        render(getScreen({isFocused: true}));

        // Then it follows the keyboard, so the keyboard does not cover its content
        expect(isFollowingKeyboard()).toBe(true);
    });

    it('does not follow the keyboard on a screen that is not focused', () => {
        // Given a screen that is not focused, such as a hidden bottom tab or a page under another page, which the user cannot see
        // When it renders
        render(getScreen({isFocused: false}));

        // Then it does not follow the keyboard, so it is not laid out again on every frame while the keyboard moves
        expect(isFollowingKeyboard()).toBe(false);
    });

    it('keeps a screen that loses focus while the keyboard is open following it until the keyboard has closed', () => {
        // Given a focused screen with the keyboard open, so it has the keyboard's padding
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {rerender} = render(getScreen({isFocused: true}));

        // When it loses focus while the keyboard is still open
        rerender(getScreen({isFocused: false}));

        // Then it keeps following the keyboard, so it does not keep the padding it had and show it when it is focused again
        expect(isFollowingKeyboard()).toBe(true);

        // When a dismissal is started and cancelled, which leaves the keyboard open
        closeKeyboard(300);

        // Then it still follows the keyboard, because the keyboard has not closed
        expect(isFollowingKeyboard()).toBe(true);

        // When the keyboard closes fully
        jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
        closeKeyboard();

        // Then it stops following the keyboard and stops listening for it, because there is no padding left to remove
        expect(isFollowingKeyboard()).toBe(false);
        expect(mockHideListeners.size).toBe(0);
    });

    it('keeps following the keyboard and stops listening for it when a screen loses focus and regains it while the keyboard stays open', () => {
        // Given a screen that lost focus while the keyboard was open, so it follows the keyboard until the keyboard closes
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {rerender} = render(getScreen({isFocused: true}));
        rerender(getScreen({isFocused: false}));
        expect(mockHideListeners.size).toBe(1);

        // When it is focused again before the keyboard closes, such as when the user goes back to it
        rerender(getScreen({isFocused: true}));

        // Then it follows the keyboard because it is focused, and no longer waits for the keyboard to close, so no listener is left behind
        expect(isFollowingKeyboard()).toBe(true);
        expect(mockHideListeners.size).toBe(0);
    });

    it('stops following the keyboard at once when a screen loses focus while the keyboard is closed', () => {
        // Given a focused screen with the keyboard closed, so it has no keyboard padding
        const {rerender} = render(getScreen({isFocused: true}));

        // When it loses focus
        rerender(getScreen({isFocused: false}));

        // Then it stops following the keyboard at once and does not listen for it, because there is no padding to remove later
        expect(isFollowingKeyboard()).toBe(false);
        expect(mockHideListeners.size).toBe(0);
    });

    it('stops listening for the keyboard when a screen is removed while it still follows it', () => {
        // Given a screen that lost focus while the keyboard was open, so it listens for the keyboard to close
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {rerender, unmount} = render(getScreen({isFocused: true}));
        rerender(getScreen({isFocused: false}));
        expect(mockHideListeners.size).toBe(1);

        // When it is removed before the keyboard closes, such as when its page is closed
        unmount();

        // Then it stops listening, so no listener is left for a screen that no longer exists
        expect(mockHideListeners.size).toBe(0);
    });

    it('does not follow the keyboard when the screen turns keyboard avoidance off, whatever its focus', () => {
        // Given a focused screen that turns keyboard avoidance off, as some screens do to handle the keyboard themselves
        const {rerender} = render(getScreen({isFocused: true, shouldEnableKeyboardAvoidingView: false}));

        // Then it does not follow the keyboard, because the screen's own choice comes first
        expect(isFollowingKeyboard()).toBe(false);

        // When it loses focus
        rerender(getScreen({isFocused: false, shouldEnableKeyboardAvoidingView: false}));

        // Then it still does not follow the keyboard, because focus only matters on screens that allow keyboard avoidance
        expect(isFollowingKeyboard()).toBe(false);
    });

    it('follows the keyboard as before when the caller does not say whether the screen is focused', () => {
        // Given a caller that does not pass focus, such as a component used outside a navigation screen
        // When it renders
        render(getScreen({}));

        // Then it follows the keyboard as it did before this change, so such callers are not affected
        expect(isFollowingKeyboard()).toBe(true);
    });
});

describe('useFollowKeyboardAfterBlur', () => {
    it('stops following the keyboard when it closes before the screen starts listening for it', () => {
        // Given a focused screen with the keyboard open
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {result, rerender} = renderHook(({isFocused}: {isFocused: boolean}) => useFollowKeyboardAfterBlur(isFocused), {initialProps: {isFocused: true}});

        // When it loses focus with the keyboard open, and the keyboard closes before the screen starts listening for it
        jest.mocked(KeyboardController.isVisible).mockReturnValueOnce(true).mockReturnValue(false);
        rerender({isFocused: false});

        // Then it stops following the keyboard and stops listening, because the hide it would wait for has already happened
        expect(result.current).toBe(false);
        expect(mockHideListeners.size).toBe(0);
    });
});
