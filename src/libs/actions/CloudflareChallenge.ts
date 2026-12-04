/**
 * Coordinates the Cloudflare challenge: shows the Turnstile modal and settles every request that was challenged
 * while the check was pending.
 */
import {READ_COMMANDS} from '@libs/API/types';
import HttpsError from '@libs/Errors/HttpsError';
import getPlatform from '@libs/getPlatform';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

let challengeResolution: ReturnType<typeof Promise.withResolvers<void>> | undefined;

// Cloudflare keeps challenging BeginSignIn until the cf_clearance cookie is sent.
// This flag lasts until sign-out so later BeginSignIn requests reuse the clearance cookie.
let hasClearedChallenge = false;

// The modal lives in GlobalModals, which mounts once navigation is ready.
// Requests challenged before that must fail instead of waiting on a promise that never resolves.
let isChallengeModalMounted = false;

function setIsChallengeModalMounted(isMounted: boolean) {
    isChallengeModalMounted = isMounted;
}

function setIsCloudflareChallengeModalOpen(isOpen: boolean) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_IS_CLOUDFLARE_CHALLENGE_MODAL_OPEN, isOpen);
}

/** The error returned when a challenge cannot be solved so callers handle it like a normal failure. */
function createUnsolvedChallengeError(status: number = CONST.HTTP_STATUS.FORBIDDEN) {
    return new HttpsError({
        message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
        status: status.toString(),
        title: 'Cloudflare challenge not solved',
    });
}

/** Rejects the pending challenge with an error matching the HTTP failure the challenge response represents. */
function rejectCloudflareChallenge() {
    setIsCloudflareChallengeModalOpen(false);
    challengeResolution?.reject(createUnsolvedChallengeError());
    challengeResolution = undefined;
}

/** Clears challenge state on sign-out so a new session starts without stale clearance state. */
function resetCloudflareChallengeState() {
    hasClearedChallenge = false;
    rejectCloudflareChallenge();
}

registerSessionCleanupCallback(resetCloudflareChallengeState);

/** Returns 'include' only for BeginSignIn after clearance so other requests never send the expensifyWeb cookie. */
function getRequestCredentials(command?: string): RequestCredentials {
    return command === READ_COMMANDS.BEGIN_SIGNIN && hasClearedChallenge ? 'include' : 'omit';
}

/** Resolves the challenge every waiting request shares, because one passed check clears the rule for all of them. */
function resolveCloudflareChallenge() {
    hasClearedChallenge = true;
    setIsCloudflareChallengeModalOpen(false);
    challengeResolution?.resolve();
    challengeResolution = undefined;
}

/**
 * Waits for the user to pass the Cloudflare challenge. Shows the Turnstile modal, and every request challenged
 * while the check is pending waits on the same promise.
 */
function requestCloudflareChallengeResolution(): Promise<void> {
    // The widget needs a browser, and the native cookie jar cannot hold the cf_clearance cookie.
    if (getPlatform() !== CONST.PLATFORM.WEB || !isChallengeModalMounted) {
        return Promise.reject(createUnsolvedChallengeError());
    }
    if (challengeResolution) {
        return challengeResolution.promise;
    }
    challengeResolution = Promise.withResolvers<void>();
    setIsCloudflareChallengeModalOpen(true);
    return challengeResolution.promise;
}

export {createUnsolvedChallengeError, getRequestCredentials, rejectCloudflareChallenge, requestCloudflareChallengeResolution, resolveCloudflareChallenge, setIsChallengeModalMounted};
