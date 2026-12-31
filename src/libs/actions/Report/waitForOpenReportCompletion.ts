/**
 * Waits for a queued OpenReport to store its response, even when another tab sends it.
 * The Report actions pass the stored results on, so a wait doesn't need its own Onyx connection.
 */
import {getIsOffline, subscribe as subscribeToNetworkState} from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';
import type {OpenReportResult} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const pendingWaits = new Map<string, (hasStoredResponse: boolean) => void>();

/** Resolves to false on failure, loss of connectivity, or cancellation of the wait. */
function waitForOpenReportCompletion(resultID: string, signal: AbortSignal): Promise<boolean> {
    if (signal.aborted || getIsOffline()) {
        return Promise.resolve(false);
    }

    return new Promise((resolve) => {
        const unsubscribeFromNetwork = subscribeToNetworkState(() => {
            if (!getIsOffline()) {
                return;
            }
            finish(false);
        });
        signal.addEventListener('abort', cancelWait);
        // Queuing the write doesn't wait for the response, which may be stored by another tab.
        pendingWaits.set(resultID, finish);

        function cancelWait() {
            finish(false);
        }

        function finish(hasStoredResponse: boolean) {
            pendingWaits.delete(resultID);
            unsubscribeFromNetwork();
            signal.removeEventListener('abort', cancelWait);
            resolve(hasStoredResponse);
        }
    });
}

/** Ends the waits whose result is in the collection. */
function finishOpenReportWaits(results: OnyxCollection<OpenReportResult>) {
    for (const [resultID, finish] of pendingWaits) {
        const result = results?.[`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${resultID}`];
        if (!result) {
            continue;
        }
        finish(!result.hasFailed);
    }
}

export default waitForOpenReportCompletion;
export {finishOpenReportWaits};
