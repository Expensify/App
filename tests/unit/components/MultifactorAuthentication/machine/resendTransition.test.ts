import {getScenarioConfig} from '@components/MultifactorAuthentication/config';
import mfaMachine from '@components/MultifactorAuthentication/machine/mfaMachine';
import snapshotToState from '@components/MultifactorAuthentication/machine/snapshotToState';
import type {
    AuthorizeInput,
    AuthorizeOutput,
    CancelScenarioInput,
    CancelScenarioOutput,
    ExecuteScenarioActionInput,
    ExecuteScenarioActionOutput,
    FinalizeOutcomeInput,
    FinalizeOutcomeOutput,
    MfaContext,
} from '@components/MultifactorAuthentication/machine/types';

import type {SignedChallenge} from '@libs/MultifactorAuthentication/shared/challengeTypes';
import {createLocalMFAError, createMFAErrorFromApiResponse} from '@libs/MultifactorAuthentication/shared/MFAResult';

import CONST from '@src/CONST';

import type {StateValue} from 'xstate';

import {createFlowContext, openAt} from 'tests/utils/mfa/flowActors';
import {
    MFA_TEST_AUTH_METHOD,
    MFA_TEST_AUTHORIZATION_ORDINARY_ERROR,
    MFA_TEST_CANCEL_ERROR,
    MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN,
    MFA_TEST_LOST_ANSWER_ERROR,
    MFA_TEST_SCENARIO_RESPONSE,
    MFA_TEST_SIGNED_CHALLENGE,
} from 'tests/utils/mfa/flowFixtures';
import waitForBatchedUpdates from 'tests/utils/waitForBatchedUpdates';
import {createActor, fromPromise, matchesState, SimulatedClock} from 'xstate';

jest.mock('@components/MultifactorAuthentication/observability/breadcrumbs', () => ({__esModule: true, default: jest.fn()}));

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;
const REASON = CONST.MULTIFACTOR_AUTHENTICATION.REASON;
const HIDDEN = MFA_STATE.CANCEL_CONFIRM_HIDDEN;
const OFFLINE = MFA_STATE.OFFLINE;

const AWAITING_RESULT = {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: {[MFA_STATE.EXECUTING_SCENARIO_ACTION]: MFA_STATE.AWAITING_RESULT}}};
const RESEND_PENDING = {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.RESEND_PENDING}};
const DECISION_UNCONFIRMED = {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: MFA_STATE.DECISION_UNCONFIRMED}};
const CANCELLING_IN_FLIGHT = {[MFA_STATE.PROMPT]: {[MFA_STATE.AUTHORIZING]: {[MFA_STATE.EXECUTING_SCENARIO_ACTION]: MFA_STATE.CANCELLING_IN_FLIGHT}}};

const REQUEST_TIMEOUT_MS = CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS;
const RETRY_DELAY_MS = CONST.MULTIFACTOR_AUTHENTICATION.RETRY_DELAY_MS;
const RESEND_REASON = CONST.MULTIFACTOR_AUTHENTICATION.RESEND_REASON;

const LOST: ExecuteScenarioActionOutput = {success: false, error: MFA_TEST_LOST_ANSWER_ERROR};
const SUCCEEDED: ExecuteScenarioActionOutput = {success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE};
const AUTHENTICATION_REQUIRED: ExecuteScenarioActionOutput = {
    success: false,
    error: createMFAErrorFromApiResponse(401, REASON.CLIENT_ERRORS.AUTHENTICATION_REQUIRED, '401 Authentication required'),
};

type Resolve<T> = (value: T) => void;

/** The first prompt signs the shared fixture and every later one a distinct signature, so a fresh challenge is visible in the request. */
function getSignedChallengeForRun(run: number): SignedChallenge {
    return run === 1 ? MFA_TEST_SIGNED_CHALLENGE : {...MFA_TEST_SIGNED_CHALLENGE, response: {...MFA_TEST_SIGNED_CHALLENGE.response, signature: `signature-${run}`}};
}

/**
 * Runs the flow live from the soft prompt into the scenario action, so each scenario action request (the first one,
 * a re-send, a retry) is a real invocation the test settles in order. A restored snapshot wouldn't invoke it.
 */
async function startScenarioAction(
    contextOverrides: Partial<MfaContext> = {},
    {shouldFinalizeOutcomeThrow = false, failAuthorize}: {shouldFinalizeOutcomeThrow?: boolean; failAuthorize?: (run: number) => Promise<AuthorizeOutput> | undefined} = {},
) {
    const scenarioActionCalls: Array<{input: ExecuteScenarioActionInput; resolve: Resolve<ExecuteScenarioActionOutput>}> = [];
    const cancelCalls: Array<Resolve<CancelScenarioOutput>> = [];
    const finalizeInputs: FinalizeOutcomeInput[] = [];
    let authorizeRuns = 0;
    const machine = mfaMachine.provide({
        actors: {
            authorize: fromPromise<AuthorizeOutput, AuthorizeInput>(() => {
                authorizeRuns += 1;
                return (
                    failAuthorize?.(authorizeRuns) ?? Promise.resolve({success: true, signedChallenge: getSignedChallengeForRun(authorizeRuns), authenticationMethod: MFA_TEST_AUTH_METHOD})
                );
            }),
            executeScenarioAction: fromPromise<ExecuteScenarioActionOutput, ExecuteScenarioActionInput>(
                ({input}) =>
                    new Promise((resolve) => {
                        scenarioActionCalls.push({input, resolve});
                    }),
            ),
            cancelScenario: fromPromise<CancelScenarioOutput, CancelScenarioInput>(
                () =>
                    new Promise((resolve) => {
                        cancelCalls.push(resolve);
                    }),
            ),
            finalizeOutcome: fromPromise<FinalizeOutcomeOutput, FinalizeOutcomeInput>(({input}) => {
                finalizeInputs.push(input);
                return shouldFinalizeOutcomeThrow ? Promise.reject(new Error('Finalize exploded')) : Promise.resolve(MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN);
            }),
        },
    });
    const context = createFlowContext(contextOverrides);
    const clock = new SimulatedClock();
    const actor = createActor(machine, {snapshot: machine.resolveState({value: openAt({[MFA_STATE.PROMPT]: MFA_STATE.AWAITING_SOFT_PROMPT}), context}), clock});
    actor.start();
    actor.send({type: 'SOFT_PROMPT_APPROVED'});
    await waitForBatchedUpdates();

    /** Settles the latest scenario action request. */
    const settleScenarioAction = async (output: ExecuteScenarioActionOutput) => {
        scenarioActionCalls.at(-1)?.resolve(output);
        await waitForBatchedUpdates();
    };
    /** Lets the pause before a re-send pass, after which the re-send goes out unless the device is offline. */
    const passResendPause = async () => {
        clock.increment(RETRY_DELAY_MS);
        await waitForBatchedUpdates();
    };
    /** Loses the answer to the latest request and waits until its re-send is out. */
    const loseAnswerAndResend = async () => {
        await settleScenarioAction(LOST);
        await passResendPause();
    };
    const settleCancel = async (output: CancelScenarioOutput) => {
        cancelCalls.at(-1)?.(output);
        await waitForBatchedUpdates();
    };
    const isAt = (flow: StateValue, cancelConfirm: typeof HIDDEN | typeof MFA_STATE.CANCEL_CONFIRM_VISIBLE = HIDDEN, network: typeof MFA_STATE.ONLINE | typeof OFFLINE = MFA_STATE.ONLINE) =>
        matchesState(openAt(flow, cancelConfirm, network), actor.getSnapshot().value);

    return {
        actor,
        clock,
        scenarioActionCalls,
        cancelCalls,
        finalizeInputs,
        settleScenarioAction,
        passResendPause,
        loseAnswerAndResend,
        settleCancel,
        isAt,
        getAuthorizeRuns: () => authorizeRuns,
    };
}

type ScenarioActionFlow = Awaited<ReturnType<typeof startScenarioAction>>;

function getSetPINOrderCardContext(): Partial<MfaContext> {
    const scenarioName = CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PIN_ORDER_CARD;
    return {scenarioName, scenario: getScenarioConfig(scenarioName)};
}

function getAddToDigitalWalletContext(): Partial<MfaContext> {
    const scenarioName = CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.ADD_TO_DIGITAL_WALLET;
    return {scenarioName, scenario: getScenarioConfig(scenarioName)};
}

describe('MFA resend of a scenario action whose answer was lost', () => {
    it('re-sends the same signed request once and lands on its outcome', async () => {
        // Given the scenario action is out
        const {actor, scenarioActionCalls, settleScenarioAction, passResendPause, isAt} = await startScenarioAction();
        expect(snapshotToState(actor.getSnapshot()).isResending).toBe(false);

        // When its answer is lost
        await settleScenarioAction(LOST);

        // Then the screen says it is trying again, but nothing goes out yet, so a connection that just dropped has time to show up as offline
        expect(isAt(RESEND_PENDING)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(1);
        expect(snapshotToState(actor.getSnapshot()).isResending).toBe(true);

        // When the pause passes with the device still online
        await passResendPause();

        // Then the same signed request goes out again without a new prompt
        expect(isAt(AWAITING_RESULT)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(2);
        expect(scenarioActionCalls.at(1)?.input.signedChallenge).toBe(MFA_TEST_SIGNED_CHALLENGE);
        expect(actor.getSnapshot().context.resendAttempts).toBe(1);
        expect(snapshotToState(actor.getSnapshot()).isResending).toBe(true);

        // When the re-sent request succeeds
        await settleScenarioAction(SUCCEEDED);

        // Then the flow succeeds as if nothing happened
        expect(isAt({[MFA_STATE.OUTCOME]: MFA_STATE.SUCCESS})).toBe(true);
        expect(actor.getSnapshot().context.scenarioResponse).toBe(MFA_TEST_SCENARIO_RESPONSE);

        actor.stop();
    });

    it.each([
        {description: 'its answer is lost too', output: LOST},
        {description: 'the server refused the challenge as used or expired', output: AUTHENTICATION_REQUIRED},
    ])("can't confirm the result when the re-sent request fails because $description", async ({output}) => {
        // Given a lost answer was re-sent
        const {actor, settleScenarioAction, loseAnswerAndResend, isAt} = await startScenarioAction();
        await loseAnswerAndResend();

        // When the re-sent request fails this way
        await settleScenarioAction(output);

        // Then the app says it can't confirm the result, and the idempotent test scenario offers trying again
        expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
        const state = snapshotToState(actor.getSnapshot());
        expect(state.isDecisionUnconfirmed).toBe(true);
        expect(state.canRetryUnconfirmed).toBe(true);
        expect(state.isResending).toBe(false);
        expect(state.error).toBeUndefined();

        actor.stop();
    });

    it.each([
        {description: 'the challenge is unknown on the first request', output: AUTHENTICATION_REQUIRED},
        {description: 'the server answers with an error', output: {success: false, error: createMFAErrorFromApiResponse(500, REASON.SERVER_ERRORS.UNRECOGNIZED)} as const},
    ])('fails without re-sending when $description', async ({output}) => {
        // Given the scenario action is out
        const {actor, scenarioActionCalls, settleScenarioAction, isAt} = await startScenarioAction();

        // When the server answers it with an error
        await settleScenarioAction(output);

        // Then nothing is re-sent, because an answer isn't lost
        expect(isAt({[MFA_STATE.OUTCOME]: MFA_STATE.FAILURE})).toBe(true);
        expect(scenarioActionCalls).toHaveLength(1);
        expect(actor.getSnapshot().context.error).toBe(output.success ? undefined : output.error);

        actor.stop();
    });

    it('gives a newly signed challenge its own re-send, however the flow came back to signing', async () => {
        // Given an earlier signed request already used its re-send, e.g. before recovery registered a new key
        const {actor, scenarioActionCalls, loseAnswerAndResend, isAt} = await startScenarioAction({resendAttempts: 1});

        // When the answer to the request signed with the new challenge is lost
        expect(actor.getSnapshot().context.resendAttempts).toBe(0);
        await loseAnswerAndResend();

        // Then it is re-sent, because the server hasn't seen this challenge fail yet
        expect(isAt(AWAITING_RESULT)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(2);

        actor.stop();
    });

    it("doesn't re-send for a scenario whose action is not idempotent", async () => {
        // Given the card order is out
        const {actor, scenarioActionCalls, settleScenarioAction, isAt} = await startScenarioAction(getSetPINOrderCardContext());

        // When its answer is lost
        await settleScenarioAction(LOST);

        // Then nothing is re-sent, because the first copy may still be running and a second one would run next to it
        expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(1);
        expect(actor.getSnapshot().context.resendAttempts).toBe(0);

        actor.stop();
    });

    it('holds the re-send offline and sends it once back online', async () => {
        // Given the scenario action is out and the device goes offline
        const {actor, scenarioActionCalls, loseAnswerAndResend, isAt} = await startScenarioAction();
        actor.send({type: 'NETWORK_OFFLINE'});

        // When its answer is lost and the pause passes
        await loseAnswerAndResend();

        // Then the re-send waits for the network behind the offline view
        expect(isAt(RESEND_PENDING, HIDDEN, OFFLINE)).toBe(true);
        expect(snapshotToState(actor.getSnapshot()).isWaitingForNetwork).toBe(true);
        expect(snapshotToState(actor.getSnapshot()).isResending).toBe(false);
        expect(scenarioActionCalls).toHaveLength(1);
        expect(actor.getSnapshot().context.resendReasons).toEqual([]);

        // When the device is back online
        actor.send({type: 'NETWORK_ONLINE'});

        // Then the same signed request goes out, and only now counts as a re-send
        expect(isAt(AWAITING_RESULT)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(2);
        expect(actor.getSnapshot().context.resendReasons).toEqual([RESEND_REASON.NO_RESPONSE]);

        actor.stop();
    });

    it('keeps the only re-send when the device turns out to be offline during the pause', async () => {
        // Given the answer is lost while the device still reads as online, as right after a dropped connection
        const {actor, scenarioActionCalls, settleScenarioAction, passResendPause, isAt} = await startScenarioAction();
        await settleScenarioAction(LOST);

        // When the device is reported offline before the pause passes
        actor.send({type: 'NETWORK_OFFLINE'});
        await passResendPause();

        // Then the re-send is held instead of being spent on the dead connection
        expect(isAt(RESEND_PENDING, HIDDEN, OFFLINE)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(1);

        // When the device is back online
        actor.send({type: 'NETWORK_ONLINE'});

        // Then the request is re-sent
        expect(isAt(AWAITING_RESULT)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(2);

        actor.stop();
    });

    it("doesn't re-send before the pause passes when the device comes back online during it", async () => {
        // Given a lost answer waits offline for its re-send
        const {actor, clock, scenarioActionCalls, settleScenarioAction, passResendPause, isAt} = await startScenarioAction();
        actor.send({type: 'NETWORK_OFFLINE'});
        await settleScenarioAction(LOST);

        // When the device comes back online just before the pause ends
        clock.increment(RETRY_DELAY_MS - 1);
        actor.send({type: 'NETWORK_ONLINE'});

        // Then nothing goes out yet
        expect(isAt(RESEND_PENDING)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(1);

        // When the rest of the pause passes
        await passResendPause();

        // Then the request is re-sent
        expect(isAt(AWAITING_RESULT)).toBe(true);
        expect(scenarioActionCalls).toHaveLength(2);

        actor.stop();
    });

    describe('when the scenario action hangs', () => {
        it('keeps waiting until the timeout', async () => {
            // Given the scenario action is out
            const {actor, clock, scenarioActionCalls, isAt} = await startScenarioAction();

            // When its answer takes almost as long as the timeout
            clock.increment(REQUEST_TIMEOUT_MS - 1);

            // Then the flow keeps waiting for it
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);

            actor.stop();
        });

        it('re-sends it as lost once the timeout passes and ignores the late answer', async () => {
            // Given the scenario action is out
            const {actor, clock, scenarioActionCalls, passResendPause, isAt} = await startScenarioAction();

            // When no answer comes in time
            clock.increment(REQUEST_TIMEOUT_MS);
            await passResendPause();

            // Then the same signed request goes out again, and the re-send records why
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(2);
            expect(scenarioActionCalls.at(1)?.input.signedChallenge).toBe(MFA_TEST_SIGNED_CHALLENGE);
            expect(actor.getSnapshot().context.resendReasons).toEqual([RESEND_REASON.TIMEOUT]);
            expect(snapshotToState(actor.getSnapshot()).isResending).toBe(true);

            // When the first request answers late
            scenarioActionCalls.at(0)?.resolve(SUCCEEDED);
            await waitForBatchedUpdates();

            // Then the flow keeps waiting for the re-sent one, since leaving stopped the first
            expect(isAt(AWAITING_RESULT)).toBe(true);

            actor.stop();
        });

        it("can't confirm the result when the re-sent request hangs too", async () => {
            // Given a hung request was re-sent
            const {actor, clock, passResendPause, isAt} = await startScenarioAction();
            clock.increment(REQUEST_TIMEOUT_MS);
            await passResendPause();

            // When the re-sent one hangs as well
            clock.increment(REQUEST_TIMEOUT_MS);

            // Then the app says it can't confirm the result
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);

            actor.stop();
        });

        it("can't confirm the result when the request re-sent after a lost answer hangs", async () => {
            // Given a request whose answer was lost was re-sent
            const {actor, clock, scenarioActionCalls, loseAnswerAndResend, isAt} = await startScenarioAction();
            await loseAnswerAndResend();

            // When the re-sent one hangs
            clock.increment(REQUEST_TIMEOUT_MS);
            await waitForBatchedUpdates();

            // Then the app says it can't confirm the result without a third request, since both re-sends share one budget
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(2);
            expect(actor.getSnapshot().context.resendReasons).toEqual([RESEND_REASON.NO_RESPONSE]);

            actor.stop();
        });

        it("can't confirm a hung request without re-sending it when the action is not idempotent", async () => {
            // Given the card order is out
            const {actor, clock, scenarioActionCalls, isAt} = await startScenarioAction(getSetPINOrderCardContext());

            // When no answer comes in time
            clock.increment(REQUEST_TIMEOUT_MS);
            await waitForBatchedUpdates();

            // Then nothing is re-sent, because the first order may still be running and a second one would run next to it
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);
            expect(actor.getSnapshot().context.resendReasons).toEqual([]);

            actor.stop();
        });

        it('keeps waiting past the timeout for an action that waits on the user, and takes its late result', async () => {
            // Given the wallet sheet is open
            const {actor, clock, scenarioActionCalls, settleScenarioAction, isAt} = await startScenarioAction(getAddToDigitalWalletContext());

            // When the user takes longer in it than a request may hang
            clock.increment(REQUEST_TIMEOUT_MS * 3);
            await waitForBatchedUpdates();

            // Then the flow still waits for the same action, which was neither stopped nor run again
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);
            expect(scenarioActionCalls.at(0)?.input.abortController.signal.aborted).toBe(false);
            expect(actor.getSnapshot().context.resendReasons).toEqual([]);

            // When the sheet finally reports success
            await settleScenarioAction(SUCCEEDED);

            // Then the flow takes that result
            expect(actor.getSnapshot().context.scenarioResponse).toEqual(MFA_TEST_SCENARIO_RESPONSE);
            expect(actor.getSnapshot().context.error).toBeUndefined();

            actor.stop();
        });

        it('holds the re-send of a hung request while the device is offline', async () => {
            // Given the scenario action is out and the device goes offline
            const {actor, clock, scenarioActionCalls, passResendPause, isAt} = await startScenarioAction();
            actor.send({type: 'NETWORK_OFFLINE'});

            // When no answer comes in time
            clock.increment(REQUEST_TIMEOUT_MS);
            await passResendPause();

            // Then the re-send waits for the network
            expect(isAt(RESEND_PENDING, HIDDEN, OFFLINE)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);

            // When the device is back online
            actor.send({type: 'NETWORK_ONLINE'});

            // Then the same signed request goes out
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(2);

            actor.stop();
        });

        it('hides the cancel dialog when the timeout re-sends, since the re-sent request cannot be taken back', async () => {
            // Given the cancel dialog is up while the scenario action is out
            const {actor, clock, cancelCalls, scenarioActionCalls, passResendPause, isAt} = await startScenarioAction();
            actor.send({type: 'REQUEST_CANCEL'});
            expect(isAt(AWAITING_RESULT, MFA_STATE.CANCEL_CONFIRM_VISIBLE)).toBe(true);

            // When no answer comes in time
            clock.increment(REQUEST_TIMEOUT_MS);
            await passResendPause();

            // Then the request is re-sent and the dialog is gone
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(2);

            // And a confirm that was already on its way does nothing
            actor.send({type: 'CONFIRM_CANCEL'});
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(cancelCalls).toHaveLength(0);

            actor.stop();
        });

        it('leaves a confirmed cancel to its own timeout', async () => {
            // Given the user confirmed a cancel while the scenario action was out
            const {actor, clock, scenarioActionCalls, isAt} = await startScenarioAction();
            actor.send({type: 'REQUEST_CANCEL'});
            actor.send({type: 'CONFIRM_CANCEL'});

            // When the request timeout passes
            clock.increment(REQUEST_TIMEOUT_MS);

            // Then nothing is re-sent, since the user asked to cancel
            expect(isAt(CANCELLING_IN_FLIGHT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);

            actor.stop();
        });
    });

    it('reports every automatic and user retry with the outcome', async () => {
        // Given a lost answer, a lost re-send and a user retry whose request hangs once
        const {actor, clock, finalizeInputs, settleScenarioAction, passResendPause, loseAnswerAndResend} = await startScenarioAction();
        await loseAnswerAndResend();
        await settleScenarioAction(LOST);
        actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
        await waitForBatchedUpdates();
        clock.increment(REQUEST_TIMEOUT_MS);
        await passResendPause();

        // When the last re-send succeeds
        await settleScenarioAction(SUCCEEDED);

        // Then the outcome carries each re-send with its reason and the user's retry
        expect(finalizeInputs.at(0)).toEqual(
            expect.objectContaining({
                challengeRetries: 0,
                resendReasons: [RESEND_REASON.NO_RESPONSE, RESEND_REASON.TIMEOUT],
                userRetries: 1,
            }),
        );

        actor.stop();
    });

    describe('back', () => {
        it('is ignored while the re-sent request runs, since it cannot be taken back', async () => {
            // Given a lost answer is being re-sent
            const {actor, loseAnswerAndResend, isAt} = await startScenarioAction();
            await loseAnswerAndResend();

            // When the user presses back
            actor.send({type: 'REQUEST_CANCEL'});

            // Then no dialog opens
            expect(isAt(AWAITING_RESULT)).toBe(true);

            actor.stop();
        });

        it('closes the modal as unconfirmed during the pause before the re-send, and drops the re-send', async () => {
            // Given a lost answer waits out the pause before its re-send, with the device online
            const {actor, clock, scenarioActionCalls, cancelCalls, finalizeInputs, settleScenarioAction} = await startScenarioAction();
            await settleScenarioAction(LOST);

            // When the user presses back
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the flow ends as unconfirmed without asking, the same as while the re-send waits offline
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(cancelCalls).toHaveLength(0);

            // And nothing is re-sent once the pause would have ended
            clock.increment(RETRY_DELAY_MS);
            await waitForBatchedUpdates();
            expect(scenarioActionCalls).toHaveLength(1);

            actor.stop();
        });

        it('closes the modal as unconfirmed when the device went offline while the re-sent request runs', async () => {
            // Given a lost answer is being re-sent and the device then goes offline
            const {actor, cancelCalls, finalizeInputs, loseAnswerAndResend} = await startScenarioAction();
            await loseAnswerAndResend();
            actor.send({type: 'NETWORK_OFFLINE'});

            // When the user presses back
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the flow ends as unconfirmed, the same as back offline during the first request
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(cancelCalls).toHaveLength(0);

            actor.stop();
        });

        it.each([
            {
                description: 'waits offline to re-send it',
                loseAnswer: async ({actor, settleScenarioAction}: ScenarioActionFlow) => {
                    actor.send({type: 'NETWORK_OFFLINE'});
                    await settleScenarioAction(LOST);
                },
                // The re-send never went out.
                resendReasons: [],
            },
            {
                description: "can't confirm the result",
                loseAnswer: async ({settleScenarioAction, loseAnswerAndResend}: ScenarioActionFlow) => {
                    await loseAnswerAndResend();
                    await settleScenarioAction(LOST);
                },
                resendReasons: [RESEND_REASON.NO_RESPONSE],
            },
        ])('closes the modal as unconfirmed without asking when the flow $description', async ({loseAnswer, resendReasons}) => {
            // Given the flow stopped at a lost answer
            const flow = await startScenarioAction();
            const {actor, cancelCalls, finalizeInputs} = flow;
            await loseAnswer(flow);

            // When the user presses back or Close
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the flow ends as unconfirmed and the modal closes without an outcome screen. The scenario's cancel (e.g. a deny)
            // doesn't run, so the callback sees a flow the user didn't cancel.
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs).toHaveLength(1);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(finalizeInputs.at(0)?.isCancelConfirmed).toBe(false);
            expect(finalizeInputs.at(0)?.resendReasons).toEqual(resendReasons);
            expect(cancelCalls).toHaveLength(0);

            actor.stop();
        });

        it('still closes the modal when finalizing the unconfirmed outcome throws', async () => {
            // Given the app couldn't confirm the result, and finalizing the outcome will throw
            const {actor, settleScenarioAction, loseAnswerAndResend} = await startScenarioAction({}, {shouldFinalizeOutcomeThrow: true});
            await loseAnswerAndResend();
            await settleScenarioAction(LOST);

            // When the user presses Close
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the modal closes instead of showing a failure screen the user didn't ask for
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);

            actor.stop();
        });
    });

    describe('trying again', () => {
        it('signs a fresh challenge and runs the action again, with its own re-send', async () => {
            // Given the app couldn't confirm the result
            const {actor, scenarioActionCalls, settleScenarioAction, loseAnswerAndResend, isAt, getAuthorizeRuns} = await startScenarioAction();
            await loseAnswerAndResend();
            await settleScenarioAction(LOST);

            // When the user tries again
            actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
            await waitForBatchedUpdates();

            // Then a fresh challenge is signed and the action goes out again with it
            expect(getAuthorizeRuns()).toBe(2);
            expect(isAt(AWAITING_RESULT)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(3);
            expect(scenarioActionCalls.at(2)?.input.signedChallenge).toEqual(getSignedChallengeForRun(2));
            expect(actor.getSnapshot().context.resendAttempts).toBe(0);
            expect(snapshotToState(actor.getSnapshot()).isResending).toBe(false);

            // When this answer is lost as well
            await loseAnswerAndResend();

            // Then it is re-sent once with the fresh challenge, like the first request
            expect(scenarioActionCalls).toHaveLength(4);
            expect(scenarioActionCalls.at(3)?.input.signedChallenge).toEqual(getSignedChallengeForRun(2));

            // When the re-sent answer is lost too
            await settleScenarioAction(LOST);

            // Then the app again can't confirm the result, and the counter allowed only that one re-send
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(4);
            expect(actor.getSnapshot().context.resendAttempts).toBe(1);

            actor.stop();
        });

        it.each([
            {description: 'the user dismisses the new prompt', failAuthorize: () => Promise.resolve({success: false, error: MFA_TEST_AUTHORIZATION_ORDINARY_ERROR} as const)},
            {description: 'the fresh challenge is lost twice', failAuthorize: () => Promise.resolve(LOST)},
            {description: 'signing throws', failAuthorize: () => Promise.reject(new Error('Authorize exploded'))},
        ])("goes back to the screen when $description, since the first request's result is still unknown", async ({failAuthorize}) => {
            // Given the app couldn't confirm the result, and signing will fail from the second prompt on
            const {actor, clock, scenarioActionCalls, cancelCalls, finalizeInputs, settleScenarioAction, loseAnswerAndResend, isAt} = await startScenarioAction(
                {},
                {failAuthorize: (run) => (run > 1 ? failAuthorize() : undefined)},
            );
            await loseAnswerAndResend();
            await settleScenarioAction(LOST);

            // When the user tries again and the retry fails before its request goes out
            actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
            await waitForBatchedUpdates();
            clock.increment(RETRY_DELAY_MS);
            await waitForBatchedUpdates();

            // Then the app still says it can't confirm the result instead of calling the flow failed, and offers trying again
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(2);
            expect(finalizeInputs).toHaveLength(0);
            expect(snapshotToState(actor.getSnapshot()).canRetryUnconfirmed).toBe(true);

            // When the user closes the screen
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the flow ends as unconfirmed without the scenario's cancel, the same as before the retry
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(cancelCalls).toHaveLength(0);

            actor.stop();
        });

        it.each([
            {description: 'presses back', leave: (actor: ScenarioActionFlow['actor']) => actor.send({type: 'REQUEST_CANCEL'})},
            {
                description: 'confirms a cancel dialog opened while still online',
                leave: (actor: ScenarioActionFlow['actor']) => {
                    actor.send({type: 'NETWORK_ONLINE'});
                    actor.send({type: 'REQUEST_CANCEL'});
                    actor.send({type: 'NETWORK_OFFLINE'});
                    actor.send({type: 'CONFIRM_CANCEL'});
                },
            },
        ])('ends the flow as unconfirmed when the user $description offline before the new request goes out', async ({leave}) => {
            // Given the app couldn't confirm the result, and the user tries again offline, so the new challenge waits for the network
            const {actor, scenarioActionCalls, cancelCalls, finalizeInputs, settleScenarioAction, loseAnswerAndResend, getAuthorizeRuns} = await startScenarioAction();
            await loseAnswerAndResend();
            await settleScenarioAction(LOST);
            actor.send({type: 'NETWORK_OFFLINE'});
            actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
            await waitForBatchedUpdates();
            expect(getAuthorizeRuns()).toBe(1);

            // When the user leaves
            leave(actor);
            await waitForBatchedUpdates();

            // Then the callback and telemetry still hear that the first request's result is unknown, and no cancel goes out
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs).toHaveLength(1);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(finalizeInputs.at(0)?.userRetries).toBe(1);
            expect(scenarioActionCalls).toHaveLength(2);
            expect(cancelCalls).toHaveLength(0);

            actor.stop();
        });

        it('is not offered for a scenario whose action is not idempotent', async () => {
            // Given the card order couldn't be confirmed
            const {actor, finalizeInputs, settleScenarioAction, isAt, getAuthorizeRuns} = await startScenarioAction(getSetPINOrderCardContext());
            await settleScenarioAction(LOST);
            expect(snapshotToState(actor.getSnapshot()).canRetryUnconfirmed).toBe(false);

            // When something asks to try again
            actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
            await waitForBatchedUpdates();

            // Then nothing is sent, because a second order could run next to the first one
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(getAuthorizeRuns()).toBe(1);

            // When the user closes the screen
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the callback runs as unconfirmed, so the card order can open the card page, and the modal closes
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs.at(0)?.scenarioName).toBe(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PIN_ORDER_CARD);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);

            actor.stop();
        });
    });

    describe('with a confirmed cancel in flight', () => {
        it("doesn't re-send a lost answer and can't confirm the result", async () => {
            // Given the user confirmed a cancel while the scenario action was out
            const {actor, scenarioActionCalls, finalizeInputs, settleScenarioAction, settleCancel, isAt, getAuthorizeRuns} = await startScenarioAction();
            actor.send({type: 'REQUEST_CANCEL'});
            actor.send({type: 'CONFIRM_CANCEL'});

            // When the cancel ends and the scenario action's answer is lost
            await settleCancel(createLocalMFAError(REASON.LOCAL_ERRORS.CANCELED, 'canceled'));
            await settleScenarioAction(LOST);

            // Then nothing is re-sent, and trying again isn't offered because the user asked to cancel
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(scenarioActionCalls).toHaveLength(1);
            expect(snapshotToState(actor.getSnapshot()).canRetryUnconfirmed).toBe(false);

            // When something asks to try again anyway
            actor.send({type: 'RETRY_WITH_NEW_CHALLENGE'});
            await waitForBatchedUpdates();

            // Then nothing is signed or sent
            expect(isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(getAuthorizeRuns()).toBe(1);

            // When the user closes the screen
            actor.send({type: 'REQUEST_CANCEL'});
            await waitForBatchedUpdates();

            // Then the flow ends as unconfirmed, and the callback knows the cancel already ran
            expect(actor.getSnapshot().matches(MFA_STATE.CLOSING)).toBe(true);
            expect(finalizeInputs.at(0)?.error?.reason).toBe(REASON.LOCAL_ERRORS.UNCONFIRMED);
            expect(finalizeInputs.at(0)?.isCancelConfirmed).toBe(true);

            actor.stop();
        });

        it.each([
            {
                description: "the scenario action's answer was lost and the cancel never answered",
                settle: async ({settleScenarioAction}: ScenarioActionFlow) => settleScenarioAction(LOST),
            },
            {
                description: "the cancel's answer was lost and the scenario action is still running",
                settle: async ({settleCancel}: ScenarioActionFlow) => settleCancel(MFA_TEST_LOST_ANSWER_ERROR),
            },
            {
                description: 'neither request answered',
                settle: async () => {},
            },
            {
                description: 'the cancel ended locally and the scenario action is still running',
                settle: async ({settleCancel}: ScenarioActionFlow) => settleCancel(MFA_TEST_CANCEL_ERROR),
            },
        ])("can't confirm the result when the wait times out after $description", async ({settle}) => {
            // Given the user confirmed a cancel while the scenario action was out
            const flow = await startScenarioAction();
            flow.actor.send({type: 'REQUEST_CANCEL'});
            flow.actor.send({type: 'CONFIRM_CANCEL'});

            // When one request's answer is lost and the other never returns before the timeout
            await settle(flow);
            flow.clock.increment(CONST.MULTIFACTOR_AUTHENTICATION.CANCEL_TIMEOUT_MS);

            // Then nobody knows what the server did, so the app says so instead of showing a timeout failure
            expect(flow.isAt(DECISION_UNCONFIRMED)).toBe(true);
            expect(flow.scenarioActionCalls).toHaveLength(1);

            flow.actor.stop();
        });

        it('lands on the outcome when the cancel got an answer', async () => {
            // Given the user confirmed a cancel while the scenario action was out
            const {actor, settleScenarioAction, settleCancel, isAt} = await startScenarioAction();
            actor.send({type: 'REQUEST_CANCEL'});
            actor.send({type: 'CONFIRM_CANCEL'});

            // When the scenario action's answer is lost but the cancel's arrives
            const answeredCancel = createMFAErrorFromApiResponse(200, REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
            await settleScenarioAction(LOST);
            await settleCancel(answeredCancel);

            // Then the cancel's answer wins over the lost scenario action
            expect(isAt({[MFA_STATE.OUTCOME]: MFA_STATE.FAILURE})).toBe(true);
            expect(actor.getSnapshot().context.error).toBe(answeredCancel);

            actor.stop();
        });
    });
});
