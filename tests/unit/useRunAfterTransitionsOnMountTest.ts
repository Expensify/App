import {renderHook} from '@testing-library/react-native';

import useRunAfterTransitionsOnMount from '@hooks/useRunAfterTransitionsOnMount';

import TransitionTracker from '@libs/Navigation/TransitionTracker';

describe('useRunAfterTransitionsOnMount', () => {
    it('does not run the callback when it unmounts before the transition ends', () => {
        // Given a callback waiting for a running transition
        const transition = TransitionTracker.startTransition('navigation');
        const callback = jest.fn();
        const {unmount} = renderHook(() => useRunAfterTransitionsOnMount(callback, {waitForUpcomingTransition: false}));

        // When the screen closes and only then the transition ends
        unmount();
        TransitionTracker.endTransition(transition);

        // Then the callback never runs, because its work is for a screen that is gone
        expect(callback).not.toHaveBeenCalled();
    });

    it('runs the cleanup the callback returned when it unmounts', () => {
        // Given a callback that already ran and returned a cleanup
        const cleanup = jest.fn();
        const {unmount} = renderHook(() => useRunAfterTransitionsOnMount(() => cleanup, {waitForUpcomingTransition: false}));

        // When it unmounts
        unmount();

        // Then the cleanup runs, so work the callback scheduled doesn't outlive the screen
        expect(cleanup).toHaveBeenCalledTimes(1);
    });
});
