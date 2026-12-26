import {act, renderHook} from '@testing-library/react-native';

import useAutoFocusInput from '@hooks/useAutoFocusInput';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import getPlatform from '@libs/getPlatform';
import isWindowReadyToFocus from '@libs/isWindowReadyToFocus';

import CONST from '@src/CONST';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type {ComponentRef, ReactNode} from 'react';
import type {TextInput} from 'react-native';

import {NavigationContext} from '@react-navigation/core';
import {createElement} from 'react';

import createMock from '../../utils/createMock';

jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@libs/getPlatform', () => jest.fn(() => 'web'));
jest.mock('@hooks/useSidePanelState', () => () => ({}));
jest.mock('@hooks/useIsInLandscapeMode', () => () => false);
jest.mock('@libs/Accessibility', () => ({useScreenReaderStatus: () => false}));
jest.mock('@libs/NavigationFocusReturn', () => ({shouldSkipAutoFocusDueToExistingFocus: () => false}));
jest.mock('@libs/isWindowReadyToFocus', () => jest.fn(() => Promise.resolve()));
jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: () => ({splashScreenState: 'hidden'})}));

function createNavigation() {
    const listeners = new Map<string, Set<() => void>>();
    const addListener = jest.fn().mockImplementation((event: string, callback: () => void) => {
        const callbacks = listeners.get(event) ?? new Set<() => void>();
        listeners.set(event, callbacks);
        callbacks.add(callback);
        return () => {
            callbacks.delete(callback);
        };
    });
    const emit = async (event: 'focus' | 'blur' | 'transitionStart' | 'transitionEnd') => {
        await act(async () => {
            for (const listener of listeners.get(event) ?? []) {
                listener();
            }
        });
    };
    return {addListener, emit};
}

function renderInput(shouldFocusOnce?: boolean, transitionNavigation?: ReturnType<typeof createNavigation>) {
    const {addListener, emit} = createNavigation();
    const navigation = createMock<NavigationProp<ParamListBase>>({isFocused: () => true, addListener});
    const {result} = renderHook(() => useAutoFocusInput(false, shouldFocusOnce, transitionNavigation), {
        wrapper: ({children}: {children: ReactNode}) => createElement(NavigationContext.Provider, {value: navigation}, children),
    });
    const focus = jest.fn();
    const input = createMock<ComponentRef<typeof TextInput>>({focus});
    act(() => result.current.inputCallbackRef(input));
    return {emit, focus};
}

describe('useAutoFocusInput', () => {
    afterEach(() => {
        jest.useRealTimers();
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        jest.restoreAllMocks();
    });

    it('waits for a slow Android transition before focusing once', async () => {
        // Given a slow Android screen where the keyboard cannot open during the transition
        jest.useFakeTimers();
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
        const {emit, focus} = renderInput(true);

        // When the normal fallback expires before the native transition ends
        await act(async () => jest.advanceTimersByTimeAsync(CONST.SCREEN_TRANSITION_END_TIMEOUT));
        expect(focus).not.toHaveBeenCalled();
        await emit('transitionEnd');

        // Then the input gets its first focus request after the transition
        expect(focus).toHaveBeenCalledTimes(1);
    });

    it.each([
        {platform: CONST.PLATFORM.IOS, shouldFocusOnce: true},
        {platform: CONST.PLATFORM.ANDROID, shouldFocusOnce: false},
    ])('keeps the missing-event fallback on $platform with shouldFocusOnce=$shouldFocusOnce', async ({platform, shouldFocusOnce}) => {
        // Given a screen that relies on the existing fallback
        jest.useFakeTimers();
        jest.mocked(getPlatform).mockReturnValue(platform);
        const {focus} = renderInput(shouldFocusOnce);

        // When navigation does not send a transition event
        await act(async () => jest.advanceTimersByTimeAsync(CONST.SCREEN_TRANSITION_END_TIMEOUT));

        // Then the timer still focuses the input
        expect(focus).toHaveBeenCalledTimes(1);
    });

    it('waits for a panel that starts opening after the child screen has finished', async () => {
        // Given a nested screen whose outer panel owns the visible slide
        jest.useFakeTimers();
        const panel = createNavigation();
        const {emit, focus} = renderInput(true, panel);

        // When the child finishes first and the slide takes longer than the fallback
        await emit('transitionEnd');
        await panel.emit('transitionStart');
        await act(async () => jest.advanceTimersByTimeAsync(CONST.SCREEN_TRANSITION_END_TIMEOUT));
        expect(focus).not.toHaveBeenCalled();
        await panel.emit('transitionEnd');

        // Then only the panel opening should focus the field
        expect(focus).toHaveBeenCalledTimes(1);
    });

    it('retains the fallback when the panel is already open', async () => {
        // Given a panel that will not emit a new opening transition
        jest.useFakeTimers();
        const panel = createNavigation();
        const {focus} = renderInput(true, panel);

        // When the normal fallback expires without any animation
        await act(async () => jest.advanceTimersByTimeAsync(CONST.SCREEN_TRANSITION_END_TIMEOUT));

        // Then the field can still receive focus
        expect(focus).toHaveBeenCalledTimes(1);
    });

    it('ignores a panel finishing after the user has left the screen', async () => {
        // Given a panel that is still sliding into view
        const panel = createNavigation();
        const {emit, focus} = renderInput(true, panel);
        await panel.emit('transitionStart');

        // When the user leaves before the panel finishes opening
        await emit('blur');
        await panel.emit('transitionEnd');

        // Then the hidden input cannot open the keyboard
        expect(focus).not.toHaveBeenCalled();
    });

    it('leaves a manually selected input focused while the screen opens', async () => {
        // Given the user selected another field before autofocus was ready
        const {emit, focus} = renderInput(true);
        jest.spyOn(ComposerFocusManager, 'getActiveInput').mockReturnValue({focus: jest.fn(), blur: jest.fn()});

        // When the transition finishes
        await emit('transitionEnd');

        // Then delayed autofocus must not interrupt typing
        expect(focus).not.toHaveBeenCalled();
    });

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
        const {emit, focus} = renderInput(true);

        // When the user leaves early and returns without a transition event
        await emit('blur');
        await emit('focus');
        await act(async () => {
            jest.advanceTimersByTime(CONST.SCREEN_TRANSITION_END_TIMEOUT);
        });

        // Then the timeout cannot open the keyboard on return
        expect(focus).not.toHaveBeenCalled();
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
