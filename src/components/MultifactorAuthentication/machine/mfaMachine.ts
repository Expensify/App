/** Coordinates MFA steps, network availability and cancellation so each scenario runs in the right order. */
import {deviceVerificationType} from '@components/MultifactorAuthentication/biometrics/operations';
import {navigate as mfaNavigate, resetMfaNavigation} from '@components/MultifactorAuthentication/mfaNavigation';
import addMFABreadcrumb from '@components/MultifactorAuthentication/observability/breadcrumbs';

import {getPrimaryContactMethod} from '@hooks/usePrimaryContactMethod';

import {isHttpResponse, isHttpSuccess} from '@libs/MultifactorAuthentication/shared/helpers';
import type {MFAError, MFAResult} from '@libs/MultifactorAuthentication/shared/MFAResult';
import {createLocalMFAError, createMFAErrorFromApiResponse, createUnhandledExceptionMFAError, getMFAFailureError} from '@libs/MultifactorAuthentication/shared/MFAResult';
import readOnyxValueOnce from '@libs/MultifactorAuthentication/shared/readOnyxValueOnce';
import type {MultifactorAuthenticationReason} from '@libs/MultifactorAuthentication/shared/types';
import Navigation from '@libs/Navigation/Navigation';
import {refresh as refreshNetworkState} from '@libs/NetworkState';

import {clearLocalMFAPublicKeyList, markHasAcceptedSoftPrompt} from '@userActions/MultifactorAuthentication';
import {requestValidateCodeAction} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {CONST as COMMON_CONST} from 'expensify-common';
import {and, assign, not, or, setup, stateIn} from 'xstate';

import type {CancelScenarioInput, MfaContext, MfaEvent, RecoverableStep, ResendReason} from './types';

import createActors from './mfaActors';

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;

// Absolute targets for the screen branches. The device check runs under `preparing`, so reaching a
// sibling branch needs an id target rather than a relative one.
const OUTCOME_TARGET = `#${MFA_STATE.OUTCOME}` as const;
const PROMPT_TARGET = `#${MFA_STATE.PROMPT}` as const;
const VALIDATE_CODE_TARGET = `#${MFA_STATE.VALIDATE_CODE}` as const;
const AUTHORIZING_TARGET = `#${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}` as const;
// `closing` is a sibling of `open`, not of `outcome`, so the finalize actor's SKIP_OUTCOME_SCREEN exit
// needs an absolute target the same way the branches above do.
const CLOSING_TARGET = `#${MFA_STATE.CLOSING}` as const;
const CANCELLING_TARGET = `#${MFA_STATE.CANCELLING}` as const;
const CANCELLING_IN_FLIGHT_TARGET = `#${MFA_STATE.CANCELLING_IN_FLIGHT}` as const;
// The state is just `visible`, so its id spells out the region to stay unique across the machine.
const CANCEL_CONFIRM_VISIBLE_ID = 'cancelConfirmVisible';
const CANCEL_CONFIRM_VISIBLE_TARGET = `#${CANCEL_CONFIRM_VISIBLE_ID}` as const;
const OFFLINE_TARGET = `#${MFA_STATE.OFFLINE}` as const;
const EXECUTING_SCENARIO_ACTION_TARGET = `#${MFA_STATE.EXECUTING_SCENARIO_ACTION}` as const;
const AWAITING_RESULT_TARGET = `${EXECUTING_SCENARIO_ACTION_TARGET}.${MFA_STATE.AWAITING_RESULT}` as const;
const RESEND_PENDING_TARGET = `#${MFA_STATE.RESEND_PENDING}` as const;
const DECISION_UNCONFIRMED_TARGET = `#${MFA_STATE.DECISION_UNCONFIRMED}` as const;

// The platform ceremonies wait while the cancel confirmation is up (the prompt would cover it) or while offline.
// Creating a key needs no network itself, but offline nothing could register it, so the user isn't prompted
// for a key that may never be used.
const CAN_START_CEREMONY = and([not(stateIn(CANCEL_CONFIRM_VISIBLE_TARGET)), not(stateIn(OFFLINE_TARGET))]);

// One literal shared by both branches of an explicit soft-prompt approval, so they can't drift apart.
const SOFT_PROMPT_ACCEPTED_ACTIONS = ['approveSoftPrompt', 'persistSoftPromptAcceptance'] as const;

/** `onCancel` is optional, so only the scenarios that define it carry the key. */
function getOnCancel(context: MfaContext): CancelScenarioInput['onCancel'] {
    return context.scenario && 'onCancel' in context.scenario ? context.scenario.onCancel : undefined;
}

/** Input of the `cancelScenario` actor, invoked the same way by `cancelling` and `cancellingInFlight`. */
function getCancelScenarioInput({context}: {context: MfaContext}): CancelScenarioInput {
    return {onCancel: getOnCancel(context), payload: context.payload};
}

/** A scenario with `shouldHideModalOnSuccess` has an invisible modal from the moment its action succeeds until the modal is gone. */
function isModalHiddenOnSuccess(context: MfaContext): boolean {
    return !!context.scenario && 'shouldHideModalOnSuccess' in context.scenario && context.scenarioResponse !== undefined;
}

function createCancelExceptionError(error: unknown) {
    return createUnhandledExceptionMFAError('Cancel', error);
}

/** The error a confirmed cancel ends with when its request doesn't return within `cancelTimeout`. */
function createCancelTimeoutError() {
    return createMFAErrorFromApiResponse(undefined, undefined, 'MFA cancel timed out');
}

/**
 * The outcome of a confirmed cancel that raced the scenario action, taken from the first result present in
 * this order: a successful scenario action, a successful cancel, a failed scenario action, a failed cancel.
 * Among the failures, one the server answered comes first: a request that got no response can't say what
 * the server did, while e.g. the cancel finding the transaction already approved can. Without `onCancel`
 * the cancel fails at once with CANCELED, so the scenario action decides unless its result never comes.
 * A result is missing when the wait timed out. A scenario action still running by then counts as lost, since
 * it may yet go through.
 */
function getInFlightCancelOutcome({scenarioActionResult, cancelError}: MfaContext): Partial<Pick<MfaContext, 'error' | 'scenarioResponse'>> {
    if (scenarioActionResult?.success) {
        return {scenarioResponse: scenarioActionResult.scenarioResponse};
    }
    if (cancelError && isHttpSuccess(cancelError.httpStatusCode)) {
        return {error: cancelError};
    }
    const scenarioActionError =
        scenarioActionResult?.error ??
        createMFAErrorFromApiResponse(0, CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE, 'Scenario action still running at the cancel timeout');
    return {error: [scenarioActionError, cancelError].find((error) => error && isHttpResponse(error.httpStatusCode)) ?? scenarioActionError};
}

/** Emails the code to the primary contact, read only now because it can change while the flow runs (e.g. during the device check). */
async function requestRegistrationValidateCode() {
    const [account, session] = await Promise.all([readOnyxValueOnce(ONYXKEYS.ACCOUNT), readOnyxValueOnce(ONYXKEYS.SESSION)]);
    requestValidateCodeAction({
        email: getPrimaryContactMethod(account?.primaryLogin, session?.email),
        reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REGISTER_AUTHENTICATION_KEY,
    });
}

/** A recoverable step's `onDone` event. Every recoverable step resolves to an `MFAResult`. */
type RecoverableStepDone = {event: {output: MFAResult}};

/**
 * Why a step goes back to registration, and what else that leaves stale. The server answers `Registration required`
 * only to an authentication challenge (requested while signing) or a scenario action, and `No pending registration
 * challenge` only to a key registration, and only signing can fail on the local key, so each step wires only the
 * causes it can hit.
 * - `keyUnknownToServer`: the Onyx copy of the server's key list is stale too. On web, registration excludes the
 *   local passkeys that list still contains, so a stale entry would make the authenticator refuse the new passkey.
 * - `localKeyUnusable`: the authorize actor already deleted the key, so nothing else needs clearing.
 * - `registrationChallengeGone`: the server keeps a registration challenge only for a while, and the soft prompt,
 *   the cancel dialog or an offline wait can hold the flow longer. Recovery drops the challenge itself, and the key
 *   made for it is never registered, so nothing else needs clearing.
 */
const RECOVERY_CAUSES = {
    keyUnknownToServer: {
        reasons: new Set<MultifactorAuthenticationReason>([CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED]),
        actions: ['clearServerCredentialList'],
    },
    localKeyUnusable: {
        reasons: CONST.MULTIFACTOR_AUTHENTICATION.CREDENTIAL_FAILURES_REQUIRING_LOCAL_DELETION,
        actions: [],
    },
    registrationChallengeGone: {
        reasons: new Set<MultifactorAuthenticationReason>([CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.NO_PENDING_REGISTRATION_CHALLENGE]),
        actions: [],
    },
} as const;

/**
 * The `onDone` branch that sends a failed step back to the validate-code screen to register a new key. It goes
 * right before the step's plain failure branch and after any branch that has to win over it, such as a confirmed
 * cancel: a branch above it takes precedence, so adding one there turns recovery off for the events it matches.
 */
function getRecoveryTransition(step: RecoverableStep, cause: keyof typeof RECOVERY_CAUSES) {
    const getRecoveryParams = ({event}: RecoverableStepDone) => ({error: getMFAFailureError(event.output), step});
    return {
        guard: {type: 'canRecover', params: ({event}: RecoverableStepDone) => ({result: event.output, reasons: RECOVERY_CAUSES[cause].reasons})},
        target: VALIDATE_CODE_TARGET,
        actions: [{type: 'logRecoveryStarted', params: getRecoveryParams}, ...RECOVERY_CAUSES[cause].actions, {type: 'prepareRecovery', params: getRecoveryParams}, 'requestValidateCode'],
    } as const;
}

/**
 * Whether the in-flight cancel settles on a lost answer, so nobody knows what the server did. The lost answer is always
 * the scenario action's: a lost cancel never decides, and an action still running when the wait times out counts as lost.
 */
function isInFlightCancelUnconfirmed({context}: {context: MfaContext}) {
    return getInFlightCancelOutcome(context).error?.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE;
}

function isIdempotentScenario({context}: {context: MfaContext}) {
    return !!context.scenario && 'idempotent' in context.scenario && !!context.scenario.idempotent;
}

/**
 * Whether the scenario action can go out again with the same signed challenge: once per challenge, and only when it is
 * safe to run twice. The server removes a challenge when its command ends, so a copy that arrives while the first one
 * still runs isn't refused and runs next to it.
 */
function canResendScenarioAction({context}: {context: MfaContext}) {
    return context.resendAttempts < CONST.MULTIFACTOR_AUTHENTICATION.MAX_RESENDS && isIdempotentScenario({context});
}

function getResendActions(reason: ResendReason) {
    return [
        {type: 'countResend', params: {reason}},
        {type: 'addResendBreadcrumb', params: {reason}},
    ] as const;
}

// Which prompt variant the screen renders is a device property, resolved once per platform.
const PROMPT_TYPE = CONST.MULTIFACTOR_AUTHENTICATION.PROMPT_TYPE_MAP[deviceVerificationType];

const DEFAULT_CONTEXT: MfaContext = {
    accountID: undefined,
    error: undefined,
    scenarioName: undefined,
    scenario: undefined,
    payload: undefined,
    runScenarioAction: undefined,
    validateCode: undefined,
    registrationChallenge: undefined,
    registrationKeyInfo: undefined,
    softPromptApproved: false,
    authenticationMethod: undefined,
    signedChallenge: undefined,
    scenarioResponse: undefined,
    promptPresentationPhase: undefined,
    validateCodePresentationPhase: undefined,
    registrationStateAtStart: undefined,
    isRegistrationComplete: false,
    isCancelConfirmed: false,
    cancelError: undefined,
    scenarioActionResult: undefined,
    scenarioActionAbortController: undefined,
    recoveryAttempts: 0,
    recoveredFrom: undefined,
    challengeRetries: 0,
    resendAttempts: 0,
    hasRetriedUnconfirmed: false,
    resendReasons: [],
    pendingResendReason: undefined,
    userRetries: 0,
};

/**
 * MFA state machine. The top level models the modal lifecycle (`closed` -> `open` -> `closing`).
 * Screen-owning states navigate on entry, while their nested processing states keep that screen
 * mounted across the related flow steps.
 *
 * No state is `final`: one long-lived actor serves every MFA flow (a top-level final state would
 * stop it).
 */
const MFAMachine = setup({
    // `{} as T` inside setup({types}) is XState v5's documented typing idiom (the values are erased
    // at runtime and only carry types); there is no assertion-free way to express it.
    /* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
    types: {
        context: {} as MfaContext,
        events: {} as MfaEvent,
        // Marks the steps that hold their request until the device is back online, so the screens show the offline view.
        tags: {} as 'waitingForNetwork',
    },
    /* eslint-enable @typescript-eslint/no-unsafe-type-assertion */
    actors: createActors(),
    guards: {
        hasError: ({context}) => context.error !== undefined,
        isModalHiddenOnSuccess: ({context}) => isModalHiddenOnSuccess(context),
        hasRegistrationChallenge: ({context}) => context.registrationChallenge !== undefined,
        hasResent: ({context}) => context.resendAttempts > 0,
        isCancelConfirmVisible: stateIn(CANCEL_CONFIRM_VISIBLE_TARGET),
        // Back asks for confirmation until the outcome. From there it closes the modal right away. While the
        // cancel itself runs (`cancelling`, or `cancellingInFlight` next to the scenario action), there is nothing left to ask.
        // Nor while a re-sent request runs, which a cancel can't take back, or once the app can't confirm the result.
        shouldConfirmCancel: and([
            not(stateIn(OUTCOME_TARGET)),
            not(stateIn(CANCELLING_TARGET)),
            not(stateIn(CANCELLING_IN_FLIGHT_TARGET)),
            not(and([stateIn(AWAITING_RESULT_TARGET), 'hasResent'])),
            not(stateIn(RESEND_PENDING_TARGET)),
            not(stateIn(DECISION_UNCONFIRMED_TARGET)),
        ]),
        // Offline, a cancel closes the modal without asking and without the scenario's cancel logic, which
        // couldn't reach the backend anyway.
        canCancelOffline: and([stateIn(OFFLINE_TARGET), not('isCancelConfirmVisible'), 'shouldConfirmCancel']),
        canAskToCancel: and([not(stateIn(OFFLINE_TARGET)), 'shouldConfirmCancel']),
        // The same rule for confirming the dialog once the device went offline while it was up.
        canConfirmCancelOffline: and([stateIn(OFFLINE_TARGET), 'isCancelConfirmVisible']),
        // Once the scenario action was sent, leaving can't tell whether it went through: from the unconfirmed screen, while
        // a lost one waits to be re-sent, or offline while it runs. Offline never sends the scenario's cancel (e.g. a deny).
        // The same holds for an offline close after *Try again*, since the first request's result stays unknown.
        closesUnconfirmed: or([
            stateIn(DECISION_UNCONFIRMED_TARGET),
            stateIn(RESEND_PENDING_TARGET),
            and([stateIn(OFFLINE_TARGET), stateIn(AWAITING_RESULT_TARGET)]),
            and(['canCancelOffline', 'hasRetriedUnconfirmed']),
        ]),
        isUnconfirmed: ({context}) => context.error?.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNCONFIRMED,
        isInFlightCancelUnconfirmed,
        // Running the action again is only safe when doing it twice does no harm, and not after the user asked to cancel it.
        canRetryUnconfirmed: ({context}) => isIdempotentScenario({context}) && !context.isCancelConfirmed,
        // A successful scenario action decides on its own; anything else waits for both results.
        canResolveInFlightCancel: ({context: {scenarioActionResult, cancelError}}) => !!scenarioActionResult?.success || (scenarioActionResult !== undefined && cancelError !== undefined),
        // A failure that a fresh key registration can fix restarts registration until the flow runs out of attempts.
        canRecover: ({context}, {result, reasons}: {result: MFAResult; reasons: ReadonlySet<MultifactorAuthenticationReason>}) =>
            !result.success && reasons.has(result.error.reason) && context.recoveryAttempts < CONST.MULTIFACTOR_AUTHENTICATION.MAX_RECOVERY_ATTEMPTS,
        // An unused challenge just expires on the server, so a lost one is requested again until the flow runs out of retries.
        canRetryChallenge: ({context}, {result}: {result: MFAResult}) =>
            !result.success &&
            result.error.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE &&
            context.challengeRetries < CONST.MULTIFACTOR_AUTHENTICATION.MAX_CHALLENGE_RETRIES,
        // A lost answer doesn't say whether the first copy still runs. See `canResendScenarioAction`.
        canResend: ({context}, {result}: {result: MFAResult}) =>
            !result.success && result.error.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE && canResendScenarioAction({context}),
        actionWaitsOnUser: ({context}) => !!context.scenario && 'actionWaitsOnUser' in context.scenario,
        // A request that hangs may still be running on the server (see `REQUEST_TIMEOUT_MS`), so the same rule holds.
        canResendAfterTimeout: canResendScenarioAction,
        // A retry that failed before its request went out says nothing new about the first one, whose result is still unknown.
        canReturnToUnconfirmed: ({context}, {result}: {result: MFAResult}) => !result.success && context.hasRetriedUnconfirmed,
        hasRetriedUnconfirmed: ({context}) => context.hasRetriedUnconfirmed,
        // The answer was lost and isn't re-sent or was lost again, or the server refused the re-sent challenge as used or
        // expired. Either way the first copy's result is unknown.
        isUnconfirmedResult: ({context}, {result}: {result: MFAResult}) =>
            !result.success &&
            (result.error.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_RESPONSE ||
                (result.error.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.AUTHENTICATION_REQUIRED && context.resendAttempts > 0)),
    },
    actions: {
        // Seeds the flow's context from the INIT event. A named action's event is typed as the full
        // machine-event union, so the guard narrows it to INIT to read the scenario fields; INIT is the
        // only transition wired here, so that early return is unreachable (it just satisfies the type checker).
        initFlow: assign(({event}) => {
            if (event.type !== 'INIT') {
                return {};
            }
            return {
                ...DEFAULT_CONTEXT,
                accountID: event.accountID,
                scenarioName: event.scenarioName,
                scenario: event.scenario,
                payload: event.payload,
                runScenarioAction: event.runScenarioAction,
                registrationStateAtStart: event.registrationStateAtStart,
            };
        }),
        // Deferring the outcome push until the modal-open transition settles lets the screen slide in
        // with a measured width and avoids the Android animation race.
        navigateToSuccessOutcome: () => {
            Navigation.runAfterTransition(() => mfaNavigate(SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_SUCCESS));
        },
        navigateToFailureOutcome: () => {
            Navigation.runAfterTransition(() => mfaNavigate(SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE));
        },
        navigateToPrompt: () => {
            Navigation.runAfterTransition(() => mfaNavigate(SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT, {promptType: PROMPT_TYPE}));
        },
        navigateToValidateCode: () => {
            Navigation.runAfterTransition(() => mfaNavigate(SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE));
        },
        // Emails the user a validate code. Runs only on the transitions into the validate-code screen
        // (the registration decision and recovery) and on an explicit resend request, never on
        // (re)entry, so the invalid-code retry loop cannot resend the email.
        requestValidateCode: () => {
            requestRegistrationValidateCode();
        },
        // Stores the submitted code. Same narrowing pattern as initFlow: only VALIDATE_CODE_ENTERED
        // is wired here, so the early return just satisfies the type checker.
        submitValidateCode: assign(({event}) => {
            if (event.type !== 'VALIDATE_CODE_ENTERED') {
                return {};
            }
            return {validateCode: event.validateCode};
        }),
        clearValidateCode: assign({validateCode: undefined}),
        approveSoftPrompt: assign({softPromptApproved: true}),
        persistSoftPromptAcceptance: ({context}) => {
            if (context.accountID === undefined) {
                throw new Error('MFA account must be initialized before persisting soft-prompt acceptance');
            }
            markHasAcceptedSoftPrompt(context.accountID);
        },
        resetContext: assign(() => ({...DEFAULT_CONTEXT})),
        markCancelConfirmed: assign({isCancelConfirmed: true}),
        abortScenarioAction: ({context}) => context.scenarioActionAbortController?.abort(),
        applyInFlightCancelOutcome: assign(({context}) => getInFlightCancelOutcome(context)),
        logRecoveryStarted: (_, {error, step}: {error: MFAError; step: RecoverableStep}) => {
            addMFABreadcrumb('Recovery started', {reason: error.reason, step}, 'warning');
        },
        clearServerCredentialList: () => clearLocalMFAPublicKeyList(),
        // Drops the failed attempt's registration challenge, so re-registration starts from a new validate code. The
        // validate code, key info and signed challenge are cleared by the exit actions of the states that hold them.
        // `isRegistrationComplete`, `softPromptApproved` and `authenticationMethod` are kept, because the outcome
        // telemetry reports the whole flow and the next attempt sets them again.
        prepareRecovery: assign(({context}, {error, step}: {error: MFAError; step: RecoverableStep}) => ({
            registrationChallenge: undefined,
            recoveryAttempts: context.recoveryAttempts + 1,
            recoveredFrom: context.recoveredFrom ?? {reason: error.reason, step},
        })),
        countChallengeRetry: assign({challengeRetries: ({context}) => context.challengeRetries + 1}),
        // Starts a reachability check now instead of at the next periodic one, so a dead connection can show up as offline before the retry.
        refreshNetworkState: () => refreshNetworkState(),
        addChallengeRetryBreadcrumb: ({context}) => {
            addMFABreadcrumb('Authorization challenge lost, requesting it again', {scenario: context.scenarioName}, 'warning');
        },
        countResend: assign(({context}, {reason}: {reason: ResendReason}) => ({
            resendAttempts: context.resendAttempts + 1,
            pendingResendReason: reason,
        })),
        // The re-send is reported once its request goes out, not while it still waits for the network.
        reportResendSent: assign(({context}) => ({
            resendReasons: context.pendingResendReason ? [...context.resendReasons, context.pendingResendReason] : context.resendReasons,
            pendingResendReason: undefined,
        })),
        addResendBreadcrumb: ({context}, {reason}: {reason: ResendReason}) => {
            addMFABreadcrumb('Scenario action answer lost, re-sending it', {scenario: context.scenarioName, reason}, 'warning');
        },
        startUserRetry: assign({signedChallenge: undefined, hasRetriedUnconfirmed: true, userRetries: ({context}) => context.userRetries + 1}),
        addUserRetryBreadcrumb: ({context}) => {
            addMFABreadcrumb('Trying the scenario action again with a fresh challenge', {scenario: context.scenarioName, userRetries: context.userRetries});
        },
        addUnconfirmedBreadcrumb: ({context}) => {
            addMFABreadcrumb('Scenario action result unconfirmed', {scenario: context.scenarioName, isCancelConfirmed: context.isCancelConfirmed}, 'warning');
        },
        markUnconfirmed: assign({
            error: () => createLocalMFAError(CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNCONFIRMED, 'Closed without knowing whether the scenario action went through'),
        }),
        // Without these a flow waiting for the network looks the same as a stuck one in Sentry.
        addNetworkOfflineBreadcrumb: ({context}) => {
            addMFABreadcrumb('Network offline', {scenario: context.scenarioName}, 'warning');
        },
        addNetworkOnlineBreadcrumb: ({context}) => {
            addMFABreadcrumb('Network online', {scenario: context.scenarioName});
        },
        // Keeps the message and payload that existing Sentry queries for an offline cancel filter on.
        addOfflineCancelBreadcrumb: ({context}) => {
            addMFABreadcrumb('Flow cancelled - closing directly', {hasScenario: !!context.scenario, isOffline: true}, 'warning');
        },
        // Clears the module-level navigation buffer (pendingNavigation/hasInitialLaidOut). Owned by
        // the machine so a navigator that unmounts mid-close cannot leave a stale buffered screen
        // behind for the next flow.
        clearModalOpenNavigationState: () => resetMfaNavigation(),
    },
    delays: {
        // How long `closing` waits for MODAL_CLOSED before re-entering `closed` on its own; longer
        // than any close animation can take.
        closeFallback: CONST.MAX_TRANSITION_START_WAIT_MS + CONST.MAX_TRANSITION_DURATION_MS + CONST.ANIMATED_TRANSITION,
        // How long a confirmed cancel (`cancelling`, `cancellingInFlight`) waits for its requests, since back and
        // Escape can't leave either state.
        cancelTimeout: CONST.MULTIFACTOR_AUTHENTICATION.CANCEL_TIMEOUT_MS,
        retryDelay: CONST.MULTIFACTOR_AUTHENTICATION.RETRY_DELAY_MS,
        requestTimeout: CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS,
    },
}).createMachine({
    id: 'mfa',
    initial: MFA_STATE.CLOSED,
    context: DEFAULT_CONTEXT,
    states: {
        [MFA_STATE.CLOSED]: {
            // The wipe runs on every (re)entry so no flow data (validate code, challenges, scenario
            // response) outlives the modal.
            entry: ['resetContext', 'clearModalOpenNavigationState'],
            on: {
                // Accepted only here: an INIT sent while the modal is open or still closing is
                // dropped rather than started on dirty state.
                INIT: {target: MFA_STATE.OPEN, actions: 'initFlow'},
            },
        },
        // Three regions run side by side: `flow` walks the MFA steps, `cancelConfirm` tracks the
        // cancel-confirmation dialog, so opening the dialog never stops the step that is running, and
        // `network` tracks whether the device is offline.
        [MFA_STATE.OPEN]: {
            type: 'parallel',
            on: {
                CLOSE_MODAL: MFA_STATE.CLOSING,
            },
            states: {
                [MFA_STATE.FLOW]: {
                    initial: MFA_STATE.PREPARING,
                    on: {
                        // Declared once for every step. The dialog hides itself once the flow reaches `cancelling`.
                        // `executingScenarioAction` overrides this while its request is in flight.
                        // Offline the cancel logic couldn't reach the backend, so a confirm closes the modal instead,
                        // as unconfirmed once the user tried again (see `closesUnconfirmed`).
                        CONFIRM_CANCEL: [
                            {guard: and(['canConfirmCancelOffline', 'hasRetriedUnconfirmed']), target: OUTCOME_TARGET, actions: 'markUnconfirmed'},
                            {guard: 'canConfirmCancelOffline', target: CLOSING_TARGET, actions: 'addOfflineCancelBreadcrumb'},
                            {guard: stateIn(CANCEL_CONFIRM_VISIBLE_TARGET), target: `.${MFA_STATE.CANCELLING}`},
                        ],
                        // Every cancel that doesn't ask first. The dialog region only opens the dialog.
                        REQUEST_CANCEL: [
                            // Ends the flow without the scenario's cancel logic. The callback and telemetry still run with UNCONFIRMED.
                            {guard: 'closesUnconfirmed', target: OUTCOME_TARGET, actions: 'markUnconfirmed'},
                            {guard: 'canCancelOffline', target: CLOSING_TARGET, actions: 'addOfflineCancelBreadcrumb'},
                        ],
                    },
                    states: {
                        // This is the transparent initial screen, and its child states run the pre-screen
                        // work the user waits through.
                        [MFA_STATE.PREPARING]: {
                            initial: MFA_STATE.VALIDATING_DEVICE,
                            states: {
                                [MFA_STATE.VALIDATING_DEVICE]: {
                                    invoke: {
                                        id: 'validateDevice',
                                        src: 'validateDevice',
                                        input: ({context}) => {
                                            if (!context.scenario) {
                                                throw new Error('MFA scenario must be initialized before device validation');
                                            }
                                            return {allowedAuthenticationMethods: context.scenario.allowedAuthenticationMethods};
                                        },
                                        onDone: [
                                            {guard: ({event}) => !event.output.success, target: OUTCOME_TARGET, actions: assign({error: ({event}) => getMFAFailureError(event.output)})},
                                            {target: MFA_STATE.DECIDING_REGISTRATION},
                                        ],
                                        // Expected refusals travel as failed results through onDone, so a
                                        // rejection means the platform check itself threw unexpectedly.
                                        onError: {
                                            target: OUTCOME_TARGET,
                                            actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Device check', event.error)}),
                                        },
                                    },
                                },
                                [MFA_STATE.DECIDING_REGISTRATION]: {
                                    invoke: {
                                        id: 'loadRegistrationState',
                                        src: 'loadRegistrationState',
                                        input: ({context}) => {
                                            if (context.accountID === undefined) {
                                                throw new Error('MFA account must be initialized before the registration decision');
                                            }
                                            return {accountID: context.accountID};
                                        },
                                        // A fresh (re-)registration always requires soft-prompt approval. A returning
                                        // user who already accepted it skips the soft prompt and authorizes directly
                                        // instead of re-confirming. Both signals come from the same account-scoped actor read.
                                        onDone: [
                                            {guard: ({event}) => event.output.hasLocalCredentials && event.output.hasEverAcceptedSoftPrompt, target: AUTHORIZING_TARGET},
                                            {guard: ({event}) => event.output.hasLocalCredentials, target: PROMPT_TARGET},
                                            {target: VALIDATE_CODE_TARGET, actions: 'requestValidateCode'},
                                        ],
                                        onError: {
                                            target: OUTCOME_TARGET,
                                            actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Registration state check', event.error)}),
                                        },
                                    },
                                },
                            },
                        },
                        [MFA_STATE.VALIDATE_CODE]: {
                            id: MFA_STATE.VALIDATE_CODE,
                            entry: 'navigateToValidateCode',
                            // A cancel can leave while a code entered offline is still held.
                            exit: 'clearValidateCode',
                            initial: MFA_STATE.AWAITING_VALIDATE_CODE,
                            states: {
                                // Waits for the emailed code. A resend is accepted only here, so one fired
                                // while the challenge request is in flight is dropped instead of emailing a
                                // code the pending submission ignores.
                                [MFA_STATE.AWAITING_VALIDATE_CODE]: {
                                    entry: assign({validateCodePresentationPhase: MFA_STATE.AWAITING_VALIDATE_CODE}),
                                    initial: MFA_STATE.AWAITING_INPUT,
                                    on: {
                                        VALIDATE_CODE_ENTERED: {target: MFA_STATE.READY_TO_REQUEST_REGISTRATION_CHALLENGE, actions: 'submitValidateCode'},
                                        RESEND_VALIDATE_CODE: {target: `.${MFA_STATE.AWAITING_INPUT}`, actions: 'requestValidateCode'},
                                    },
                                    states: {
                                        [MFA_STATE.AWAITING_INPUT]: {},
                                        // The backend rejected the submitted code. The screen shows the
                                        // inline error exactly while this state is active, so every way out
                                        // (typing, a resend, a new submission) drops the error by
                                        // construction and nothing stale can outlive the screen.
                                        [MFA_STATE.INVALID_CODE]: {
                                            on: {
                                                VALIDATE_CODE_CHANGED: MFA_STATE.AWAITING_INPUT,
                                            },
                                        },
                                    },
                                },
                                // Holds a code entered offline and sends it once back online. An expired code is rejected like a wrong one, so the user can resend.
                                [MFA_STATE.READY_TO_REQUEST_REGISTRATION_CHALLENGE]: {
                                    // The form counts as submitting already, so it stays locked if it shows while the code is held.
                                    entry: assign({validateCodePresentationPhase: MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE}),
                                    tags: ['waitingForNetwork'],
                                    always: {guard: not(stateIn(OFFLINE_TARGET)), target: MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE},
                                },
                                [MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE]: {
                                    entry: assign({validateCodePresentationPhase: MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE}),
                                    // The submitted code is needed only while this actor starts and runs. Clear it on
                                    // every way out so the one-time code cannot outlive the request that consumes it.
                                    exit: 'clearValidateCode',
                                    invoke: {
                                        id: 'requestRegistrationChallenge',
                                        src: 'requestRegistrationChallenge',
                                        input: ({context}) => {
                                            if (context.validateCode === undefined) {
                                                throw new Error('MFA validate code must be stored before requesting a registration challenge');
                                            }
                                            return {validateCode: context.validateCode};
                                        },
                                        onDone: [
                                            {
                                                guard: ({event}) => event.output.success,
                                                target: PROMPT_TARGET,
                                                actions: assign({registrationChallenge: ({event}) => (event.output.success ? event.output.challenge : undefined)}),
                                            },
                                            {
                                                guard: ({event}) =>
                                                    !event.output.success &&
                                                    getMFAFailureError(event.output).reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE,
                                                target: `${MFA_STATE.AWAITING_VALIDATE_CODE}.${MFA_STATE.INVALID_CODE}`,
                                            },
                                            {target: OUTCOME_TARGET, actions: assign({error: ({event}) => getMFAFailureError(event.output)})},
                                        ],
                                        onError: {
                                            target: OUTCOME_TARGET,
                                            actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Registration challenge request', event.error)}),
                                        },
                                    },
                                },
                            },
                        },
                        // Reached for a fresh/re-registration, or a returning user who hasn't accepted the soft
                        // prompt yet - see the routing comment on `decidingRegistration`.
                        [MFA_STATE.PROMPT]: {
                            id: MFA_STATE.PROMPT,
                            entry: ['navigateToPrompt'],
                            initial: MFA_STATE.AWAITING_SOFT_PROMPT,
                            states: {
                                [MFA_STATE.AWAITING_SOFT_PROMPT]: {
                                    // See `promptPresentationPhase` in types.ts for why this is set on entry.
                                    entry: assign({promptPresentationPhase: MFA_STATE.AWAITING_SOFT_PROMPT}),
                                    on: {
                                        SOFT_PROMPT_APPROVED: [
                                            {guard: 'hasRegistrationChallenge', target: MFA_STATE.CREATING_CREDENTIAL, actions: SOFT_PROMPT_ACCEPTED_ACTIONS},
                                            {target: MFA_STATE.AUTHORIZING, actions: SOFT_PROMPT_ACCEPTED_ACTIONS},
                                        ],
                                    },
                                },
                                // Registration and authorization stay under `prompt` so the prompt screen and its
                                // fingerprint animation remain mounted throughout.
                                // The platform ceremony, then the backend registration of the key it created.
                                [MFA_STATE.CREATING_CREDENTIAL]: {
                                    entry: assign({promptPresentationPhase: MFA_STATE.CREATING_CREDENTIAL}),
                                    exit: assign({registrationKeyInfo: undefined}),
                                    initial: MFA_STATE.WAITING_TO_CREATE,
                                    states: {
                                        // The platform prompt would cover the cancel confirmation, so the ceremony runs only while
                                        // no cancel is pending: dismissing starts it, confirming leaves for `cancelling`. Otherwise
                                        // this passes straight through. It is a separate state because `invoke` only starts on entry,
                                        // and opening the dialog stops the ceremony by leaving `creatingKey`.
                                        [MFA_STATE.WAITING_TO_CREATE]: {
                                            tags: ['waitingForNetwork'],
                                            always: {guard: CAN_START_CEREMONY, target: MFA_STATE.CREATING_KEY},
                                        },
                                        [MFA_STATE.CREATING_KEY]: {
                                            // Nothing has reached the backend yet, so dismissing restarts it with the same registration
                                            // challenge. A browser that ignores the abort can still leave an extra passkey behind.
                                            always: {guard: 'isCancelConfirmVisible', target: MFA_STATE.WAITING_TO_CREATE},
                                            invoke: {
                                                id: 'createCredential',
                                                src: 'createCredential',
                                                input: ({context}) => {
                                                    if (context.accountID === undefined || context.registrationChallenge === undefined) {
                                                        throw new Error('MFA account and registration challenge must be stored before creating a credential');
                                                    }
                                                    return {accountID: context.accountID, registrationChallenge: context.registrationChallenge};
                                                },
                                                onDone: [
                                                    {
                                                        guard: ({event}) => !event.output.success,
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => getMFAFailureError(event.output)}),
                                                    },
                                                    {
                                                        target: MFA_STATE.READY_TO_REGISTER,
                                                        actions: assign({registrationKeyInfo: ({event}) => (event.output.success ? event.output.keyInfo : undefined)}),
                                                    },
                                                ],
                                                onError: {
                                                    target: OUTCOME_TARGET,
                                                    actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Credential creation', event.error)}),
                                                },
                                            },
                                        },
                                        // Holds the created key while offline and registers it once back online. The key is kept rather
                                        // than recreated, since a new one would reuse the same registration challenge (a fresh challenge
                                        // needs a new validate code). The dialog doesn't hold it, because registration runs behind the
                                        // dialog anyway.
                                        [MFA_STATE.READY_TO_REGISTER]: {
                                            tags: ['waitingForNetwork'],
                                            always: {guard: not(stateIn(OFFLINE_TARGET)), target: MFA_STATE.REGISTERING_KEY},
                                        },
                                        // A registration request can't be taken back once sent, so opening the dialog doesn't stop
                                        // it. A confirmed cancel still leaves and drops its result; the server keeps the key, which is harmless.
                                        [MFA_STATE.REGISTERING_KEY]: {
                                            invoke: {
                                                id: 'registerCredential',
                                                src: 'registerCredential',
                                                input: ({context}) => {
                                                    if (context.registrationKeyInfo === undefined) {
                                                        throw new Error('MFA key info must be stored before registering a credential');
                                                    }
                                                    return {keyInfo: context.registrationKeyInfo};
                                                },
                                                onDone: [
                                                    getRecoveryTransition(MFA_STATE.REGISTERING_KEY, 'registrationChallengeGone'),
                                                    {
                                                        guard: ({event}) => !event.output.success,
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => getMFAFailureError(event.output)}),
                                                    },
                                                    {target: AUTHORIZING_TARGET, actions: assign({isRegistrationComplete: true})},
                                                ],
                                                onError: {
                                                    target: OUTCOME_TARGET,
                                                    actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Credential registration', event.error)}),
                                                },
                                            },
                                        },
                                    },
                                },
                                // Reached once local credentials are confirmed (returning user) or freshly created.
                                // The device-local ceremony, then the scenario's backend action.
                                [MFA_STATE.AUTHORIZING]: {
                                    entry: assign({promptPresentationPhase: MFA_STATE.AUTHORIZING}),
                                    exit: assign({signedChallenge: undefined}),
                                    initial: MFA_STATE.WAITING_TO_SIGN,
                                    states: {
                                        // A lost challenge waits a moment before `waitingToSign` asks for a fresh one, so a dropped
                                        // connection that the app hasn't noticed yet holds the retry offline instead of losing it too.
                                        [MFA_STATE.AWAITING_CHALLENGE_RETRY]: {
                                            tags: ['waitingForNetwork'],
                                            entry: 'refreshNetworkState',
                                            after: {retryDelay: MFA_STATE.WAITING_TO_SIGN},
                                        },
                                        // Same hold as `waitingToCreate`: the ceremony runs only while no cancel dialog is up and while online.
                                        [MFA_STATE.WAITING_TO_SIGN]: {
                                            tags: ['waitingForNetwork'],
                                            always: {guard: CAN_START_CEREMONY, target: MFA_STATE.SIGNING_CHALLENGE},
                                        },
                                        [MFA_STATE.SIGNING_CHALLENGE]: {
                                            // The scenario action never goes out while the dialog is up. Dismissing restarts with a fresh
                                            // challenge: requests are cheap, which beats keeping one in context and handling its expiry.
                                            // A native prompt that is already open can't be dismissed, so its signature is dropped
                                            // and the prompt shows again after the dismiss.
                                            always: {guard: 'isCancelConfirmVisible', target: MFA_STATE.WAITING_TO_SIGN},
                                            invoke: {
                                                id: 'authorize',
                                                src: 'authorize',
                                                input: ({context}) => {
                                                    // The scenario action is checked here too, so a missing one fails before the user is prompted.
                                                    if (context.accountID === undefined || context.runScenarioAction === undefined) {
                                                        throw new Error('MFA account and scenario action must be initialized before authorization');
                                                    }
                                                    return {accountID: context.accountID};
                                                },
                                                onDone: [
                                                    getRecoveryTransition(MFA_STATE.SIGNING_CHALLENGE, 'keyUnknownToServer'),
                                                    getRecoveryTransition(MFA_STATE.SIGNING_CHALLENGE, 'localKeyUnusable'),
                                                    {
                                                        guard: {type: 'canRetryChallenge', params: ({event}) => ({result: event.output})},
                                                        target: MFA_STATE.AWAITING_CHALLENGE_RETRY,
                                                        actions: ['countChallengeRetry', 'addChallengeRetryBreadcrumb'],
                                                    },
                                                    // Recovery above still wins, and a failure on its way ends on the failure screen.
                                                    {guard: {type: 'canReturnToUnconfirmed', params: ({event}) => ({result: event.output})}, target: MFA_STATE.DECISION_UNCONFIRMED},
                                                    {
                                                        guard: ({event}) => !event.output.success,
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => getMFAFailureError(event.output)}),
                                                    },
                                                    // Offline the signature is dropped and re-signed online, since the challenge may expire meanwhile.
                                                    {guard: stateIn(OFFLINE_TARGET), target: MFA_STATE.WAITING_TO_SIGN},
                                                    // The scenario action takes the method as input, so it is stored before the request
                                                    // and outcome telemetry reports it even when the scenario action fails.
                                                    // A new signed challenge gets its own re-send.
                                                    {
                                                        target: MFA_STATE.EXECUTING_SCENARIO_ACTION,
                                                        actions: assign(({event}) =>
                                                            event.output.success
                                                                ? {signedChallenge: event.output.signedChallenge, authenticationMethod: event.output.authenticationMethod, resendAttempts: 0}
                                                                : {},
                                                        ),
                                                    },
                                                ],
                                                onError: [
                                                    {guard: 'hasRetriedUnconfirmed', target: MFA_STATE.DECISION_UNCONFIRMED},
                                                    {
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Authorization', event.error)}),
                                                    },
                                                ],
                                            },
                                        },
                                        [MFA_STATE.EXECUTING_SCENARIO_ACTION]: {
                                            id: MFA_STATE.EXECUTING_SCENARIO_ACTION,
                                            entry: assign({scenarioActionAbortController: () => new AbortController()}),
                                            initial: MFA_STATE.AWAITING_RESULT,
                                            on: {
                                                // The request is already out and can't be taken back, so a confirmed cancel runs `onCancel`
                                                // next to it and waits for both results rather than dropping the request's.
                                                CONFIRM_CANCEL: {guard: stateIn(CANCEL_CONFIRM_VISIBLE_TARGET), target: `.${MFA_STATE.CANCELLING_IN_FLIGHT}`},
                                            },
                                            // Invoked here rather than in a substate, so moving to `cancellingInFlight` keeps the request running.
                                            invoke: {
                                                id: 'executeScenarioAction',
                                                src: 'executeScenarioAction',
                                                input: ({context}) => {
                                                    if (
                                                        context.runScenarioAction === undefined ||
                                                        context.signedChallenge === undefined ||
                                                        context.authenticationMethod === undefined ||
                                                        context.scenarioActionAbortController === undefined
                                                    ) {
                                                        throw new Error('MFA scenario action and signed challenge must be stored before executing the scenario action');
                                                    }
                                                    return {
                                                        runScenarioAction: context.runScenarioAction,
                                                        abortController: context.scenarioActionAbortController,
                                                        signedChallenge: context.signedChallenge,
                                                        authenticationMethod: context.authenticationMethod,
                                                    };
                                                },
                                                onDone: [
                                                    // A confirmed cancel holds the result until `cancellingInFlight` decides with both.
                                                    {guard: stateIn(CANCELLING_IN_FLIGHT_TARGET), actions: assign({scenarioActionResult: ({event}) => event.output})},
                                                    getRecoveryTransition(MFA_STATE.EXECUTING_SCENARIO_ACTION, 'keyUnknownToServer'),
                                                    {
                                                        guard: {type: 'canResend', params: ({event}) => ({result: event.output})},
                                                        target: MFA_STATE.RESEND_PENDING,
                                                        actions: getResendActions(CONST.MULTIFACTOR_AUTHENTICATION.RESEND_REASON.NO_RESPONSE),
                                                    },
                                                    {guard: {type: 'isUnconfirmedResult', params: ({event}) => ({result: event.output})}, target: MFA_STATE.DECISION_UNCONFIRMED},
                                                    {
                                                        guard: ({event}) => !event.output.success,
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => getMFAFailureError(event.output)}),
                                                    },
                                                    {
                                                        target: OUTCOME_TARGET,
                                                        actions: assign(({event}) => (event.output.success ? {scenarioResponse: event.output.scenarioResponse} : {})),
                                                    },
                                                ],
                                                onError: [
                                                    {
                                                        guard: stateIn(CANCELLING_IN_FLIGHT_TARGET),
                                                        actions: assign({
                                                            scenarioActionResult: ({event}) => ({success: false, error: createUnhandledExceptionMFAError('Scenario action', event.error)}),
                                                        }),
                                                    },
                                                    {
                                                        target: OUTCOME_TARGET,
                                                        actions: assign({error: ({event}) => createUnhandledExceptionMFAError('Scenario action', event.error)}),
                                                    },
                                                ],
                                            },
                                            states: {
                                                // Leaving on the timeout stops the request's actor, so its late answer is ignored.
                                                // The timer lives here, not on the parent, so `cancellingInFlight` waits on `cancelTimeout` alone.
                                                [MFA_STATE.AWAITING_RESULT]: {
                                                    after: {
                                                        requestTimeout: [
                                                            // Not a hung request: the action is still waiting on the user, so the flow keeps waiting too.
                                                            {guard: 'actionWaitsOnUser'},
                                                            {
                                                                guard: 'canResendAfterTimeout',
                                                                target: RESEND_PENDING_TARGET,
                                                                actions: getResendActions(CONST.MULTIFACTOR_AUTHENTICATION.RESEND_REASON.TIMEOUT),
                                                            },
                                                            {target: DECISION_UNCONFIRMED_TARGET},
                                                        ],
                                                    },
                                                },
                                                // The request already sent can't be taken back, so the cancel races it and `getInFlightCancelOutcome`
                                                // picks the result. The abort lets an action skip local work it has not started yet; such an action
                                                // then fails with CANCELED, so the race never ends in a success the user cancelled.
                                                [MFA_STATE.CANCELLING_IN_FLIGHT]: {
                                                    id: MFA_STATE.CANCELLING_IN_FLIGHT,
                                                    entry: ['markCancelConfirmed', 'abortScenarioAction'],
                                                    // A lost scenario action isn't re-sent here, since the user asked to cancel it.
                                                    always: [
                                                        {guard: and(['canResolveInFlightCancel', 'isInFlightCancelUnconfirmed']), target: DECISION_UNCONFIRMED_TARGET},
                                                        {guard: 'canResolveInFlightCancel', target: OUTCOME_TARGET, actions: 'applyInFlightCancelOutcome'},
                                                    ],
                                                    after: {
                                                        cancelTimeout: [
                                                            {guard: 'isInFlightCancelUnconfirmed', target: DECISION_UNCONFIRMED_TARGET},
                                                            {target: OUTCOME_TARGET, actions: 'applyInFlightCancelOutcome'},
                                                        ],
                                                    },
                                                    invoke: {
                                                        id: 'cancelScenario',
                                                        src: 'cancelScenario',
                                                        input: getCancelScenarioInput,
                                                        onDone: {actions: assign({cancelError: ({event}) => event.output})},
                                                        onError: {actions: assign({cancelError: ({event}) => createCancelExceptionError(event.error)})},
                                                    },
                                                },
                                            },
                                        },
                                        // Holds a scenario action whose answer was lost and sends the same signed request again
                                        // once online. See `canResendScenarioAction` for when that is safe.
                                        [MFA_STATE.RESEND_PENDING]: {
                                            id: MFA_STATE.RESEND_PENDING,
                                            tags: ['waitingForNetwork'],
                                            initial: MFA_STATE.AWAITING_RESEND,
                                            states: {
                                                // Same pause as `awaitingChallengeRetry`, so a dropped connection doesn't lose the only re-send too.
                                                [MFA_STATE.AWAITING_RESEND]: {
                                                    id: MFA_STATE.AWAITING_RESEND,
                                                    entry: 'refreshNetworkState',
                                                    after: {retryDelay: MFA_STATE.WAITING_TO_RESEND},
                                                },
                                                [MFA_STATE.WAITING_TO_RESEND]: {
                                                    always: {guard: not(stateIn(OFFLINE_TARGET)), target: EXECUTING_SCENARIO_ACTION_TARGET, actions: 'reportResendSent'},
                                                },
                                            },
                                        },
                                        // The app can't tell whether the scenario action went through. Trying again signs a fresh
                                        // challenge, so it needs the user's tap. Back and Close leave without sending anything.
                                        [MFA_STATE.DECISION_UNCONFIRMED]: {
                                            id: MFA_STATE.DECISION_UNCONFIRMED,
                                            entry: 'addUnconfirmedBreadcrumb',
                                            on: {
                                                RETRY_WITH_NEW_CHALLENGE: {
                                                    guard: 'canRetryUnconfirmed',
                                                    target: MFA_STATE.WAITING_TO_SIGN,
                                                    actions: ['startUserRetry', 'addUserRetryBreadcrumb'],
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        // Turns a confirmed cancel into a failed flow, so the outcome path runs the callback,
                        // telemetry and failure screen as for any other failure.
                        [MFA_STATE.CANCELLING]: {
                            id: MFA_STATE.CANCELLING,
                            entry: 'markCancelConfirmed',
                            after: {cancelTimeout: {target: OUTCOME_TARGET, actions: assign({error: createCancelTimeoutError})}},
                            invoke: {
                                id: 'cancelScenario',
                                src: 'cancelScenario',
                                input: getCancelScenarioInput,
                                onDone: {target: OUTCOME_TARGET, actions: assign({error: ({event}) => event.output})},
                                onError: {target: OUTCOME_TARGET, actions: assign({error: ({event}) => createCancelExceptionError(event.error)})},
                            },
                        },
                        [MFA_STATE.OUTCOME]: {
                            id: MFA_STATE.OUTCOME,
                            initial: MFA_STATE.FINALIZING_OUTCOME,
                            // The result is decided before `outcome` is entered, so there is nothing a dialog could ask about:
                            // back closes the modal from every outcome state, including while the callback still runs.
                            on: {REQUEST_CANCEL: CLOSING_TARGET},
                            states: {
                                // Runs the scenario's callback (and, when it returns SKIP_OUTCOME_SCREEN, lets the
                                // callback own navigation instead of showing an outcome screen) before deciding
                                // success or failure. See `finalizeOutcomeActor` for what it does.
                                [MFA_STATE.FINALIZING_OUTCOME]: {
                                    invoke: {
                                        id: 'finalizeOutcome',
                                        src: 'finalizeOutcome',
                                        input: ({context}) => {
                                            if (context.accountID === undefined || context.scenario === undefined || context.scenarioName === undefined) {
                                                throw new Error('MFA account and scenario must be initialized before finalizing the outcome');
                                            }
                                            return {
                                                callback: context.scenario.callback,
                                                payload: context.payload,
                                                accountID: context.accountID,
                                                scenarioName: context.scenarioName,
                                                scenarioResponse: context.scenarioResponse,
                                                error: context.error,
                                                authenticationMethod: context.authenticationMethod,
                                                isRegistrationComplete: context.isRegistrationComplete,
                                                softPromptApproved: context.softPromptApproved,
                                                registrationStateAtStart: context.registrationStateAtStart,
                                                isCancelConfirmed: context.isCancelConfirmed,
                                                recoveryAttempts: context.recoveryAttempts,
                                                recoveredFrom: context.recoveredFrom,
                                                challengeRetries: context.challengeRetries,
                                                resendReasons: context.resendReasons,
                                                userRetries: context.userRetries,
                                            };
                                        },
                                        onDone: [
                                            // The user already saw the unconfirmed screen and chose to leave.
                                            {guard: 'isUnconfirmed', target: CLOSING_TARGET},
                                            {
                                                guard: ({event}) => event.output.callbackResponse === CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SKIP_OUTCOME_SCREEN,
                                                target: CLOSING_TARGET,
                                            },
                                            // The modal is already invisible, so a callback that threw closes it rather than showing a screen nobody can see.
                                            {guard: 'isModalHiddenOnSuccess', target: CLOSING_TARGET},
                                            {guard: 'hasError', target: MFA_STATE.FAILURE},
                                            {target: MFA_STATE.SUCCESS},
                                        ],
                                        // Neither the scenario callback nor the end-of-flow telemetry rejects the actor
                                        // (both are contained there), so reaching here means something else in the actor
                                        // threw unexpectedly. Route on the error state already known before this actor
                                        // ran, rather than re-running the callback.
                                        onError: [
                                            {guard: 'isModalHiddenOnSuccess', target: CLOSING_TARGET},
                                            {guard: 'isUnconfirmed', target: CLOSING_TARGET},
                                            {guard: 'hasError', target: MFA_STATE.FAILURE},
                                            {target: MFA_STATE.SUCCESS},
                                        ],
                                    },
                                },
                                [MFA_STATE.SUCCESS]: {entry: ['navigateToSuccessOutcome']},
                                [MFA_STATE.FAILURE]: {entry: ['navigateToFailureOutcome']},
                            },
                        },
                    },
                },
                [MFA_STATE.CANCEL_CONFIRM]: {
                    initial: MFA_STATE.CANCEL_CONFIRM_HIDDEN,
                    states: {
                        [MFA_STATE.CANCEL_CONFIRM_HIDDEN]: {
                            on: {
                                REQUEST_CANCEL: {guard: 'canAskToCancel', target: MFA_STATE.CANCEL_CONFIRM_VISIBLE},
                            },
                        },
                        [MFA_STATE.CANCEL_CONFIRM_VISIBLE]: {
                            id: CANCEL_CONFIRM_VISIBLE_ID,
                            on: {
                                DISMISS_CANCEL: MFA_STATE.CANCEL_CONFIRM_HIDDEN,
                            },
                            // The flow owns CONFIRM_CANCEL. Once it moves on to the cancel, or reaches the outcome behind
                            // the dialog, there is nothing left to confirm, so the dialog hides.
                            always: {guard: not('shouldConfirmCancel'), target: MFA_STATE.CANCEL_CONFIRM_HIDDEN},
                        },
                    },
                },
                // Invoked children start only after the INIT macrostep, so the status arrives right after it. That is
                // early enough because `preparing` always waits on an async actor before any step can need the network.
                // Invoked on the region rather than a leaf, so the watcher isn't restarted on every change.
                [MFA_STATE.NETWORK]: {
                    initial: MFA_STATE.ONLINE,
                    invoke: {id: 'watchNetwork', src: 'watchNetwork'},
                    states: {
                        [MFA_STATE.ONLINE]: {
                            on: {NETWORK_OFFLINE: {target: MFA_STATE.OFFLINE, actions: 'addNetworkOfflineBreadcrumb'}},
                        },
                        // Steps already sent keep running; only the steps that would go to the network next wait for `online`.
                        [MFA_STATE.OFFLINE]: {
                            id: MFA_STATE.OFFLINE,
                            on: {NETWORK_ONLINE: {target: MFA_STATE.ONLINE, actions: 'addNetworkOnlineBreadcrumb'}},
                        },
                    },
                },
            },
        },
        // Modal teardown. The context still holds the flow data here on purpose: the outcome screen
        // stays visible while it slides out. The navigator sends MODAL_CLOSED once the close
        // animation finishes; if it unmounts before that, the event never comes and the
        // `closeFallback` timer re-enters `closed` instead.
        [MFA_STATE.CLOSING]: {
            id: MFA_STATE.CLOSING,
            on: {
                MODAL_CLOSED: MFA_STATE.CLOSED,
            },
            after: {
                closeFallback: {target: MFA_STATE.CLOSED},
            },
        },
    },
});

export default MFAMachine;
export {isModalHiddenOnSuccess};
