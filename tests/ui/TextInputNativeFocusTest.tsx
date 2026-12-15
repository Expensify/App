/** Covers keyboard dismissal ownership in the shared native input's background listener. */
import {act, cleanup, render} from '@testing-library/react-native';

import type {BaseTextInputProps, BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import TextInput from '@components/TextInput/index.native';

import type {AppStateStatus} from 'react-native';

import React, {createRef} from 'react';
import {Keyboard} from 'react-native';

import createMock from '../utils/createMock';
import {emitAppState} from '../utils/ReactNativeMockUtils';

let mockFocusedInputID: string | undefined;

jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/Log', () => ({warn: jest.fn()}));
jest.mock('@components/TextInput/BaseTextInput', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {default: createInputMock} = jest.requireActual<{default: typeof createMock}>('../utils/createMock');
    function MockBaseTextInput({ref, testID}: BaseTextInputProps) {
        ReactMock.useImperativeHandle(ref, () => createInputMock<BaseTextInputRef>({isFocused: () => mockFocusedInputID === testID}), [testID]);
        return null;
    }
    return {__esModule: true, default: MockBaseTextInput};
});

describe('native TextInput background keyboard dismissal', () => {
    let dismissKeyboard: jest.SpyInstance;

    beforeEach(() => {
        mockFocusedInputID = undefined;
        dismissKeyboard = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
        act(() => emitAppState('active'));
    });

    afterEach(() => {
        cleanup();
        dismissKeyboard.mockRestore();
    });

    it('does not dismiss a normal field when a keyboard-disabled sibling is mounted without a caller ref', () => {
        // Given a normal field owns focus while a date-picker-like input is also mounted
        render(
            <>
                <TextInput
                    accessibilityRole="text"
                    testID="description"
                />
                <TextInput
                    accessibilityRole="text"
                    testID="date"
                    disableKeyboard
                />
            </>,
        );
        mockFocusedInputID = 'description';

        // When the app backgrounds and resumes
        act(() => {
            emitAppState('background');
            emitAppState('active');
        });

        // Then the sibling must not dismiss the active field's keyboard
        expect(dismissKeyboard).not.toHaveBeenCalled();
    });

    it.each<AppStateStatus>(['inactive', 'background'])('still dismisses for the focused keyboard-disabled input on %s', (state) => {
        // Given the keyboard-disabled input itself owns focus
        render(
            <TextInput
                accessibilityRole="text"
                testID="amount"
                disableKeyboard
            />,
        );
        mockFocusedInputID = 'amount';

        // When the app leaves the foreground
        act(() => emitAppState(state));

        // Then the custom-keyboard workaround is retained
        expect(dismissKeyboard).toHaveBeenCalledTimes(1);
    });

    it('checks current focus again after the input blurs', () => {
        // Given an input that was focused but no longer owns focus
        render(
            <TextInput
                accessibilityRole="text"
                testID="amount"
                disableKeyboard
            />,
        );
        mockFocusedInputID = 'amount';
        act(() => emitAppState('active'));
        mockFocusedInputID = undefined;

        // When the app backgrounds after focus was cleared
        act(() => emitAppState('background'));

        // Then neither app-state change dismisses the keyboard
        expect(dismissKeyboard).not.toHaveBeenCalled();
    });

    it('does not dismiss for a focused input on an unfocused screen', () => {
        // Given a retained screen whose input still reports focus
        const navigation = createMock<NonNullable<BaseTextInputProps['navigation']>>({isFocused: () => false});
        render(
            <TextInput
                accessibilityRole="text"
                testID="amount"
                disableKeyboard
                navigation={navigation}
            />,
        );
        mockFocusedInputID = 'amount';

        // When the app backgrounds
        act(() => emitAppState('background'));

        // Then the existing screen-focus guard still applies
        expect(dismissKeyboard).not.toHaveBeenCalled();
    });

    it('does not dismiss for an ordinary focused input', () => {
        // Given an input that uses the software keyboard
        render(
            <TextInput
                accessibilityRole="text"
                testID="description"
            />,
        );
        mockFocusedInputID = 'description';

        // When the app backgrounds
        act(() => emitAppState('background'));

        // Then ordinary inputs do not run the custom-keyboard workaround
        expect(dismissKeyboard).not.toHaveBeenCalled();
    });

    it.each(['object', 'callback'] as const)('preserves the %s caller ref and removes the background listener on unmount', (refType) => {
        // Given a caller that needs the native input handle
        const objectRef = createRef<BaseTextInputRef>();
        const callbackRef = jest.fn<void, [BaseTextInputRef | null]>();
        const {unmount} = render(
            <TextInput
                ref={refType === 'object' ? objectRef : callbackRef}
                accessibilityRole="text"
                testID="amount"
                disableKeyboard
            />,
        );
        const input = refType === 'object' ? objectRef.current : callbackRef.mock.calls.at(-1)?.[0];
        expect(typeof input?.isFocused).toBe('function');
        mockFocusedInputID = 'amount';
        act(() => emitAppState('background'));
        expect(dismissKeyboard).toHaveBeenCalledTimes(1);
        dismissKeyboard.mockClear();

        // When the input unmounts before another app-state event
        unmount();
        act(() => emitAppState('background'));

        // Then caller refs detach and the removed listener cannot dismiss anything
        if (refType === 'object') {
            expect(objectRef.current).toBeNull();
        } else {
            expect(callbackRef).toHaveBeenLastCalledWith(null);
        }
        expect(dismissKeyboard).not.toHaveBeenCalled();
    });
});
