import Log from '@libs/Log';

/**
 * Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
 * Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see modules/app-intents/ios/LICENSE-expo-app-intents.
 */
import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';
import {useEffect, useRef} from 'react';

/** How many delivered invocation IDs are remembered to drop repeats, matching the most the native queue holds */
const MAX_SEEN_INVOCATION_IDS = 100;

type AppIntentHandler = (invocation: AppIntentInvocation) => void | Promise<void>;

/**
 * Calls `handler` for every invocation, the ones queued before JavaScript listened included, one at a time and in the
 * order they arrived. The handler is only ever called from the invocation listener, never from the effect, so it can
 * read Onyx when it runs. The handler removes each invocation from the queue once it has handled it.
 */
function useAppIntents(handler: AppIntentHandler) {
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    }, [handler]);

    useEffect(() => {
        let isMounted = true;
        const seenInvocationIDs = new Set<string>();
        let deliveryQueue = Promise.resolve();

        const subscription = AppIntents.addInvocationListener((invocation) => {
            // Delivery is at least once: a queued invocation can come both when it is queued and when the queue is sent again
            if (seenInvocationIDs.has(invocation.id)) {
                return;
            }
            seenInvocationIDs.add(invocation.id);
            if (seenInvocationIDs.size > MAX_SEEN_INVOCATION_IDS) {
                const oldestID = seenInvocationIDs.values().next().value;
                if (oldestID) {
                    seenInvocationIDs.delete(oldestID);
                }
            }

            deliveryQueue = deliveryQueue.then(async () => {
                if (!isMounted) {
                    return;
                }
                try {
                    await handlerRef.current(invocation);
                } catch (error) {
                    Log.warn('[AppIntents] The invocation handler failed', {name: invocation.name, error});
                }
            });
        });

        // Asked for only once the listener is attached, so an invocation queued in between is not missed
        AppIntents.emitPendingInvocations();

        return () => {
            isMounted = false;
            subscription.remove();
        };
    }, []);
}

export default useAppIntents;
export type {AppIntentHandler};
