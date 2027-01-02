/**
 * Constants for multifactor authentication biometrics flow and API responses.
 */
import {PROMPT_NAMES, SCENARIO_NAMES} from '@components/MultifactorAuthentication/config/scenarios/names';

/**
 * Backend message strings as returned by the API.
 * Used as keys in API_RESPONSE_MAP for matching against actual backend responses.
 */
const BACKEND_MESSAGE = {
    REGISTRATION_REQUIRED: 'Registration required',
    NO_PENDING_REGISTRATION_CHALLENGE: 'No pending registration challenge',
    INVALID_VALIDATE_CODE: 'Invalid validateCode',
    TRANSACTION_EXPIRED: 'Transaction review period expired',
    TRANSACTION_ALREADY_APPROVED: 'Transaction already approved',
    TRANSACTION_ALREADY_DENIED: 'Transaction already denied',
    TRANSACTION_ALREADY_REVIEWED: 'Transaction already reviewed',
    /** The server refused the signed challenge, e.g. as unknown, expired or already used: Auth deletes it when the command it was signed for ends. */
    AUTHENTICATION_REQUIRED: 'Authentication required',
    UNAUTHORIZED: 'Unauthorized',
    INVALID_SIGNED_CHALLENGE: 'Invalid signed challenge',
    INVALID_AUTHENTICATION_METHOD: 'Invalid authentication method',
} as const;

/** Returned by every MFA command when the signed challenge is rejected, before the command does its own work */
const SIGNED_CHALLENGE_FAILURE_MESSAGES = [
    BACKEND_MESSAGE.REGISTRATION_REQUIRED,
    BACKEND_MESSAGE.AUTHENTICATION_REQUIRED,
    BACKEND_MESSAGE.UNAUTHORIZED,
    BACKEND_MESSAGE.INVALID_SIGNED_CHALLENGE,
    BACKEND_MESSAGE.INVALID_AUTHENTICATION_METHOD,
] as const;

const REASON = {
    SERVER_ERRORS: {
        /** Unrecognized 5xx response from the backend. */
        UNRECOGNIZED: 'Server: Unrecognized server error',
    },
    FLOW_OUTCOMES: {
        TRANSACTION_DENIED: 'Outcome: Transaction denied successfully',
        FRAUD_REPORTED: 'Outcome: Transaction reported as fraud successfully',
    },
    /** HTTP 4xx errors from the backend (not front-end errors despite the "Client" prefix). */
    CLIENT_ERRORS: {
        REGISTRATION_REQUIRED: 'Client: Registration required',
        NO_PENDING_REGISTRATION_CHALLENGE: 'Client: No pending registration challenge',
        INVALID_VALIDATE_CODE: 'Client: Invalid validate code',
        TRANSACTION_EXPIRED: 'Client: Transaction review period has expired',
        ALREADY_APPROVED_APPROVE_ATTEMPTED: 'Client: Already approved, approve attempted',
        ALREADY_APPROVED_DENY_ATTEMPTED: 'Client: Already approved, deny attempted',
        ALREADY_DENIED_DENY_ATTEMPTED: 'Client: Already denied, deny attempted',
        ALREADY_DENIED_APPROVE_ATTEMPTED: 'Client: Already denied, approve attempted',
        ALREADY_REVIEWED: 'Client: Transaction already reviewed',
        /** The server refused the signed challenge, e.g. because an earlier copy of the same request already used it. */
        AUTHENTICATION_REQUIRED: 'Client: Authentication required',
        /** Unrecognized 4xx response from the backend with no specific handler. */
        UNRECOGNIZED: 'Client: Unrecognized client error',
    },
    LOCAL_ERRORS: {
        SIGNATURE_MISSING: 'Local: Signed challenge is missing from authentication result',
        /** The device type is correct for this scenario but no authentication methods are enrolled (e.g. no fingerprint/face/passcode set up in device settings). */
        NO_AUTHENTICATION_METHODS_ENROLLED: 'Local: No authentication methods enrolled',
        /** The scenario does not allow this device's authentication type (e.g. biometrics-only scenario on web, or passkeys-only scenario on mobile). */
        AUTHENTICATION_TYPE_NOT_SUPPORTED: 'Local: Authentication type not supported',
        UNHANDLED_EXCEPTION: 'Local: An unhandled error occurred',
        UNRECOGNIZED: 'Local: Unrecognized local error',
        CANCELED: 'Local: Flow canceled by user',
        /** Authentication succeeded but adding the card to the digital wallet failed. */
        WALLET_PROVISIONING_FAILED: 'Local: Digital wallet provisioning failed',
        /** The user dismissed the native wallet sheet after authentication succeeded. */
        WALLET_PROVISIONING_CANCELED: 'Local: Digital wallet provisioning canceled by user',
        /** No HTTP status code present — typically a network failure, JSON parse error, or unhandled exception in an action function. */
        UNHANDLED_API_RESPONSE: 'Local: Missing HTTP status in API response',
        /**
         * No `jsonCode` reached the action. The API middlewares swallow every failed request the same way, so this covers a dropped
         * connection, Web-Expensify timing out waiting for Auth, any non-OK HTTP status and a body that can't be parsed. The server
         * may or may not have run the command.
         */
        NO_RESPONSE: 'Local: No response from the server',
        /** The user left without knowing whether the scenario action went through. */
        UNCONFIRMED: 'Local: Scenario action result unconfirmed',
        /** Updating the local passkey credential list failed before backend registration. */
        LOCAL_CREDENTIAL_UPDATE_FAILED: 'Local: Failed to update passkey credentials',
        WEBAUTHN: {
            NOT_ALLOWED: 'Local WebAuthn: Operation not allowed',
            INVALID_STATE: 'Local WebAuthn: Invalid state',
            SECURITY_ERROR: 'Local WebAuthn: Security error',
            ABORT: 'Local WebAuthn: Operation aborted',
            NOT_SUPPORTED: 'Local WebAuthn: Not supported',
            CONSTRAINT_ERROR: 'Local WebAuthn: Constraint error',
            TIMEOUT: 'Local WebAuthn: Operation timed out',
            DATA_ERROR: 'Local WebAuthn: Malformed input data',
            UNKNOWN: 'Local WebAuthn: Platform or authenticator failure',
            NO_MATCHING_LOCAL_CREDENTIAL: 'Local WebAuthn: No local passkey credential matches the challenge allowCredentials list',
            UNEXPECTED_RESPONSE: 'Local WebAuthn: Credential response type is unexpected',
            /** Unrecognized WebAuthn error with no specific handler. */
            UNRECOGNIZED: 'Local WebAuthn: Unrecognized error',
        },
        HSM: {
            CANCELED: 'Local HSM: Biometric authentication canceled by user',
            NOT_AVAILABLE: 'Local HSM: Biometric authentication not available',
            LOCKOUT: 'Local HSM: Biometric authentication locked out',
            LOCKOUT_PERMANENT: 'Local HSM: Biometric authentication permanently locked out',
            KEY_NOT_FOUND: 'Local HSM: Cryptographic key not found',
            NO_MATCHING_LOCAL_CREDENTIAL: 'Local HSM: Local HSM credential is not present in the challenge allowCredentials list',
            SIGNATURE_FAILED: 'Local HSM: Signature creation failed',
            KEY_CREATION_FAILED: 'Local HSM: Key creation failed',
            KEY_ACCESS_FAILED: 'Local HSM: Failed to access cryptographic key',
            AUTHENTICATION_FAILED: 'Local HSM: Biometric authentication failed',
            /** Unrecognized HSM error with no specific handler. */
            UNRECOGNIZED: 'Local HSM: Unrecognized error',
            UNRECOGNIZED_AUTH_TYPE: 'Local HSM: Unrecognized auth type in sign result',
        },
    },
} as const;

const HTTP_STATUS = {
    SUCCESS: 'SUCCESS',
    CLIENT_ERROR: 'CLIENT_ERROR',
    SERVER_ERROR: 'SERVER_ERROR',
} as const;

/**
 * Maps API endpoints to HTTP status categories and corresponding reason messages.
 * Keys in error sub-maps are backend message strings (BACKEND_MESSAGE) used for matching.
 * Values are the internal REASON constants returned to the caller.
 *
 * Only errors with explicit custom handling are listed. All other 4xx/5xx responses
 * fall through to REASON.CLIENT_ERRORS.UNRECOGNIZED or REASON.SERVER_ERRORS.UNRECOGNIZED.
 */
const API_RESPONSE_MAP = {
    REQUEST_AUTHENTICATION_CHALLENGE: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
            [BACKEND_MESSAGE.INVALID_VALIDATE_CODE]: REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE,
        },
    },
    REGISTER_AUTHENTICATION_KEY: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.INVALID_VALIDATE_CODE]: REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE,
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
            [BACKEND_MESSAGE.NO_PENDING_REGISTRATION_CHALLENGE]: REASON.CLIENT_ERRORS.NO_PENDING_REGISTRATION_CHALLENGE,
        },
    },
    TROUBLESHOOT_MULTIFACTOR_AUTHENTICATION: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
        },
    },
    REVOKE_MULTIFACTOR_AUTHENTICATION_SETUP: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
        },
    },

    /** Transaction review (3DS) - approve/deny endpoints */
    APPROVE_TRANSACTION: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
            [BACKEND_MESSAGE.TRANSACTION_EXPIRED]: REASON.CLIENT_ERRORS.TRANSACTION_EXPIRED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_APPROVED]: REASON.CLIENT_ERRORS.ALREADY_APPROVED_APPROVE_ATTEMPTED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_DENIED]: REASON.CLIENT_ERRORS.ALREADY_DENIED_APPROVE_ATTEMPTED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_REVIEWED]: REASON.CLIENT_ERRORS.ALREADY_REVIEWED,
        },
    },

    /**
     * DENY_TRANSACTION maps HTTP 200 to FLOW_OUTCOMES.TRANSACTION_DENIED because the deny API
     * call succeeding (200) is not an MFA authorization success — it's a completed flow outcome
     * that routes to DeniedTransactionSuccessScreen.
     */
    DENY_TRANSACTION: {
        [HTTP_STATUS.SUCCESS]: REASON.FLOW_OUTCOMES.TRANSACTION_DENIED,
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
            [BACKEND_MESSAGE.TRANSACTION_EXPIRED]: REASON.CLIENT_ERRORS.TRANSACTION_EXPIRED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_APPROVED]: REASON.CLIENT_ERRORS.ALREADY_APPROVED_DENY_ATTEMPTED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_DENIED]: REASON.CLIENT_ERRORS.ALREADY_DENIED_DENY_ATTEMPTED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_REVIEWED]: REASON.CLIENT_ERRORS.ALREADY_REVIEWED,
        },
    },

    /** Fraud review - the cardholder confirms the transaction (MFA-gated) */
    CONFIRM_RECOGNIZED_TRANSACTION: {
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.REGISTRATION_REQUIRED]: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_REVIEWED]: REASON.CLIENT_ERRORS.ALREADY_REVIEWED,
        },
    },

    /** Fraud review - reporting fraud skips MFA, so HTTP 200 maps to an outcome that the review screen can show */
    REPORT_FRAUDULENT_TRANSACTION: {
        [HTTP_STATUS.SUCCESS]: REASON.FLOW_OUTCOMES.FRAUD_REPORTED,
        [HTTP_STATUS.CLIENT_ERROR]: {
            [BACKEND_MESSAGE.TRANSACTION_ALREADY_REVIEWED]: REASON.CLIENT_ERRORS.ALREADY_REVIEWED,
        },
    },

    /** No custom error handling — all responses rely on category fallback reasons. */
    SET_PERSONAL_DETAILS_AND_SHIP_EXPENSIFY_CARDS_WITH_PIN: {},

    /** No custom error handling — all responses rely on category fallback reasons. */
    REVEAL_CARD_PIN: {},

    /** No custom error handling — all responses rely on category fallback reasons. */
    SET_PERSONAL_DETAILS_AND_REVEAL_EXPENSIFY_CARD: {},

    /** No custom error handling — all responses rely on category fallback reasons. */
    CHANGE_CARD_PIN: {},
    CREATE_DIGITAL_WALLET: {},
} as const;

/** Every command that verifies a signed challenge can answer these, so they apply behind the command's own map. */
const SIGNED_CHALLENGE_CLIENT_ERRORS = {
    [BACKEND_MESSAGE.AUTHENTICATION_REQUIRED]: REASON.CLIENT_ERRORS.AUTHENTICATION_REQUIRED,
} as const;

type DeepLeafValues<T> = T extends Record<string, unknown> ? DeepLeafValues<T[keyof T]> : T;
type ReasonValue = DeepLeafValues<typeof REASON>;

/** Known errors the user is likely to encounter (cancellations, expired transactions, unsupported devices, etc.). Logged at 'info' level. */
const ROUTINE_FAILURES = new Set<ReasonValue>([
    REASON.LOCAL_ERRORS.CANCELED,
    REASON.LOCAL_ERRORS.WALLET_PROVISIONING_CANCELED,
    REASON.LOCAL_ERRORS.NO_AUTHENTICATION_METHODS_ENROLLED,
    REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED,
    REASON.CLIENT_ERRORS.TRANSACTION_EXPIRED,
    REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE,
    REASON.CLIENT_ERRORS.ALREADY_APPROVED_APPROVE_ATTEMPTED,
    REASON.CLIENT_ERRORS.ALREADY_APPROVED_DENY_ATTEMPTED,
    REASON.CLIENT_ERRORS.ALREADY_DENIED_APPROVE_ATTEMPTED,
    REASON.CLIENT_ERRORS.ALREADY_DENIED_DENY_ATTEMPTED,
    REASON.CLIENT_ERRORS.ALREADY_REVIEWED,
    REASON.LOCAL_ERRORS.WEBAUTHN.NOT_ALLOWED,
    REASON.LOCAL_ERRORS.WEBAUTHN.ABORT,
    REASON.LOCAL_ERRORS.WEBAUTHN.NOT_SUPPORTED,
    REASON.LOCAL_ERRORS.WEBAUTHN.TIMEOUT,
    REASON.LOCAL_ERRORS.HSM.CANCELED,
    REASON.LOCAL_ERRORS.HSM.NOT_AVAILABLE,
    REASON.LOCAL_ERRORS.HSM.LOCKOUT,
    REASON.LOCAL_ERRORS.HSM.AUTHENTICATION_FAILED,
]);

/** Non-error flow outcomes that are not MFA successes but represent valid, expected terminal states (e.g. user-initiated deny). Logged at 'info' level. */
const ALTERNATIVE_OUTCOMES = new Set<ReasonValue>([REASON.FLOW_OUTCOMES.TRANSACTION_DENIED]);

/**
 * Local credential failures that confirm the device credential is unusable, so it should be deleted
 * before recovery. The native library reports `KEY_ACCESS_FAILED` only when signing on iOS finds the key
 * data corrupted; a keystore read that fails reports its own reason instead.
 */
const CREDENTIAL_FAILURES_REQUIRING_LOCAL_DELETION = new Set<ReasonValue>([
    REASON.LOCAL_ERRORS.HSM.KEY_NOT_FOUND,
    REASON.LOCAL_ERRORS.HSM.NO_MATCHING_LOCAL_CREDENTIAL,
    REASON.LOCAL_ERRORS.HSM.KEY_ACCESS_FAILED,
    REASON.LOCAL_ERRORS.WEBAUTHN.NO_MATCHING_LOCAL_CREDENTIAL,
]);

/** How many times one flow may go back to re-registration after a failure a fresh registration can fix. */
const MAX_RECOVERY_ATTEMPTS = 1;

/** How many times one flow may request the authorization challenge again after its answer was lost. */
const MAX_CHALLENGE_RETRIES = 1;

/** How many times one signed request may be re-sent after its answer was lost. */
const MAX_RESENDS = 1;

/** Known errors that should rarely happen and may indicate a bug or unexpected state. Logged at 'error' level. Any reason not in either set is treated as UNCLASSIFIED (e.g. missing reason). */
const ANOMALOUS_FAILURES = new Set<ReasonValue>([
    REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED,
    REASON.CLIENT_ERRORS.NO_PENDING_REGISTRATION_CHALLENGE,
    REASON.CLIENT_ERRORS.AUTHENTICATION_REQUIRED,
    REASON.CLIENT_ERRORS.UNRECOGNIZED,
    REASON.SERVER_ERRORS.UNRECOGNIZED,
    REASON.LOCAL_ERRORS.UNHANDLED_API_RESPONSE,
    REASON.LOCAL_ERRORS.NO_RESPONSE,
    REASON.LOCAL_ERRORS.UNCONFIRMED,
    REASON.LOCAL_ERRORS.UNHANDLED_EXCEPTION,
    REASON.LOCAL_ERRORS.UNRECOGNIZED,
    REASON.LOCAL_ERRORS.SIGNATURE_MISSING,
    REASON.LOCAL_ERRORS.LOCAL_CREDENTIAL_UPDATE_FAILED,
    REASON.LOCAL_ERRORS.WEBAUTHN.INVALID_STATE,
    REASON.LOCAL_ERRORS.WEBAUTHN.SECURITY_ERROR,
    REASON.LOCAL_ERRORS.WEBAUTHN.CONSTRAINT_ERROR,
    REASON.LOCAL_ERRORS.WEBAUTHN.UNEXPECTED_RESPONSE,
    REASON.LOCAL_ERRORS.WEBAUTHN.UNRECOGNIZED,
    REASON.LOCAL_ERRORS.WEBAUTHN.DATA_ERROR,
    REASON.LOCAL_ERRORS.WEBAUTHN.UNKNOWN,
    REASON.LOCAL_ERRORS.WEBAUTHN.NO_MATCHING_LOCAL_CREDENTIAL,
    REASON.LOCAL_ERRORS.HSM.LOCKOUT_PERMANENT,
    REASON.LOCAL_ERRORS.HSM.SIGNATURE_FAILED,
    REASON.LOCAL_ERRORS.HSM.KEY_NOT_FOUND,
    REASON.LOCAL_ERRORS.HSM.KEY_CREATION_FAILED,
    REASON.LOCAL_ERRORS.HSM.KEY_ACCESS_FAILED,
    REASON.LOCAL_ERRORS.HSM.UNRECOGNIZED,
    REASON.LOCAL_ERRORS.HSM.UNRECOGNIZED_AUTH_TYPE,
    REASON.LOCAL_ERRORS.HSM.NO_MATCHING_LOCAL_CREDENTIAL,
]);

/** All states the MFA state machine can be in. */
const MFA_STATE = {
    CLOSED: 'closed',
    OPEN: 'open',
    CLOSING: 'closing',
    FLOW: 'flow',
    CANCEL_CONFIRM: 'cancelConfirm',
    CANCEL_CONFIRM_HIDDEN: 'hidden',
    CANCEL_CONFIRM_VISIBLE: 'visible',
    CANCELLING: 'cancelling',
    NETWORK: 'network',
    ONLINE: 'online',
    OFFLINE: 'offline',
    PREPARING: 'preparing',
    VALIDATING_DEVICE: 'validatingDevice',
    DECIDING_REGISTRATION: 'decidingRegistration',
    VALIDATE_CODE: 'validateCodeState',
    AWAITING_VALIDATE_CODE: 'awaitingValidateCode',
    AWAITING_INPUT: 'awaitingInput',
    INVALID_CODE: 'invalidCode',
    READY_TO_REQUEST_REGISTRATION_CHALLENGE: 'readyToRequestRegistrationChallenge',
    REQUESTING_REGISTRATION_CHALLENGE: 'requestingRegistrationChallenge',
    PROMPT: 'prompt',
    AWAITING_SOFT_PROMPT: 'awaitingSoftPrompt',
    CREATING_CREDENTIAL: 'creatingCredential',
    WAITING_TO_CREATE: 'waitingToCreate',
    CREATING_KEY: 'creatingKey',
    READY_TO_REGISTER: 'readyToRegister',
    REGISTERING_KEY: 'registeringKey',
    AUTHORIZING: 'authorizing',
    AWAITING_CHALLENGE_RETRY: 'awaitingChallengeRetry',
    WAITING_TO_SIGN: 'waitingToSign',
    SIGNING_CHALLENGE: 'signingChallenge',
    EXECUTING_SCENARIO_ACTION: 'executingScenarioAction',
    AWAITING_RESULT: 'awaitingResult',
    CANCELLING_IN_FLIGHT: 'cancellingInFlight',
    RESEND_PENDING: 'resendPending',
    AWAITING_RESEND: 'awaitingResend',
    WAITING_TO_RESEND: 'waitingToResend',
    DECISION_UNCONFIRMED: 'decisionUnconfirmed',
    OUTCOME: 'outcome',
    FINALIZING_OUTCOME: 'finalizingOutcome',
    SUCCESS: 'success',
    FAILURE: 'failure',
} as const;

const SHARED_VALUES = {
    /**
     * Scenario name mappings.
     */
    SCENARIO: SCENARIO_NAMES,

    /**
     * Prompt name mappings.
     */
    PROMPT: PROMPT_NAMES,

    /**
     * Maps authentication type to the corresponding prompt type.
     */
    PROMPT_TYPE_MAP: {
        BIOMETRICS_HSM: PROMPT_NAMES.BIOMETRICS_HSM,
        PASSKEYS: PROMPT_NAMES.PASSKEYS,
    },

    /**
     * Authentication type identifiers used for identification of allowed authentication methods in scenarios
     */
    TYPE: {
        BIOMETRICS_HSM: 'BIOMETRICS_HSM',
        PASSKEYS: 'PASSKEYS',
    },
    CHALLENGE_TYPE: {
        REGISTRATION: 'registration',
        AUTHENTICATION: 'authentication',
    },

    /**
     * One of these parameters are always present in any MFA request.
     * Validate code in the registration and signedChallenge in the authentication.
     */
    BASE_PARAMETERS: {
        SIGNED_CHALLENGE: 'signedChallenge',
        VALIDATE_CODE: 'validateCode',
    },
    API_RESPONSE_MAP,
    SIGNED_CHALLENGE_CLIENT_ERRORS,
    BACKEND_MESSAGE,
    SIGNED_CHALLENGE_FAILURE_MESSAGES,
    REASON,
    HTTP_STATUS,
    ROUTINE_FAILURES,
    ALTERNATIVE_OUTCOMES,
    ANOMALOUS_FAILURES,
    CREDENTIAL_FAILURES_REQUIRING_LOCAL_DELETION,
    MAX_RECOVERY_ATTEMPTS,
    MAX_CHALLENGE_RETRIES,
    MAX_RESENDS,

    /**
     * Specifically meaningful values for `multifactorAuthenticationPublicKeyIDs` in the `account` Onyx key.
     * Casting `[] as string[]` is necessary to allow us to actually store the value in Onyx. Otherwise the
     * `as const` would mean `[]` becomes `readonly []` (readonly empty array), which is more precise,
     * but isn't allowed to be assigned to a `string[]` field.
     */
    PUBLIC_KEYS_PREVIOUSLY_BUT_NOT_CURRENTLY_REGISTERED: [] as string[],
    PUBLIC_KEYS_AUTHENTICATION_NEVER_REGISTERED: undefined,

    /**
     * Used to determine the action for a particular transaction under LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS Onyx key.
     */
    REGISTRATION_STATUS: {
        NEVER_REGISTERED: 'never',
        NOT_REGISTERED: 'not_registered',
        REGISTERED_OTHER_DEVICE: 'other_device',
        REGISTERED_THIS_DEVICE: 'this_device',
    },

    LOCALLY_PROCESSED_TRANSACTION_ACTION: {
        APPROVE: 'Approve',
        DENY: 'Deny',
    },

    /**
     * Callback response values that determine what the MultifactorAuthenticationContext should do
     * after a scenario callback is executed.
     */
    CALLBACK_RESPONSE: {
        /** Skip the outcome screen - the callback handles navigation itself */
        SKIP_OUTCOME_SCREEN: 'SKIP_OUTCOME_SCREEN',

        /** Show the outcome screen - continue with normal flow */
        SHOW_OUTCOME_SCREEN: 'SHOW_OUTCOME_SCREEN',
    },

    /** All states the MFA state machine can be in. See {@link MFA_STATE}. */
    MFA_STATE,

    /** How long a confirmed cancel waits for its requests before the flow fails on its own. */
    CANCEL_TIMEOUT_MS: 60 * 1000,

    /**
     * How long a lost request waits before it is sent again. A dropped connection usually shows up as offline only a
     * moment after the request fails, so a retry sent at once could be lost the same way.
     */
    RETRY_DELAY_MS: 2 * 1000,

    /**
     * How long the scenario action waits for its answer before the flow treats it as lost. The server checks a
     * challenge when the request arrives and removes it when the command ends, so a re-send that arrives while the
     * first copy still runs isn't refused and runs next to it. Waiting this long keeps that rare.
     */
    REQUEST_TIMEOUT_MS: 30 * 1000,

    /**
     * How long after a deny was first sent it can still be sent again when its answer was lost. Later the user may have
     * decided again.
     */
    DENY_RESEND_WINDOW_MS: 30 * 1000,

    /**
     * How long one deny request waits for its answer before it counts as lost. A deny needs no challenge and a repeated
     * one answers "already denied", so it can be sent again sooner than a scenario action. With `DENY_RESEND_WINDOW_MS`
     * it stays within `CANCEL_TIMEOUT_MS`, so the deny settles before the flow stops waiting for it.
     */
    DENY_REQUEST_TIMEOUT_MS: 15 * 1000,

    /** Why the flow re-sent a scenario action, reported with the flow outcome. */
    RESEND_REASON: {
        NO_RESPONSE: 'noResponse',
        TIMEOUT: 'timeout',
    },

    /** Stable testIDs shared between MFA views and tests. */
    TEST_ID: {
        INITIAL_SCREEN: 'MultifactorAuthenticationInitialScreen',
        MODAL_BACKDROP: 'MultifactorAuthenticationModalBackdrop',
        OUTCOME_SCREEN: 'MultifactorAuthenticationOutcomeScreen',
        OUTCOME_CONFIRM_BUTTON: 'MultifactorAuthenticationOutcomeConfirmButton',
        PROMPT_CONFIRM_BUTTON: 'MultifactorAuthenticationPromptConfirmButton',
        UNCONFIRMED_SCREEN: 'MultifactorAuthenticationUnconfirmedScreen',
        UNCONFIRMED_RETRY_BUTTON: 'MultifactorAuthenticationUnconfirmedRetryButton',
        UNCONFIRMED_CLOSE_BUTTON: 'MultifactorAuthenticationUnconfirmedCloseButton',
        CANCEL_DIALOG_CONFIRM_BUTTON: 'MultifactorAuthenticationCancelDialogConfirmButton',
        CANCEL_DIALOG_DISMISS_BUTTON: 'MultifactorAuthenticationCancelDialogDismissButton',
        VALIDATE_CODE_INPUT: 'MultifactorAuthenticationValidateCodeInput',
        VALIDATE_CODE_SUBMIT_BUTTON: 'MultifactorAuthenticationValidateCodeSubmitButton',
        VALIDATE_CODE_RESEND_BUTTON: 'MultifactorAuthenticationValidateCodeResendButton',
    },
} as const;

export type {ReasonValue};
export default SHARED_VALUES;
