/**
 * Runs a callback once per mount, after the active navigation transitions end. Shared by the components that show a
 * placeholder until then, so each one can decide how its content mounts.
 */
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import {useEffect, useRef} from 'react';

type UseRunAfterTransitionsOnMountOptions = {
    /** Also wait for the next transition to start, for screens that mount before their own transition begins. */
    waitForUpcomingTransition: boolean;
};

/**
 * @param callback - may return a cleanup, which runs on unmount
 */
function useRunAfterTransitionsOnMount(callback: () => void | (() => void), {waitForUpcomingTransition}: UseRunAfterTransitionsOnMountOptions) {
    // Read once at mount, because later renders must not restart the wait.
    const callbackRef = useRef(callback);
    const waitForUpcomingTransitionRef = useRef(waitForUpcomingTransition);

    useEffect(() => {
        let cleanup: void | (() => void);
        const handle = TransitionTracker.runAfterTransitions({
            waitForUpcomingTransition: waitForUpcomingTransitionRef.current,
            callback: () => {
                cleanup = callbackRef.current();
            },
        });
        return () => {
            handle.cancel();
            cleanup?.();
        };
    }, []);
}

export default useRunAfterTransitionsOnMount;
