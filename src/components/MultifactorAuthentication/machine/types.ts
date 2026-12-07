import type {MFARegistrationStateSnapshot} from '@components/MultifactorAuthentication/biometrics/captureRegistrationState';
import type {AllowedAuthenticationMethods} from '@components/MultifactorAuthentication/biometrics/checkDeviceEligibility';
import type {CreateCredentialParams, CreateCredentialResult} from '@components/MultifactorAuthentication/biometrics/shared/types';
import type {MultifactorAuthenticationScenarioConfigFor} from '@components/MultifactorAuthentication/config';
import type {
    MultifactorAuthenticationScenario,
    MultifactorAuthenticationScenarioAdditionalParams,
    MultifactorAuthenticationScenarioConfig,
    MultifactorAuthenticationScenarioParams,
    MultifactorAuthenticationScenarioResponse,
} from '@components/MultifactorAuthentication/config/types';

import type {RegistrationChallenge, SignedChallenge} from '@libs/MultifactorAuthentication/shared/challengeTypes';
import type {MFAError, MFAResult} from '@libs/MultifactorAuthentication/shared/MFAResult';
import type {
    AuthTypeInfo,
    MultifactorAuthenticationCallbackResponse,
    MultifactorAuthenticationReason,
    MultifactorAuthenticationScenarioCallback,
    RegistrationKeyInfo,
} from '@libs/MultifactorAuthentication/shared/types';

import type {RunScenarioAction} from '@userActions/MultifactorAuthentication/processing';

import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/**
 * The machine's context: every field the flow owns and writes. The legacy reducer that used to hold
 * the not-yet-migrated fields has been fully retired, so this is now the flow's only state - there is
 * no second shape a field could still live in.
 */
type MfaContext = {
    /** Account that owns the active flow and its device-local MFA state */
    accountID: number | undefined;

    /** Current error state - stops the flow and navigates to the failure outcome */
    error: MFAError | undefined;

    /** Scenario name identifier (e.g. 'AUTHORIZE-TRANSACTION') */
    scenarioName: MultifactorAuthenticationScenario | undefined;

    /** Current scenario configuration being executed */
    scenario: MultifactorAuthenticationScenarioConfigFor<MultifactorAuthenticationScenario> | undefined;

    /** Additional parameters for the current scenario */
    payload: MultifactorAuthenticationScenarioAdditionalParams<MultifactorAuthenticationScenario> | undefined;

    /** Scenario action already bound to the matching payload while INIT's scenario generic is known. */
    runScenarioAction: RunScenarioAction | undefined;

    /** Validate code the user entered on this flow's validate-code screen */
    validateCode: string | undefined;

    /** Registration challenge retained through post-registration authorization; recovery clears it before re-registration. */
    registrationChallenge: RegistrationChallenge | undefined;

    /** Key info from the credential ceremony, held until backend registration consumes it. Cleared on leaving `creatingCredential`. */
    registrationKeyInfo: RegistrationKeyInfo | undefined;

    /** Whether the user approved the soft prompt during this flow. The durable acceptance lives in Onyx under the device-biometrics key. */
    softPromptApproved: boolean;

    /** Authentication method the authorization actor signed the challenge with */
    authenticationMethod: AuthTypeInfo | undefined;

    /** Challenge signed by the ceremony, held until the scenario action consumes it. Cleared on leaving `authorizing`. */
    signedChallenge: SignedChallenge | undefined;

    /** Response from the scenario action, handed to the scenario callback and the outcome telemetry */
    scenarioResponse: MultifactorAuthenticationScenarioResponse | undefined;

    /**
     * Last prompt sub-state that had something to show. Kept after the flow moves on to the outcome,
     * so the prompt screen doesn't snap back to default content while it's still mounted and
     * animating out. Cleared when the machine enters `closed` after the modal finishes closing.
     */
    promptPresentationPhase: PromptPresentationPhase | undefined;

    /** Same idea as `promptPresentationPhase`, for the validate-code screen. */
    validateCodePresentationPhase: ValidateCodePresentationPhase | undefined;

    /** Registration snapshot captured before INIT, carried only for the outcome telemetry's start/end comparison. */
    registrationStateAtStart: MFARegistrationStateSnapshot | undefined;

    /** Whether this flow completed a fresh credential registration (`creatingCredential` succeeded) before authorizing. */
    isRegistrationComplete: boolean;

    /**
     * Whether the user confirmed a cancel in this flow. The screen behind the dialog reads it to stay busy
     * until the cancel returns. Like the presentation phases, it is kept until the modal fully closes, so
     * the screen doesn't turn interactive again while it is still mounted and animating out.
     */
    isCancelConfirmed: boolean;

    /** The `onCancel` result while `cancellingInFlight`, held until `cancellingInFlight` decides the outcome. */
    cancelError: MFAError | undefined;

    /** The scenario action's result while `cancellingInFlight`, held until `cancellingInFlight` decides the outcome. */
    scenarioActionResult: ExecuteScenarioActionOutput | undefined;

    /** Aborts the running scenario action's local work once the user confirms a cancel. Set on entering `executingScenarioAction`. */
    scenarioActionAbortController: AbortController | undefined;

    /** How many times this flow went back to re-registration after a recoverable credential failure. Once it reaches the limit, such a failure ends the flow instead. */
    recoveryAttempts: number;

    /** The failure the flow's first recovery started from, carried for the outcome telemetry. */
    recoveredFrom: RecoveredFrom | undefined;

    /** How many times the authorization challenge was requested again after its answer was lost. */
    challengeRetries: number;

    /** How many times the current signed request was re-sent after its answer was lost. A fresh challenge starts it over. */
    resendAttempts: number;

    /** Whether the user tried again with a fresh challenge after the app couldn't confirm the result, which stays unknown. */
    hasRetriedUnconfirmed: boolean;

    /** Why each scenario action re-send in this flow happened, across every signed challenge. Reported with the outcome. */
    resendReasons: ResendReason[];

    /** Why the re-send that still waits for the network was decided. It joins `resendReasons` once its request goes out. */
    pendingResendReason: ResendReason | undefined;

    /** How many times the user tried again with a fresh challenge after the app couldn't confirm the result. */
    userRetries: number;
};

/** The steps whose failure a fresh key registration can fix. */
type RecoverableStep =
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.REGISTERING_KEY
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.SIGNING_CHALLENGE
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.EXECUTING_SCENARIO_ACTION;

/** See `MfaContext.recoveredFrom`. */
type RecoveredFrom = {reason: MultifactorAuthenticationReason; step: RecoverableStep};
/** See `MfaContext.resendReasons`. */
type ResendReason = ValueOf<typeof CONST.MULTIFACTOR_AUTHENTICATION.RESEND_REASON>;

/** See `MfaContext.promptPresentationPhase`. */
type PromptPresentationPhase =
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.AWAITING_SOFT_PROMPT
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.CREATING_CREDENTIAL
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.AUTHORIZING;

/** See `MfaContext.validateCodePresentationPhase`. */
type ValidateCodePresentationPhase =
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.AWAITING_VALIDATE_CODE
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE;

/** Modal lifecycle state the view layer reads: the machine's three top-level states. */
type MfaModalState =
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.CLOSED
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.OPEN
    | typeof CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE.CLOSING;

/**
 * `T` keeps the scenario name, config, and payload aligned.
 * The default allows this event to be used as part of `MfaEvent`.
 */
type MultifactorAuthenticationInitEvent<T extends MultifactorAuthenticationScenario = MultifactorAuthenticationScenario> = {
    type: 'INIT';
    accountID: number;
    scenarioName: T;
    scenario: MultifactorAuthenticationScenarioConfigFor<T>;
    payload: MultifactorAuthenticationScenarioParams<T> | undefined;
    runScenarioAction: RunScenarioAction;
    registrationStateAtStart: MFARegistrationStateSnapshot;
};

/** Events handled by the MFA state machine. */
type MfaEvent =
    | MultifactorAuthenticationInitEvent
    | {type: 'CLOSE_MODAL'}
    | {type: 'MODAL_CLOSED'}
    | {type: 'SOFT_PROMPT_APPROVED'}
    | {type: 'VALIDATE_CODE_ENTERED'; validateCode: string}
    | {type: 'RESEND_VALIDATE_CODE'}
    | {type: 'VALIDATE_CODE_CHANGED'}
    | {type: 'REQUEST_CANCEL'}
    | {type: 'DISMISS_CANCEL'}
    | {type: 'CONFIRM_CANCEL'}
    | {type: 'NETWORK_OFFLINE'}
    | {type: 'NETWORK_ONLINE'}
    // Runs the scenario action again with a fresh challenge after the app couldn't confirm the first one.
    | {type: 'RETRY_WITH_NEW_CHALLENGE'};

/** Describes the input the machine passes to the device-check actor. */
type ValidateDeviceInput = {allowedAuthenticationMethods: AllowedAuthenticationMethods};

/** Identifies the account whose device-local registration state the machine loads. */
type LoadRegistrationStateInput = {accountID: number};

/**
 * The registration snapshot as read by the shared `captureRegistrationState` helper. The registration
 * decision routes on `hasLocalCredentials` and `hasEverAcceptedSoftPrompt` only; `hasServerCredentials`
 * comes along because the helper reads all three at once and the extra read is cheap.
 */
type LoadRegistrationStateOutput = MFARegistrationStateSnapshot;

/** Validate code sent to the backend to obtain a registration challenge. */
type RequestRegistrationChallengeInput = {validateCode: string};

/** A successful response must carry the validated registration challenge. */
type RequestRegistrationChallengeOutput = MFAResult<{challenge: RegistrationChallenge}>;

/** Input the machine passes to the credential-creation actor: everything `CreateCredentialParams` needs except the abort signal, which the actor supplies itself. */
type CreateCredentialInput = Omit<CreateCredentialParams, 'signal'>;

/** The credential-creation actor's result. A success carries the key info that backend registration needs. */
type CreateCredentialOutput = CreateCredentialResult;

/** Input the machine passes to the backend-registration actor: the key info the credential ceremony produced. */
type RegisterCredentialInput = {keyInfo: RegistrationKeyInfo};

/** The backend-registration actor's result. A success carries no additional data. */
type RegisterCredentialOutput = MFAResult;

/** Input the machine passes to the authorization actor: the account whose credential signs the challenge. */
type AuthorizeInput = {
    accountID: number;
};

/** The authorization actor's result. A success carries the signed challenge and the authentication method the ceremony signed it with. */
type AuthorizeOutput = MFAResult<{signedChallenge: SignedChallenge; authenticationMethod: AuthTypeInfo}>;

/** Input the machine passes to the scenario-action actor: the runner bound at INIT and the ceremony's result. */
type ExecuteScenarioActionInput = {
    runScenarioAction: RunScenarioAction;
    abortController: AbortController;
    signedChallenge: SignedChallenge;
    authenticationMethod: AuthTypeInfo;
};

/** The scenario-action actor's result. A success carries the scenario action's response. */
type ExecuteScenarioActionOutput = MFAResult<{scenarioResponse: MultifactorAuthenticationScenarioResponse}>;

/**
 * Input the machine passes to the finalize-outcome actor: the scenario's own callback and payload, and
 * the raw flow results (`scenarioResponse`, `error`) plus every flag `trackMFAFlowOutcome` reads. The
 * actor derives success, the callback input and `isAuthorizationComplete` from the raw results itself,
 * so there is exactly one place that interprets them. Named `payload` (not e.g. `scenarioPayload`) so
 * the dev-only XState inspector's name-based masking still covers it - see the inspector-safety note on
 * the finalize actor.
 */
type FinalizeOutcomeInput = {
    callback: MultifactorAuthenticationScenarioCallback;
    payload: MultifactorAuthenticationScenarioAdditionalParams<MultifactorAuthenticationScenario> | undefined;
    accountID: number;
    scenarioName: MultifactorAuthenticationScenario;
    scenarioResponse: MultifactorAuthenticationScenarioResponse | undefined;
    error: MFAError | undefined;
    authenticationMethod: AuthTypeInfo | undefined;
    isRegistrationComplete: boolean;
    softPromptApproved: boolean;
    registrationStateAtStart: MFARegistrationStateSnapshot | undefined;
    isCancelConfirmed: boolean;
    recoveryAttempts: number;
    recoveredFrom: RecoveredFrom | undefined;
    challengeRetries: number;
    resendReasons: ResendReason[];
    userRetries: number;
};

/**
 * The finalize-outcome actor's result: what the scenario callback decided about post-outcome
 * navigation. Always one of the two responses - `customConfig` gives every scenario a callback and the
 * callback type returns one, and the actor's own catch falls back to `SHOW_OUTCOME_SCREEN` - so the
 * machine's `onDone` guard on it is an exhaustive two-way choice.
 */
type FinalizeOutcomeOutput = {
    callbackResponse: MultifactorAuthenticationCallbackResponse;
};

/**
 * Input the machine passes to the cancel actor: the scenario's optional cancel logic and its payload.
 * Named `payload` for the inspector masking, same as `FinalizeOutcomeInput`.
 */
type CancelScenarioInput = {
    onCancel: MultifactorAuthenticationScenarioConfig['onCancel'];
    payload: MultifactorAuthenticationScenarioAdditionalParams<MultifactorAuthenticationScenario> | undefined;
};

/** The cancel actor's result: the error the cancelled flow fails with, which picks the outcome screen. */
type CancelScenarioOutput = MFAError;

export type {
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
    MfaContext,
    MfaEvent,
    MfaModalState,
    MultifactorAuthenticationInitEvent,
    RecoverableStep,
    RecoveredFrom,
    RegisterCredentialInput,
    RegisterCredentialOutput,
    RequestRegistrationChallengeInput,
    RequestRegistrationChallengeOutput,
    ResendReason,
    ValidateDeviceInput,
};
