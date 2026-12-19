import {act, renderHook} from '@testing-library/react-native';

import useAutoFocusInput from '@hooks/useAutoFocusInput';

import isWindowReadyToFocus from '@libs/isWindowReadyToFocus';

import CONST from '@src/CONST';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type {ComponentRef, ReactNode} from 'react';
import type {TextInput} from 'react-native';

import {NavigationContext} from '@react-navigation/core';
import {createElement} from 'react';

import createMock from '../../utils/createMock';

jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useSidePanelState', () => () => ({}));
jest.mock('@hooks/useIsInLandscapeMode', () => () => false);
jest.mock('@libs/Accessibility', () => ({useScreenReaderStatus: () => false}));
jest.mock('@libs/NavigationFocusReturn', () => ({shouldSkipAutoFocusDueToExistingFocus: () => false}));
jest.mock('@libs/isWindowReadyToFocus', () => jest.fn(() => Promise.resolve()));
jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: () => ({splashScreenState: 'hidden'})}));

function renderInput(shouldFocusOnce?: boolean) {
    const listeners = new Map<string, Set<() => void>>();
    const navigation = createMock<NavigationProp<ParamListBase>>({
        isFocused: () => true,
        addListener: jest.fn().mockImplementation((event: string, callback: () => void) => {
            const callbacks = listeners.get(event) ?? new Set<() => void>();
            listeners.set(event, callbacks);
            callbacks.add(callback);
            return () => {
                callbacks.delete(callback);
            };
        }),
    });
    const {result} = renderHook(() => useAutoFocusInput(false, shouldFocusOnce), {
        wrapper: ({children}: {children: ReactNode}) => createElement(NavigationContext.Provider, {value: navigation}, children),
    });
    const focus = jest.fn();
    const input = createMock<ComponentRef<typeof TextInput>>({focus});
    act(() => result.current.inputCallbackRef(input));

    const emit = async (event: 'focus' | 'blur' | 'transitionEnd') => {
        await act(async () => {
            for (const listener of listeners.get(event) ?? []) {
                listener();
            }
        });
    };
    return {emit, focus};
}

describe('useAutoFocusInput', () => {
    it('refocuses on return by default', async () => {
        // Given a screen that relies on autofocus on every visit
        const {emit, focus} = renderInput();
        expect(focus).not.toHaveBeenCalled();
        await emit('transitionEnd');
        expect(focus).toHaveBeenCalledTimes(1);

        // When the user returns from another screen
        await emit('blur');
        await emit('focus');
        expect(focus).toHaveBeenCalledTimes(1);
        await emit('transitionEnd');

        // Then existing callers still get focus after the return transition
        expect(focus).toHaveBeenCalledTimes(2);
    });

    it('focuses only once per mount when requested', async () => {
        // Given a field that already received focus on entry
        const {emit, focus} = renderInput(true);
        await emit('transitionEnd');
        expect(focus).toHaveBeenCalledTimes(1);

        // When another transition ends and the user later returns from a picker
        await emit('transitionEnd');
        await emit('blur');
        await emit('focus');
        await emit('transitionEnd');

        // Then neither event should reopen the keyboard
        expect(focus).toHaveBeenCalledTimes(1);
    });

    it('skips the fallback timer after leaving during the initial transition', async () => {
        // Given a screen that should focus only on entry
        jest.useFakeTimers();
        try {
            const {emit, focus} = renderInput(true);

            // When the user leaves early and returns without a transition event
            await emit('blur');
            await emit('focus');
            await act(async () => {
                jest.advanceTimersByTime(CONST.SCREEN_TRANSITION_END_TIMEOUT);
            });

            // Then the timeout cannot open the keyboard on return
            expect(focus).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    it('ignores a pending focus request after blur', async () => {
        // Given a window that cannot accept focus yet
        const ready = Promise.withResolvers<void>();
        jest.mocked(isWindowReadyToFocus).mockReturnValueOnce(ready.promise);
        const {emit, focus} = renderInput(true);
        await emit('transitionEnd');

        // When the window becomes ready after the user has left the form
        await emit('blur');
        await act(async () => ready.resolve());

        // Then the hidden input cannot steal focus from the new screen
        expect(focus).not.toHaveBeenCalled();
    });
});
