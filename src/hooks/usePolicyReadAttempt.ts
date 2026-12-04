/**
 * Tracks one caller's view of a policy read that writes a RAM-only loading state: whether the read failed while this caller waited on it, and a
 * way to send it again. A read that failed earlier in the session doesn't count as failed for a new caller, since that caller sends its own read
 * in place of it.
 */
import type {PolicyDataLoadingState} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useState} from 'react';

type PolicyReadAttempt = {
    /** A read for this policy has been in flight while this caller was mounted */
    hasSeenReadInFlight: boolean;

    /** A read this caller saw in flight settled, and none in this session succeeded, so only a retry, a reconnect or a new mount sends it again */
    hasFailed: boolean;

    /** Sends the read again unless one in this session succeeded or one is on its way */
    retry: () => void;
};

/**
 * @param canSendRead - Whether this caller may send the read now, such as when it's online and its role can read the data
 * @param sendRead - Sends the read, writing `isLoading` optimistically and `hasOnceLoaded` on success
 */
function usePolicyReadAttempt(policyID: string | undefined, loadingState: OnyxEntry<PolicyDataLoadingState>, canSendRead: boolean, sendRead: (policyID: string) => void): PolicyReadAttempt {
    const [seenPolicyID, setSeenPolicyID] = useState<string>();
    const isLoading = !!loadingState?.isLoading;
    const hasOnceLoaded = !!loadingState?.hasOnceLoaded;

    // Stored while rendering, as React's "adjusting some state when a prop changes" does, so no render reads a stale failure as this caller's own
    if (policyID && isLoading && seenPolicyID !== policyID) {
        setSeenPolicyID(policyID);
    }
    const hasSeenReadInFlight = !!policyID && (isLoading || seenPolicyID === policyID);

    const retry = () => {
        if (!policyID || !canSendRead || isLoading || hasOnceLoaded) {
            return;
        }
        sendRead(policyID);
    };

    return {
        hasSeenReadInFlight,
        hasFailed: canSendRead && hasSeenReadInFlight && loadingState?.isLoading === false && !hasOnceLoaded,
        retry,
    };
}

export default usePolicyReadAttempt;
