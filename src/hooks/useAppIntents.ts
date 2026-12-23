/**
 * Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
 * Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see modules/app-intents/ios/LICENSE-expo-app-intents.
 */
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';
import {useEffect, useEffectEvent} from 'react';

/** Matches the most the native queue holds */
const MAX_SEEN_INVOCATION_IDS = 100;

type AppIntentHandler = (invocation: AppIntentInvocation) => void | Promise<void>;

/**
 * Calls `handler` for every App Intent, queued ones included, one at a time. The handler removes it from the native queue.
 */
function useAppIntents(handler: AppIntentHandler) {
    const runHandler = useEffectEvent(handler);

    useEffect(() => {
        let isMounted = true;
        const seenInvocationIDs = new Set<string>();
        let deliveryQueue = Promise.resolve();

        const subscription = AppIntents.addInvocationListener((invocation) => {
            // The same invocation can come twice: when it is queued and when the queue is sent again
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
                    await runHandler(invocation);
                } catch (error) {
                    Log.warn('[AppIntents] The invocation handler failed', {name: invocation.name, error: getErrorMessage(error)});
                }
            });
        });

        // After the listener is attached, so no invocation is missed in between
        AppIntents.emitPendingInvocations();

        return () => {
            isMounted = false;
            subscription.remove();
        };
    }, []);
}

export default useAppIntents;
export type {AppIntentHandler};
