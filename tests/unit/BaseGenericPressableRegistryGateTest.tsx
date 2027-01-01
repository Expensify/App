import {act, fireEvent, render, screen} from '@testing-library/react-native';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import {NavigationRouteContext} from '@react-navigation/native';
import React from 'react';
import {AccessibilityInfo, AppState} from 'react-native';

const mockRegisterPressable = jest.fn<void, [string, string, {current: unknown}]>();
const mockUnregisterPressable = jest.fn<void, [string, string]>();
const mockNotifyPressedTrigger = jest.fn<void, [ref: {current: unknown} | null, identifier?: string]>();
/** The pressable calls this hook once in every render, so its calls count the renders. */
const mockUseThemeStyles = jest.fn(() => new Proxy({}, {get: () => ({})}));

const mockScreenReaderResolvers: Array<(value: boolean) => void> = [];
const capturedScreenReaderListeners: Array<(enabled: boolean) => void> = [];
const capturedAppStateListeners: Array<(status: string) => void> = [];

jest.mock('@libs/NavigationFocusReturn', () => ({
    __esModule: true,
    registerPressable: (routeKey: string, identifier: string, ref: {current: unknown}) => {
        mockRegisterPressable(routeKey, identifier, ref);
        return () => mockUnregisterPressable(routeKey, identifier);
    },
    notifyPressedTrigger: (ref: {current: unknown} | null, identifier?: string) => {
        mockNotifyPressedTrigger(ref, identifier);
    },
}));

// Only the question to the platform is mocked. The real Accessibility module decides when the state changes and who hears about it, which is what these tests are about.
jest.mock('@libs/Log');
jest.mock('@libs/Accessibility/isScreenReaderEnabled', () => ({
    __esModule: true,
    default: () =>
        new Promise<boolean>((resolve) => {
            mockScreenReaderResolvers.push(resolve);
        }),
}));
const captureScreenReaderListener = jest.fn();
captureScreenReaderListener.mockImplementation((event: string, listener: (enabled: boolean) => void) => {
    if (event === 'screenReaderChanged') {
        capturedScreenReaderListeners.push(listener);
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

jest.mock('@hooks/useThemeStyles', () => () => mockUseThemeStyles());
jest.mock('@hooks/useStyleUtils', () => () => new Proxy({}, {get: () => () => ({})}));
jest.mock('@hooks/useKeyboardShortcut', () => ({__esModule: true, default: () => {}}));
jest.mock('@libs/HapticFeedback', () => ({__esModule: true, default: {press: jest.fn(), longPress: jest.fn()}}));
jest.mock('@hooks/useSingleExecution', () => ({
    __esModule: true,
    default: () => ({isExecuting: false, singleExecution: (fn: (...args: unknown[]) => unknown) => fn}),
}));

const {resetForTests} = require<{resetForTests: () => void}>('@libs/Accessibility');
const GenericPressable = require<{
    default: React.ComponentType<{
        id?: string;
        nativeID?: string;
        testID?: string;
        onPress?: () => void;
        enableInScreenReaderStates?: ValueOf<typeof CONST.SCREEN_READER_STATES>;
        children?: React.ReactNode;
    }>;
}>('../../src/components/Pressable/GenericPressable/implementation/BaseGenericPressable').default;

const ROUTE_KEY = 'route-A';

function insideRoute(node: React.ReactElement, routeKey = ROUTE_KEY) {
    return <NavigationRouteContext.Provider value={{key: routeKey, name: 'A', params: undefined}}>{node}</NavigationRouteContext.Provider>;
}

function renderInsideRoute(node: React.ReactElement) {
    return render(insideRoute(node));
}

/** Answers the newest question to the platform, the way the phone does shortly after a cold start or a resume. */
async function answerScreenReaderFetch(enabled: boolean): Promise<void> {
    await act(async () => {
        mockScreenReaderResolvers.at(-1)?.(enabled);
        await new Promise<void>((resolve) => {
            setImmediate(resolve);
        });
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

function emitScreenReaderEvent(enabled: boolean): void {
    act(() => {
        for (const listener of capturedScreenReaderListeners) {
            listener(enabled);
        }
    });
}

beforeEach(() => {
    // Leaves the state 'unknown', because the platform has not been asked again yet.
    resetForTests();
    mockScreenReaderResolvers.length = 0;
    capturedScreenReaderListeners.length = 0;
    mockRegisterPressable.mockClear();
    mockUnregisterPressable.mockClear();
    mockNotifyPressedTrigger.mockClear();
    mockUseThemeStyles.mockClear();
});

describe('BaseGenericPressable — focus-return registry gate', () => {
    it("registers when it mounts while the state is 'unknown'", () => {
        // Given a platform that has not said yet whether a screen reader is on
        // When a pressable mounts, which gives it no state change to listen to
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );

        // Then it registers, because the press is captured in this state too and focus needs a target to return to
        expect(mockRegisterPressable).toHaveBeenCalledTimes(1);
        const callArgs = mockRegisterPressable.mock.calls.at(0);
        expect(callArgs?.[0]).toBe(ROUTE_KEY);
        expect(callArgs?.[1]).toBe('row-1');
        expect(callArgs?.[2]).toHaveProperty('current');
    });

    it('does not register when it mounts while the screen reader is known to be off', async () => {
        // Given an app where the platform has already answered that no screen reader is on
        resumeApp();
        await answerScreenReaderFetch(false);

        // When a pressable mounts
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );

        // Then it stays out of the registry, so users without a screen reader don't pay for it
        expect(mockRegisterPressable).not.toHaveBeenCalled();
    });

    it('registers when it mounts while the screen reader is known to be on', async () => {
        // Given an app where the platform has already answered that a screen reader is on
        resumeApp();
        await answerScreenReaderFetch(true);

        // When a pressable mounts
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );

        // Then it registers, because focus has to return to it after a screen closes
        expect(mockRegisterPressable).toHaveBeenCalledTimes(1);
    });

    it('does not render on a resume when the screen reader stays off, but registers while the state is unknown', async () => {
        // Given a mounted pressable in an app whose screen reader is known to be off
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );
        await answerScreenReaderFetch(false);
        expect(mockUnregisterPressable).toHaveBeenCalledTimes(1);
        mockRegisterPressable.mockClear();
        mockUnregisterPressable.mockClear();
        mockUseThemeStyles.mockClear();

        // When the user returns to the app and the platform has not answered yet
        resumeApp();

        // Then it registers, because the screen reader may have been turned on in the meantime
        expect(mockRegisterPressable).toHaveBeenCalledTimes(1);

        // When the platform answers that the screen reader is still off
        await answerScreenReaderFetch(false);

        // Then it unregisters with no render at all, because hundreds of pressables rendering here is what froze touches after a resume
        expect(mockUnregisterPressable).toHaveBeenCalledTimes(1);
        expect(mockUseThemeStyles).not.toHaveBeenCalled();
    });

    it('unregisters on unmount', () => {
        // Given a pressable that registered while the state was unknown
        const {unmount} = renderInsideRoute(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );

        // When it unmounts
        unmount();

        // Then it leaves the registry, because focus can't return to a view that is gone
        expect(mockUnregisterPressable).toHaveBeenCalledTimes(1);
        expect(mockUnregisterPressable).toHaveBeenCalledWith(ROUTE_KEY, 'row-1');
    });

    it('registers again under the new key when the route or the identifier changes', () => {
        // Given a registered pressable
        const row1 = (
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />
        );
        const row2 = (
            <GenericPressable
                id="row-2"
                onPress={() => {}}
            />
        );
        const {rerender} = render(insideRoute(row1));

        // When a list reuses it for another row
        rerender(insideRoute(row2));

        // Then it moves to the new identifier, because focus looks it up by that one from now on
        expect(mockUnregisterPressable).toHaveBeenLastCalledWith(ROUTE_KEY, 'row-1');
        expect(mockRegisterPressable).toHaveBeenLastCalledWith(ROUTE_KEY, 'row-2', expect.anything());

        // When its route key changes
        rerender(insideRoute(row2, 'route-B'));

        // Then it moves to the new route for the same reason
        expect(mockUnregisterPressable).toHaveBeenLastCalledWith(ROUTE_KEY, 'row-2');
        expect(mockRegisterPressable).toHaveBeenLastCalledWith('route-B', 'row-2', expect.anything());
        expect(mockRegisterPressable).toHaveBeenCalledTimes(3);
        expect(mockUnregisterPressable).toHaveBeenCalledTimes(2);
    });

    it('stays enabled across a resume when it is only for screen readers and one is on', async () => {
        // Given a pressable that only works with a screen reader, and a user who has one on
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                testID="pressable-host"
                enableInScreenReaderStates={CONST.SCREEN_READER_STATES.ACTIVE}
                onPress={() => {}}
            />,
        );
        expect(screen.getByTestId('pressable-host')).toBeDisabled();
        await answerScreenReaderFetch(true);
        expect(screen.getByTestId('pressable-host')).toBeEnabled();

        // When the user returns to the app and the platform has not answered yet
        resumeApp();

        // Then it stays enabled, because the last known answer is the best guess until the new one arrives
        expect(screen.getByTestId('pressable-host')).toBeEnabled();

        // When the user turns the screen reader off
        emitScreenReaderEvent(false);

        // Then it renders as disabled, because a real change must still reach the screen
        expect(screen.getByTestId('pressable-host')).toBeDisabled();
    });

    it('does not register when no focusIdentifier is available (no id / nativeID / testID — the registry rescue has no key to use)', () => {
        renderInsideRoute(<GenericPressable onPress={() => {}} />);
        expect(mockRegisterPressable).not.toHaveBeenCalled();
    });

    it('does not register when routeKey is null (consumer outside a navigator)', () => {
        render(
            <GenericPressable
                id="row-1"
                onPress={() => {}}
            />,
        );
        expect(mockRegisterPressable).not.toHaveBeenCalled();
    });

    it('prefers `id` when `id`/`nativeID`/`testID` are all set', () => {
        renderInsideRoute(
            <GenericPressable
                id="prefer-id"
                nativeID="prefer-native"
                testID="prefer-test"
                onPress={() => {}}
            />,
        );
        expect(mockRegisterPressable.mock.calls.at(0)?.[1]).toBe('prefer-id');
    });

    it('uses `nativeID` when `id` is absent', () => {
        renderInsideRoute(
            <GenericPressable
                nativeID="native-id-only"
                testID="test-id-fallback"
                onPress={() => {}}
            />,
        );
        expect(mockRegisterPressable.mock.calls.at(0)?.[1]).toBe('native-id-only');
    });

    it('uses `testID` when `id` and `nativeID` are absent', () => {
        renderInsideRoute(
            <GenericPressable
                testID="test-id-only"
                onPress={() => {}}
            />,
        );
        expect(mockRegisterPressable.mock.calls.at(0)?.[1]).toBe('test-id-only');
    });

    it('calls notifyPressedTrigger(internalRef, identifier) on press so the focus-return capture has a fresh trigger', () => {
        const onPress = jest.fn();
        renderInsideRoute(
            <GenericPressable
                id="row-1"
                testID="pressable-host"
                onPress={onPress}
            />,
        );

        fireEvent.press(screen.getByTestId('pressable-host'));

        expect(onPress).toHaveBeenCalledTimes(1);
        expect(mockNotifyPressedTrigger).toHaveBeenCalledTimes(1);
        const notifyArgs = mockNotifyPressedTrigger.mock.calls.at(0);
        expect(notifyArgs?.[0]).toHaveProperty('current');
        expect(notifyArgs?.[1]).toBe('row-1');
    });
});
