import useAppIntents from '@hooks/useAppIntents';
import useRunAppIntent from '@hooks/useRunAppIntent';

import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';

import AppIntents from '@expensify/react-native-app-intents';
import {useRef} from 'react';

/**
 * Runs the Siri and Shortcuts App Intents declared in Mobile-Expensify/iOS/Expensify/AppIntents. Swift queues every
 * invocation, so the ones received while NewDot was not running are handled here as soon as the user is signed in.
 */
function AppIntentsHandler() {
    const runAppIntent = useRunAppIntent();

    // Delivery is at-least-once, so an invocation can arrive again before its removal from the native queue lands.
    const handledInvocationIDs = useRef(new Set<string>());

    useAppIntents(async (invocation) => {
        await Navigation.waitForProtectedRoutes();

        if (handledInvocationIDs.current.has(invocation.id)) {
            return;
        }
        handledInvocationIDs.current.add(invocation.id);

        // Removed before it runs, not after: if the app crashed in between, running it again on the next launch
        // would start a second trip or open a second expense, which is worse than losing the request.
        try {
            await AppIntents.removePendingInvocation(invocation.id);
        } catch (error) {
            Log.warn('[AppIntents] Could not remove the invocation from the queue', {name: invocation.name, error});
        }

        try {
            await runAppIntent(invocation);
        } catch (error) {
            Log.warn('[AppIntents] Could not handle the invocation', {name: invocation.name, error});
        }
    });

    return null;
}

export default AppIntentsHandler;
