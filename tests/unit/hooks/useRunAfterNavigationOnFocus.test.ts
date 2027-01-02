import {act, renderHook} from '@testing-library/react-native';

import useRunAfterNavigationOnFocus from '@hooks/useRunAfterNavigationOnFocus';

import TransitionTracker from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';

import {useIsFocused} from '@react-navigation/native';

jest.mock('@react-navigation/native', () => ({useIsFocused: jest.fn()}));

describe('useRunAfterNavigationOnFocus', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(useIsFocused).mockReturnValue(true);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('cancels both pending callbacks on blur and schedules again on refocus', () => {
        // Given a screen still opening when the user leaves
        const run = jest.fn();
        const transition = TransitionTracker.startTransition('navigation');
        const {rerender} = renderHook(() => useRunAfterNavigationOnFocus(run));

        // When the animation ends and the deadline passes while the screen is hidden
        jest.mocked(useIsFocused).mockReturnValue(false);
        rerender({});
        act(() => {
            TransitionTracker.endTransition(transition);
            jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);
        });

        // Then the hidden screen cannot steal focus and returning starts a fresh wait
        expect(run).not.toHaveBeenCalled();
        jest.mocked(useIsFocused).mockReturnValue(true);
        rerender({});
        act(() => {
            jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);
        });
        expect(run).toHaveBeenCalledTimes(1);
    });

    it('uses the latest callback without extending the deadline or firing again on a late transition', () => {
        // Given a slow navigation and a shorter deadline for this screen
        const first = jest.fn();
        const latest = jest.fn();
        const deadline = CONST.ANIMATED_TRANSITION / 2;
        const transition = TransitionTracker.startTransition('navigation');
        const {rerender} = renderHook((callback: () => void) => useRunAfterNavigationOnFocus(callback, deadline), {initialProps: first});

        // When a render changes the callback just before the timer expires
        act(() => {
            jest.advanceTimersByTime(deadline - 1);
        });
        rerender(latest);
        expect(first).not.toHaveBeenCalled();
        act(() => {
            jest.advanceTimersByTime(1);
        });

        // Then the deadline still applies and finishing navigation cannot repeat the work
        expect(latest).toHaveBeenCalledTimes(1);
        act(() => TransitionTracker.endTransition(transition));
        expect(latest).toHaveBeenCalledTimes(1);
    });
});
