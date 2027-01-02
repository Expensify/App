import captureRegistrationState from '@components/MultifactorAuthentication/biometrics/captureRegistrationState';
import checkDeviceEligibility from '@components/MultifactorAuthentication/biometrics/checkDeviceEligibility';
import {authorize, createCredential, deleteLocalCredentials} from '@components/MultifactorAuthentication/biometrics/operations';
import addMFABreadcrumb from '@components/MultifactorAuthentication/observability/breadcrumbs';
import trackMFAFlowOutcome from '@components/MultifactorAuthentication/observability/trackMFAFlowOutcome';

import {getErrorMessage} from '@libs/ErrorUtils';
import {isHttpSuccess} from '@libs/MultifactorAuthentication/shared/helpers';
import type {MFAResult} from '@libs/MultifactorAuthentication/shared/MFAResult';
import {createCanceledMFAResult, createLocalMFAError, createMFAErrorFromApiResponse} from '@libs/MultifactorAuthentication/shared/MFAResult';
import type {MultifactorAuthenticationCallbackInput, MultifactorAuthenticationCallbackResponse} from '@libs/MultifactorAuthentication/shared/types';

import {requestAuthorizationChallenge, requestRegistrationChallenge} from '@userActions/MultifactorAuthentication';
import {processRegistration} from '@userActions/MultifactorAuthentication/processing';

import CONST from '@src/CONST';

import {fromPromise} from 'xstate';

import type {
    AuthorizeInput,
    AuthorizeOutput,
    CancelScenarioInput,
    CancelScenarioOutput,
    CreateCredentialInput,
    CreateCredentialOutput,
    ExecuteScenarioActionInput,
    ExecuteScenarioActionOutput,
    FinalizeOutcomeInput,
    FinalizeOutcomeOutput,
    LoadRegistrationStateInput,
    LoadRegistrationStateOutput,
    RegisterCredentialInput,
    RegisterCredentialOutput,
    RequestRegistrationChallengeInput,
    RequestRegistrationChallengeOutput,
    ValidateDeviceInput,
} from './types';

import watchNetwork from './watchNetwork';

/**
 * A refused device resolves as a failed MFAResult, so the machine's onError transition for this
 * actor fires only when the platform check throws unexpectedly.
 */
const validateDevice = fromPromise<MFAResult, ValidateDeviceInput>(({input}) => checkDeviceEligibility(input.allowedAuthenticationMethods));

/**
 * Loads the account-scoped signals the machine needs to choose registration or authorization.
 * Keeping this read inside the actor makes INIT independent of Onyx and lets cancellation tear down
 * the temporary connection. It is the same snapshot the provider and the finalize-outcome actor take
 * at their flow boundaries, read through the one shared helper so the three cannot drift.
 */
const loadRegistrationState = fromPromise<LoadRegistrationStateOutput, LoadRegistrationStateInput>(({input, signal}) => captureRegistrationState(input.accountID, signal));

/**
 * Exchanges the submitted validate code for a validated registration challenge. The action normalizes
 * backend failures into a reason; the actor exposes them as failed MFA results for machine routing.
 */
const requestRegistrationChallengeActor = fromPromise<RequestRegistrationChallengeOutput, RequestRegistrationChallengeInput>(async ({input}) => {
    const {challenge, httpStatusCode, reason, message} = await requestRegistrationChallenge(input.validateCode);
    if (!isHttpSuccess(httpStatusCode) || !challenge) {
        return {success: false, error: createMFAErrorFromApiResponse(httpStatusCode, reason, message)};
    }
    return {success: true, challenge};
});

/**
 * Runs the platform credential ceremony. It is kept apart from backend registration so the machine can
 * stop and restart it while the cancel confirmation is up without touching a registration request
 * already sent. The breadcrumb label predates the split and is kept for telemetry continuity.
 */
const createCredentialActor = fromPromise<CreateCredentialOutput, CreateCredentialInput>(async ({input, signal}) => {
    const creationResult = await createCredential({...input, signal});
    addMFABreadcrumb('Biometric registration completed', creationResult.success ? {success: true} : creationResult.error, creationResult.success ? 'info' : 'error');
    return creationResult;
});

/**
 * Registers the key the ceremony created with the backend. A failure is returned as-is, with no
 * rollback of the credential the platform already created.
 */
const registerCredentialActor = fromPromise<RegisterCredentialOutput, RegisterCredentialInput>(async ({input}) => {
    const registrationResult = await processRegistration({keyInfo: input.keyInfo});
    addMFABreadcrumb('Backend registration completed', registrationResult.success ? {success: true} : registrationResult.error, registrationResult.success ? 'info' : 'error');
    return registrationResult;
});

/**
 * Requests the authorization challenge and runs the platform ceremony that signs it. While the flow is
 * active, a local failure showing that the device credential is unusable clears it before returning;
 * cancellation skips that cleanup. The reason itself is forwarded unchanged so the machine can route
 * recoverable failures to re-registration.
 */
const authorizeActor = fromPromise<AuthorizeOutput, AuthorizeInput>(async ({input, signal}) => {
    const {httpStatusCode, challenge, reason, message} = await requestAuthorizationChallenge();
    if (!isHttpSuccess(httpStatusCode) || !challenge) {
        const challengeError = createMFAErrorFromApiResponse(httpStatusCode, reason, message);
        addMFABreadcrumb('Authorization challenge failed', challengeError, 'error');
        return {success: false, error: challengeError};
    }
    addMFABreadcrumb('Authorization challenge received');

    // The flow may have been cancelled, or the cancel confirmation opened, while the challenge request was
    // in flight. Skip opening the platform dialog rather than prompting for a ceremony nobody is waiting on.
    if (signal.aborted) {
        return createCanceledMFAResult('MFA flow canceled before the authorization ceremony');
    }

    const authResult = await authorize({accountID: input.accountID, challenge, signal});
    addMFABreadcrumb(
        'Biometric authorization completed',
        authResult.success ? {success: true, authMethod: authResult.authenticationMethod.code} : authResult.error,
        authResult.success ? 'info' : 'error',
    );
    if (!authResult.success && !signal.aborted && CONST.MULTIFACTOR_AUTHENTICATION.CREDENTIAL_FAILURES_REQUIRING_LOCAL_DELETION.has(authResult.error.reason)) {
        addMFABreadcrumb('Authorization key reset', authResult.error, 'warning');
        await deleteLocalCredentials(input.accountID, signal);
    }
    return authResult;
});

/**
 * Calls the scenario's backend API command (e.g. approving the transaction) with the signed challenge and
 * returns its result. A request can't be taken back once sent, so the abort signal only reaches the local
 * work an action can still skip (e.g. `AddToDigitalWallet` opening the native wallet sheet). It fires when the
 * machine aborts the controller on a confirmed cancel, and when this actor is stopped. No rollback happens
 * after the action fails, matching `registerCredentialActor`'s contract.
 */
const executeScenarioActionActor = fromPromise<ExecuteScenarioActionOutput, ExecuteScenarioActionInput>(async ({input, signal}) => {
    const {abortController} = input;
    signal.addEventListener('abort', () => abortController.abort(), {once: true});
    const scenarioResult = await input.runScenarioAction(
        {
            signedChallenge: input.signedChallenge,
            authenticationMethod: input.authenticationMethod.marqetaValue,
        },
        {signal: abortController.signal},
    );
    addMFABreadcrumb('Scenario action completed', scenarioResult.success ? {success: true} : scenarioResult.error, scenarioResult.success ? 'info' : 'error');
    if (!scenarioResult.success) {
        return scenarioResult;
    }

    const {success, ...scenarioResponse} = scenarioResult;
    return {success, scenarioResponse};
});

/**
 * Runs the scenario's callback, then fires the end-of-flow telemetry without awaiting it, so the
 * outcome screen never waits on the end-state read. The callback is arbitrary scenario code (it fires
 * backend side effects, e.g. `AuthorizeTransaction`'s fire-and-forget deny), so a throw there falls
 * back to showing the outcome screen rather than stranding the modal. The telemetry swallows its own
 * failures because by then the callback has already stored secrets or navigated.
 *
 * The input below is also what the dev-only XState inspector serializes, and that masking is by key
 * name: `maskSensitive.ts` redacts the whole subtree under any key in its `SENSITIVE_KEYS` set, which
 * includes `payload`. The field carrying the scenario payload therefore has to stay named exactly
 * `payload` - renaming it to something more descriptive would silently ship arbitrary scenario PII to
 * the stately.ai window.
 */
const finalizeOutcomeActor = fromPromise<FinalizeOutcomeOutput, FinalizeOutcomeInput>(async ({input}) => {
    const isSuccessful = input.error === undefined;
    // Odd but deliberate parity with legacy: `httpStatusCode` does not fall back to the error's.
    const callbackInput: MultifactorAuthenticationCallbackInput = {
        httpStatusCode: input.scenarioResponse?.httpStatusCode,
        reason: input.scenarioResponse?.reason ?? input.error?.reason,
        body: input.scenarioResponse?.body,
        isCancelConfirmed: input.isCancelConfirmed,
    };

    let callbackResponse: MultifactorAuthenticationCallbackResponse;
    try {
        callbackResponse = await input.callback(isSuccessful, callbackInput, input.payload);
    } catch (error) {
        addMFABreadcrumb('Scenario callback threw', {message: getErrorMessage(error)}, 'error');
        callbackResponse = CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SHOW_OUTCOME_SCREEN;
    }

    addMFABreadcrumb('Flow completed', {
        isSuccessful,
        callbackResponse,
        httpStatusCode: input.scenarioResponse?.httpStatusCode ?? input.error?.httpStatusCode,
        reason: input.scenarioResponse?.reason ?? input.error?.reason,
        message: input.scenarioResponse?.message ?? input.error?.message,
    });

    // Deliberately not passed the actor's `signal`: closing the modal while this actor runs stops
    // it, and an aborted read would drop the outcome telemetry for exactly the flows where the user
    // bailed at the very end.
    captureRegistrationState(input.accountID)
        .then((endState) =>
            trackMFAFlowOutcome({
                isSuccessful,
                scenario: input.scenarioName,
                scenarioResponse: input.scenarioResponse,
                error: input.error,
                authenticationMethod: input.authenticationMethod?.name,
                isRegistrationComplete: input.isRegistrationComplete,
                isAuthorizationComplete: input.scenarioResponse !== undefined,
                softPromptApproved: input.softPromptApproved,
                recoveryAttempts: input.recoveryAttempts,
                recoveredFrom: input.recoveredFrom,
                challengeRetries: input.challengeRetries,
                resendReasons: input.resendReasons,
                userRetries: input.userRetries,
                startState: input.registrationStateAtStart ?? endState,
                endState,
            }),
        )
        .catch((error: unknown) => {
            addMFABreadcrumb('Flow outcome telemetry failed', {message: getErrorMessage(error)}, 'error');
        });

    return {callbackResponse};
});

/**
 * Runs the scenario's cancel logic and returns the error the cancelled flow fails with, so the outcome
 * path (callback, telemetry, failure screen) runs as for any other failure. The signal is ignored: a
 * cancel request already sent (e.g. `AuthorizeTransaction`'s deny) can't be taken back.
 */
const cancelScenarioActor = fromPromise<CancelScenarioOutput, CancelScenarioInput>(async ({input}) => {
    if (input.onCancel) {
        const error = await input.onCancel(input.payload);
        addMFABreadcrumb('Flow cancelled with onCancel', error, 'warning');
        return error;
    }
    addMFABreadcrumb('Flow cancelled', {reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.CANCELED}, 'warning');
    return createLocalMFAError(CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.CANCELED, 'User cancelled the MFA flow');
});

/**
 * Builds the side-effect actors that the machine states invoke. The machine is always created with
 * these working implementations, so no caller needs to provide stubs or overrides.
 */
function createActors() {
    return {
        validateDevice,
        loadRegistrationState,
        requestRegistrationChallenge: requestRegistrationChallengeActor,
        createCredential: createCredentialActor,
        registerCredential: registerCredentialActor,
        authorize: authorizeActor,
        executeScenarioAction: executeScenarioActionActor,
        finalizeOutcome: finalizeOutcomeActor,
        cancelScenario: cancelScenarioActor,
        watchNetwork,
    };
}

export default createActors;
