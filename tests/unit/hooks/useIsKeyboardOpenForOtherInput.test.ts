import {act, renderHook} from '@testing-library/react-native';

import useIsKeyboardOpenForOtherInput from '@pages/inbox/report/useIsKeyboardOpenForOtherInput/index.android';

import type {KeyboardEventData} from 'react-native-keyboard-controller';

const COMPOSER_TAG = 1;
const INLINE_FIELD_TAG = 2;

const mockKeyboardListeners: Record<string, Array<(e: KeyboardEventData) => void>> = {};

jest.mock('react-native-keyboard-controller', () => ({
    KeyboardEvents: {
        addListener: jest.fn((event: string, handler: (e: KeyboardEventData) => void) => {
            (mockKeyboardListeners[event] ??= []).push(handler);
            return {remove: jest.fn()};
        }),
    },
}));

jest.mock('@pages/inbox/report/composerTags', () => ({
    isComposerTag: (tag: number) => tag === COMPOSER_TAG,
}));

function emitKeyboardEvent(event: 'keyboardWillShow' | 'keyboardDidHide', height: number, target: number) {
    const eventData: KeyboardEventData = {height, duration: 250, timestamp: 0, target, type: 'default', appearance: 'light'};
    act(() => {
        for (const handler of mockKeyboardListeners[event] ?? []) {
            handler(eventData);
        }
    });
}

describe('useIsKeyboardOpenForOtherInput (Android)', () => {
    beforeEach(() => {
        for (const key of Object.keys(mockKeyboardListeners)) {
            delete mockKeyboardListeners[key];
        }
    });

    it('is true while the keyboard is open for an input other than the composer, until it is fully hidden', () => {
        // Given the keyboard opening for an expense's inline field
        const {result} = renderHook(() => useIsKeyboardOpenForOtherInput());
        emitKeyboardEvent('keyboardWillShow', 300, INLINE_FIELD_TAG);
        expect(result.current).toBe(true);

        // When a partial or cancelled dismiss gesture reports a hide with the keyboard still partly on screen
        emitKeyboardEvent('keyboardDidHide', 120, INLINE_FIELD_TAG);

        // Then the list must keep letting go of its position, because the keyboard is still there
        expect(result.current).toBe(true);

        // When the keyboard is all the way down
        emitKeyboardEvent('keyboardDidHide', 0, INLINE_FIELD_TAG);

        // Then the list can hold its position again
        expect(result.current).toBe(false);
    });

    it('is false while the keyboard is open for the composer', () => {
        // Given the keyboard opening for the composer, which the list already follows on its own
        const {result} = renderHook(() => useIsKeyboardOpenForOtherInput());

        // When the keyboard opens for it
        emitKeyboardEvent('keyboardWillShow', 300, COMPOSER_TAG);

        // Then the list has nothing to let go of
        expect(result.current).toBe(false);
    });
});
