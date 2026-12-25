import {act, renderHook} from '@testing-library/react-native';

import type {UseSingleExecution} from '@hooks/useSingleExecution/types';

import TransitionTracker from '@libs/Navigation/TransitionTracker';

import type {PropsWithChildren} from 'react';

import {Activity, createElement} from 'react';

type NavigationListener = (event: {data: Record<string, unknown>}) => void;
const mockNavigationRef = {
    currentRouteKey: 'route-a' as string | undefined,
    listeners: {} as Partial<Record<string, NavigationListener[]>>,
    isReady: () => true,
    getCurrentRoute: () => (mockNavigationRef.currentRouteKey ? {key: mockNavigationRef.currentRouteKey, name: 'Screen'} : undefined),
    getRootState: () => undefined,
    addListener: (event: string, listener: NavigationListener) => {
        mockNavigationRef.listeners[event] ??= [];
        mockNavigationRef.listeners[event]?.push(listener);
        return () => {
            mockNavigationRef.listeners[event] = mockNavigationRef.listeners[event]?.filter((cb) => cb !== listener);
        };
    },
};

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: mockNavigationRef,
}));

// The hook's guard is released by the real prediction, which jest/setupAfterEnv.ts mocks for every other test.
jest.unmock('@libs/Navigation/runAfterPredictedTransition');

const {default: useSingleExecution} = jest.requireActual<{default: UseSingleExecution}>('@hooks/useSingleExecution');

describe('useSingleExecution (native)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.runOnlyPendingTimers();
        jest.useRealTimers();
    });

    it('clears isExecuting after a synchronous action when no transition is predicted', () => {
        const {result} = renderHook(() => useSingleExecution());
        const action = jest.fn();

        act(() => {
            result.current.singleExecution(action)();
        });

        expect(action).toHaveBeenCalledTimes(1);
        expect(result.current.isExecuting).toBe(true);

        act(() => {
            jest.advanceTimersByTime(0);
        });

        expect(result.current.isExecuting).toBe(false);
    });

    it('keeps isExecuting until an async action settles, then clears it', async () => {
        const {result} = renderHook(() => useSingleExecution());
        let resolveAction: () => void = () => {};
        const action = jest.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveAction = resolve;
                }),
        );

        act(() => {
            result.current.singleExecution(action)();
        });

        act(() => {
            jest.advanceTimersByTime(0);
        });

        expect(result.current.isExecuting).toBe(true);

        await act(async () => {
            resolveAction();
            await Promise.resolve();
        });

        expect(result.current.isExecuting).toBe(false);
    });

    it('ignores a second invocation while the first is still executing', () => {
        const {result} = renderHook(() => useSingleExecution());
        const action = jest.fn();

        act(() => {
            const run = result.current.singleExecution(action);
            run();
            run();
        });

        expect(action).toHaveBeenCalledTimes(1);
    });

    it('guards different actions without rendering when execution state is not tracked', () => {
        // Given that two rows share a single guard without observing its lock state
        const render = jest.fn(() => useSingleExecution({shouldTrackExecution: false}));
        const {result} = renderHook(render);
        const firstAction = jest.fn();
        const secondAction = jest.fn();

        // When a second row is pressed both immediately and before the lock releases
        act(() => {
            result.current.singleExecution(firstAction)();
            result.current.singleExecution(secondAction)();
        });
        act(() => result.current.singleExecution(secondAction)());

        // Then the second action runs only after release, without any guard-driven render
        expect(firstAction).toHaveBeenCalledTimes(1);
        expect(secondAction).not.toHaveBeenCalled();
        act(() => jest.advanceTimersByTime(0));
        act(() => result.current.singleExecution(secondAction)());
        expect(secondAction).toHaveBeenCalledTimes(1);
        act(() => jest.advanceTimersByTime(0));
        expect(render).toHaveBeenCalledTimes(1);
    });

    it('ignores stale release callbacks after Activity hides the hook and a second async action starts', async () => {
        let resolveFirstAction: () => void = () => {};
        let resolveSecondAction: () => void = () => {};
        const firstAction = jest.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveFirstAction = resolve;
                }),
        );
        const secondAction = jest.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveSecondAction = resolve;
                }),
        );
        let activityMode: 'visible' | 'hidden' = 'visible';
        const wrapper = ({children}: PropsWithChildren) => {
            const activityProps = {mode: activityMode, children};
            return createElement(Activity, activityProps);
        };
        const {result, rerender} = renderHook(() => useSingleExecution(), {wrapper});

        act(() => {
            result.current.singleExecution(firstAction)();
        });

        act(() => {
            jest.advanceTimersByTime(0);
        });

        expect(result.current.isExecuting).toBe(true);

        activityMode = 'hidden';
        rerender({});

        activityMode = 'visible';
        rerender({});

        act(() => {
            result.current.singleExecution(secondAction)();
        });

        act(() => {
            jest.advanceTimersByTime(0);
        });

        expect(firstAction).toHaveBeenCalledTimes(1);
        expect(secondAction).toHaveBeenCalledTimes(1);
        expect(result.current.isExecuting).toBe(true);

        await act(async () => {
            resolveFirstAction();
            await Promise.resolve();
        });

        expect(result.current.isExecuting).toBe(true);

        await act(async () => {
            resolveSecondAction();
            await Promise.resolve();
        });

        expect(result.current.isExecuting).toBe(false);
    });

    it('resets execution when Activity hides the hook before the unlock callback runs', () => {
        const action = jest.fn();
        let activityMode: 'visible' | 'hidden' = 'visible';
        const wrapper = ({children}: PropsWithChildren) => {
            const activityProps = {mode: activityMode, children};
            return createElement(Activity, activityProps);
        };
        const {result, rerender} = renderHook(() => useSingleExecution(), {wrapper});

        act(() => {
            result.current.singleExecution(action)();
        });

        expect(result.current.isExecuting).toBe(true);

        activityMode = 'hidden';
        rerender({});

        activityMode = 'visible';
        rerender({});
        act(() => {
            result.current.singleExecution(action)();
        });

        expect(action).toHaveBeenCalledTimes(2);

        act(() => {
            jest.runOnlyPendingTimers();
        });
    });

    it('cancels the pending transition handle on unmount', () => {
        const cancelSpy = jest.fn();
        const runAfterTransitionsSpy = jest.spyOn(TransitionTracker, 'runAfterTransitions').mockReturnValue({cancel: cancelSpy});

        const {result, unmount} = renderHook(() => useSingleExecution());

        act(() => {
            result.current.singleExecution(jest.fn())();
            jest.advanceTimersByTime(0);
        });

        unmount();

        expect(cancelSpy).toHaveBeenCalledTimes(1);
        runAfterTransitionsSpy.mockRestore();
    });
});
