import OnyxUpdateManager from '@libs/actions/OnyxUpdateManager';
import {
    addPolicyAgentRule,
    clearMerchantRuleErrors,
    clearPolicyAgentRuleErrors,
    deleteRule,
    deletePolicyAgentRule,
    getPolicyRules,
    getTransactionsMatchingRule,
    setRule,
    updatePolicyAgentRule,
} from '@libs/actions/Policy/Rules';
import * as API from '@libs/API';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {buildExpenseDefaultRule} from '@libs/ExpenseDefaultRuleUtils';
import {flush as flushSequentialQueue} from '@libs/Network/SequentialQueue';
import {getReportActionHtml} from '@libs/ReportActionsUtils';
import {toIndexMap} from '@libs/RuleUtils';

import {getAll as getAllPersistedRequests, getOngoingRequest as getOngoingPersistedRequest, save as savePersistedRequest} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Rule} from '@src/types/onyx';
import type {ExpenseDefaultAction} from '@src/types/onyx/ExpenseDefaultRules';
import type {AgentRule} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import Storage from 'react-native-onyx/dist/storage';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import buildCategoryFlagRule from '../utils/collections/rules';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();

const ERROR_KEY = 'error123';
const ADMINS_ROOM_ID = '5551234';
const RULE_BOT_ACCOUNT_ID = 777;
const ADMIN_ACCOUNT_ID = 1;
const APPLY_TO_EXISTING_DATA = {adminsRoomID: ADMINS_ROOM_ID, ruleBotAccountID: RULE_BOT_ACCOUNT_ID, currentUserAccountID: ADMIN_ACCOUNT_ID};

function getPolicy(policyID: string): Promise<Policy | undefined> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            callback: (policy) => {
                connection.unsubscribe();
                resolve(policy);
            },
        });
    });
}

async function getRules(): Promise<OnyxCollection<Rule>> {
    let collection: OnyxCollection<Rule> = {};
    await TestHelper.getOnyxData({
        key: ONYXKEYS.COLLECTION.RULE,
        callback: (value) => {
            collection = value ?? {};
        },
    });
    return collection;
}

/** A minimal merchant rule as stored in the rules collection. */
function buildExpenseDefaultRuleForPolicy(policyID: string): Rule {
    return {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        priority: CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
        triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
        filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Starbucks'},
        actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Coffee'}]),
    };
}

describe('actions/PolicyRules', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        global.fetch = TestHelper.getGlobalFetchMock();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        mockFetch = fetch as MockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('addPolicyAgentRule', () => {
        it('optimistically adds the agent rule with a pending ADD action, then clears it on success', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const prompt = 'Flag any expense over $1000';

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            addPolicyAgentRule(fakePolicy.id, agentRuleID, prompt);
            await waitForBatchedUpdates();

            let policy = await getPolicy(fakePolicy.id);
            const optimisticRule = policy?.rules?.agentRules?.[agentRuleID];
            expect(optimisticRule?.ruleID).toBe(agentRuleID);
            expect(optimisticRule?.prompt).toBe(prompt);
            expect(optimisticRule?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(optimisticRule?.errors).toBeFalsy();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await getPolicy(fakePolicy.id);
            const finalRule = policy?.rules?.agentRules?.[agentRuleID];
            expect(finalRule?.prompt).toBe(prompt);
            expect(finalRule?.pendingAction).toBeFalsy();
            expect(finalRule?.errors).toBeFalsy();
        });

        it('optimistically adds the title of the agent rule when it is known', async () => {
            // Given a rule title that is known before the server generates one, for example from a suggestion
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRuleWithTitle';
            const prompt = 'Hold any expense over $75 without a receipt';
            const title = 'Hold expenses without a receipt';

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the rule is added with the title
            addPolicyAgentRule(fakePolicy.id, agentRuleID, prompt, title);
            await waitForBatchedUpdates();

            // Then the optimistic rule has the title, so the list shows it instead of the prompt before the server responds
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.title).toBe(title);
            await mockFetch?.resume?.();
        });

        it('sets an error on the agent rule when the request fails', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule2';
            const prompt = 'Reject duplicates';

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            mockFetch?.fail?.();

            addPolicyAgentRule(fakePolicy.id, agentRuleID, prompt);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            const failedRule = policy?.rules?.agentRules?.[agentRuleID];
            expect(failedRule?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(Object.keys(failedRule?.errors ?? {}).length).toBeGreaterThan(0);
        });

        it('is a no-op when required params are missing', async () => {
            const fakePolicy = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            addPolicyAgentRule('', 'id', 'p');
            addPolicyAgentRule(fakePolicy.id, '', 'p');
            addPolicyAgentRule(fakePolicy.id, 'id', '');
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules).toBeFalsy();
        });

        it('asks RuleBot to apply the new rule to existing expenses with a comment ID from the client', async () => {
            // Given an admin who turned on the option to apply a new agent rule to existing expenses
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRuleApplyToExisting';
            const prompt = 'Categorize every Uber expense as Travel';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the rule saves
            addPolicyAgentRule(fakePolicy.id, agentRuleID, prompt, undefined, APPLY_TO_EXISTING_DATA);
            await waitForBatchedUpdates();

            // Then the request asks the server to post the admin's request to RuleBot in #admins, with a comment ID
            // that the queued request keeps, so that a retried request posts the comment only once
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 0, {policyID: fakePolicy.id, agentRuleID, prompt, applyToExistingData: true});
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE).at(0)?.[1]?.body;
            expect(body instanceof FormData ? body.get('applyToExistingDataReportActionID') : undefined).toMatch(/^\d+$/);
        });

        it('shows the admin request to RuleBot in #admins before the server posts it', async () => {
            // Given an admin who is offline and turned on the option to apply a new agent rule to existing expenses
            const fakePolicy = createRandomPolicy(0);
            const prompt = 'Categorize every Uber expense as Travel\nand Lyft as well';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            mockFetch?.pause?.();

            // When the rule saves
            addPolicyAgentRule(fakePolicy.id, 'agentRuleApplyOffline', prompt, undefined, APPLY_TO_EXISTING_DATA);
            await waitForBatchedUpdates();

            // Then #admins shows the admin's comment that mentions RuleBot and quotes the prompt, as the server writes it
            // for a rule that has no title yet
            const comment = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`)) ?? {}).at(0);
            expect(comment?.actorAccountID).toBe(ADMIN_ACCOUNT_ID);
            expect(comment?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(getReportActionHtml(comment)).toBe(
                `<mention-user accountID="${RULE_BOT_ACCOUNT_ID}"/> please apply this agent rule to existing expenses:<blockquote>Categorize every Uber expense as Travel<br />and Lyft as well</blockquote>`,
            );
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ADMINS_ROOM_ID}`))?.lastActorAccountID).toBe(ADMIN_ACCOUNT_ID);

            // And the request sends the comment's ID, so the server posts its comment under that ID and replaces this one
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE).at(0)?.[1]?.body;
            expect(body instanceof FormData ? body.get('applyToExistingDataReportActionID') : undefined).toBe(comment?.reportActionID);
            const sentComment = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`)) ?? {}).find(
                (action) => action?.reportActionID === comment?.reportActionID,
            );
            expect(sentComment?.pendingAction).toBeFalsy();
            expect(sentComment?.isOptimisticAction).toBeFalsy();
        });

        it('names the rule by its known title and mentions RuleBot by name before RuleBot exists', async () => {
            // Given a workspace whose first agent rule creates RuleBot, and a rule picked from a suggestion with a title
            const fakePolicy = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            mockFetch?.pause?.();

            // When the rule saves with the option to apply it to existing expenses
            addPolicyAgentRule(fakePolicy.id, 'agentRuleWithTitle', 'Categorize rides as Travel', 'Uber & Lyft are "Travel"', {...APPLY_TO_EXISTING_DATA, ruleBotAccountID: undefined});
            await waitForBatchedUpdates();

            // Then the comment names the rule by its escaped title, as the server writes it, and mentions RuleBot by
            // name because the client doesn't know RuleBot's account until the server creates it
            const comment = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`)) ?? {}).at(0);
            expect(getReportActionHtml(comment)).toBe('@RuleBot please apply the agent rule "Uber &amp; Lyft are &quot;Travel&quot;" to existing expenses.');
            await mockFetch?.resume?.();
        });

        it('sets an error on the request to RuleBot when the rule fails to save', async () => {
            // Given an admin who turned on the option to apply a new agent rule to existing expenses, in a workspace whose
            // #admins room already has a message
            const fakePolicy = createRandomPolicy(0);
            const previousMessage = {
                reportActionID: '111',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: RULE_BOT_ACCOUNT_ID,
                created: '2026-06-08 00:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Rule applied', text: 'Rule applied'}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`, {[previousMessage.reportActionID]: previousMessage});
            await waitForBatchedUpdates();
            mockFetch?.fail?.();

            // When the request fails
            addPolicyAgentRule(fakePolicy.id, 'agentRuleApplyFails', 'Categorize every Uber expense as Travel', undefined, APPLY_TO_EXISTING_DATA);
            await waitForBatchedUpdates();

            // Then the comment in #admins shows an error, because the server never posted it and RuleBot won't answer
            const comment = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`)) ?? {}).find(
                (action) => action?.reportActionID !== previousMessage.reportActionID,
            );
            expect(Object.keys(comment?.errors ?? {}).length).toBeGreaterThan(0);

            // And the room's preview goes back to its last message
            const adminsRoom = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ADMINS_ROOM_ID}`);
            expect(adminsRoom?.lastMessageText).toBe('Rule applied');
            expect(adminsRoom?.lastVisibleActionCreated).toBe(previousMessage.created);
            expect(adminsRoom?.lastActorAccountID).toBe(RULE_BOT_ACCOUNT_ID);
        });

        it('does not ask RuleBot to apply the new rule when the admin leaves the option off', async () => {
            // Given an admin who left the option to apply a new agent rule to existing expenses off
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRuleNewExpensesOnly';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the rule saves
            addPolicyAgentRule(fakePolicy.id, agentRuleID, 'Categorize every Uber expense as Travel');
            await waitForBatchedUpdates();

            // Then the request leaves the existing expenses alone, so the rule only applies to new activity
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE).at(0)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            expect(body instanceof FormData && (body.has('applyToExistingData') || body.has('applyToExistingDataReportActionID'))).toBe(false);
        });

        // Regression coverage for https://github.com/Expensify/App/issues/96588.
        //
        // A rule created while offline is sent once when the queue flushes. If the user hits "Clear cache and
        // restart" while that request is still on the wire, clearOnyxAndResetApp replays it from its queue
        // snapshot — rollbackOngoingRequest can move the request back into the queue but cannot cancel the HTTP
        // call already in flight. The replay therefore sends AddPolicyAgentRule a second time with the same
        // client-generated agentRuleID. Auth is idempotent for that pair and answers with a success, which must
        // leave the already-created rule clean instead of painting an error on it. Genuine failures still surface.
        describe('replaying an ambiguous in-flight AddPolicyAgentRule', () => {
            /**
             * Creates the rule with the response held so the AddPolicyAgentRule request is captured while it is
             * still in flight — the ambiguous state clearOnyxAndResetApp snapshots via rollbackOngoingRequest()
             * followed by getAll(). The held response is then released, so the call already on the wire lands and
             * the rule really is created server-side.
             */
            async function createRuleAndCaptureInFlightRequest(policyID: string, agentRuleID: string, prompt: string) {
                mockFetch?.pause?.();
                addPolicyAgentRule(policyID, agentRuleID, prompt);
                await waitForBatchedUpdates();

                // An in-flight request lives in ongoingRequest, not in persistedRequests — that is exactly why
                // clearOnyxAndResetApp has to roll it back into the queue before snapshotting.
                const inFlightRequest = getOngoingPersistedRequest();
                expect(inFlightRequest?.command).toBe(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE);

                await mockFetch?.resume?.();
                await waitForBatchedUpdates();

                return inFlightRequest;
            }

            /** Re-saves the snapshotted request and flushes, mirroring clearOnyxAndResetApp's replay step. */
            async function replay(snapshot: ReturnType<typeof getOngoingPersistedRequest>) {
                if (!snapshot) {
                    throw new Error('Expected an in-flight AddPolicyAgentRule request to replay');
                }

                savePersistedRequest(snapshot);
                await waitForBatchedUpdates();

                flushSequentialQueue();
                await waitForBatchedUpdates();
            }

            it('leaves the rule clean and drains the queue when the replay is answered idempotently', async () => {
                const fakePolicy = createRandomPolicy(0);
                const agentRuleID = 'agentRuleReplay';
                const prompt = 'Flag anything from a blocked merchant';

                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

                const snapshot = await createRuleAndCaptureInFlightRequest(fakePolicy.id, agentRuleID, prompt);

                // Exactly one send so far, and the rule is clean because that send really created it.
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 1);
                expect((await getPolicy(fakePolicy.id))?.rules?.agentRules?.[agentRuleID]?.errors).toBeFalsy();

                // Auth answers the duplicate with a success, so the replay takes the normal successData path.
                await replay(snapshot);

                // The replay actually reached the wire, and it carried the same client-generated agentRuleID as
                // the first send. Without these assertions the test would still pass if replay() did nothing at
                // all, because the rule would already be clean from the first send.
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 2);
                TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 0, {policyID: fakePolicy.id, agentRuleID, prompt});
                TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 1, {policyID: fakePolicy.id, agentRuleID, prompt});

                const rule = (await getPolicy(fakePolicy.id))?.rules?.agentRules?.[agentRuleID];
                expect(rule?.prompt).toBe(prompt);
                expect(rule?.pendingAction).toBeFalsy();
                expect(rule?.errors).toBeFalsy();

                // The replay was drained rather than retried.
                expect(getAllPersistedRequests().filter((persistedRequest) => persistedRequest.command === WRITE_COMMANDS.ADD_POLICY_AGENT_RULE)).toHaveLength(0);
            });

            it('still surfaces an error when the replay fails for an unrelated reason', async () => {
                const fakePolicy = createRandomPolicy(0);
                const agentRuleID = 'agentRuleReplayGenericFailure';
                const prompt = 'Require a receipt over $75';

                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

                const snapshot = await createRuleAndCaptureInFlightRequest(fakePolicy.id, agentRuleID, prompt);

                mockFetch?.fail?.();
                await replay(snapshot);

                // Same guard as above: prove the replay went out before asserting on its outcome.
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 2);
                TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 1, {policyID: fakePolicy.id, agentRuleID, prompt});

                const rule = (await getPolicy(fakePolicy.id))?.rules?.agentRules?.[agentRuleID];
                expect(rule?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                expect(Object.keys(rule?.errors ?? {}).length).toBeGreaterThan(0);
            });
        });
    });

    describe('updatePolicyAgentRule', () => {
        it('optimistically updates the prompt, clears the stale title, and clears the pending action on success', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const previousPrompt = 'Old prompt';
            const newPrompt = 'New prompt';

            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt: previousPrompt,
                title: 'Old title',
                created: '2026-06-08T00:00:00.000Z',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            });

            mockFetch?.pause?.();
            updatePolicyAgentRule(fakePolicy.id, agentRuleID, newPrompt, previousPrompt, seededRule.title);
            await waitForBatchedUpdates();

            let policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.prompt).toBe(newPrompt);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.title).toBeFalsy();
            expect(policy?.rules?.agentRules?.[agentRuleID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.prompt).toBe(newPrompt);
            // The title stays cleared after success; the regenerated title arrives via a server Onyx update, not successData.
            expect(policy?.rules?.agentRules?.[agentRuleID]?.title).toBeFalsy();
            expect(policy?.rules?.agentRules?.[agentRuleID]?.pendingAction).toBeFalsy();
            expect(policy?.rules?.agentRules?.[agentRuleID]?.errors).toBeFalsy();
        });

        it('reverts the prompt and title to the previous values and sets an error on failure', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const previousPrompt = 'Original';
            const previousTitle = 'Original title';
            const newPrompt = 'Attempted';

            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt: previousPrompt,
                title: previousTitle,
                created: '2026-06-08T00:00:00.000Z',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            });

            mockFetch?.fail?.();
            updatePolicyAgentRule(fakePolicy.id, agentRuleID, newPrompt, previousPrompt, previousTitle);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            const rule = policy?.rules?.agentRules?.[agentRuleID];
            expect(rule?.prompt).toBe(previousPrompt);
            expect(rule?.title).toBe(previousTitle);
            expect(rule?.pendingAction).toBeFalsy();
            expect(Object.keys(rule?.errors ?? {}).length).toBeGreaterThan(0);
        });

        it('keeps the title and asks RuleBot to apply the rule again when the prompt is unchanged', async () => {
            // Given an agent rule whose title the server generated from its prompt
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const prompt = 'Categorize every Uber expense as Travel';
            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt,
                title: 'Uber is Travel',
                created: '2026-06-08T00:00:00.000Z',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            });

            // When the admin saves the same prompt with the option to apply it to existing expenses
            mockFetch?.pause?.();
            updatePolicyAgentRule(fakePolicy.id, agentRuleID, prompt, prompt, seededRule.title, APPLY_TO_EXISTING_DATA);
            await waitForBatchedUpdates();

            // Then the title stays, because the server keeps the title of an unchanged prompt and sends no new one
            let rule = (await getPolicy(fakePolicy.id))?.rules?.agentRules?.[agentRuleID];
            expect(rule?.title).toBe(seededRule.title);
            expect(rule?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And #admins shows the admin's request to RuleBot with the rule's title, which the server also uses for an
            // unchanged prompt
            const comment = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`)) ?? {}).at(0);
            expect(getReportActionHtml(comment)).toBe(`<mention-user accountID="${RULE_BOT_ACCOUNT_ID}"/> please apply the agent rule "Uber is Travel" to existing expenses.`);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // And the request still goes out, so that the server asks RuleBot to apply the rule again
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_POLICY_AGENT_RULE, 0, {policyID: fakePolicy.id, agentRuleID, prompt, applyToExistingData: true});
            rule = (await getPolicy(fakePolicy.id))?.rules?.agentRules?.[agentRuleID];
            expect(rule?.title).toBe(seededRule.title);
            expect(rule?.pendingAction).toBeFalsy();
        });

        it('is a no-op when required params are missing', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt: 'Original',
                created: '2026-06-08T00:00:00.000Z',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            });

            updatePolicyAgentRule(fakePolicy.id, agentRuleID, '', 'Original');
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.prompt).toBe('Original');
            expect(policy?.rules?.agentRules?.[agentRuleID]?.pendingAction).toBeFalsy();
        });
    });

    describe('deletePolicyAgentRule', () => {
        it('optimistically marks DELETE then removes the rule on success', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt: 'p',
                created: '2026-06-08T00:00:00.000Z',
            };
            const policyWithRule: Policy = {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, policyWithRule);

            mockFetch?.pause?.();
            deletePolicyAgentRule(policyWithRule, agentRuleID);
            await waitForBatchedUpdates();

            let policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]).toBeFalsy();
        });

        it('restores the rule and sets an error on failure', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const seededRule: AgentRule = {
                ruleID: agentRuleID,
                prompt: 'keep me',
                created: '2026-06-08T00:00:00.000Z',
            };
            const policyWithRule: Policy = {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: seededRule}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, policyWithRule);

            mockFetch?.fail?.();
            deletePolicyAgentRule(policyWithRule, agentRuleID);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            const rule = policy?.rules?.agentRules?.[agentRuleID];
            expect(rule?.prompt).toBe('keep me');
            expect(rule?.pendingAction).toBeFalsy();
            expect(Object.keys(rule?.errors ?? {}).length).toBeGreaterThan(0);
        });

        it('is a no-op when required params are missing', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const policyWithRule: Policy = {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: {ruleID: agentRuleID, prompt: 'p', created: '2026-06-08T00:00:00.000Z'}}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, policyWithRule);

            deletePolicyAgentRule(policyWithRule, '');
            deletePolicyAgentRule({...policyWithRule, id: ''}, agentRuleID);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]?.pendingAction).toBeFalsy();
        });
    });

    describe('clearPolicyAgentRuleErrors', () => {
        it('removes the rule entirely when its pendingAction was ADD', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const rule: AgentRule = {
                ruleID: agentRuleID,
                prompt: 'p',
                created: '2026-06-08T00:00:00.000Z',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: {[ERROR_KEY]: 'boom'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: rule}},
            });

            clearPolicyAgentRuleErrors(fakePolicy.id, agentRuleID, rule);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules?.[agentRuleID]).toBeFalsy();
        });

        it('clears only the errors when the rule has a non-ADD pending action', async () => {
            const fakePolicy = createRandomPolicy(0);
            const agentRuleID = 'agentRule1';
            const rule: AgentRule = {
                ruleID: agentRuleID,
                prompt: 'p',
                created: '2026-06-08T00:00:00.000Z',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: {[ERROR_KEY]: 'boom'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {
                ...fakePolicy,
                rules: {agentRules: {[agentRuleID]: rule}},
            });

            clearPolicyAgentRuleErrors(fakePolicy.id, agentRuleID, rule);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            const cleared = policy?.rules?.agentRules?.[agentRuleID];
            expect(cleared?.errors).toBeFalsy();
            expect(cleared?.prompt).toBe('p');
            expect(cleared?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        });

        it('does nothing when no rule is passed', async () => {
            const fakePolicy = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            clearPolicyAgentRuleErrors(fakePolicy.id, 'missing', undefined);
            await waitForBatchedUpdates();

            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.rules?.agentRules).toBeFalsy();
        });
    });

    describe('setRule', () => {
        it('writes the rule under its own key, scoped to the policy', async () => {
            const fakePolicy = createRandomPolicy(0);
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            setRule(
                fakePolicy.id,
                buildExpenseDefaultRule({merchantToMatch: 'Starbucks', matchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, category: 'Coffee'}, fakePolicy),
                CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
            );
            await waitForBatchedUpdates();

            const rules = await getRules();
            const [ruleKey, rule] = Object.entries(rules ?? {}).at(0) ?? [];
            expect(ruleKey?.startsWith(ONYXKEYS.COLLECTION.RULE)).toBe(true);
            expect(rule).toMatchObject({
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: fakePolicy.id,
                priority: CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION, CONST.RULES.TRIGGERS.UPDATE_TRANSACTION]),
                filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Starbucks'},
                actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Coffee'}]),
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const savedRule = Object.values((await getRules()) ?? {}).at(0);
            expect(savedRule?.pendingAction).toBeFalsy();
        });

        it('drops an action for a field the edit cleared, rather than merging it with the previous value', async () => {
            const fakePolicy = createRandomPolicy(0);
            const ruleID = 'merchantRule1';
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            setRule(fakePolicy.id, buildExpenseDefaultRule({merchantToMatch: 'Starbucks', category: 'Coffee', tag: 'Team A'}, fakePolicy), CONST.RULES.EXPENSE_DEFAULT.PRIORITY, ruleID);
            await waitForBatchedUpdates();

            const existingRule = (await getRules())?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`];
            setRule(fakePolicy.id, buildExpenseDefaultRule({merchantToMatch: 'Starbucks', category: 'Coffee'}, fakePolicy), CONST.RULES.EXPENSE_DEFAULT.PRIORITY, ruleID, existingRule);
            await waitForBatchedUpdates();

            const updatedRule = (await getRules())?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`];
            const updatedActions: ExpenseDefaultAction[] = Object.values(updatedRule?.actions ?? {}).filter((action): action is ExpenseDefaultAction => 'field' in action);
            const fields = updatedActions.map((action) => action.field);
            expect(fields).toEqual([CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY]);
            expect(updatedRule?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // Drain the paused requests, otherwise they sit in the sequential queue and every later write in this file stalls behind them.
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('keeps a migrated rule at its own priority when it is edited', async () => {
            // Given a category tax default migrated from the old policy rules, which carries the higher priority
            // the migration gives it rather than the one the editor saves at
            const fakePolicy = createRandomPolicy(0);
            const ruleID = 'migratedRule1';
            const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${ruleID}` as const;
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(ruleKey, {
                ...buildExpenseDefaultRule({categoriesToMatch: ['Travel'], tax: 'id_TAX_RATE_1'}, fakePolicy),
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: fakePolicy.id,
                priority: 40000,
            });

            // When the admin edits it
            const existingRule = (await getRules())?.[ruleKey];
            setRule(
                fakePolicy.id,
                buildExpenseDefaultRule({categoriesToMatch: ['Travel'], tax: 'id_TAX_RATE_1', comment: 'Mileage'}, fakePolicy),
                CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
                ruleID,
                existingRule,
            );
            await waitForBatchedUpdates();

            // Then it keeps the priority it had, because priority decides which of two matching rules the engine
            // applies last, and an edit that never touched the tax would otherwise change which rate wins
            expect((await getRules())?.[ruleKey]?.priority).toBe(40000);

            // Drain the paused requests, otherwise they sit in the sequential queue and every later write in this file stalls behind them.
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('does nothing when the editor produced no rule body', async () => {
            const fakePolicy = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            setRule(fakePolicy.id, buildExpenseDefaultRule({merchantToMatch: '', category: 'Coffee'}, fakePolicy), CONST.RULES.EXPENSE_DEFAULT.PRIORITY);
            await waitForBatchedUpdates();

            expect(Object.keys((await getRules()) ?? {})).toHaveLength(0);
        });

        it('sends SetRule with the rule body stringified, since FormData cannot carry an object', async () => {
            // Given a policy the admin is adding a merchant rule to
            const fakePolicy = createRandomPolicy(0);
            const ruleID = 'merchantRule1';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the rule is saved
            setRule(
                fakePolicy.id,
                buildExpenseDefaultRule({merchantToMatch: 'Starbucks', matchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, category: 'Coffee'}, fakePolicy),
                CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
                ruleID,
            );
            await waitForBatchedUpdates();

            // Then SetRule carries the scope, the priority the caller passed and the serialized body
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_RULE, 0, {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: fakePolicy.id,
                ruleID,
                priority: CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
                value: JSON.stringify({
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION, CONST.RULES.TRIGGERS.UPDATE_TRANSACTION]),
                    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Starbucks'},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Coffee'}]),
                }),
                shouldUpdateMatchingTransactions: false,
            });
        });
    });

    describe('deleteRule', () => {
        it('marks the rule as pending delete', async () => {
            const fakePolicy = createRandomPolicy(0);
            const ruleID = 'merchantRule1';
            const rule = buildExpenseDefaultRuleForPolicy(fakePolicy.id);
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`, rule);

            deleteRule(ruleID, rule);
            await waitForBatchedUpdates();

            expect((await getRules())?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('sends DeleteRule with just the ruleID', async () => {
            // Given a saved merchant rule
            const fakePolicy = createRandomPolicy(0);
            const ruleID = 'merchantRule1';
            const rule = buildExpenseDefaultRuleForPolicy(fakePolicy.id);
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`, rule);

            // When it is deleted
            deleteRule(ruleID, rule);
            await waitForBatchedUpdates();

            // Then DeleteRule identifies it by ID alone, since rules are no longer addressed through their policy
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_RULE, 0, {ruleID});
        });
    });

    describe('clearMerchantRuleErrors', () => {
        it('removes the rule entirely when its pendingAction was ADD', async () => {
            const ruleID = 'merchantRule1';
            const rule: Rule = {
                ...buildExpenseDefaultRuleForPolicy('policy1'),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: {[ERROR_KEY]: 'boom'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`, rule);

            clearMerchantRuleErrors(ruleID, rule);
            await waitForBatchedUpdates();

            expect((await getRules())?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`]).toBeFalsy();
        });

        it('clears only the errors when the rule has a non-ADD pending action', async () => {
            const ruleID = 'merchantRule1';
            const rule: Rule = {
                ...buildExpenseDefaultRuleForPolicy('policy1'),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: {[ERROR_KEY]: 'boom'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`, rule);

            clearMerchantRuleErrors(ruleID, rule);
            await waitForBatchedUpdates();

            const cleared = (await getRules())?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`];
            expect(cleared?.errors).toBeFalsy();
            expect(cleared?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        });

        it('does nothing when no rule is passed', async () => {
            clearMerchantRuleErrors('missing', undefined);
            await waitForBatchedUpdates();

            expect(Object.keys((await getRules()) ?? {})).toHaveLength(0);
        });
    });
    describe('getTransactionsMatchingRule', () => {
        const PREVIEW_POLICY_ID = 'policy1';
        const CATEGORY_FILTERS = JSON.stringify({left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Advertising'});

        /** The preview is a read, so there is no persisted request to inspect and the call itself is the assertion. */
        let readSpy: jest.SpyInstance;

        beforeEach(() => {
            readSpy = jest.spyOn(API, 'read').mockImplementation(() => {});
        });

        afterEach(() => {
            readSpy.mockRestore();
        });

        it('asks the rules engine with the whole filter tree, not just a merchant', async () => {
            // Given a preview of a rule that matches on a category
            // When the preview is requested
            getTransactionsMatchingRule(PREVIEW_POLICY_ID, CATEGORY_FILTERS);
            await waitForBatchedUpdates();

            // Then it goes to the command that reads a rule's own filters, scoped to the policy
            expect(readSpy).toHaveBeenCalledWith(
                READ_COMMANDS.GET_TRANSACTIONS_MATCHING_RULE,
                {scope: CONST.RULES.SCOPE.POLICY, scopeID: PREVIEW_POLICY_ID, filters: CATEGORY_FILTERS},
                expect.anything(),
            );
        });

        it('drops the previous preview before asking again', async () => {
            // Given a previous preview that matched an expense
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION}1`, {transactionID: '1'});
            await waitForBatchedUpdates();

            // When a different rule is previewed
            getTransactionsMatchingRule(PREVIEW_POLICY_ID, CATEGORY_FILTERS);
            await waitForBatchedUpdates();

            // Then the old match is gone, so an expense the new rule does not match is not still listed
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION}1`)).toBeUndefined();
        });
    });

    describe('getPolicyRules', () => {
        const policyID = 'policy1';
        const otherPolicyID = 'policy2';
        const rule = buildExpenseDefaultRuleForPolicy(policyID);
        const ruleKey = `${ONYXKEYS.COLLECTION.RULE}1` as const;
        const otherRuleKey = `${ONYXKEYS.COLLECTION.RULE}2` as const;
        const pendingRuleKey = `${ONYXKEYS.COLLECTION.RULE}3` as const;
        const newRuleKey = `${ONYXKEYS.COLLECTION.RULE}4` as const;
        const statusKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${policyID}` as const;
        const flagSnapshotKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT}1` as const;
        const command = SIDE_EFFECT_REQUEST_COMMANDS.GET_RULES;
        const fetchTimeoutMs = 30 * 1000;

        function pauseStorageClear() {
            const storageClear = Promise.withResolvers<void>();
            const removeItems = jest.mocked(Storage.removeItems).getMockImplementation();
            jest.mocked(Storage.removeItems).mockImplementationOnce(async (keys) => {
                await storageClear.promise;
                await removeItems?.(keys);
            });
            return storageClear.resolve;
        }

        it('replaces only the fetched workspace rules and preserves pending edits', async () => {
            // Given cached rules for two workspaces and an unsynced rule in the first one
            const otherRule = buildExpenseDefaultRuleForPolicy(otherPolicyID);
            const pendingRule = {...rule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
            await Onyx.multiSet({[ruleKey]: rule, [otherRuleKey]: otherRule, [pendingRuleKey]: pendingRule});
            const respond = jest.fn(() => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[newRuleKey]: rule}}));
            mockFetch.mockAPICommand(command, respond);

            // When both the workspace and its Rules page ask for the first workspace's rules
            await Promise.all([getPolicyRules(policyID), getPolicyRules(policyID)]);
            await waitForBatchedUpdates();

            // Then one scoped request replaces the old rule and leaves the other workspace and pending edit alone
            expect(respond).toHaveBeenCalledTimes(1);
            expect(respond).toHaveBeenCalledWith(expect.objectContaining({scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID}));
            expect(await getRules()).toEqual({[otherRuleKey]: otherRule, [pendingRuleKey]: pendingRule, [newRuleKey]: rule});
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${otherPolicyID}`)).toBeUndefined();
        });

        it('retries when a rule changes during the fetch', async () => {
            // Given a cached rule and a request waiting on an older, empty snapshot
            await Onyx.set(ruleKey, rule);
            const updatedRule = {...rule, priority: 42};
            const freshRules: Record<string, Rule> = {[ruleKey]: updatedRule};
            const respond = jest.fn(() => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: freshRules})).mockReturnValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {}});
            mockFetch.mockAPICommand(command, respond);
            mockFetch.pause();
            const request = getPolicyRules(policyID);
            await waitForBatchedUpdates();

            // When a newer update lands before the older snapshot
            await Onyx.set(ruleKey, updatedRule);
            await mockFetch.resume();
            await request;

            // Then the fetch retries and loads the latest version
            expect(respond).toHaveBeenCalledTimes(2);
            expect(await getOnyxValue(ruleKey)).toEqual(updatedRule);
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        });

        it('does not restore a rule added and deleted during the fetch', async () => {
            // Given a delayed snapshot that captured a rule absent from the cache when the request started
            const respond = jest.fn(() => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {}})).mockReturnValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}});
            mockFetch.mockAPICommand(command, respond);
            mockFetch.pause();
            const request = getPolicyRules(policyID);
            await waitForBatchedUpdates();

            // When the rule is added and then removed before that snapshot arrives
            await Onyx.set(ruleKey, rule);
            await Onyx.set(ruleKey, null);
            await mockFetch.resume();
            await request;

            // Then only the fresh, empty snapshot is accepted
            expect(respond).toHaveBeenCalledTimes(2);
            expect(await getOnyxValue(ruleKey)).toBeUndefined();
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
            const storedKeys = (await Storage.getAllKeys()).filter((storedKey) => storedKey.startsWith(ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT));
            expect(await Storage.multiGet(storedKeys)).toEqual([[expect.any(String), policyID]]);
        });

        it('invalidates the cached flag snapshot if saving the replacement fails', async () => {
            // Given a previously cached flag snapshot that the next fetch replaces.
            const otherFlagSnapshotKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT}2` as const;
            await Onyx.set(flagSnapshotKey, policyID);
            await Onyx.set(otherFlagSnapshotKey, otherPolicyID);
            await Onyx.set(ruleKey, buildCategoryFlagRule(policyID, 'Meals'));
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[newRuleKey]: buildCategoryFlagRule(policyID, 'Travel')}}));

            // When storage removes the stale entries but drops the replacement write.
            jest.mocked(Storage.multiSet).mockResolvedValueOnce(undefined);
            await getPolicyRules(policyID);

            // Then an offline reload cannot mistake the missing replacement for an empty snapshot.
            const storedKeys = await Storage.getAllKeys();
            expect(storedKeys).not.toContain(ruleKey);
            expect(storedKeys).not.toContain(newRuleKey);
            expect(storedKeys.filter((storedKey) => storedKey.startsWith(ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT))).toEqual([otherFlagSnapshotKey]);
        });

        it('preserves the cache when rules change during both attempts', async () => {
            // Given two snapshots that each omit a rule that just changed
            const updatedRule = {...rule, priority: 42};
            const latestRule = {...rule, priority: 43};
            const staleResponse = {jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[newRuleKey]: rule}};
            const respond = jest
                .fn(() => {
                    Onyx.set(ruleKey, latestRule);
                    return staleResponse;
                })
                .mockImplementationOnce(() => {
                    Onyx.set(ruleKey, updatedRule);
                    return staleResponse;
                });
            mockFetch.mockAPICommand(command, respond);

            // When neither response can be safely applied
            await getPolicyRules(policyID);

            // Then the fetch stops after one retry and leaves the latest rule in place
            expect(respond).toHaveBeenCalledTimes(2);
            expect(await getOnyxValue(ruleKey)).toEqual(latestRule);
            expect(await getOnyxValue(newRuleKey)).toBeUndefined();
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
            expect(await getOnyxValue(ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT)).toEqual({});
        });

        it('discards a snapshot arriving during cache clear and allows a fresh request', async () => {
            // Given a workspace refresh waiting on a snapshot and a cache clear still in storage
            await Onyx.set(ruleKey, rule);
            const respond = jest.fn(() => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}}));
            mockFetch.mockAPICommand(command, respond);
            mockFetch.pause();
            const request = getPolicyRules(policyID);
            await waitForBatchedUpdates();
            const resumeStorageClear = pauseStorageClear();
            const clear = Onyx.clear();

            try {
                // When the old response arrives after the cache drops the status but before notifying subscribers
                await waitForBatchedUpdates();
                expect(await Onyx.get(statusKey)).toBeUndefined();
                await mockFetch.resume();
                expect(respond).toHaveBeenCalledTimes(1);

                // Then the old response does not refill the cache, even briefly
                expect(await Onyx.get(ruleKey)).toBeUndefined();
            } finally {
                resumeStorageClear();
                await Promise.all([clear, request]);
            }

            // A new request after clearing can load the rules again.
            await getPolicyRules(policyID);
            expect(respond).toHaveBeenCalledTimes(2);
            expect(await getOnyxValue(ruleKey)).toEqual(rule);
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        });

        it('does not restore the fetch status if the deadline expires during cache clear', async () => {
            // Given a pending fetch and a cache clear that has dropped its status but is still in storage
            jest.useFakeTimers();
            mockFetch.pause();
            const request = getPolicyRules(policyID);
            await jest.advanceTimersByTimeAsync(0);
            const resumeStorageClear = pauseStorageClear();
            const clear = Onyx.clear();
            try {
                await jest.advanceTimersByTimeAsync(0);
                expect(await Onyx.get(statusKey)).toBeUndefined();

                // When the fetch deadline expires before the cache clear finishes
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);

                // Then the expired fetch leaves the status empty so mounted screens can fetch again
                expect(await Onyx.get(statusKey)).toBeUndefined();
            } finally {
                jest.useRealTimers();
                resumeStorageClear();
                await clear;
                await mockFetch.resume();
                await request;
            }

            expect(await getOnyxValue(statusKey)).toBeUndefined();
        });

        it('stops waiting at the deadline and applies a late response if no retry started', async () => {
            // Given a response that will return after readers have stopped waiting
            jest.useFakeTimers();
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}}));
            mockFetch.pause();
            const request = getPolicyRules(policyID);
            try {
                await jest.advanceTimersByTimeAsync(0);
                TestHelper.expectAPICommandToHaveBeenCalled(command, 1);

                // When the fetch deadline passes before the response lands
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
            } finally {
                jest.useRealTimers();
                await mockFetch.resume();
                await request;
            }

            // Then the late response still fills the cache and marks the workspace loaded
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
            expect(await getOnyxValue(ruleKey)).toEqual(rule);
        });

        it('ignores a late response after a newer request starts', async () => {
            // Given a response that will arrive after the deadline
            jest.useFakeTimers();
            const lateResponse = Promise.withResolvers<{jsonCode: number; rules: Record<string, Rule>}>();
            const requestSpy = jest
                // eslint-disable-next-line rulesdir/no-multiple-api-calls -- This test controls the response order for both attempts.
                .spyOn(API, 'makeRequestWithSideEffects')
                .mockReturnValueOnce(lateResponse.promise)
                .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[newRuleKey]: rule}});
            const firstRequest = getPolicyRules(policyID);
            try {
                await jest.advanceTimersByTimeAsync(0);
                expect(requestSpy).toHaveBeenCalledTimes(1);
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);

                // When a retry loads a more recent snapshot before the original response arrives
                await getPolicyRules(policyID);
                expect(requestSpy).toHaveBeenCalledTimes(2);
            } finally {
                lateResponse.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}});
                await firstRequest;
                requestSpy.mockRestore();
                jest.useRealTimers();
            }

            // Then only the newer rules remain cached
            expect(await getOnyxValue(ruleKey)).toBeUndefined();
            expect(await getOnyxValue(newRuleKey)).toEqual(rule);
        });

        it('keeps rules loaded during a failed background refresh', async () => {
            // Given a workspace whose rules already loaded successfully
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}}));
            await getPolicyRules(policyID);

            // When a refresh starts and then fails
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.NO_RESPONSE}));
            mockFetch.pause();
            const refresh = getPolicyRules(policyID);
            try {
                await waitForBatchedUpdates();
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
            } finally {
                await mockFetch.resume();
                await refresh;
            }

            // Then the original snapshot remains available
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
            expect(await getOnyxValue(ruleKey)).toEqual(rule);
        });

        it('reports a snapshot as loaded when persistence finishes after the fetch deadline', async () => {
            // Given the server responds in time but persisting the snapshot takes longer
            jest.useFakeTimers();
            const storageWrite = Promise.withResolvers<void>();
            jest.mocked(Storage.multiSet).mockReturnValueOnce(storageWrite.promise);
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}}));
            const request = getPolicyRules(policyID);
            try {
                await jest.advanceTimersByTimeAsync(0);
                expect(await Onyx.get(ruleKey)).toEqual(rule);

                // When the deadline passes before the write finishes
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);
            } finally {
                jest.useRealTimers();
                storageWrite.resolve();
                await request;
            }

            // Then a snapshot already in the cache is reported as loaded after it is saved
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        });

        it('times out while waiting to send the request behind a write', async () => {
            // Given a slow write already in the queue when the workspace refresh starts
            jest.useFakeTimers();
            mockFetch.mockAPICommand(command, () => ({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}}));
            mockFetch.pause();
            addPolicyAgentRule(otherPolicyID, 'agentRule1', 'Require a receipt');
            const request = getPolicyRules(policyID);
            try {
                await jest.advanceTimersByTimeAsync(0);
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 1);
                TestHelper.expectAPICommandToHaveBeenCalled(command, 0);
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADING);

                // When the write is still pending at the refresh deadline
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);

                // Then the screen stops waiting without needing the write to finish
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
            } finally {
                jest.useRealTimers();
                await mockFetch.resume();
                await request;
            }

            // The original attempt sends its request when the queue drains.
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
            expect(await getOnyxValue(ruleKey)).toEqual(rule);
        });

        it('times out while waiting to apply the snapshot behind a write', async () => {
            // Given a write that starts while the workspace rules response is still in flight
            jest.useFakeTimers();
            const respond = jest.fn(() => {
                mockFetch.pause();
                addPolicyAgentRule(otherPolicyID, 'agentRule1', 'Require a receipt');
                return {jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: rule}};
            });
            mockFetch.mockAPICommand(command, respond);
            const request = getPolicyRules(policyID);
            try {
                await jest.advanceTimersByTimeAsync(0);
                expect(respond).toHaveBeenCalledTimes(1);
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, 1);
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADING);

                // When the response has arrived but the write is still pending at the refresh deadline
                await jest.advanceTimersByTimeAsync(fetchTimeoutMs);

                // Then the screen stops waiting without needing the write to finish
                expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
            } finally {
                jest.useRealTimers();
                await mockFetch.resume();
                await request;
            }

            expect(await getOnyxValue(ruleKey)).toEqual(rule);
            expect(await getOnyxValue(statusKey)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        });
    });
});
