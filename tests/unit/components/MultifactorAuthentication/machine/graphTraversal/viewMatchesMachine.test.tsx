import {act, fireEvent, screen, within} from '@testing-library/react-native';

import type {MfaActorDoneEvent, MfaInternalEvent, MfaMachineEvent} from '@components/MultifactorAuthentication/machine/machineEvents';
import mfaMachine from '@components/MultifactorAuthentication/machine/mfaMachine';
import snapshotToState from '@components/MultifactorAuthentication/machine/snapshotToState';
import {mfaNavigationRef} from '@components/MultifactorAuthentication/mfaNavigation';

import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type * as MfaRealUiMocks from 'tests/utils/mfa/realUi/mocks';
import type {SnapshotFrom} from 'xstate';

import Onyx from 'react-native-onyx';
import {MFA_TEST_ACCOUNT_ID} from 'tests/utils/mfa/flowFixtures';
import getWalkedPaths, {actorDoneEventType, actorErrorEventType, isAutoDrivenEvent, RESEND_PAUSE_OVER_EVENT} from 'tests/utils/mfa/flowPaths';
import {getSettleableLeafStates} from 'tests/utils/mfa/leafStates';
import renderMfaUi, {waitOutResendPause} from 'tests/utils/mfa/realUi/harness';
import {
    authorizeControl,
    cancelScenarioControl,
    createCredentialControl,
    registerCredentialControl,
    executeScenarioActionControl,
    finalizeOutcomeControl,
    loadRegistrationStateControl,
    registrationStateCaptureControl,
    pendingModalClose,
    requestRegistrationChallengeControl,
    resetMfaUiMocks,
    validateDeviceControl,
} from 'tests/utils/mfa/realUi/mocks';
import {translateLocal} from 'tests/utils/TestHelper';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';
import {matchesState} from 'xstate';

// This file tests that the rendered modal matches the machine: it mounts the production providers and
// navigator, drives each machine event as a real gesture, and asserts the UI markers of the reached
// state at every step of every generated path. A state or event added to the machine appears in the
// walked paths automatically, and the type checks and guard suites then demand the hand-written
// pieces it needs, such as an executor or a UI assertion. The machine-only suites live in
// `everyStateReachable.test.ts`, and the guard suites below check that the walk and `testConfig` stay complete.

// This mock forces a wide layout so the navigator renders the backdrop used as the mounted marker.
jest.mock('@hooks/useResponsiveLayout');
// This mock disables the dev-only Stately inspector so `useInspectedMachine` falls back to `useMachine`.
jest.mock('@libs/XStateInspector', () => ({__esModule: true, default: {inspect: undefined}}));

// Jest hoists every `jest.mock` call above the imports, so a factory cannot reference a top-of-file
// import. Each factory below therefore loads the shared mock module through `jest.requireActual`.

// The UI walk needs to control invoked actor outcomes, and the actors' real side effects are outside the modal lifecycle contract.
jest.mock('@components/MultifactorAuthentication/machine/mfaActors', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').mfaActorsMock());
// The Provider's pre-INIT snapshot is a real Onyx/platform read outside the modal lifecycle contract.
jest.mock('@components/MultifactorAuthentication/biometrics/captureRegistrationState', () =>
    jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').captureRegistrationStateMock(),
);
// RenderHTML requires an ambient provider that this lifecycle test does not mount.
jest.mock('@components/RenderHTML', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').renderHtmlMock());
// The resend countdown is a real-time presentational timer; finishing it immediately keeps the resend button pressable for the walk.
jest.mock('@components/ValidateCodeCountdown', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').validateCodeCountdownMock());
// The cancel-confirmation dialog's modal shell finishes its transitions through Reanimated callbacks that never fire under jest.
jest.mock('@components/Modal/ReanimatedModal', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').reanimatedModalMock());
// Browser and Android history synchronization is outside the contract between the machine and UI.
jest.mock('@components/MultifactorAuthentication/useSyncMfaModalNavigatorWithHistory', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').syncHistoryMock());
// The test renderer runs no real navigation transitions, so the mock controls when the transition callbacks fire.
jest.mock('@libs/Navigation/Navigation', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').navigationMock());
// The validate-code email request is a backend call outside the modal lifecycle contract.
jest.mock('@libs/actions/User', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').userActionsMock());

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;

// These UI markers distinguish the closed, closing, and outcome states. The backdrop exists only while the MFA navigator is mounted.
const TEST_ID = CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID;

/** Every event the walk drives as a gesture, which is all of them except the ones XState raises on its own. */
type MfaDrivableEventType = Exclude<MfaMachineEvent['type'], MfaInternalEvent['type']>;

/**
 * The step an executor receives. `TestParam` types its event as the bare `{type}`, while the walk
 * passes the fixture it actually drove. Accepting both keeps each executor assignable to what
 * `path.test` expects and still lets it narrow back to the payload.
 */
type MfaExecutorStep<Type extends MfaDrivableEventType> = {event: {type: Type} | Extract<MfaMachineEvent, {type: Type}>};

type MfaEventExecutors = {
    [Type in MfaDrivableEventType]: (step: MfaExecutorStep<Type>) => Promise<void>;
};

type ExecuteScenario = ReturnType<typeof renderMfaUi>['executeScenario'];

type MfaSnapshot = SnapshotFrom<typeof mfaMachine>;

// The steps that hold their request until the device is back online. Listed by hand instead of read from the machine's
// tags, so a tag missing from a step fails the offline view assertions.
const STEPS_WAITING_FOR_NETWORK = [
    {[MFA_STATE.VALIDATE_CODE]: MFA_STATE.READY_TO_REQUEST_REGISTRATION_CHALLENGE},
    {[MFA_STATE.PROMPT]: {[MFA_STATE.CREATING_CREDENTIAL]: MFA_STATE.WAITING_TO_CREATE}},
    {[MFA_STATE.PROMPT]: {[MFA_STATE.CREATING_CREDENTIAL]: MFA_STATE.READY_TO_REGISTER}},
    {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.AWAITING_CHALLENGE_RETRY}},
    {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.WAITING_TO_SIGN}},
    {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.RESEND_PENDING}},
];

function isOffline(state: MfaSnapshot) {
    return state.matches({[MFA_STATE.OPEN]: {[MFA_STATE.NETWORK]: MFA_STATE.OFFLINE}});
}

/** A step holding its request offline swaps the validate-code or prompt screen's content for the offline blocking view. */
function isWaitingForNetwork(state: MfaSnapshot) {
    return isOffline(state) && STEPS_WAITING_FOR_NETWORK.some((step) => state.matches({[MFA_STATE.OPEN]: {[MFA_STATE.FLOW]: step}}));
}

/** The app can't tell whether the scenario action went through, so the unconfirmed screen replaces the prompt content. */
function isDecisionUnconfirmed(state: MfaSnapshot) {
    return state.matches({[MFA_STATE.OPEN]: {[MFA_STATE.FLOW]: {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.DECISION_UNCONFIRMED}}}});
}

function getInitEvent(step: MfaExecutorStep<'INIT'>) {
    if (!('scenario' in step.event)) {
        throw new Error('MFA INIT executor received a path event without the scenario fixture payload.');
    }
    return step.event;
}

function getValidateCode(step: MfaExecutorStep<'VALIDATE_CODE_ENTERED'>) {
    if (!('validateCode' in step.event)) {
        throw new Error('MFA VALIDATE_CODE_ENTERED executor received a path event without the code fixture payload.');
    }
    return step.event.validateCode;
}

/**
 * Reads the output an actor resolved with. The generic recovers it from the step's own fixture member,
 * because a mapped executor type cannot infer the actor id back out of an `Extract`.
 */
function getActorDoneOutput<TOutput>(step: {event: {type: MfaActorDoneEvent['type']} | {type: MfaActorDoneEvent['type']; output: TOutput}}): TOutput {
    if (!('output' in step.event)) {
        throw new Error(`Actor done executor received event "${step.event.type}" without output.`);
    }
    return step.event.output;
}

/**
 * Maps every machine event to the action that produces it in the rendered app, such as a button press
 * or a navigator callback. The walk drives each path step through this table, and the `satisfies`
 * clause makes a machine event without an executor fail compilation. The executors act on a concrete
 * render, so each test builds them from its own `executeScenario`.
 */
/* eslint-disable @typescript-eslint/naming-convention -- keys mirror the machine's event type union. */
function createMfaEventExecutors(executeScenario: ExecuteScenario) {
    const settleActor = async (settle: () => void) => {
        await act(async () => settle());
    };

    const executors = {
        INIT: async (step) => {
            const event = getInitEvent(step);
            await act(async () => {
                await executeScenario(event.scenarioName, event.payload);
            });
            await waitForBatchedUpdatesWithAct();
            // The test renderer does not calculate layout, so dispatch the event through the rendered View to exercise its onLayout wiring.
            fireEvent(screen.getByTestId(TEST_ID.INITIAL_SCREEN), 'layout', {
                nativeEvent: {layout: {width: 1, height: 1, x: 0, y: 0}},
            });
            await waitForBatchedUpdatesWithAct();
        },
        // The outcome screen closes through its confirm button. Every other screen only requests a cancel,
        // so the close there comes from the account-change path; the account is restored once `closing`
        // has been entered, where the provider no longer watches it.
        CLOSE_MODAL: async () => {
            const currentRoute = mfaNavigationRef.getCurrentRoute()?.name;
            if (currentRoute === SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_SUCCESS || currentRoute === SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE) {
                fireEvent.press(screen.getByTestId(TEST_ID.OUTCOME_CONFIRM_BUTTON));
                await waitForBatchedUpdatesWithAct();
                return;
            }
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID + 1});
            });
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID});
            });
            await waitForBatchedUpdatesWithAct();
        },
        MODAL_CLOSED: async () => {
            act(() => pendingModalClose.run());
            await waitForBatchedUpdatesWithAct();
        },
        SOFT_PROMPT_APPROVED: async () => {
            fireEvent.press(screen.getByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON));
            await waitForBatchedUpdatesWithAct();
        },
        VALIDATE_CODE_ENTERED: async (step) => {
            fireEvent.changeText(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT), getValidateCode(step));
            await waitForBatchedUpdatesWithAct();
            // Completing the code already submits it, and offline that swaps the form for the offline view. Verify covers a code that didn't change.
            const submitButton = screen.queryByTestId(TEST_ID.VALIDATE_CODE_SUBMIT_BUTTON);
            if (submitButton) {
                fireEvent.press(submitButton);
                await waitForBatchedUpdatesWithAct();
            }
        },
        RESEND_VALIDATE_CODE: async () => {
            fireEvent.press(screen.getByTestId(TEST_ID.VALIDATE_CODE_RESEND_BUTTON));
            await waitForBatchedUpdatesWithAct();
        },
        VALIDATE_CODE_CHANGED: async () => {
            fireEvent.changeText(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT), '1');
            await waitForBatchedUpdatesWithAct();
        },
        // The unconfirmed screen closes through its own button, which sends the same event as back.
        REQUEST_CANCEL: async () => {
            fireEvent.press(screen.queryByTestId(TEST_ID.UNCONFIRMED_CLOSE_BUTTON) ?? screen.getByTestId(TEST_ID.MODAL_BACKDROP));
            await waitForBatchedUpdatesWithAct();
        },
        RETRY_WITH_NEW_CHALLENGE: async () => {
            fireEvent.press(screen.getByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON));
            await waitForBatchedUpdatesWithAct();
        },
        DISMISS_CANCEL: async () => {
            fireEvent.press(screen.getByTestId(TEST_ID.CANCEL_DIALOG_DISMISS_BUTTON));
            await waitForBatchedUpdatesWithAct();
        },
        CONFIRM_CANCEL: async () => {
            fireEvent.press(screen.getByTestId(TEST_ID.CANCEL_DIALOG_CONFIRM_BUTTON));
            await waitForBatchedUpdatesWithAct();
        },
        // The dev "Force offline" switch, which the machine's network watcher and the screens' `useNetwork` both read.
        NETWORK_OFFLINE: async () => {
            await act(async () => setForceOffline(true));
            await waitForBatchedUpdatesWithAct();
        },
        NETWORK_ONLINE: async () => {
            await act(async () => setForceOffline(false));
            await waitForBatchedUpdatesWithAct();
        },
        [actorDoneEventType('validateDevice')]: (step) => settleActor(() => validateDeviceControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('validateDevice')]: () => settleActor(validateDeviceControl.reject),
        [actorDoneEventType('loadRegistrationState')]: (step) => settleActor(() => loadRegistrationStateControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('loadRegistrationState')]: () => settleActor(loadRegistrationStateControl.reject),
        [actorDoneEventType('requestRegistrationChallenge')]: (step) => settleActor(() => requestRegistrationChallengeControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('requestRegistrationChallenge')]: () => settleActor(requestRegistrationChallengeControl.reject),
        [actorDoneEventType('createCredential')]: (step) => settleActor(() => createCredentialControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('createCredential')]: () => settleActor(createCredentialControl.reject),
        [actorDoneEventType('registerCredential')]: (step) => settleActor(() => registerCredentialControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('registerCredential')]: () => settleActor(registerCredentialControl.reject),
        [actorDoneEventType('authorize')]: (step) => settleActor(() => authorizeControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('authorize')]: () => settleActor(authorizeControl.reject),
        [actorDoneEventType('executeScenarioAction')]: (step) => settleActor(() => executeScenarioActionControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('executeScenarioAction')]: () => settleActor(executeScenarioActionControl.reject),
        [actorDoneEventType('finalizeOutcome')]: (step) => settleActor(() => finalizeOutcomeControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('finalizeOutcome')]: () => settleActor(finalizeOutcomeControl.reject),
        [actorDoneEventType('cancelScenario')]: (step) => settleActor(() => cancelScenarioControl.resolve(getActorDoneOutput(step))),
        [actorErrorEventType('cancelScenario')]: () => settleActor(cancelScenarioControl.reject),
    } satisfies MfaEventExecutors;

    // The only timer the walk drives.
    return {...executors, [RESEND_PAUSE_OVER_EVENT.type]: waitOutResendPause};
}
/* eslint-enable @typescript-eslint/naming-convention */

// Dot-path state keys let `matchesState` target nested leaves such as `open.outcome.success`.
const testConfig = {
    states: {
        [MFA_STATE.CLOSED]: () => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(0);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PREPARING}.${MFA_STATE.VALIDATING_DEVICE}`]: () => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.INITIAL_SCREEN)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PREPARING}.${MFA_STATE.DECIDING_REGISTRATION}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.INITIAL_SCREEN)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(state.context.error).toBeUndefined();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.AWAITING_VALIDATE_CODE}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE);
            expect(screen.getByText(translateLocal('multifactorAuthentication.letsVerifyItsYou'))).toBeOnTheScreen();
            expect(state.context.error).toBeUndefined();
            if (isWaitingForNetwork(state)) {
                return;
            }
            expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT)).toBeOnTheScreen();
            expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_SUBMIT_BUTTON)).toBeOnTheScreen();
            // The countdown mock finishes immediately, so the resend button is rendered and must be pressable while the screen waits
            // for a code. Offline the form stays usable, but a resend would need the network.
            if (isOffline(state)) {
                expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_RESEND_BUTTON)).toBeDisabled();
            } else {
                expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_RESEND_BUTTON)).toBeEnabled();
            }
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.AWAITING_VALIDATE_CODE}.${MFA_STATE.AWAITING_INPUT}`]: () => {
            expect(screen.queryByText(translateLocal('validateCodeForm.error.incorrectSecurityCode'))).not.toBeOnTheScreen();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.AWAITING_VALIDATE_CODE}.${MFA_STATE.INVALID_CODE}`]: (state: MfaSnapshot) => {
            if (isWaitingForNetwork(state)) {
                return;
            }
            expect(screen.getByText(translateLocal('validateCodeForm.error.incorrectSecurityCode'))).toBeOnTheScreen();
        },
        // Only reachable offline, where the offline view replaces the form (asserted by the network leaf).
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.READY_TO_REQUEST_REGISTRATION_CHALLENGE}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE);
            expect(state.context.validateCode).toBeDefined();
            expect(isOffline(state)).toBe(true);
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE);
            expect(state.context.validateCode).toBeDefined();
            expect(state.context.registrationChallenge).toBeUndefined();
            expect(state.context.error).toBeUndefined();
            if (isWaitingForNetwork(state)) {
                return;
            }
            expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT)).toBeOnTheScreen();
            // The machine drops a resend while the challenge request is in flight, so the button must not offer one.
            expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_RESEND_BUTTON)).toBeDisabled();
        },
        // The biometrics copy is expected because the jest-expo haste config resolves the operations
        // module to its native variant, which verifies with HSM-backed biometrics.
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AWAITING_SOFT_PROMPT}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT);
            expect(state.context.error).toBeUndefined();
            // A recovered flow asks again and keeps the earlier approval for the outcome telemetry.
            expect(state.context.softPromptApproved && state.context.recoveryAttempts === 0).toBe(false);
            if (isWaitingForNetwork(state)) {
                return;
            }
            expect(screen.getByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON)).toBeOnTheScreen();
            expect(screen.getByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON)).toBeEnabled();
            expect(screen.getByText(translateLocal('multifactorAuthentication.verifyYourself.biometrics'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('multifactorAuthentication.enableQuickVerification.biometrics'))).toBeOnTheScreen();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.CREATING_CREDENTIAL}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(state.context.registrationChallenge).toBeDefined();
            expect(state.context.error).toBeUndefined();
            expect(state.context.softPromptApproved).toBe(true);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT);
            // The prompt stays mounted during credential creation, but the already-approved action is removed.
            expect(screen.queryByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON)).not.toBeOnTheScreen();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            expect(state.context.error).toBeUndefined();
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT);
            // The prompt stays mounted while authorizing, same as credential creation, and shows the loader instead of the confirm action.
            expect(screen.queryByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON)).not.toBeOnTheScreen();
            // The unconfirmed screen replaces the prompt content, and its own leaf asserts it.
            if (isWaitingForNetwork(state) || isDecisionUnconfirmed(state)) {
                return;
            }
            // `resendTransition.test.ts` covers when the flag is set, so this only checks that the text follows it.
            const {isResending} = snapshotToState(state);
            const promptContent = within(screen.getByTestId('MultifactorAuthenticationPromptContent'));
            expect(promptContent.queryAllByText(translateLocal('multifactorAuthentication.unconfirmed.retrying'))).toHaveLength(isResending ? 1 : 0);
            if (isResending) {
                // The retry message replaces whichever title the prompt had before.
                expect(screen.queryByText(translateLocal('multifactorAuthentication.letsAuthenticateYou'))).not.toBeOnTheScreen();
                expect(screen.queryByText(translateLocal('multifactorAuthentication.nowLetsAuthenticateYou'))).not.toBeOnTheScreen();
                expect(screen.queryByText(translateLocal('multifactorAuthentication.verifyYourself.biometrics'))).not.toBeOnTheScreen();
                return;
            }
            // The prompt copy bridges into authorization along the three arrival routes - see the
            // override logic in `PromptPage`.
            if (!state.context.softPromptApproved) {
                expect(screen.getByText(translateLocal('multifactorAuthentication.letsAuthenticateYou'))).toBeOnTheScreen();
            } else if (state.context.registrationChallenge) {
                expect(screen.getByText(translateLocal('multifactorAuthentication.nowLetsAuthenticateYou'))).toBeOnTheScreen();
            } else {
                expect(screen.getByText(translateLocal('multifactorAuthentication.verifyYourself.biometrics'))).toBeOnTheScreen();
            }
        },
        // The test scenario is idempotent, so the screen offers trying again next to Cancel.
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.DECISION_UNCONFIRMED}`]: () => {
            expect(screen.getByTestId(TEST_ID.UNCONFIRMED_SCREEN)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.title'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.retrySubtitle'))).toBeOnTheScreen();
            expect(screen.getByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON)).toBeOnTheScreen();
            expect(screen.getByTestId(TEST_ID.UNCONFIRMED_CLOSE_BUTTON)).toBeOnTheScreen();
        },
        // The screen the user cancelled from stays mounted while the scenario's cancel logic runs, busy so it can't be used meanwhile.
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.CANCELLING}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
            if (isWaitingForNetwork(state)) {
                return;
            }
            const routeName = mfaNavigationRef.getCurrentRoute()?.name;
            if (routeName === SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT) {
                expect(screen.queryByTestId(TEST_ID.PROMPT_CONFIRM_BUTTON)).not.toBeOnTheScreen();
            }
            if (routeName === SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE) {
                // A loading button is disabled, so this is how the busy submit shows up here.
                expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_SUBMIT_BUTTON)).toBeDisabled();
                expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_RESEND_BUTTON)).toBeDisabled();
            }
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.FINALIZING_OUTCOME}`]: () => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            // The scenario callback and its SKIP-vs-SHOW routing decide the outcome screen, so neither
            // has appeared yet while this state is still resolving.
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(0);
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(1);
            expect(screen.getByText(translateLocal('multifactorAuthentication.biometricsTest.authenticationSuccessful'))).toBeOnTheScreen();
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_SUCCESS);
            expect(state.context.error).toBeUndefined();
            // Every path reaching the success outcome now settles through the authorize actor, so the
            // success screen's subtitle reflects the authentication method the mock fixture resolved
            // with (`MFA_TEST_AUTH_METHOD`, a passkey).
            expect(
                screen.getByText(
                    translateLocal('multifactorAuthentication.biometricsTest.successfullyAuthenticatedUsing', translateLocal('multifactorAuthentication.biometricsTest.authType.passkey')),
                ),
            ).toBeOnTheScreen();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.FAILURE}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            expect(screen.queryAllByTestId(TEST_ID.OUTCOME_SCREEN)).toHaveLength(1);
            expect(mfaNavigationRef.getCurrentRoute()?.name).toBe(SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE);
            expect(state.context.error).toBeDefined();
            // The mock actor produces the same error the graph snapshot carries, so each branch can
            // assert the exact screen mapped for that error. The default client failure screen shows
            // the failure copy in both its header and its body title.
            if (state.context.error?.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED) {
                expect(screen.getByText(translateLocal('multifactorAuthentication.unsupportedDevice.unsupportedDevice'))).toBeOnTheScreen();
            } else if (state.context.error?.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_AUTHENTICATION_METHODS_ENROLLED) {
                expect(screen.getByText(translateLocal('multifactorAuthentication.biometricsTest.youCouldNotBeAuthenticated'))).toBeOnTheScreen();
            } else {
                expect(screen.getAllByText(translateLocal('multifactorAuthentication.verificationFailed'))).toHaveLength(2);
            }
        },
        // The dialog region runs beside the flow, so its leaf is asserted on its own at every flow step.
        [`${MFA_STATE.OPEN}.${MFA_STATE.CANCEL_CONFIRM}.${MFA_STATE.CANCEL_CONFIRM_HIDDEN}`]: () => {
            expect(screen.queryByText(translateLocal('multifactorAuthentication.biometricsTest.areYouSureToReject'))).not.toBeOnTheScreen();
        },
        [`${MFA_STATE.OPEN}.${MFA_STATE.CANCEL_CONFIRM}.${MFA_STATE.CANCEL_CONFIRM_VISIBLE}`]: () => {
            expect(screen.getByText(translateLocal('multifactorAuthentication.biometricsTest.areYouSureToReject'))).toBeOnTheScreen();
        },
        // The network region also runs beside the flow, so its leaf is asserted on its own at every flow step.
        [`${MFA_STATE.OPEN}.${MFA_STATE.NETWORK}.${MFA_STATE.ONLINE}`]: () => {
            expect(screen.queryByText(translateLocal('common.thisFeatureRequiresInternet'))).not.toBeOnTheScreen();
        },
        // Offline, only a step holding its request blocks the screen. The local steps (the code form, the soft prompt) stay usable.
        [`${MFA_STATE.OPEN}.${MFA_STATE.NETWORK}.${MFA_STATE.OFFLINE}`]: (state: MfaSnapshot) => {
            expect(screen.queryAllByText(translateLocal('common.thisFeatureRequiresInternet'))).toHaveLength(isWaitingForNetwork(state) ? 1 : 0);
        },
        [MFA_STATE.CLOSING]: () => {
            expect(screen.queryAllByTestId(TEST_ID.MODAL_BACKDROP)).toHaveLength(1);
            // The outcome stays mounted during the production close animation, while the test renderer processes
            // goBack() synchronously. Its presence is therefore not part of the closing-state contract.
        },
    },
};

const walkedPaths = getWalkedPaths();

/**
 * Builds the event part of a test name. Framework-generated init and actor-settlement events are
 * excluded because they are not UI gestures.
 */
function describeDrivenEvents(steps: ReadonlyArray<{event: {type: string}}>): string {
    const drivenEventLabels = steps
        .map((step) => step.event)
        .filter((event) => !isAutoDrivenEvent(event.type))
        .map((event) => event.type);
    return drivenEventLabels.length > 0 ? drivenEventLabels.join(' -> ') : 'no driven events';
}

const walkedPathTestCases = walkedPaths.map((path) => ({
    title: `stays in sync with the machine along [${describeDrivenEvents(path.steps)}] to ${JSON.stringify(path.state.value)}`,
    path,
}));

describe('the real MFA modal matches the machine at every step of every generated path', () => {
    // The navigation buffer is deliberately not reset here. The machine resets it when it enters
    // `closed`, which also runs when each test's fresh actor starts, so a reset here would hide a
    // machine that stopped doing that cleanup. Onyx is cleared because approving the soft prompt
    // persists the acceptance, and no path may depend on what an earlier path stored. The session
    // account is then seeded because the MFA context rejects a flow start while the account is
    // still the hydration placeholder.
    beforeEach(async () => {
        resetMfaUiMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it.each(walkedPathTestCases)('$title', async ({path}) => {
        const {executeScenario} = renderMfaUi();
        await waitForBatchedUpdatesWithAct();
        await path.test({...testConfig, events: createMfaEventExecutors(executeScenario)});
    });
});

describe('MFA flow initialization', () => {
    beforeEach(async () => {
        resetMfaUiMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('does not initialize a flow when the account changes while registration state is being captured', async () => {
        const {executeScenario} = renderMfaUi();
        await waitForBatchedUpdatesWithAct();
        registrationStateCaptureControl.defer();

        const flowPromise = executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.BIOMETRICS_TEST);

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID + 1});
        });
        await waitForBatchedUpdatesWithAct();

        registrationStateCaptureControl.resolve(false);
        await act(async () => flowPromise);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId(TEST_ID.MODAL_BACKDROP)).not.toBeOnTheScreen();
    });

    it('cancels an active flow when the session account changes', async () => {
        const {executeScenario} = renderMfaUi();
        await waitForBatchedUpdatesWithAct();

        await act(async () => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.BIOMETRICS_TEST));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId(TEST_ID.MODAL_BACKDROP)).toBeOnTheScreen();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID + 1});
        });
        await waitForBatchedUpdatesWithAct();

        act(() => pendingModalClose.run());
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByTestId(TEST_ID.MODAL_BACKDROP)).not.toBeOnTheScreen();
    });
});

// Every settleable leaf must occur in a path that the walk above drives. `everyStateReachable.test.ts`
// checks the unfiltered graph, so only this guard catches a state whose every route needs a step the
// walk cannot drive, such as a delayed transition. Paths removed as prefixes of longer paths do not
// reduce state coverage because `path.test` asserts every step.
describe('every settleable MFA state is reached by the UI walk', () => {
    const walkedStateValues = walkedPaths.flatMap((path) => path.steps.map((step) => step.state.value));

    it.each(getSettleableLeafStates(mfaMachine.root))('$description is reached through the real UI', ({description}) => {
        expect(walkedStateValues.some((reached) => matchesState(description, reached))).toBe(true);
    });
});

// TestModel runs only the state assertions whose keys match the reached state, so if no key matches a
// state, the test passes without checking it. These guards fail in that case.
//
// A type cannot enforce this, because TypeScript does not know which states auto-advance. A
// `Record` over all leaf states would then need empty assertions for the pass-through states, and an
// empty assertion keeps passing silently.
describe('testConfig defines a UI assertion for every settleable state and for nothing else', () => {
    const settleableLeafStates = getSettleableLeafStates(mfaMachine.root);
    const configuredStateKeys = Object.keys(testConfig.states);

    it.each(settleableLeafStates)('$description has a UI assertion', ({description}) => {
        expect(configuredStateKeys.some((key) => matchesState(key, description))).toBe(true);
    });

    it.each(configuredStateKeys.map((key) => ({key})))('$key matches a real settleable state', ({key}) => {
        expect(settleableLeafStates.some((leaf) => matchesState(key, leaf.description))).toBe(true);
    });
});
