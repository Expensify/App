/** Runs work once per focus, even when a tab never reports the start or end of its opening transition. */
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

function useRunAfterNavigationOnFocus(callback: () => void, fallbackMs: number = CONST.ANIMATED_TRANSITION) {
    const isFocused = useIsFocused();
    const run = useEffectEvent(callback);

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        // The tracker's start timeout alone cannot bound a transition that starts but never ends.
        let fallback: ReturnType<typeof setTimeout>;
        const handle = TransitionTracker.runAfterTransitions({
            waitForUpcomingTransition: 'navigation',
            callback: () => {
                clearTimeout(fallback);
                run();
            },
        });
        fallback = setTimeout(() => {
            handle.cancel();
            run();
        }, fallbackMs);

        return () => {
            clearTimeout(fallback);
            handle.cancel();
        };
    }, [isFocused, fallbackMs]);
}

export default useRunAfterNavigationOnFocus;
