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

type AppIntentsHandler = (pendingInvocations: AppIntentInvocation[], newInvocation: AppIntentInvocation | null) => void | Promise<void>;

/**
 * Calls `handler` once with the invocations queued before JavaScript started, then again for every invocation queued
 * while the component is mounted, with the whole queue and the new invocation. Calls never overlap and keep the order
 * the invocations arrived in. The handler removes each invocation from the queue once it has handled it.
 */
function useAppIntents(handler: AppIntentsHandler) {
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    }, [handler]);

    useEffect(() => {
        let isMounted = true;
        const seenInvocationIDs = new Set<string>();
        let deliveryQueue = Promise.resolve();

        const enqueue = (deliver: () => Promise<void>) => {
            deliveryQueue = deliveryQueue.then(deliver);
        };

        const notify = async (pendingInvocations: AppIntentInvocation[], newInvocation: AppIntentInvocation | null) => {
            if (!isMounted) {
                return;
            }
            try {
                await handlerRef.current(pendingInvocations, newInvocation);
            } catch (error) {
                Log.warn('[AppIntents] The invocation handler failed', {error});
            }
        };

        const deliverNewInvocation = async (newInvocation: AppIntentInvocation) => {
            try {
                const pendingInvocations = await AppIntents.getPendingInvocations();
                await notify(pendingInvocations.length > 0 ? pendingInvocations : [newInvocation], newInvocation);
            } catch (error) {
                Log.warn('[AppIntents] Could not read the pending invocations', {error});
                await notify([newInvocation], newInvocation);
            }
        };

        const deliverInitialInvocations = async () => {
            try {
                const pendingInvocations = await AppIntents.getPendingInvocations();
                const unseenInvocations = pendingInvocations.filter((invocation) => !seenInvocationIDs.has(invocation.id));
                for (const {id} of unseenInvocations) {
                    seenInvocationIDs.add(id);
                }
                await notify(unseenInvocations, null);
            } catch (error) {
                Log.warn('[AppIntents] Could not read the pending invocations', {error});
                await notify([], null);
            }
        };

        // The listener is attached before the queue is read, so an invocation cannot arrive between the two unseen
        const subscription = AppIntents.addInvocationListener((newInvocation) => {
            // Delivery is at least once, so the same invocation can come both as an event and from the queue
            if (seenInvocationIDs.has(newInvocation.id)) {
                return;
            }
            seenInvocationIDs.add(newInvocation.id);
            if (seenInvocationIDs.size > MAX_SEEN_INVOCATION_IDS) {
                const oldestID = seenInvocationIDs.values().next().value;
                if (oldestID) {
                    seenInvocationIDs.delete(oldestID);
                }
            }
            enqueue(() => deliverNewInvocation(newInvocation));
        });

        enqueue(deliverInitialInvocations);

        return () => {
            isMounted = false;
            subscription.remove();
        };
    }, []);
}

export default useAppIntents;
export type {AppIntentsHandler};
