import type {MfaActorId, MfaActorOutput, MfaInternalEvent, MfaMachineEvent} from '@components/MultifactorAuthentication/machine/machineEvents';
import mfaMachine from '@components/MultifactorAuthentication/machine/mfaMachine';
import type {MfaEvent} from '@components/MultifactorAuthentication/machine/types';

import {createLocalMFAError} from '@libs/MultifactorAuthentication/shared/MFAResult';

import CONST from '@src/CONST';

import type {ActorLogic, DoneActorEvent, ErrorActorEvent, InputFrom, SnapshotFrom, StateValue} from 'xstate';

import {matchesState} from 'xstate';
import {getShortestPaths, TestModel} from 'xstate/graph';

import createInitEvent, {
    MFA_TEST_AUTH_METHOD,
    MFA_TEST_AUTHORIZATION_ORDINARY_ERROR,
    MFA_TEST_CANCEL_ERROR,
    MFA_TEST_CREDENTIAL_CREATION_ERROR,
    MFA_TEST_CREDENTIAL_REGISTRATION_ERROR,
    MFA_TEST_FATAL_REGISTRATION_CHALLENGE_ERROR,
    MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN,
    MFA_TEST_INVALID_CODE_ERROR,
    MFA_TEST_KEY_INFO,
    MFA_TEST_LOST_ANSWER_ERROR,
    MFA_TEST_NO_PENDING_REGISTRATION_CHALLENGE_ERROR,
    MFA_TEST_REGISTRATION_CHALLENGE,
    MFA_TEST_REGISTRATION_REQUIRED_ERROR,
    MFA_TEST_SCENARIO_ACTION_ERROR,
    MFA_TEST_SCENARIO_RESPONSE,
    MFA_TEST_SIGNED_CHALLENGE,
    MFA_TEST_VALIDATE_CODE,
} from './flowFixtures';

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;

const FRAMEWORK_EVENT_PREFIX = 'xstate.';
const DELAYED_EVENT_PREFIX = `${FRAMEWORK_EVENT_PREFIX}after`;

/** Names the event XState raises when the given actor resolves. */
function actorDoneEventType<Id extends MfaActorId>(actorId: Id) {
    return `xstate.done.actor.${actorId}` as const;
}

/** Names the event XState raises when the given actor rejects. */
function actorErrorEventType<Id extends MfaActorId>(actorId: Id) {
    return `xstate.error.actor.${actorId}` as const;
}

/**
 * Builds the completion event of one invoked actor, keeping its event type tied to that actor's output.
 */
function createActorDoneEvent<Id extends MfaActorId>(actorId: Id, output: NoInfer<MfaActorOutput<Id>>): DoneActorEvent<MfaActorOutput<Id>, Id> {
    return {type: actorDoneEventType(actorId), output, actorId};
}

/** Everything XState raises for one invoked actor, which is a done event per output plus its rejection. */
type MfaActorEvent<Id extends MfaActorId> = DoneActorEvent<MfaActorOutput<Id>, Id> | ErrorActorEvent<unknown, Id>;

/**
 * Builds every traversal event of one invoked actor. The non-empty return type carries the "at least
 * one output variant" guarantee of the parameter list through to the fixture table.
 */
function createActorEvents<Id extends MfaActorId>(
    actorId: Id,
    ...outputs: [NoInfer<MfaActorOutput<Id>>, ...Array<NoInfer<MfaActorOutput<Id>>>]
): [MfaActorEvent<Id>, ...Array<MfaActorEvent<Id>>] {
    const [firstOutput, ...otherOutputs] = outputs;
    return [
        createActorDoneEvent(actorId, firstOutput),
        ...otherOutputs.map((output) => createActorDoneEvent(actorId, output)),
        {type: actorErrorEventType(actorId), actorId, error: new Error(`Graph-traversal rejection for actor "${actorId}"`)},
    ];
}

type DrivingJourney = {
    /** Names the journey in test titles. */
    description: string;
    /** The event sequence the walk drives, in order. */
    events: MfaMachineEvent[];
    /** State value the journey must end in, compared with `matchesState`: a dot path, or an object to pin parallel regions together. */
    endState: StateValue;
};

/**
 * The explicit event sequences that `getWalkedPaths` drives on top of the generated coverage paths.
 * They cover what the generated paths cannot, such as the teardown back to `closed` and a second
 * flow, and each journey pins the state it must end in.
 *
 * Every other expectation is generated from the machine itself, so when a transition points at the
 * wrong target, the generated expectations adjust and still pass. The hand-written `endState` is the
 * only check that can catch that, and only for transitions the journeys drive.
 */
/** A returning user's start: the device check passes and the device holds a key, so the flow goes straight to authorization. */
const RETURNING_USER_START_EVENTS: MfaMachineEvent[] = [
    createInitEvent(),
    createActorDoneEvent('validateDevice', {success: true}),
    createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
];

/** A successful registration after recovery sent the flow back to the validate-code screen, ending in authorization. */
const REREGISTRATION_EVENTS: MfaMachineEvent[] = [
    {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
    createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
    {type: 'SOFT_PROMPT_APPROVED'},
    createActorDoneEvent('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}),
    createActorDoneEvent('registerCredential', {success: true}),
];

const AUTHORIZE_SUCCESS_EVENT = createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD});

const LOST_SCENARIO_ACTION_EVENT = createActorDoneEvent('executeScenarioAction', {success: false, error: MFA_TEST_LOST_ANSWER_ERROR});
/** Ends the pause before a lost scenario action is re-sent. XState raises it from a timer, so the UI walk waits it out. */
const RESEND_PAUSE_OVER_EVENT = {type: `${DELAYED_EVENT_PREFIX}.retryDelay.${MFA_STATE.AWAITING_RESEND}`} as const;

const DRIVING_JOURNEYS: DrivingJourney[] = [
    {
        description: 'the teardown journey ends back in the closed state',
        events: [createInitEvent(), {type: 'CLOSE_MODAL'}, {type: 'MODAL_CLOSED'}],
        endState: MFA_STATE.CLOSED,
    },
    // A completed flow returns to the initial state, so no generated path ever starts a second flow.
    // Only this journey runs a second flow over the module-level state the first one leaves behind,
    // such as the buffered navigation. The graph simulation does not settle invoked actors, so the
    // second INIT pins the device-check state that a freshly started flow waits in.
    {
        description: 'the re-entry journey starts a second flow after a full teardown',
        events: [createInitEvent(), {type: 'CLOSE_MODAL'}, {type: 'MODAL_CLOSED'}, createInitEvent()],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PREPARING}.${MFA_STATE.VALIDATING_DEVICE}`,
    },
    // A resend is a self-transition, and a self-transition never lies on a shortest path, so only
    // this journey drives the resend gesture through the real UI.
    {
        description: 'the resend journey requests a fresh code and still accepts the emailed code',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'RESEND_VALIDATE_CODE'},
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AWAITING_SOFT_PROMPT}`,
    },
    {
        description: 'the invalid-code journey clears the inline error and accepts a corrected code',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: false, error: MFA_TEST_INVALID_CODE_ERROR}),
            {type: 'VALIDATE_CODE_CHANGED'},
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AWAITING_SOFT_PROMPT}`,
    },
    {
        description: 'the credential-creation journey reaches creatingCredential after the user accepts the soft prompt',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
            {type: 'SOFT_PROMPT_APPROVED'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.CREATING_CREDENTIAL}`,
    },
    // A (re-)registration always requires approval, even if the account accepted the soft prompt
    // before - the persisted flag only matters on the returning-user branch below.
    {
        description: 'the registration journey still requires soft-prompt approval even though the account already accepted it before',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: true}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AWAITING_SOFT_PROMPT}`,
    },
    // A returning user who already accepted the soft prompt skips the soft prompt entirely and lands
    // directly on authorization instead of re-confirming.
    {
        description: 'the returning-user journey skips the soft prompt when the account already accepted it on this device',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}`,
    },
    // A fresh registration continues straight into authorization once the credential is created,
    // rather than stopping at the outcome.
    {
        description: 'the registration journey reaches the success outcome after authorization',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
            {type: 'SOFT_PROMPT_APPROVED'},
            createActorDoneEvent('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}),
            createActorDoneEvent('registerCredential', {success: true}),
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    // A returning user who skipped the soft prompt still authorizes before reaching the outcome.
    {
        description: 'the returning-user journey reaches the success outcome after authorization',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    // The flow reaches authorization on its own while the dialog is up, so the platform prompt waits for
    // the answer instead of covering the dialog. Dismissing starts it and the flow still succeeds.
    {
        description: 'the dismiss journey holds the ceremony behind the cancel confirmation and starts it once dismissed',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            {type: 'REQUEST_CANCEL'},
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            {type: 'DISMISS_CANCEL'},
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    // The dialog opens while the ceremony runs, so the ceremony stops instead of prompting over it.
    // Dismissing restarts it and the flow still reaches the success outcome.
    {
        description: 'the dismiss journey stops the ceremony behind the cancel confirmation and restarts it once dismissed',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            {type: 'REQUEST_CANCEL'},
            {type: 'DISMISS_CANCEL'},
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    // The dialog opens while the credential ceremony runs, so the ceremony stops instead of prompting over
    // it. Dismissing restarts it with the same registration challenge and registration carries on.
    {
        description: 'the dismiss journey stops the credential ceremony behind the cancel confirmation and restarts it once dismissed',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
            {type: 'SOFT_PROMPT_APPROVED'},
            {type: 'REQUEST_CANCEL'},
            {type: 'DISMISS_CANCEL'},
            createActorDoneEvent('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}),
            createActorDoneEvent('registerCredential', {success: true}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}`,
    },
    // The generated paths offer one authorization failure, which isn't a lost answer, so this journey drives
    // the pause before a lost challenge is requested again. Leaving the pause needs a timer, so it ends there.
    {
        description: 'the lost-challenge journey pauses before requesting the challenge again',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            createActorDoneEvent('authorize', {success: false, error: MFA_TEST_LOST_ANSWER_ERROR}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.AWAITING_CHALLENGE_RETRY}`,
    },
    // The generated paths offer only failures a fresh registration can't fix, so they never reach
    // recovery. These journeys drive it explicitly.
    {
        description: 'the recovery journey re-registers after REGISTRATION_REQUIRED and reaches the success outcome',
        events: [
            ...RETURNING_USER_START_EVENTS,
            createActorDoneEvent('authorize', {success: false, error: MFA_TEST_REGISTRATION_REQUIRED_ERROR}),
            ...REREGISTRATION_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    {
        description: 'the recovery journey lands on the failure outcome when the re-registered flow fails the same way again',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            createActorDoneEvent('executeScenarioAction', {success: false, error: MFA_TEST_REGISTRATION_REQUIRED_ERROR}),
            ...REREGISTRATION_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            createActorDoneEvent('executeScenarioAction', {success: false, error: MFA_TEST_REGISTRATION_REQUIRED_ERROR}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.FAILURE}`,
    },
    {
        description: 'the recovery journey registers with a new challenge after the server dropped the first one and reaches the success outcome',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
            {type: 'SOFT_PROMPT_APPROVED'},
            createActorDoneEvent('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}),
            createActorDoneEvent('registerCredential', {success: false, error: MFA_TEST_NO_PENDING_REGISTRATION_CHALLENGE_ERROR}),
            ...REREGISTRATION_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    {
        description: 'the confirm journey runs the scenario cancel and lands on the failure outcome',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            {type: 'REQUEST_CANCEL'},
            {type: 'CONFIRM_CANCEL'},
            createActorDoneEvent('cancelScenario', MFA_TEST_CANCEL_ERROR),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.FAILURE}`,
    },
    // The scenario action finishes behind the open dialog, and reaching the outcome hides the question.
    {
        description: 'the auto-hide journey drops the cancel confirmation once the flow reaches the outcome',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            {type: 'REQUEST_CANCEL'},
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
        ],
        endState: {
            [MFA_STATE.OPEN]: {
                [MFA_STATE.FLOW]: {[MFA_STATE.OUTCOME]: MFA_STATE.FINALIZING_OUTCOME},
                [MFA_STATE.CANCEL_CONFIRM]: MFA_STATE.CANCEL_CONFIRM_HIDDEN,
            },
        },
    },
    // A confirm during the scenario action keeps the request running: the cancel has nothing to send, so
    // the request's own result decides the outcome.
    {
        description: 'the confirm journey during the scenario action waits for the request and lands on its outcome',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            {type: 'REQUEST_CANCEL'},
            {type: 'CONFIRM_CANCEL'},
            createActorDoneEvent('cancelScenario', MFA_TEST_CANCEL_ERROR),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    {
        description: 'the outcome back journey closes the modal without asking',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
            {type: 'REQUEST_CANCEL'},
        ],
        endState: MFA_STATE.CLOSING,
    },
    // The generated paths the UI walk drives never go offline (see `UNWALKED_EVENT_TYPES`), so these journeys are
    // the only UI coverage of the offline leaf and of the steps that wait for the network.
    {
        description: 'the offline journey holds a code submitted offline and sends it once back online',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'NETWORK_OFFLINE'},
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            {type: 'NETWORK_ONLINE'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.VALIDATE_CODE}.${MFA_STATE.REQUESTING_REGISTRATION_CHALLENGE}`,
    },
    {
        description: 'the offline-while-preparing journey holds the ceremony until the device is back online',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            {type: 'NETWORK_OFFLINE'},
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            {type: 'NETWORK_ONLINE'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.SIGNING_CHALLENGE}`,
    },
    {
        description: 'the offline registration journey holds the created key and registers it once back online',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE},
            createActorDoneEvent('requestRegistrationChallenge', {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE}),
            {type: 'SOFT_PROMPT_APPROVED'},
            {type: 'NETWORK_OFFLINE'},
            createActorDoneEvent('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}),
            {type: 'NETWORK_ONLINE'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.CREATING_CREDENTIAL}.${MFA_STATE.REGISTERING_KEY}`,
    },
    {
        description: 'the offline signing journey drops the signature and signs again once back online',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}),
            {type: 'NETWORK_OFFLINE'},
            createActorDoneEvent('authorize', {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}),
            {type: 'NETWORK_ONLINE'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.SIGNING_CHALLENGE}`,
    },
    {
        description: 'the offline cancel journey closes the modal without asking',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'NETWORK_OFFLINE'},
            {type: 'REQUEST_CANCEL'},
        ],
        endState: MFA_STATE.CLOSING,
    },
    {
        description: 'the offline confirm journey closes the modal instead of running the cancel logic',
        events: [
            createInitEvent(),
            createActorDoneEvent('validateDevice', {success: true}),
            createActorDoneEvent('loadRegistrationState', {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}),
            {type: 'REQUEST_CANCEL'},
            {type: 'NETWORK_OFFLINE'},
            {type: 'CONFIRM_CANCEL'},
        ],
        endState: MFA_STATE.CLOSING,
    },
    // A lost answer depends on the per-request resend counter, so the generated paths never reach it. These journeys drive it.
    {
        description: 'the lost-answer journey re-sends the scenario action once and lands on its outcome',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            RESEND_PAUSE_OVER_EVENT,
            createActorDoneEvent('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}),
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.OUTCOME}.${MFA_STATE.SUCCESS}`,
    },
    {
        description: 'the unconfirmed journey tries again with a fresh challenge after the re-sent answer is lost too',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            RESEND_PAUSE_OVER_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            {type: 'RETRY_WITH_NEW_CHALLENGE'},
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.SIGNING_CHALLENGE}`,
    },
    {
        description: 'the unconfirmed journey comes back to the screen when the retry fails before its request goes out',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            RESEND_PAUSE_OVER_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            {type: 'RETRY_WITH_NEW_CHALLENGE'},
            createActorDoneEvent('authorize', {success: false, error: MFA_TEST_AUTHORIZATION_ORDINARY_ERROR}),
        ],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.DECISION_UNCONFIRMED}`,
    },
    {
        description: 'the unconfirmed journey closes the modal without an outcome screen',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            RESEND_PAUSE_OVER_EVENT,
            LOST_SCENARIO_ACTION_EVENT,
            {type: 'REQUEST_CANCEL'},
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: MFA_STATE.CLOSING,
    },
    {
        description: 'the offline lost-answer journey holds the re-send while the device is offline',
        events: [...RETURNING_USER_START_EVENTS, AUTHORIZE_SUCCESS_EVENT, {type: 'NETWORK_OFFLINE'}, LOST_SCENARIO_ACTION_EVENT],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.RESEND_PENDING}.${MFA_STATE.AWAITING_RESEND}`,
    },
    {
        description: 'the offline lost-answer journey keeps holding the re-send after the pause',
        events: [...RETURNING_USER_START_EVENTS, AUTHORIZE_SUCCESS_EVENT, {type: 'NETWORK_OFFLINE'}, LOST_SCENARIO_ACTION_EVENT, RESEND_PAUSE_OVER_EVENT],
        endState: `${MFA_STATE.OPEN}.${MFA_STATE.FLOW}.${MFA_STATE.PROMPT}.${MFA_STATE.AUTHORIZING}.${MFA_STATE.RESEND_PENDING}.${MFA_STATE.WAITING_TO_RESEND}`,
    },
    {
        description: 'the offline back journey during the scenario action closes the modal as unconfirmed without asking',
        events: [
            ...RETURNING_USER_START_EVENTS,
            AUTHORIZE_SUCCESS_EVENT,
            {type: 'NETWORK_OFFLINE'},
            {type: 'REQUEST_CANCEL'},
            createActorDoneEvent('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN),
        ],
        endState: MFA_STATE.CLOSING,
    },
];

/**
 * Events left out of the generated paths the UI walk drives. Offline outlasts the step it arrives in, so a generated
 * path would carry it onto later steps whose controls the offline screen hides. The driving journeys cover them in the
 * UI, and the machine-only reachability paths still traverse them.
 */
const UNWALKED_EVENT_TYPES = ['NETWORK_OFFLINE', 'NETWORK_ONLINE'] as const satisfies ReadonlyArray<MfaEvent['type']>;

type MfaEventFixtures = {
    readonly [Type in MfaEvent['type']]: readonly [Extract<MfaEvent, {type: Type}>, ...Array<Extract<MfaEvent, {type: Type}>>];
};

/** Pins each slot to the events of that one actor, so a fixture cannot drift to another actor's key. */
type MfaActorEventFixtures = {
    readonly [Id in MfaActorId]: readonly [MfaActorEvent<Id>, ...Array<MfaActorEvent<Id>>];
};

/**
 * Concrete graph-traversal fixtures for every application event. The exhaustive keyed type makes a
 * new event fail compilation until its real fixture is added instead of letting XState substitute
 * `{type}` and potentially bypass event-dependent behavior.
 */
const MFA_GRAPH_EVENT_FIXTURES = {
    INIT: [createInitEvent()],
    CLOSE_MODAL: [{type: 'CLOSE_MODAL'}],
    MODAL_CLOSED: [{type: 'MODAL_CLOSED'}],
    SOFT_PROMPT_APPROVED: [{type: 'SOFT_PROMPT_APPROVED'}],
    VALIDATE_CODE_ENTERED: [{type: 'VALIDATE_CODE_ENTERED', validateCode: MFA_TEST_VALIDATE_CODE}],
    RESEND_VALIDATE_CODE: [{type: 'RESEND_VALIDATE_CODE'}],
    VALIDATE_CODE_CHANGED: [{type: 'VALIDATE_CODE_CHANGED'}],
    REQUEST_CANCEL: [{type: 'REQUEST_CANCEL'}],
    DISMISS_CANCEL: [{type: 'DISMISS_CANCEL'}],
    CONFIRM_CANCEL: [{type: 'CONFIRM_CANCEL'}],
    NETWORK_OFFLINE: [{type: 'NETWORK_OFFLINE'}],
    NETWORK_ONLINE: [{type: 'NETWORK_ONLINE'}],
    RETRY_WITH_NEW_CHALLENGE: [{type: 'RETRY_WITH_NEW_CHALLENGE'}],
} satisfies MfaEventFixtures;

/**
 * Holds the traversal events of every invoked actor. The machine routes done events through guards
 * on the actor's output, so the traversal must offer every output shape a branch depends on. XState's
 * bare `{type}` synthesis would make those guards read an undefined output. The exhaustive keyed type
 * makes a new actor fail compilation until its variants are added.
 */
const MFA_ACTOR_EVENT_FIXTURES = {
    // The refusal variants mirror the actor's gates. Each reason maps to its own failure screen, so
    // every variant needs a graph branch for the walk to reach that screen.
    validateDevice: createActorEvents(
        'validateDevice',
        {success: true},
        {success: false, error: createLocalMFAError(CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED, 'Graph-traversal device-check refusal')},
        {
            success: false,
            error: createLocalMFAError(CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_AUTHENTICATION_METHODS_ENROLLED, 'Graph-traversal device-check enrollment refusal'),
        },
    ),
    loadRegistrationState: createActorEvents(
        'loadRegistrationState',
        {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false},
        {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: true},
        {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: false},
        {hasServerCredentials: false, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true},
    ),
    requestRegistrationChallenge: createActorEvents(
        'requestRegistrationChallenge',
        {success: true, challenge: MFA_TEST_REGISTRATION_CHALLENGE},
        {success: false, error: MFA_TEST_INVALID_CODE_ERROR},
        {success: false, error: MFA_TEST_FATAL_REGISTRATION_CHALLENGE_ERROR},
    ),
    createCredential: createActorEvents('createCredential', {success: true, keyInfo: MFA_TEST_KEY_INFO}, {success: false, error: MFA_TEST_CREDENTIAL_CREATION_ERROR}),
    registerCredential: createActorEvents('registerCredential', {success: true}, {success: false, error: MFA_TEST_CREDENTIAL_REGISTRATION_ERROR}),
    // Deliberately two variants: every authorization failure reason that doesn't recover routes through
    // the same branch and renders the same generic screen, so a third fixture would only multiply walked
    // paths without adding coverage. `authorizationTransition.test.ts` pins the individual reasons by
    // hand instead, and the recovery journeys above cover the ones that recover.
    authorize: createActorEvents(
        'authorize',
        {success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD},
        {success: false, error: MFA_TEST_AUTHORIZATION_ORDINARY_ERROR},
    ),
    executeScenarioAction: createActorEvents('executeScenarioAction', {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}, {success: false, error: MFA_TEST_SCENARIO_ACTION_ERROR}),
    // SKIP_OUTCOME_SCREEN routes to `closing` instead of an outcome screen, so both variants need a
    // graph branch for the walk to reach both endpoints.
    finalizeOutcome: createActorEvents('finalizeOutcome', MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN, {callbackResponse: CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SKIP_OUTCOME_SCREEN}),
    cancelScenario: createActorEvents('cancelScenario', MFA_TEST_CANCEL_ERROR),
} satisfies MfaActorEventFixtures;

/** Every concrete event the traversal can offer, in the order its fixtures declare them. */
const MFA_TRAVERSAL_EVENT_FIXTURES: readonly MfaMachineEvent[] = [...Object.values(MFA_GRAPH_EVENT_FIXTURES).flat(), ...Object.values(MFA_ACTOR_EVENT_FIXTURES).flat()];

/** Tells whether XState raises this event on its own, in which case its bare `{type}` is the whole event. */
function isMfaInternalEventType(type: string): type is MfaInternalEvent['type'] {
    return type === 'xstate.init' || type.startsWith(DELAYED_EVENT_PREFIX);
}

type PathSteps = ReadonlyArray<{event: {type: string}}>;

type MfaSnapshot = SnapshotFrom<typeof mfaMachine>;

/**
 * Tells whether this event happens without a user gesture. Every event that XState synthesizes,
 * such as actor completion or a delayed transition firing, carries the `xstate.` prefix, and none
 * of them corresponds to a gesture, so the prefix check matches exactly the framework events.
 */
function isAutoDrivenEvent(eventType: string): boolean {
    return eventType.startsWith(FRAMEWORK_EVENT_PREFIX);
}

/**
 * A path is UI-drivable when the walk can produce every step. A delayed transition needs real timers, so a
 * path containing one is not drivable, except for the short re-send pause, which the walk waits out. Actor
 * completion events stay in the path so their executors can settle the controlled actor mocks at the correct
 * transition.
 */
function isUiDrivablePath(path: {steps: PathSteps}): boolean {
    return path.steps.every((step) => !step.event.type.startsWith(DELAYED_EVENT_PREFIX) || step.event.type === RESEND_PAUSE_OVER_EVENT.type);
}

/**
 * Supplies the fixtures of every event the current state declares. A custom `events` function
 * replaces XState's default traversal events entirely, so the events XState raises on its own are
 * supplied here as well.
 */
function getTraversalEvents(snapshot: MfaSnapshot): MfaMachineEvent[] {
    // `_nodes` is part of the snapshot's public type. XState exports an equivalent helper only as
    // `__unsafe_getAllOwnEventDescriptors`, whose `any[]` return type would weaken the typing, so this
    // reads `_nodes` directly.
    // eslint-disable-next-line no-underscore-dangle
    const declaredEventTypes = new Set<string>(snapshot._nodes.flatMap((node) => node.ownEvents));
    const events: MfaMachineEvent[] = [];
    for (const type of declaredEventTypes) {
        const fixtures = MFA_TRAVERSAL_EVENT_FIXTURES.filter((event) => event.type === type);
        if (fixtures.length > 0) {
            events.push(...fixtures);
            continue;
        }
        if (isMfaInternalEventType(type)) {
            events.push({type});
            continue;
        }
        // A framework event outside `MfaMachineEvent` cannot be given a fixture, so it needs the union
        // widened first rather than a fixture added.
        if (type.startsWith(FRAMEWORK_EVENT_PREFIX)) {
            throw new Error(`Unsupported MFA framework event "${type}". Declare it in MfaMachineEvent before the traversal can drive it.`);
        }
        throw new Error(`Missing MFA graph event fixture for "${type}"`);
    }
    return events;
}

/** Supplies the traversal events of the state without the ones the UI walk leaves to the driving journeys. */
function getWalkableTraversalEvents(snapshot: MfaSnapshot): MfaMachineEvent[] {
    return getTraversalEvents(snapshot).filter((event) => !UNWALKED_EVENT_TYPES.some((type) => type === event.type));
}

/**
 * The machine re-typed over `MfaMachineEvent`, so the tests can send the events XState raises
 * itself. The assertion is safe because the running machine really handles that union, and it goes
 * through `unknown` because the two unions are not assignable to each other.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const mfaMachineWithLifecycleEvents = mfaMachine as unknown as ActorLogic<MfaSnapshot, MfaMachineEvent, InputFrom<typeof mfaMachine>>;

/**
 * Keys a graph node by its state value and context, without the counters that only feed the outcome telemetry. No
 * guard reads them, and every user retry grows them, so keeping them would make the graph infinite.
 */
function serializeMfaSnapshot({value, context}: MfaSnapshot): string {
    const {resendReasons, userRetries, ...routingContext} = context;
    return JSON.stringify({value, context: routingContext});
}

// `createTestModel` rejects the machine's `after` transition, so this uses the constructor directly.
// The custom matcher lets state assertion keys use dot paths such as `open.outcome.success`.
const mfaTestModel = new TestModel(mfaMachineWithLifecycleEvents, {
    stateMatcher: (state, stateValue) => matchesState(stateValue, state.value),
});

/** Returns the shortest coverage paths over the machine graph, driven by every event the machine handles. */
function getMfaShortestPaths() {
    return getShortestPaths(mfaMachineWithLifecycleEvents, {events: getTraversalEvents, serializeState: serializeMfaSnapshot});
}

/** Returns each driving journey together with the paths the test model builds from its event sequence. */
function getDrivingJourneyPaths() {
    // The test model doesn't pass its own options here, and this builds the graph over the journey's events, so it needs the serializer too.
    return DRIVING_JOURNEYS.map((journey) => ({...journey, paths: mfaTestModel.getPathsFromEvents(journey.events, {serializeState: serializeMfaSnapshot})}));
}

/**
 * Returns the generated coverage paths plus the explicit driving journeys, keeping only UI-drivable
 * paths. The journeys are needed because a shortest path can be empty, such as the path to the
 * initial `closed` state, so the generated paths alone would never drive the teardown.
 * `everyStateReachable.test.ts` checks stable-state reachability over the unfiltered graph, while
 * the walk-coverage guard in `viewMatchesMachine.test.tsx` catches a state that loses every
 * UI-drivable route. `path.test` skips framework steps without an executor, such as `xstate.init`.
 * The generated paths here leave out `UNWALKED_EVENT_TYPES`.
 */
function getWalkedPaths() {
    const coveragePaths = mfaTestModel.getPaths(() => getShortestPaths(mfaMachineWithLifecycleEvents, {events: getWalkableTraversalEvents, serializeState: serializeMfaSnapshot}));
    const journeyPaths = getDrivingJourneyPaths().flatMap((journey) => journey.paths);
    return [...coveragePaths, ...journeyPaths].filter(isUiDrivablePath);
}

export default getWalkedPaths;
export {
    actorDoneEventType,
    actorErrorEventType,
    createActorDoneEvent,
    getDrivingJourneyPaths,
    getMfaShortestPaths,
    isAutoDrivenEvent,
    mfaMachineWithLifecycleEvents,
    RESEND_PAUSE_OVER_EVENT,
};
