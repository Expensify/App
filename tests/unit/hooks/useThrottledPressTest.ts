import {act, renderHook} from '@testing-library/react-native';

import * as ThrottledButtonState from '@hooks/useThrottledButtonState';
import useThrottledPress from '@hooks/useThrottledPress';

describe('useThrottledPress', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it('shows synchronous success immediately and blocks presses throughout the feedback delay', () => {
        // Given a synchronous action that keeps the existing void-success contract
        const onPress = jest.fn();
        const {result} = renderHook(() => useThrottledPress(onPress));

        // When the action completes without waiting for a microtask
        act(() => {
            result.current[1]();
        });

        // Then feedback is already active and further presses are ignored
        expect(result.current[0]).toBe(false);
        act(() => {
            result.current[1]();
        });
        expect(onPress).toHaveBeenCalledTimes(1);

        // When the success-feedback delay expires
        act(() => jest.advanceTimersByTime(1800));
        act(() => {
            result.current[1]();
        });

        // Then another action is allowed
        expect(onPress).toHaveBeenCalledTimes(2);
    });

    it.each(['false', 'throw'])('allows an immediate synchronous retry after %s', (failure) => {
        // Given a synchronous failure followed by success
        const onPress = jest.fn().mockImplementationOnce(() => {
            if (failure === 'throw') {
                throw new Error('Copy failed');
            }
            return false;
        });
        const {result} = renderHook(() => useThrottledPress(onPress));

        // When the failed action is retried without waiting
        act(() => {
            result.current[1]();
        });
        expect(result.current[0]).toBe(true);
        act(() => {
            result.current[1]();
        });

        // Then only the successful retry activates feedback
        expect(onPress).toHaveBeenCalledTimes(2);
        expect(result.current[0]).toBe(false);
    });

    it.each(['false', 'rejection'])('deduplicates pending presses and allows retry after asynchronous %s', async (failure) => {
        // Given an unfinished action followed by a successful retry
        const {promise, resolve, reject} = Promise.withResolvers<boolean>();
        const onPress = jest.fn().mockReturnValueOnce(promise).mockResolvedValueOnce(true);
        const {result} = renderHook(() => useThrottledPress(onPress));

        // When duplicate presses arrive before the action settles
        act(() => {
            result.current[1]();
            result.current[1]();
        });

        // Then the callback runs only once and success is not acknowledged
        expect(onPress).toHaveBeenCalledTimes(1);
        expect(result.current[0]).toBe(true);

        // When the action fails and is immediately retried
        await act(async () => {
            if (failure === 'rejection') {
                reject(new Error('Copy failed'));
            } else {
                resolve(false);
            }
        });
        expect(result.current[0]).toBe(true);
        await act(async () => result.current[1]());

        // Then the successful retry starts the feedback delay
        expect(onPress).toHaveBeenCalledTimes(2);
        expect(result.current[0]).toBe(false);
    });

    it('does not throttle successful actions when feedback is disabled', () => {
        // Given a menu action without success text or an icon
        const onPress = jest.fn(() => true);
        const {result} = renderHook(() => useThrottledPress(onPress, false));

        // When two completed actions are invoked consecutively
        act(() => {
            result.current[1]();
            result.current[1]();
        });

        // Then no success-feedback delay blocks the second action
        expect(onPress).toHaveBeenCalledTimes(2);
        expect(result.current[0]).toBe(true);
    });

    it('ignores successful completion after unmount', async () => {
        // Given an unfinished action and an observable success-feedback callback
        const {promise, resolve} = Promise.withResolvers<boolean>();
        const markComplete = jest.fn();
        jest.spyOn(ThrottledButtonState, 'default').mockReturnValue([true, markComplete]);
        const {result, unmount} = renderHook(() => useThrottledPress(() => promise));
        act(() => {
            result.current[1]();
        });

        // When the control unmounts before the action succeeds
        unmount();
        await act(async () => resolve(true));

        // Then the stale result must not trigger success feedback
        expect(markComplete).not.toHaveBeenCalled();
    });
});
