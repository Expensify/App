/** Shares a single pending Cloudflare challenge across requests until it is solved or rejected. */
import {READ_COMMANDS} from '@libs/API/types';
import HttpsError from '@libs/Errors/HttpsError';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import CONST from '@src/CONST';

import {createRef} from 'react';

type CloudflareChallengeModalHandle = {
    show: () => Promise<boolean>;
    dismiss: () => void;
};

const cloudflareChallengeModalRef = createRef<CloudflareChallengeModalHandle>();
let pendingChallenge: Promise<void> | undefined;

// Cloudflare keeps challenging BeginSignIn until the cf_clearance cookie is sent.
// This flag lasts until sign-out so later BeginSignIn requests reuse the clearance cookie.
let hasClearedChallenge = false;

/** The error returned when a challenge cannot be solved so callers handle it like a normal failure. */
function createUnsolvedChallengeError(status: number = CONST.HTTP_STATUS.FORBIDDEN) {
    return new HttpsError({
        message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
        status: status.toString(),
        title: 'Cloudflare challenge not solved',
    });
}

/** Clears challenge state on sign-out so a new session starts without stale clearance state. */
function resetCloudflareChallengeState() {
    hasClearedChallenge = false;
    pendingChallenge = undefined;
    cloudflareChallengeModalRef.current?.dismiss();
}

registerSessionCleanupCallback(resetCloudflareChallengeState);

/** Returns 'include' only for BeginSignIn after clearance so other requests never send the expensifyWeb cookie. */
function getRequestCredentials(command?: string): RequestCredentials {
    return command === READ_COMMANDS.BEGIN_SIGNIN && hasClearedChallenge ? 'include' : 'omit';
}

/**
 * Concurrent requests share the result of the same modal.
 */
function requestCloudflareChallengeResolution(): Promise<void> {
    const modal = cloudflareChallengeModalRef.current;
    if (!modal) {
        return Promise.reject(createUnsolvedChallengeError());
    }
    if (pendingChallenge) {
        return pendingChallenge;
    }
    const request = modal
        .show()
        .then((isSolved) => {
            // Sign-out can invalidate a result before this callback runs.
            if (!isSolved || pendingChallenge !== request) {
                throw createUnsolvedChallengeError();
            }
            hasClearedChallenge = true;
        })
        .finally(() => {
            if (pendingChallenge !== request) {
                return;
            }
            pendingChallenge = undefined;
        });
    pendingChallenge = request;
    return request;
}

export {cloudflareChallengeModalRef, createUnsolvedChallengeError, getRequestCredentials, requestCloudflareChallengeResolution};
