import type {MFARegistrationStateSnapshot} from '@components/MultifactorAuthentication/biometrics/captureRegistrationState';
import type {MultifactorAuthenticationScenarioResponse} from '@components/MultifactorAuthentication/config/types';
import type {ResendReason} from '@components/MultifactorAuthentication/machine/types';

import Log from '@libs/Log';
import type {MFAError} from '@libs/MultifactorAuthentication/shared/MFAResult';
import type {AuthTypeName, MultifactorAuthenticationReason} from '@libs/MultifactorAuthentication/shared/types';

import CONST from '@src/CONST';

import * as Sentry from '@sentry/react-native';

type FailureClassification = 'routine' | 'alternative_outcome' | 'anomalous' | 'unclassified';

function classifyFailure(reason: MultifactorAuthenticationReason | undefined): FailureClassification {
    if (!reason) {
        return 'unclassified';
    }
    if (CONST.MULTIFACTOR_AUTHENTICATION.ROUTINE_FAILURES.has(reason)) {
        return 'routine';
    }
    if (CONST.MULTIFACTOR_AUTHENTICATION.ALTERNATIVE_OUTCOMES.has(reason)) {
        return 'alternative_outcome';
    }
    if (CONST.MULTIFACTOR_AUTHENTICATION.ANOMALOUS_FAILURES.has(reason)) {
        return 'anomalous';
    }
    return 'unclassified';
}

type MFAFlowOutcomeContext = {
    isSuccessful: boolean;
    scenario: string | undefined;

    /** Callers pass the scenario response as-is; only its status/reason/message ever leave this module - see the sanitization in {@link trackMFAFlowOutcome}. */
    scenarioResponse: MultifactorAuthenticationScenarioResponse | undefined;
    error: MFAError | undefined;
    authenticationMethod: AuthTypeName | undefined;
    isRegistrationComplete: boolean;
    isAuthorizationComplete: boolean;
    softPromptApproved: boolean;
    recoveryAttempts: number;
    recoveredFrom: {reason: MultifactorAuthenticationReason; step: string} | undefined;

    /** How many times a lost authorization challenge was requested again automatically. */
    challengeRetries: number;

    /** Why each scenario action that was re-sent automatically was re-sent. */
    resendReasons: ResendReason[];

    /** Retries the user started with a fresh challenge after the app couldn't confirm the result. */
    userRetries: number;
    startState: MFARegistrationStateSnapshot;
    endState: MFARegistrationStateSnapshot;
};

function trackMFAFlowOutcome(rawContext: MFAFlowOutcomeContext): void {
    // The scenario response `body` carries scenario secrets - the reveal scenarios put the card PIN and
    // the PAN/expiration/CVV there. Reduce it to the reportable fields before anything else in this
    // function can see the context, including the catch-all below that logs the whole thing verbatim.
    const context = {
        ...rawContext,
        scenarioResponse: {
            httpStatusCode: rawContext.scenarioResponse?.httpStatusCode,
            reason: rawContext.scenarioResponse?.reason,
            message: rawContext.scenarioResponse?.message,
        },
    };

    try {
        const failureClassification = context.isSuccessful ? undefined : classifyFailure(context.error?.reason);

        const tags: Record<string, string> = {};
        if (context.scenario) {
            tags[CONST.TELEMETRY.TAGS.MFA_SCENARIO] = context.scenario;
        }
        if (!context.isSuccessful && context.error?.reason) {
            tags[CONST.TELEMETRY.TAGS.MFA_ERROR_REASON] = context.error.reason;
        }
        tags[CONST.TELEMETRY.TAGS.MFA_RECOVERY_ATTEMPTS] = String(context.recoveryAttempts);

        const eventMessage = context.isSuccessful ? 'MFA Flow Success' : `MFA Flow Error: ${context.error?.reason ?? ''}`;
        const level = context.isSuccessful || failureClassification === 'routine' || failureClassification === 'alternative_outcome' ? 'info' : 'error';

        const extra = {
            isSuccessful: context.isSuccessful,
            scenario: context.scenario,
            scenarioResponse: context.scenarioResponse,
            error: {
                reason: context.error?.reason,
                httpStatusCode: context.error?.httpStatusCode,
                message: context.error?.message,
            },
            failureClassification,
            authenticationMethod: context.authenticationMethod,
            isRegistrationComplete: context.isRegistrationComplete,
            isAuthorizationComplete: context.isAuthorizationComplete,
            softPromptApproved: context.softPromptApproved,
            recoveryAttempts: context.recoveryAttempts,
            recoveredFrom: context.recoveredFrom,
            challengeRetries: context.challengeRetries,
            resendReasons: context.resendReasons,
            userRetries: context.userRetries,
            startState: context.startState,
            endState: context.endState,
        };

        if (level === 'error') {
            Sentry.captureMessage(eventMessage, {
                level,
                tags,
                extra,
                fingerprint: ['mfa-flow-outcome', 'error', context.error?.reason ?? context.scenarioResponse.reason ?? 'unknown'],
            });
            Log.warn(`[MFA] ${eventMessage}`, {mfa: extra});
        } else {
            Log.info(`[MFA] ${eventMessage}`, false, {mfa: extra});
        }
    } catch (sentryError) {
        Log.warn('[trackMFAFlowOutcome] Failed to track MFA flow outcome', {sentryError, originalContext: context});
    }
}

export default trackMFAFlowOutcome;
