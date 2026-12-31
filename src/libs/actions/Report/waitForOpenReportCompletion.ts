/**
 * Waits for a queued OpenReport to store its response, even when another tab sends it.
 */
import {getIsOffline, subscribe as subscribeToNetworkState} from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/** Resolves to false on failure, loss of connectivity, or cancellation of the wait. */
function waitForOpenReportCompletion(resultID: string, signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) {
        return Promise.resolve(false);
    }

    return new Promise((resolve) => {
        // Queuing the write doesn't wait for the response, which may be stored by another tab.
        const connection = Onyx.connectWithoutView({
            key: `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${resultID}`,
            callback: (result) => {
                if (!result && !getIsOffline()) {
                    return;
                }
                finish(!!result && !result.hasFailed);
            },
        });
        const unsubscribeFromNetwork = subscribeToNetworkState(() => {
            if (!getIsOffline()) {
                return;
            }
            finish(false);
        });
        signal.addEventListener('abort', cancelWait);

        function cancelWait() {
            finish(false);
        }

        function finish(hasStoredResponse: boolean) {
            connection.unsubscribe();
            unsubscribeFromNetwork();
            signal.removeEventListener('abort', cancelWait);
            resolve(hasStoredResponse);
        }
    });
}

export default waitForOpenReportCompletion;
