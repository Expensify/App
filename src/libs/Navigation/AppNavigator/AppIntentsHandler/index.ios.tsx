import useAppIntents from '@hooks/useAppIntents';
import type {AppIntentResult} from '@hooks/useRunAppIntent';
import useRunAppIntent, {APP_INTENT_OUTCOMES} from '@hooks/useRunAppIntent';

import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';

import AppIntents from '@expensify/react-native-app-intents';

/**
 * Runs the Siri and Shortcuts App Intents declared in Mobile-Expensify/iOS/Expensify/AppIntents. Swift queues every
 * invocation, so the ones received while NewDot was not running are handled here as soon as the user is signed in.
 */
function AppIntentsHandler() {
    const runAppIntent = useRunAppIntent();

    useAppIntents(async (invocation) => {
        await Navigation.waitForProtectedRoutes();

        // Removed before it runs, not after: if the app crashed in between, running it again on the next launch
        // would start a second trip or open a second expense, which is worse than losing the request.
        try {
            await AppIntents.removePendingInvocation(invocation.id);
        } catch (error) {
            Log.warn('[AppIntents] Could not remove the invocation from the queue', {name: invocation.name, error: getErrorMessage(error)});
        }

        let result: AppIntentResult = {outcome: APP_INTENT_OUTCOMES.FAILED};
        try {
            result = await runAppIntent(invocation);
        } catch (error) {
            Log.warn('[AppIntents] Could not handle the invocation', {name: invocation.name, error: getErrorMessage(error)});
        }
        // Sentry gets this line through forwardLogsToSentry with the user attached, so it counts how many people use
        // each intent and how often it works
        Log.info('[AppIntents] Ran the intent', false, {name: invocation.name, ...result});
    });

    return null;
}

export default AppIntentsHandler;
