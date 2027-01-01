import type {MultifactorAuthenticationScenarioParameters} from '@components/MultifactorAuthentication/config/types';

import {getFraudReportFreezeOnyxData, getFraudReportTerminateOnyxData} from '@libs/actions/Card';
import {makeRequestWithSideEffects} from '@libs/API';
import type {DenyTransactionParams, RecordFraudFeedbackParams, RevokeMultifactorAuthenticationCredentialsParams} from '@libs/API/parameters';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import type {AuthenticationChallenge, RegistrationChallenge} from '@libs/MultifactorAuthentication/shared/challengeTypes';
import {isAuthenticationChallenge, isRegistrationChallenge, parseHttpResponse} from '@libs/MultifactorAuthentication/shared/helpers';
import type {MultifactorAuthenticationActionParams, MultifactorAuthenticationReason} from '@libs/MultifactorAuthentication/shared/types';
import {getIsOffline, refresh as refreshNetworkState, subscribe as subscribeToNetworkState} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, LocallyProcessed3DSChallengeReviews, LocallyProcessedFraudTransactionReviews, TransactionsPendingFraudReview} from '@src/types/onyx';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

// These functions use makeRequestWithSideEffects because challenge data must be returned immediately
// for security and timing requirements (see detailed explanation below)
import Onyx from 'react-native-onyx';

/**
 * These subscriptions keep ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS tidy as values within it are no longer needed
 */

let locallyProcessed3DSTransactionReviews: OnyxEntry<LocallyProcessed3DSChallengeReviews> = {};

Onyx.connectWithoutView({
    key: ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS,
    callback: (storedLocallyProcessed3DSTransactionReviews) => {
        locallyProcessed3DSTransactionReviews = storedLocallyProcessed3DSTransactionReviews;
    },
});

// Clean up list of locally-reviewed transactions when they are removed from queue by the server
Onyx.connectWithoutView({
    key: ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW,
    callback: (queue) => {
        if (!locallyProcessed3DSTransactionReviews || !queue) {
            return;
        }
        const queuedTransactionIDs = Object.keys(queue);
        const locallyProcessedTransactionIDsToCleanup = Object.keys(locallyProcessed3DSTransactionReviews).filter(
            (locallyProcessedTransactionID) => !queuedTransactionIDs.includes(locallyProcessedTransactionID),
        );
        if (locallyProcessedTransactionIDsToCleanup.length > 0) {
            cleanUpLocallyProcessed3DSTransactionReviews(locallyProcessedTransactionIDsToCleanup);
        }
    },
});

function cleanUpLocallyProcessed3DSTransactionReviews(entriesToDelete: string[]) {
    const value: Record<string, null> = {};
    for (const entry of entriesToDelete) {
        value[entry] = null;
    }
    Onyx.merge(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS, value);
}

/** IDs of fraud reviews answered on this device that the server no longer lists as pending */
function getLocallyProcessedFraudReviewIDsToCleanUp(
    queue: OnyxEntry<TransactionsPendingFraudReview>,
    locallyProcessedFraudTransactionReviews: OnyxEntry<LocallyProcessedFraudTransactionReviews>,
): string[] {
    return Object.keys(locallyProcessedFraudTransactionReviews ?? {}).filter((transactionID) => !queue?.[transactionID]);
}

function cleanUpLocallyProcessedFraudTransactionReviews(transactionIDs: string[]) {
    Onyx.merge(ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS, Object.fromEntries(transactionIDs.map((transactionID) => [transactionID, null])));
}

/**
 * The rest of this file is concerned with MFA-related API calls
 *
 * To keep the code clean and readable, these functions return parsed data in order to:
 *
 * - Check whether multifactorial authentication scenario was successful as we need to know it as fast as possible
 *   to make the usage of authentication seamless and to tell if we should abort the process
 *   if an error occurred.
 *
 * - To avoid storing challenge in the persistent memory for security reasons.
 *
 * - As there is a certain short time frame in which the challenge needs to be signed,
 *   we should not delay the possibility to do so for the user.
 *
 * This is not a standard practice in the code base.
 * Please consult before using this pattern.
 */

async function registerAuthenticationKey({keyInfo}: MultifactorAuthenticationScenarioParameters['REGISTER-BIOMETRICS']) {
    try {
        const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REGISTER_AUTHENTICATION_KEY, {keyInfo: JSON.stringify(keyInfo)});

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REGISTER_AUTHENTICATION_KEY);
    } catch (error) {
        Log.hmmm('[MFA] Failed to register an authentication key', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REGISTER_AUTHENTICATION_KEY, undefined);
    }
}

/**
 * Parses an MFA response. `makeRequestWithSideEffects` doesn't reject when a request fails: the API middlewares
 * resolve it with an empty response, so one without a `jsonCode` is reported as `NO_RESPONSE`.
 */
function parseMFAResponse(response: {jsonCode?: string | number; message?: string} | void, responseMap: Parameters<typeof parseHttpResponse>[1]): ReturnType<typeof parseHttpResponse> {
    if (response?.jsonCode === undefined) {
        return {httpStatusCode: 0, reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE, message: undefined};
    }
    return parseHttpResponse(response.jsonCode, responseMap, response.message);
}

type RegistrationChallengeResponse = {
    httpStatusCode: number;
    reason: MultifactorAuthenticationReason | undefined;
    message: string | undefined;
    challenge: RegistrationChallenge | undefined;
    publicKeys: string[] | undefined;
};

type AuthenticationChallengeResponse = {
    httpStatusCode: number;
    reason: MultifactorAuthenticationReason | undefined;
    message: string | undefined;
    challenge: AuthenticationChallenge | undefined;
    publicKeys: string[] | undefined;
};

async function requestRegistrationChallenge(validateCode: string): Promise<RegistrationChallengeResponse> {
    try {
        const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
            {
                key: ONYXKEYS.ACCOUNT,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    isLoading: true,
                    loadingForm: CONST.FORMS.VALIDATE_CODE_FORM,
                },
            },
        ];
        const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
            {
                key: ONYXKEYS.ACCOUNT,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    isLoading: false,
                    loadingForm: undefined,
                },
            },
        ];
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.REQUEST_AUTHENTICATION_CHALLENGE,
            {
                challengeType: 'registration',
                validateCode,
            },
            {optimisticData, finallyData},
        );
        const {challenge, publicKeys} = response ?? {};
        const parsedResponse = parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REQUEST_AUTHENTICATION_CHALLENGE);

        if (challenge && !isRegistrationChallenge(challenge)) {
            Log.hmmm('[MFA] Received non-registration challenge from registration endpoint');
            return {
                ...parsedResponse,
                reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNRECOGNIZED,
                message: 'Invalid registration challenge type: received non-registration challenge',
                challenge: undefined,
                publicKeys,
            };
        }

        return {
            ...parsedResponse,
            challenge,
            publicKeys,
        };
    } catch (error) {
        Log.hmmm('[MFA] Failed to request a registration challenge', {error});
        return {
            ...parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REQUEST_AUTHENTICATION_CHALLENGE, undefined),
            challenge: undefined,
            publicKeys: undefined,
        };
    }
}

async function requestAuthorizationChallenge(): Promise<AuthenticationChallengeResponse> {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.REQUEST_AUTHENTICATION_CHALLENGE,
            {
                challengeType: 'authentication',
            },
            {},
        );
        const {challenge, publicKeys} = response ?? {};
        const parsedResponse = parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REQUEST_AUTHENTICATION_CHALLENGE);

        if (challenge && !isAuthenticationChallenge(challenge)) {
            Log.hmmm('[MFA] Received non-authentication challenge from authorization endpoint');
            return {
                ...parsedResponse,
                reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNRECOGNIZED,
                message: 'Invalid authorization challenge type: received non-authentication challenge',
                challenge: undefined,
                publicKeys,
            };
        }

        return {
            ...parsedResponse,
            challenge,
            publicKeys,
        };
    } catch (error) {
        Log.hmmm('[MFA] Failed to request an authorization challenge', {error});
        return {
            ...parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REQUEST_AUTHENTICATION_CHALLENGE, undefined),
            challenge: undefined,
            publicKeys: undefined,
        };
    }
}

async function troubleshootMultifactorAuthentication({signedChallenge, authenticationMethod}: MultifactorAuthenticationScenarioParameters['BIOMETRICS-TEST']) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.TROUBLESHOOT_MULTIFACTOR_AUTHENTICATION,
            {signedChallenge: JSON.stringify(signedChallenge), authenticationMethod},
            {},
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.TROUBLESHOOT_MULTIFACTOR_AUTHENTICATION);
    } catch (error) {
        Log.hmmm('[MFA] Failed to troubleshoot multifactor authentication', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.TROUBLESHOOT_MULTIFACTOR_AUTHENTICATION, undefined);
    }
}

async function revokeMultifactorAuthenticationCredentials(params: RevokeMultifactorAuthenticationCredentialsParams) {
    try {
        const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_MULTIFACTOR_AUTHENTICATION_CREDENTIALS, params ?? {}, {});
        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REVOKE_MULTIFACTOR_AUTHENTICATION_SETUP);
    } catch (error) {
        Log.hmmm('[MFA] Failed to revoke multifactor authentication credentials', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REVOKE_MULTIFACTOR_AUTHENTICATION_SETUP, undefined);
    }
}

async function setPersonalDetailsAndShipExpensifyCardsWithPIN(params: MultifactorAuthenticationScenarioParameters['SET-PIN-ORDER-CARD']) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.SET_PERSONAL_DETAILS_AND_SHIP_EXPENSIFY_CARDS_WITH_PIN,
            {
                ...params,
                signedChallenge: JSON.stringify(params.signedChallenge),
            },
            {
                optimisticData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                        value: {
                            isLoading: true,
                        },
                    },
                ],
                finallyData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                        value: {
                            isLoading: false,
                        },
                    },
                ],
            },
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.SET_PERSONAL_DETAILS_AND_SHIP_EXPENSIFY_CARDS_WITH_PIN);
    } catch (error) {
        Log.hmmm('[MFA] Failed to set personal details and ship card with PIN', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.SET_PERSONAL_DETAILS_AND_SHIP_EXPENSIFY_CARDS_WITH_PIN, undefined);
    }
}
async function revealPINForCard({cardID, signedChallenge, authenticationMethod}: MultifactorAuthenticationScenarioParameters['REVEAL-PIN']) {
    try {
        const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REVEAL_CARD_PIN, {cardID, signedChallenge: JSON.stringify(signedChallenge), authenticationMethod}, {});

        const {pin} = response ?? {};
        const parsed = parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REVEAL_CARD_PIN);

        return {
            ...parsed,
            body: {pin: String(pin ?? '')},
        };
    } catch (error) {
        Log.hmmm('[MultifactorAuthentication] Failed to reveal PIN for card', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REVEAL_CARD_PIN, undefined);
    }
}

async function changePINForCard({cardID, pin, signedChallenge, authenticationMethod}: MultifactorAuthenticationScenarioParameters['CHANGE-PIN']) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.CHANGE_CARD_PIN,
            {cardID, pin, signedChallenge: JSON.stringify(signedChallenge), authenticationMethod},
            {},
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CHANGE_CARD_PIN);
    } catch (error) {
        Log.hmmm('[MultifactorAuthentication] Failed to change PIN for card', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CHANGE_CARD_PIN, undefined);
    }
}

async function setPersonalDetailsAndRevealExpensifyCardWithSCA(params: MultifactorAuthenticationScenarioParameters['SET-PERSONAL-DETAILS-AND-REVEAL-CARD-DETAILS']) {
    // `isFromMissingDetailsFlow` is a UI-only flag consumed by the scenario callback to drive
    // post-reveal navigation; the backend doesn't expect it.
    const {isFromMissingDetailsFlow, ...apiParams} = params;
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.SET_PERSONAL_DETAILS_AND_REVEAL_EXPENSIFY_CARD,
            {
                ...apiParams,
                signedChallenge: JSON.stringify(apiParams.signedChallenge),
            },
            {
                optimisticData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                        value: {
                            isLoading: true,
                        },
                    },
                ],
                finallyData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                        value: {
                            isLoading: false,
                        },
                    },
                ],
            },
        );

        const {pan, expiration, cvv} = response ?? {};
        const parsed = parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.SET_PERSONAL_DETAILS_AND_REVEAL_EXPENSIFY_CARD);

        return {
            ...parsed,
            body: {
                pan: typeof pan === 'string' ? pan : '',
                expiration: typeof expiration === 'string' ? expiration : '',
                cvv: typeof cvv === 'string' ? cvv : '',
            },
        };
    } catch (error) {
        Log.hmmm('[MultifactorAuthentication] Failed to set personal details and reveal card details for card', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.SET_PERSONAL_DETAILS_AND_REVEAL_EXPENSIFY_CARD, undefined);
    }
}

/** Check whether a given transaction is still pending review and update the transactionsPending3DSReview key in Onyx */
async function isTransactionStillPending3DSReview(transactionID: string) {
    const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_TRANSACTIONS_PENDING_3DS_REVIEW, null, {});
    return !!response?.transactionsPending3DSReview?.[transactionID];
}

async function authorizeTransaction({transactionID, signedChallenge, authenticationMethod}: MultifactorAuthenticationScenarioParameters['AUTHORIZE-TRANSACTION']) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.AUTHORIZE_TRANSACTION,
            {transactionID, signedChallenge: JSON.stringify(signedChallenge), authenticationMethod},
            {
                optimisticData: [
                    {
                        key: ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS,
                        onyxMethod: Onyx.METHOD.MERGE,
                        value: {
                            [transactionID]: CONST.MULTIFACTOR_AUTHENTICATION.LOCALLY_PROCESSED_TRANSACTION_ACTION.APPROVE,
                        },
                    },
                ],
            },
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.APPROVE_TRANSACTION);
    } catch (error) {
        Log.hmmm('[MFA] Failed to authorize transaction', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.APPROVE_TRANSACTION, undefined);
    }
}

async function requestDenyTransaction({transactionID}: DenyTransactionParams) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.DENY_TRANSACTION,
            {transactionID},
            {
                optimisticData: [
                    {
                        key: ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS,
                        onyxMethod: Onyx.METHOD.MERGE,
                        value: {
                            [transactionID]: CONST.MULTIFACTOR_AUTHENTICATION.LOCALLY_PROCESSED_TRANSACTION_ACTION.DENY,
                        },
                    },
                ],
            },
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.DENY_TRANSACTION);
    } catch (error) {
        Log.hmmm('[MFA] Failed to deny transaction', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.DENY_TRANSACTION, undefined);
    }
}

/**
 * Sends a deny and treats it as lost when no answer comes within `DENY_REQUEST_TIMEOUT_MS`, so a request that hangs
 * can't hold the caller for as long as the platform keeps it open. The request itself isn't aborted.
 */
function sendDenyTransaction(params: DenyTransactionParams): ReturnType<typeof requestDenyTransaction> {
    return new Promise((resolve) => {
        const timeoutID = setTimeout(() => {
            Log.hmmm('[MFA] Deny transaction timed out', {transactionID: params.transactionID});
            resolve(parseMFAResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.DENY_TRANSACTION));
        }, CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS);
        requestDenyTransaction(params).then((result) => {
            clearTimeout(timeoutID);
            resolve(result);
        });
    });
}

/**
 * Waits `RETRY_DELAY_MS` (at most until `deadline`, a timestamp) while the network state is re-fetched. A connection
 * that has just dropped can still read as online, and a re-send that trusted it would be lost the same way.
 */
function waitForNetworkStateToCatchUp(deadline: number): Promise<void> {
    refreshNetworkState();
    const delay = Math.max(0, Math.min(CONST.MULTIFACTOR_AUTHENTICATION.RETRY_DELAY_MS, deadline - Date.now()));
    return new Promise((resolve) => {
        setTimeout(resolve, delay);
    });
}

/** Resolves with whether the device is online before `deadline` (a timestamp), waiting for it until then. */
function waitUntilOnline(deadline: number): Promise<boolean> {
    const isBeforeDeadline = () => Date.now() < deadline;
    if (!isBeforeDeadline()) {
        return Promise.resolve(false);
    }
    if (!getIsOffline()) {
        return Promise.resolve(true);
    }
    return new Promise((resolve) => {
        let timeoutID: ReturnType<typeof setTimeout> | undefined;
        const unsubscribe = subscribeToNetworkState(() => {
            if (getIsOffline()) {
                return;
            }
            clearTimeout(timeoutID);
            unsubscribe();
            // A timer doesn't run while the app is suspended, so the network can be the first to report back after the deadline.
            resolve(isBeforeDeadline());
        });
        timeoutID = setTimeout(() => {
            unsubscribe();
            resolve(false);
        }, deadline - Date.now());
    });
}

/**
 * Forgets that this device decided on the transaction, after the decision's answer was lost. The 3DS navigation hook
 * then asks the server again and brings the Review back only while the transaction is still pending.
 */
function forgetLocallyProcessed3DSTransactionReview(transactionID: string) {
    cleanUpLocallyProcessed3DSTransactionReviews([transactionID]);
}

/**
 * A deny needs no challenge and a repeated one answers "already denied", so a deny whose answer was lost is sent once
 * more when the device is online. Only within `DENY_RESEND_WINDOW_MS` of the first one though, so no deny goes out long
 * after the user asked for it, when they may have decided again. When no answer arrives, the Review can come back while
 * the transaction is pending. The Review page denies outside the MFA flow, so the re-send lives here and not in the machine.
 */
async function denyTransaction({transactionID}: DenyTransactionParams) {
    const resendDeadline = Date.now() + CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS;
    const result = await sendDenyTransaction({transactionID});
    if (result.reason !== CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE) {
        return result;
    }
    await waitForNetworkStateToCatchUp(resendDeadline);
    const canResend = await waitUntilOnline(resendDeadline);
    Log.info(`[MFA] Deny answer lost, ${canResend ? 're-sending it' : 'too late to re-send it'}`, false, {transactionID});
    const finalResult = canResend ? await sendDenyTransaction({transactionID}) : result;
    if (finalResult.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE) {
        forgetLocallyProcessed3DSTransactionReview(transactionID);
    }
    return finalResult;
}

/**
 * Sends a deny without making the caller wait for its answer. We use this to clean up after something unexpected
 * happened trying to authorize or deny a challenge. When the answer is lost, the Review can come back while the
 * transaction is pending.
 */
async function fireAndForgetDenyTransaction({transactionID}: DenyTransactionParams) {
    sendDenyTransaction({transactionID}).then((result) => {
        if (result.reason !== CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE) {
            return;
        }
        forgetLocallyProcessed3DSTransactionReview(transactionID);
    });
}

/** Asks the server whether the transaction still awaits fraud review. The response also refreshes the queue in Onyx */
async function isTransactionStillPendingFraudReview(transactionID: string) {
    const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_TRANSACTIONS_PENDING_FRAUD_REVIEW, null, {});
    return !!response?.transactionsPendingFraudReview?.[transactionID];
}

function getLocallyProcessedFraudReviewOptimisticData(transactionID: string): Array<OnyxUpdate<typeof ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS>> {
    return [
        {
            key: ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {[transactionID]: new Date().toISOString()},
        },
    ];
}

async function confirmRecognizedTransaction({
    transactionID,
    signedChallenge,
    authenticationMethod,
}: MultifactorAuthenticationActionParams<Pick<RecordFraudFeedbackParams, 'transactionID'>, 'signedChallenge'>) {
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.RECORD_FRAUD_FEEDBACK,
            {transactionID, transactionRecognized: true, signedChallenge: JSON.stringify(signedChallenge), authenticationMethod},
            {optimisticData: getLocallyProcessedFraudReviewOptimisticData(transactionID)},
        );

        return parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CONFIRM_RECOGNIZED_TRANSACTION);
    } catch (error) {
        Log.hmmm('[MFA] Failed to confirm recognized transaction', {error});
        return parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CONFIRM_RECOGNIZED_TRANSACTION, undefined);
    }
}

type ReportFraudulentTransactionParams = Pick<RecordFraudFeedbackParams, 'transactionID'> & {
    /** Card the transaction was made with, frozen or terminated locally until the server's update lands */
    card?: OnyxEntry<Card>;

    /** Whether the server will terminate the card instead of freezing it */
    shouldTerminateCard?: boolean;
};

async function reportFraudulentTransaction({transactionID, card, shouldTerminateCard = false}: ReportFraudulentTransactionParams) {
    const getCardOnyxData = shouldTerminateCard ? getFraudReportTerminateOnyxData : getFraudReportFreezeOnyxData;
    const cardOnyxData = card ? getCardOnyxData(card) : undefined;
    try {
        const response = await makeRequestWithSideEffects(
            SIDE_EFFECT_REQUEST_COMMANDS.RECORD_FRAUD_FEEDBACK,
            {transactionID, transactionRecognized: false},
            {
                optimisticData: [...getLocallyProcessedFraudReviewOptimisticData(transactionID), ...(cardOnyxData?.optimisticData ?? [])],
                failureData: cardOnyxData?.failureData,
            },
        );

        const {jsonCode, cardTerminated} = response ?? {};

        // The response has no card, so when the server froze or terminated against our guess, swap the local card state
        if (card && jsonCode === CONST.JSON_CODE.SUCCESS && !!cardTerminated !== shouldTerminateCard) {
            const actualCardOnyxData = cardTerminated ? getFraudReportTerminateOnyxData(card) : getFraudReportFreezeOnyxData(card);
            Onyx.update([...(cardOnyxData?.failureData ?? []), ...actualCardOnyxData.optimisticData]);
        }

        return {...parseMFAResponse(response, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REPORT_FRAUDULENT_TRANSACTION), isCardTerminated: !!cardTerminated};
    } catch (error) {
        Log.hmmm('[MFA] Failed to report fraudulent transaction', {error});
        return {...parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.REPORT_FRAUDULENT_TRANSACTION, undefined), isCardTerminated: false};
    }
}

function getDeviceBiometricsOnyxKey(accountID: number): `${typeof ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS}${string}` {
    return `${ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS}${accountID}`;
}

function markHasAcceptedSoftPrompt(accountID: number) {
    Onyx.merge(getDeviceBiometricsOnyxKey(accountID), {
        hasAcceptedSoftPrompt: true,
    });
}

function clearLocalMFAPublicKeyList() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {
        multifactorAuthenticationPublicKeyIDs: CONST.MULTIFACTOR_AUTHENTICATION.PUBLIC_KEYS_PREVIOUSLY_BUT_NOT_CURRENTLY_REGISTERED,
    });
}

export {
    registerAuthenticationKey,
    requestRegistrationChallenge,
    requestAuthorizationChallenge,
    troubleshootMultifactorAuthentication,
    revokeMultifactorAuthenticationCredentials,
    getDeviceBiometricsOnyxKey,
    markHasAcceptedSoftPrompt,
    clearLocalMFAPublicKeyList,
    setPersonalDetailsAndShipExpensifyCardsWithPIN,
    revealPINForCard,
    changePINForCard,
    setPersonalDetailsAndRevealExpensifyCardWithSCA,
    isTransactionStillPending3DSReview,
    denyTransaction,
    authorizeTransaction,
    fireAndForgetDenyTransaction,
    forgetLocallyProcessed3DSTransactionReview,
    isTransactionStillPendingFraudReview,
    confirmRecognizedTransaction,
    reportFraudulentTransaction,
    getLocallyProcessedFraudReviewIDsToCleanUp,
    cleanUpLocallyProcessedFraudTransactionReviews,
};
