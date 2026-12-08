import type DotLottieAnimation from '@components/LottieAnimations/types';
import type {AllowedAuthenticationMethods} from '@components/MultifactorAuthentication/biometrics/checkDeviceEligibility';
import type {CancelConfirmModalProps} from '@components/MultifactorAuthentication/components/Modals/createCancelConfirmModal';

import type {MFAError} from '@libs/MultifactorAuthentication/shared/MFAResult';
import type {
    AllMultifactorAuthenticationBaseParameters,
    MultifactorAuthenticationActionParams,
    MultifactorAuthenticationReason,
    MultifactorAuthenticationScenarioCallback,
    RegistrationKeyInfo,
} from '@libs/MultifactorAuthentication/shared/types';

import type CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type IconAsset from '@src/types/utils/IconAsset';

/**
 * Configuration types for multifactor authentication UI and scenarios.
 */
import type {EmptyObject, ValueOf} from 'type-fest';

import type {MULTIFACTOR_AUTHENTICATION_PROMPT_UI, MultifactorAuthenticationScenarioPayload} from './index';

/**
 * Configuration for cancel confirmation modal in multifactor authentication.
 */
type MultifactorAuthenticationCancelConfirm = {
    description?: TranslationPaths;
    cancelButtonText?: TranslationPaths;
    confirmButtonText?: TranslationPaths;
    title?: TranslationPaths;
};

/**
 * Configuration for multifactor authentication prompt display with illustration and translations.
 */
type MultifactorAuthenticationPromptConfig = {
    illustration: DotLottieAnimation | IconAsset;
    title: TranslationPaths;
    subtitle: TranslationPaths;
};

/**
 * Collection of prompts keyed by prompt identifier.
 */
type MultifactorAuthenticationPrompt = Record<string, MultifactorAuthenticationPromptConfig>;

/**
 * Configuration for modals in multifactor authentication flows.
 */
type MultifactorAuthenticationModal = {
    cancelConfirmation: (props: CancelConfirmModalProps) => React.ReactElement<CancelConfirmModalProps>;
};

type FailureScreenOverrides = Partial<Record<MultifactorAuthenticationReason, React.ReactElement>>;

/**
 * Outcome screens and related configuration displayed after MFA flow completes.
 * Screen fields are required in resolved configs, all fields optional in custom configs (merged with defaults).
 */
type MultifactorAuthenticationOutcomeScreens = {
    successScreen: React.ReactElement;
    defaultClientFailureScreen: React.ReactElement;
    defaultServerFailureScreen: React.ReactElement;
    failureScreens?: FailureScreenOverrides;
};

/**
 * Response from a multifactor authentication scenario action.
 */
type MultifactorAuthenticationScenarioResponse = {
    httpStatusCode: number | undefined;
    reason: MultifactorAuthenticationReason | undefined;
    message: string | undefined;

    /** Optional response body containing scenario-specific data (e.g., {pin: number} for PIN reveal) */
    body?: Record<string, unknown>;
};

/**
 * Pure function type for scenario actions that return HTTP response and reason.
 */
type MultifactorAuthenticationScenarioPureMethod<T extends Record<string, unknown>> = (
    params: MultifactorAuthenticationActionParams<T, 'signedChallenge'>,
    context?: {signal: AbortSignal},
) => Promise<MultifactorAuthenticationScenarioResponse>;

/**
 * Shared scenario fields (non-UI) common to both resolved and custom configs.
 */
type MultifactorAuthenticationScenarioBase<T extends Record<string, unknown> = EmptyObject> = {
    action: MultifactorAuthenticationScenarioPureMethod<T>;
    allowedAuthenticationMethods: AllowedAuthenticationMethods;

    /**
     * Whether the scenario does not require any additional parameters except for the native biometrics data.
     * If it is the case, the scenario needs to be defined as such
     * so the absence of payload will be tolerated at the run-time.
     */
    pure?: true;

    /**
     * Callback function that is invoked after the API call completes (success or failure).
     * The callback receives the success status and input containing HTTP code, message, and response body.
     * Returns a MultifactorAuthenticationCallbackResponse value that determines the post-callback behavior
     * (e.g., whether to show the outcome screen or let the callback handle navigation).
     */
    callback?: MultifactorAuthenticationScenarioCallback;

    /** Makes the MFA modal invisible once the action succeeds, so the callback must skip the outcome screen. */
    shouldHideModalOnSuccess?: true;

    /**
     * Called when the user confirms cancelling the MFA flow. The flow fails with the returned MFAError,
     * which picks the outcome screen. When absent, the flow fails with LOCAL_ERRORS.CANCELED. Either way
     * `callback` then runs with `isCancelConfirmed` set, so it can skip what the cancel already did.
     */
    onCancel?: (payload: MultifactorAuthenticationScenarioAdditionalParams<MultifactorAuthenticationScenario> | undefined) => Promise<MFAError>;

    /** Whether running the action twice is safe: again with a fresh challenge, or as a re-sent copy next to a first one that may still be running. */
    idempotent?: true;

    /** The action waits on the user outside the modal, e.g. in a native wallet sheet, so a long wait doesn't mean a hung request. */
    actionWaitsOnUser?: true;

    /**
     * Copy for the screen shown when the app can't tell whether the action went through. `retrySubtitle` shows next to
     * "Try again" and `checkSubtitle` when no retry is offered. Whatever is left out falls back to the generic copy.
     */
    unconfirmedCopy?: {title: TranslationPaths; retrySubtitle?: TranslationPaths; checkSubtitle?: TranslationPaths};
};

/**
 * Complete scenario configuration including action, UI, and metadata.
 */
type MultifactorAuthenticationScenarioConfig<T extends Record<string, unknown> = EmptyObject> = MultifactorAuthenticationScenarioBase<T> &
    MultifactorAuthenticationOutcomeScreens & {
        modals: MultifactorAuthenticationModal;
    };

/**
 * Scenario configuration for custom scenarios with optional overrides.
 * Outcome screens and modals are optional — they are merged with defaults at runtime.
 */
type MultifactorAuthenticationScenarioCustomConfig<T extends Record<string, unknown> = EmptyObject> = MultifactorAuthenticationScenarioBase<T> &
    Partial<MultifactorAuthenticationOutcomeScreens> & {
        modals?: Partial<MultifactorAuthenticationModal>;
    };

/**
 * Default UI configuration shared across scenarios.
 */
type MultifactorAuthenticationDefaultUIConfig = Required<MultifactorAuthenticationOutcomeScreens> & {
    modals: MultifactorAuthenticationModal;
};

/**
 * Record mapping all scenarios to their configurations.
 */
type MultifactorAuthenticationScenarioConfigRecord = Record<MultifactorAuthenticationScenario, MultifactorAuthenticationScenarioConfig<never>>;

/**
 * Additional parameters specific to a scenario.
 */
type MultifactorAuthenticationScenarioAdditionalParams<T extends MultifactorAuthenticationScenario> = T extends keyof MultifactorAuthenticationScenarioPayload
    ? MultifactorAuthenticationScenarioPayload[T]
    : EmptyObject;

/**
 * Optional authentication factors with scenario-specific parameters.
 */
type MultifactorAuthenticationScenarioParams<T extends MultifactorAuthenticationScenario> = Partial<AllMultifactorAuthenticationBaseParameters> &
    MultifactorAuthenticationScenarioAdditionalParams<T>;

/**
 * All required authentication factors with scenario-specific parameters.
 */

type MultifactorAuthenticationPromptType = keyof typeof MULTIFACTOR_AUTHENTICATION_PROMPT_UI;

/**
 * Parameters required for biometrics registration scenario.
 */
type RegisterBiometricsParams = Omit<
    MultifactorAuthenticationActionParams<
        {
            keyInfo: RegistrationKeyInfo;
        },
        'validateCode'
    >,
    'authenticationMethod'
>;

/**
 * Type-safe parameters for each multifactor authentication scenario.
 */
type MultifactorAuthenticationScenarioParameters = {
    [key in MultifactorAuthenticationScenario]: MultifactorAuthenticationActionParams<
        key extends keyof MultifactorAuthenticationScenarioPayload ? MultifactorAuthenticationScenarioPayload[key] : EmptyObject,
        'signedChallenge'
    >;
} & {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    'REGISTER-BIOMETRICS': RegisterBiometricsParams;
};

/**
 * Identifier for different multifactor authentication scenarios.
 */
type MultifactorAuthenticationScenario = ValueOf<typeof CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO>;

/**
 * Converts a scenario's parameters for API use by replacing signedChallenge with its stringified form.
 * The signedChallenge is validated as a structured object in the action layer, but needs to
 * JSON.stringify when sent to the API.
 */
type MultifactorAuthenticationAPIParams<T extends MultifactorAuthenticationScenario> = Omit<MultifactorAuthenticationScenarioParameters[T], 'signedChallenge'> & {
    signedChallenge: string;
};

export type {
    MultifactorAuthenticationPrompt,
    MultifactorAuthenticationScenarioResponse,
    MultifactorAuthenticationScenarioAdditionalParams,
    MultifactorAuthenticationScenarioParameters,
    MultifactorAuthenticationScenario,
    MultifactorAuthenticationScenarioParams,
    MultifactorAuthenticationPromptType,
    MultifactorAuthenticationScenarioConfig,
    MultifactorAuthenticationScenarioConfigRecord,
    MultifactorAuthenticationDefaultUIConfig,
    MultifactorAuthenticationCancelConfirm,
    MultifactorAuthenticationScenarioCustomConfig,
    MultifactorAuthenticationAPIParams,
};
