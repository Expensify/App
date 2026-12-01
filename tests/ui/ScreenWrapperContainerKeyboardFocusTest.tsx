import {act, render, screen} from '@testing-library/react-native';

import ScreenWrapperContainer from '@components/ScreenWrapper/ScreenWrapperContainer';

import type {EmitterSubscription, View} from 'react-native';
import type {KeyboardEventData} from 'react-native-keyboard-controller';

import React from 'react';
import {KeyboardController, KeyboardEvents} from 'react-native-keyboard-controller';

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

/** The container only calls `remove`, as the library's own web stub assumes */
function isEmitterSubscription(value: unknown): value is EmitterSubscription {
    return typeof value === 'object' && value !== null && 'remove' in value;
}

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

describe('ScreenWrapperContainer keyboard avoidance and focus', () => {
    beforeEach(() => {
        mockHideListeners.clear();
        jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
        jest.mocked(KeyboardEvents.addListener).mockImplementation((name, listener) => {
            if (name === 'keyboardDidHide') {
                mockHideListeners.add(listener);
            }
            const subscription = {
                remove: () => {
                    mockHideListeners.delete(listener);
                },
            };
            if (!isEmitterSubscription(subscription)) {
                throw new Error('The mock subscription must have remove');
            }
            return subscription;
        });
    });

    it('follows the keyboard on a focused screen', () => {
        render(getScreen({isFocused: true}));

        expect(isFollowingKeyboard()).toBe(true);
    });

    it('does not follow the keyboard on a screen that is not focused', () => {
        render(getScreen({isFocused: false}));

        expect(isFollowingKeyboard()).toBe(false);
    });

    it('keeps a screen that loses focus while the keyboard is open following it until the keyboard has closed', () => {
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {rerender} = render(getScreen({isFocused: true}));

        rerender(getScreen({isFocused: false}));
        expect(isFollowingKeyboard()).toBe(true);

        // A dismissal that is started and cancelled leaves the keyboard open
        closeKeyboard(300);
        expect(isFollowingKeyboard()).toBe(true);

        jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
        closeKeyboard();
        expect(isFollowingKeyboard()).toBe(false);
        expect(mockHideListeners.size).toBe(0);
    });

    it('stops following the keyboard at once when a screen loses focus while the keyboard is closed', () => {
        const {rerender} = render(getScreen({isFocused: true}));

        rerender(getScreen({isFocused: false}));

        expect(isFollowingKeyboard()).toBe(false);
        expect(mockHideListeners.size).toBe(0);
    });

    it('stops listening for the keyboard when a screen is removed while it still follows it', () => {
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        const {rerender, unmount} = render(getScreen({isFocused: true}));
        rerender(getScreen({isFocused: false}));
        expect(mockHideListeners.size).toBe(1);

        unmount();

        expect(mockHideListeners.size).toBe(0);
    });

    it('does not follow the keyboard when the screen turns keyboard avoidance off, whatever its focus', () => {
        const {rerender} = render(getScreen({isFocused: true, shouldEnableKeyboardAvoidingView: false}));
        expect(isFollowingKeyboard()).toBe(false);

        rerender(getScreen({isFocused: false, shouldEnableKeyboardAvoidingView: false}));
        expect(isFollowingKeyboard()).toBe(false);
    });

    it('follows the keyboard as before when the caller does not say whether the screen is focused', () => {
        render(getScreen({}));

        expect(isFollowingKeyboard()).toBe(true);
    });
});
