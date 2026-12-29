import {act, renderHook} from '@testing-library/react-native';

import CONST from '@src/CONST';

import {AccessibilityInfo, AppState} from 'react-native';

const mockScreenReaderResolvers: Array<(value: boolean) => void> = [];
const capturedScreenReaderListeners: Array<(enabled: boolean) => void> = [];
const capturedScreenReaderRemovers: jest.Mock[] = [];
const capturedAppStateListeners: Array<(status: string) => void> = [];

jest.mock('@libs/Log');
jest.mock('@libs/Accessibility/isScreenReaderEnabled', () => ({
    __esModule: true,
    default: () =>
        new Promise<boolean>((resolve) => {
            mockScreenReaderResolvers.push(resolve);
        }),
}));

// The `@react-native/jest-preset` already replaces `AccessibilityInfo.addEventListener` with a `jest.fn` at
// `react-native/Libraries/Components/AccessibilityInfo/AccessibilityInfo`, and that source-level mock takes precedence
// over any `jest.mock('react-native', ...)` factory in this file. Reprogram the existing spy instead.
const captureScreenReaderListener = jest.fn();
captureScreenReaderListener.mockImplementation((event: string, listener: (enabled: boolean) => void) => {
    if (event === 'screenReaderChanged') {
        capturedScreenReaderListeners.push(listener);
        const remove = jest.fn();
        capturedScreenReaderRemovers.push(remove);
        return {remove};
    }
    return {remove: jest.fn()};
});
jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(captureScreenReaderListener);

// The module subscribes to AppState once, when it loads, so the spy has to be in place before the require below.
const captureAppStateListener = jest.fn();
captureAppStateListener.mockImplementation((event: string, listener: (status: string) => void) => {
    if (event === 'change') {
        capturedAppStateListeners.push(listener);
    }
    return {remove: jest.fn()};
});
jest.spyOn(AppState, 'addEventListener').mockImplementation(captureAppStateListener);

type ScreenReaderState = 'enabled' | 'disabled' | 'unknown';
type Effect = (() => () => void) | undefined;

const Accessibility = require<{
    default: {
        useScreenReaderEffect: (effect: Effect) => void;
        getScreenReaderState: () => ScreenReaderState;
    };
    resetForTests: () => void;
}>('@libs/Accessibility');

async function flushPromises(): Promise<void> {
    await new Promise<void>((resolve) => {
        setImmediate(resolve);
    });
}

/** Answers the newest question to the platform, the way the phone does shortly after a cold start or a resume. */
async function answerScreenReaderFetch(enabled: boolean): Promise<void> {
    await act(async () => {
        mockScreenReaderResolvers.at(-1)?.(enabled);
        await flushPromises();
    });
}

function emitScreenReaderEvent(enabled: boolean): void {
    act(() => {
        for (const listener of capturedScreenReaderListeners) {
            listener(enabled);
        }
    });
}

function resumeApp(): void {
    act(() => {
        for (const listener of capturedAppStateListeners) {
            listener(CONST.APP_STATE.BACKGROUND);
            listener(CONST.APP_STATE.ACTIVE);
        }
    });
}

function renderEffect() {
    const cleanup = jest.fn<void, []>();
    const effect = jest.fn<() => void, []>(() => cleanup);
    const initialProps: {currentEffect: Effect} = {currentEffect: effect};
    let renderCount = 0;
    const hook = renderHook(
        ({currentEffect}: typeof initialProps) => {
            renderCount += 1;
            Accessibility.default.useScreenReaderEffect(currentEffect);
        },
        {initialProps},
    );
    return {...hook, effect, cleanup, getRenderCount: () => renderCount};
}

beforeEach(() => {
    Accessibility.resetForTests();
    mockScreenReaderResolvers.length = 0;
    capturedScreenReaderListeners.length = 0;
    capturedScreenReaderRemovers.length = 0;
});

describe('useScreenReaderEffect', () => {
    it('runs the effect on mount while the state is unknown', () => {
        // Given a platform that has not said yet whether a screen reader is on, because the app has just started
        expect(Accessibility.default.getScreenReaderState()).toBe('unknown');

        // When a consumer mounts, which gives it no change to listen to
        const {effect, cleanup, unmount} = renderEffect();

        // Then the effect runs anyway, because the user may turn out to have a screen reader on
        expect(effect).toHaveBeenCalledTimes(1);
        expect(cleanup).not.toHaveBeenCalled();
        unmount();
    });

    it('cleans up without rendering when the platform answers that the screen reader is off', async () => {
        // Given a consumer that mounted before the platform answered, so its effect is running
        const {effect, cleanup, getRenderCount, unmount} = renderEffect();
        const initialRenderCount = getRenderCount();

        // When the platform answers that no screen reader is on
        await answerScreenReaderFetch(false);

        // Then the effect is cleaned up because it isn't needed, and there is no render because nothing on screen depends on it
        expect(Accessibility.default.getScreenReaderState()).toBe('disabled');
        expect(cleanup).toHaveBeenCalledTimes(1);
        expect(effect).toHaveBeenCalledTimes(1);
        expect(getRenderCount()).toBe(initialRenderCount);
        unmount();
    });

    it('does not run the effect on mount when the screen reader is known to be off', async () => {
        // Given an app where the platform has already answered that no screen reader is on
        const first = renderEffect();
        await answerScreenReaderFetch(false);

        // When another consumer mounts later, as rows do when a screen opens
        const {effect, unmount} = renderEffect();
        await act(flushPromises);

        // Then its effect never runs, so users without a screen reader don't pay for it
        expect(effect).not.toHaveBeenCalled();
        unmount();
        first.unmount();
    });

    it('runs the effect again without rendering while a resume makes the state unknown', async () => {
        // Given a consumer in an app whose screen reader is known to be off
        const {effect, cleanup, getRenderCount, unmount} = renderEffect();
        await answerScreenReaderFetch(false);
        const initialRenderCount = getRenderCount();

        // When the user returns to the app and the platform has not answered yet
        resumeApp();

        // Then the effect runs, because the user may have turned the screen reader on while the app was in the background
        expect(Accessibility.default.getScreenReaderState()).toBe('unknown');
        expect(effect).toHaveBeenCalledTimes(2);
        expect(cleanup).toHaveBeenCalledTimes(1);

        // When the platform answers that it is still off
        await answerScreenReaderFetch(false);

        // Then the effect is cleaned up again and the whole resume cost no render, which is the point of this hook
        expect(cleanup).toHaveBeenCalledTimes(2);
        expect(getRenderCount()).toBe(initialRenderCount);
        unmount();
    });

    it('keeps the effect running across a resume while the screen reader stays on', async () => {
        // Given a consumer whose user has a screen reader on
        const {effect, cleanup, unmount} = renderEffect();
        await answerScreenReaderFetch(true);

        // When the user leaves the app and returns with the screen reader still on
        resumeApp();
        await answerScreenReaderFetch(true);

        // Then the effect is never interrupted, because at no point was the screen reader known to be off
        expect(effect).toHaveBeenCalledTimes(1);
        expect(cleanup).not.toHaveBeenCalled();
        unmount();
    });

    it('follows the user turning the screen reader on and off', async () => {
        // Given a consumer in an app whose screen reader is known to be off
        const {effect, cleanup, unmount} = renderEffect();
        await answerScreenReaderFetch(false);

        // When the user turns the screen reader on without leaving the app
        emitScreenReaderEvent(true);

        // Then the effect runs, because it is needed from now on
        expect(effect).toHaveBeenCalledTimes(2);
        expect(cleanup).toHaveBeenCalledTimes(1);

        // When the user turns it off again
        emitScreenReaderEvent(false);

        // Then the effect is cleaned up, because it is no longer needed
        expect(effect).toHaveBeenCalledTimes(2);
        expect(cleanup).toHaveBeenCalledTimes(2);
        unmount();
    });

    it('ignores a late answer to the first question after the user has turned the screen reader on', async () => {
        // Given a consumer that mounted before the platform answered, and a user who then turned the screen reader on
        const {effect, cleanup, unmount} = renderEffect();
        emitScreenReaderEvent(true);

        // When the first question is answered late, with the value from before the change
        await answerScreenReaderFetch(false);

        // Then the effect keeps running, because the change event is newer than that answer
        expect(Accessibility.default.getScreenReaderState()).toBe('enabled');
        expect(effect).toHaveBeenCalledTimes(1);
        expect(cleanup).not.toHaveBeenCalled();
        unmount();
    });

    it('cleans up on unmount and stops following the state', async () => {
        // Given a consumer whose effect is running because the state is unknown
        const {effect, cleanup, unmount} = renderEffect();

        // When it unmounts, and the screen reader is turned off and on afterwards
        unmount();
        expect(cleanup).toHaveBeenCalledTimes(1);
        emitScreenReaderEvent(false);
        emitScreenReaderEvent(true);
        await act(flushPromises);

        // Then nothing more happens, because an unmounted consumer must not run its effect or clean up twice
        expect(effect).toHaveBeenCalledTimes(1);
        expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it('replaces the running effect when a new one is passed, and stops when there is none', () => {
        // Given a consumer whose effect is running because the state is unknown
        const {effect, cleanup, rerender, unmount} = renderEffect();
        const nextCleanup = jest.fn<void, []>();
        const nextEffect = jest.fn<() => void, []>(() => nextCleanup);

        // When it passes a different effect
        rerender({currentEffect: nextEffect});

        // Then the new effect takes over, because the old one was made for values that no longer apply
        expect(effect).toHaveBeenCalledTimes(1);
        expect(cleanup).toHaveBeenCalledTimes(1);
        expect(nextEffect).toHaveBeenCalledTimes(1);

        // When it has nothing to run any more
        rerender({currentEffect: undefined});

        // Then the last effect is cleaned up, because nothing should be left running
        expect(nextCleanup).toHaveBeenCalledTimes(1);
        unmount();
    });

    it('shares one native listener between all consumers and keeps it attached after they unmount', () => {
        // Given several consumers, because a screen can hold hundreds of pressables
        const consumers = [renderEffect(), renderEffect(), renderEffect()];

        // When all of them unmount
        for (const consumer of consumers) {
            consumer.unmount();
        }

        // Then only one native listener was added, and it stays so a change that happens while nothing is mounted isn't missed
        expect(capturedScreenReaderListeners).toHaveLength(1);
        expect(capturedScreenReaderRemovers.at(0)).not.toHaveBeenCalled();
    });
});
