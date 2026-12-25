import runAfterPredictedTransition from '@libs/Navigation/runAfterPredictedTransition';
import type {CancelHandle} from '@libs/Navigation/TransitionTracker';

import {useEffect, useRef, useState} from 'react';

import type Action from './types';
import type {UseSingleExecution} from './types';

/**
 * With any action passed in, it will only allow 1 such action to occur at a time.
 */
const useSingleExecution: UseSingleExecution = ({shouldTrackExecution = true} = {}) => {
    const [isExecuting, setIsExecuting] = useState(false);
    const isExecutingRef = useRef(false);
    const transitionHandleRef = useRef<CancelHandle | null>(null);
    const executionGenerationRef = useRef(0);

    useEffect(
        () => () => {
            transitionHandleRef.current?.cancel();
            transitionHandleRef.current = null;
            executionGenerationRef.current += 1;
            isExecutingRef.current = false;
            setIsExecuting(false);
        },
        [],
    );

    const singleExecution =
        <T extends unknown[]>(action: Action<T>) =>
        (...params: T) => {
            if (isExecutingRef.current) {
                return;
            }

            isExecutingRef.current = true;
            if (shouldTrackExecution) {
                setIsExecuting(true);
            }

            const executionGeneration = executionGenerationRef.current;
            const execution = action(...params);
            // Re-enables the button once the predicted (or actual) transition triggered by this press
            // ends - or immediately, if the press wasn't predicted to cause one.
            transitionHandleRef.current = runAfterPredictedTransition(() => {
                const releaseIfCurrent = () => {
                    if (executionGenerationRef.current !== executionGeneration) {
                        return;
                    }

                    isExecutingRef.current = false;
                    if (shouldTrackExecution) {
                        setIsExecuting(false);
                    }
                };

                if (!(execution instanceof Promise)) {
                    releaseIfCurrent();
                    return;
                }

                execution.finally(() => {
                    releaseIfCurrent();
                });
            });
        };

    return {isExecuting: shouldTrackExecution && isExecuting, singleExecution};
};

export default useSingleExecution;
export type {Action};
