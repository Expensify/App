import useAppIntents from '@hooks/useAppIntents';
import type {AppIntentResult} from '@hooks/useRunAppIntent';
import useRunAppIntent, {APP_INTENT_OUTCOMES} from '@hooks/useRunAppIntent';

import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';

import AppIntents from '@expensify/react-native-app-intents';

/**
 * Runs the Siri and Shortcuts App Intents declared in Mobile-Expensify once the user is signed in
 */
function AppIntentsHandler() {
    const runAppIntent = useRunAppIntent();

    useAppIntents(async (invocation) => {
        await Navigation.waitForProtectedRoutes();

        // Removed before it runs, so a crash cannot make it run twice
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
        Log.info('[AppIntents] Ran the intent', false, {name: invocation.name, ...result});
    });

    return null;
}

export default AppIntentsHandler;
