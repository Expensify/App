import TransitionTracker from '@libs/Navigation/TransitionTracker';

import type {ReactNode} from 'react';

import {startTransition, useEffect, useEffectEvent, useRef, useState} from 'react';

type NavigationDeferredMountProps = {
    /** Shown until `children` hydrate. Render something cheap with stable sizing to avoid layout jumps. */
    placeholder?: ReactNode;

    /** The tree to defer. Mounted after any active navigation transition ends, as a non-urgent transition unless `canBeInterrupted` is false. */
    children: ReactNode;

    /**
     * If true, additionally waits for the next navigation transition to start (and then complete) before mounting.
     * This is the natural mode for screens reached via real navigation (push/replace) — the placeholder stays
     * up through the full animation. Default: true.
     *
     * Pass `false` when the consumer can be remounted by a parent without a navigation transition firing
     * (e.g. a parent that uses `key={someParam}` and changes the key via `setParams`). In that case, the
     * upcoming transition never starts and the safety timeout would make the placeholder visible (and
     * unresponsive) for up to `MAX_TRANSITION_START_WAIT_MS`.
     */
    waitForUpcomingTransition?: boolean;

    /**
     * Whether React can interrupt the mount for more urgent updates. Default: true.
     *
     * Pass `false` when the children are the main content of the screen. Updates that keep arriving, like a burst of
     * Onyx writes, restart such a mount every time and can hold the placeholder on screen for seconds.
     * The mount then runs in one go, one frame later, so the placeholder still paints first.
     */
    canBeInterrupted?: boolean;

    /** Called once `children` have mounted, for callers that need a ref inside them. */
    onMount?: () => void;
};

/**
 * Gates a heavy subtree behind navigation transition completion via `TransitionTracker`, so the tree
 * hydrates only after any in-flight nav animation has finished. The swap is wrapped in `startTransition`
 * so React treats the hydrate as non-urgent and can yield to user input, unless `canBeInterrupted` is false.
 *
 * Use it for: heavy subtrees that mount as part of a navigation transition (report headers, page-level
 * actions, dropdowns rendered on a freshly navigated screen) where the hydrate risks competing with the
 * nav animation frame budget.
 */
function NavigationDeferredMount({placeholder = null, children, waitForUpcomingTransition = true, canBeInterrupted = true, onMount}: NavigationDeferredMountProps): ReactNode {
    const [isReady, setIsReady] = useState(false);
    // One-shot mount-time config — flipping the props after mount shouldn't retrigger the wait.
    const waitForUpcomingTransitionRef = useRef(waitForUpcomingTransition);
    const canBeInterruptedRef = useRef(canBeInterrupted);

    useEffect(() => {
        let frameID: number | undefined;
        const handle = TransitionTracker.runAfterTransitions({
            waitForUpcomingTransition: waitForUpcomingTransitionRef.current,
            callback: () => {
                if (canBeInterruptedRef.current) {
                    startTransition(() => setIsReady(true));
                    return;
                }
                frameID = requestAnimationFrame(() => setIsReady(true));
            },
        });
        return () => {
            handle.cancel();
            if (frameID !== undefined) {
                cancelAnimationFrame(frameID);
            }
        };
    }, []);

    const notifyMounted = useEffectEvent(() => onMount?.());
    useEffect(() => {
        if (!isReady) {
            return;
        }
        notifyMounted();
    }, [isReady]);

    return isReady ? children : placeholder;
}

export default NavigationDeferredMount;
