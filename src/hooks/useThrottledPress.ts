/** Keeps success-feedback controls from acknowledging failed or unfinished actions. */
import {useEffect, useRef} from 'react';

import useThrottledButtonState from './useThrottledButtonState';

function useThrottledPress<TArgs extends unknown[]>(onPress: (...args: TArgs) => boolean | void | Promise<boolean | void>, shouldShowSuccess = true) {
    const [isActive, temporarilyDisableInteractions] = useThrottledButtonState();
    const isPendingRef = useRef(false);
    const isMountedRef = useRef(false);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const triggerPress = async (...args: TArgs) => {
        if (!isActive || isPendingRef.current) {
            return;
        }
        // Nested pressables can receive the same press before React renders again.
        isPendingRef.current = true;
        try {
            const result = onPress(...args);
            // Synchronous controls must retain their immediate checked feedback.
            const didSucceed = result instanceof Promise ? await result : result;
            if (didSucceed !== false && shouldShowSuccess && isMountedRef.current) {
                temporarilyDisableInteractions();
            }
        } catch {
            // Failed actions must not display success feedback or delay a retry.
        }
        isPendingRef.current = false;
    };

    return [isActive, triggerPress] as const;
}

export default useThrottledPress;
