import {clearMemberApproverError, saveMemberApprovalWorkflow, selectMemberApprovalWorkflowDestination} from '@libs/actions/Workflow';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {buildApprovalWorkflowRules, convertApprovalWorkflowRulesToWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowOnyx} from '@src/types/onyx/ApprovalWorkflow';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {localeCompare, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API', () => ({write: jest.fn()}));

const policyID = 'member-workflow-test';
const member = {email: 'member@example.com', displayName: 'Member'};
const peer = {email: 'peer@example.com', displayName: 'Peer'};
const destinationMember = {email: 'destination@example.com', displayName: 'Destination member'};
const sourceApprover = {email: 'source@example.com', displayName: 'Source'};
const destinationApprover = {email: 'approver@example.com', displayName: 'Approver'};
const finalApprover = {email: 'final@example.com', displayName: 'Final', overLimitAmount: 10000};
const source: ApprovalWorkflow = {members: [member, peer], approvers: [sourceApprover, finalApprover], isDefault: false};
const destination: ApprovalWorkflow = {members: [destinationMember], approvers: [destinationApprover, finalApprover], isDefault: false};

function buildPreview(): ApprovalWorkflowOnyx {
    return {
        ...INITIAL_APPROVAL_WORKFLOW,
        action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
        members: [member],
        approvers: source.approvers,
        originalApprovers: source.approvers,
        memberWorkflow: {policyID, member, isConfirmed: false},
    };
}

function buildPolicy(): Policy {
    return createMock<Policy>({
        id: policyID,
        approver: sourceApprover.email,
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        employeeList: {
            [member.email]: {email: member.email, submitsTo: sourceApprover.email},
            [peer.email]: {email: peer.email, submitsTo: sourceApprover.email},
            [destinationMember.email]: {email: destinationMember.email, submitsTo: destinationApprover.email},
            [sourceApprover.email]: {email: sourceApprover.email, forwardsTo: finalApprover.email},
            [destinationApprover.email]: {email: destinationApprover.email, forwardsTo: finalApprover.email},
            [finalApprover.email]: {email: finalApprover.email},
        },
    });
}

async function getDraft() {
    const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
    if (!draft) {
        throw new Error('Expected a workflow draft');
    }
    return draft;
}

describe('Members approval workflow', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.mocked(write).mockClear();
        await Onyx.clear();
    });

    it.each([false, true])('dismisses failed member rules and restores saved routing (existing destination=%s)', async (joinExisting) => {
        // Given a member changing workflows and other members with independent failed or pending rules
        const policy = buildPolicy();
        const rules: OnyxCollection<Rule> = {};
        for (const [index, workflow] of [source, destination].entries()) {
            for (const [ruleIndex, rule] of buildApprovalWorkflowRules(workflow).entries()) {
                const key = `${ONYXKEYS.COLLECTION.RULE}${index}-${ruleIndex}` as const;
                const scopedRule = {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID};
                rules[key] = scopedRule;
                await Onyx.set(key, scopedRule);
            }
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, joinExisting ? destination : undefined);
        await waitForBatchedUpdates();
        saveMemberApprovalWorkflow({approvalWorkflow: await getDraft(), policy, rules, shouldUseApprovalWorkflowRules: true});
        const data = jest.mocked(write).mock.lastCall?.[2];
        await Onyx.update(data?.optimisticData ?? []);
        await Onyx.update(data?.failureData ?? []);

        const unrelatedKey = `${ONYXKEYS.COLLECTION.RULE}unrelated` as const;
        const otherPolicyKey = `${ONYXKEYS.COLLECTION.RULE}other-policy` as const;
        const pendingKey = `${ONYXKEYS.COLLECTION.RULE}pending` as const;
        const unrelatedRule = {
            ...buildApprovalWorkflowRules({members: [peer], approvers: [destinationApprover], isDefault: false})[0],
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: policyID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            errors: {save: 'Unrelated failure'},
        };
        const otherPolicyRule = {
            ...buildApprovalWorkflowRules(source)[0],
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: 'other-policy',
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            errors: {save: 'Other policy failure'},
        };
        const pendingRule = {...buildApprovalWorkflowRules(source)[0], scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        await Onyx.set(unrelatedKey, unrelatedRule);
        await Onyx.set(otherPolicyKey, otherPolicyRule);
        await Onyx.set(pendingKey, pendingRule);
        const failedRules = (await getOnyxValue(ONYXKEYS.COLLECTION.RULE)) ?? {};
        const failedAddKeys = Object.keys(failedRules).filter((key) => {
            const rule = failedRules[key];
            return rule?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !!rule.errors && key !== unrelatedKey && key !== otherPolicyKey;
        });
        if (!joinExisting) {
            expect(failedAddKeys.length).toBeGreaterThan(0);
        }
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.employeeList?.[member.email]?.errorFields?.submitsTo).toBeTruthy();

        // When the member's save error is dismissed, even with rules from other policies in the supplied collection
        clearMemberApproverError(policyID, member.email, failedRules);
        await waitForBatchedUpdates();

        // Then failed additions are removed, saved routing returns, and unrelated/pending rules survive
        const restoredRules = (await getOnyxValue(ONYXKEYS.COLLECTION.RULE)) ?? {};
        for (const key of failedAddKeys) {
            expect(restoredRules[key]).toBeFalsy();
        }
        expect(restoredRules[unrelatedKey]).toEqual(unrelatedRule);
        expect(restoredRules[otherPolicyKey]).toEqual(otherPolicyRule);
        expect(restoredRules[pendingKey]).toEqual(pendingRule);
        for (const [key, rule] of Object.entries(rules)) {
            expect(restoredRules[key]).toEqual(expect.objectContaining(rule));
        }
        const restoredPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        expect(restoredPolicy?.employeeList?.[member.email]?.errorFields?.submitsTo).toBeFalsy();
        const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
            policy: restoredPolicy,
            personalDetails: {},
            rules: getApprovalWorkflowRulesForPolicy(restoredRules, policyID),
            localeCompare,
            currentUserLogin: '',
        });
        expect(approvalWorkflows.find((workflow) => workflow.members.some((entry) => entry.email === member.email))?.approvers.at(0)?.email).toBe(sourceApprover.email);
    });

    it('does not overwrite shared legacy routes when editing the opening chain', () => {
        // Given opening chain edits whose first approver is also used by a peer
        const draft = {...buildPreview(), approvers: [sourceApprover, {...finalApprover, overLimitAmount: 50000}]};
        // When saving is attempted outside the UI guard
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy: buildPolicy(), rules: {}, shouldUseApprovalWorkflowRules: false});
        // Then the existing shared-route safety check still prevents changing the peer's routing
        expect(write).not.toHaveBeenCalled();
    });

    it.each(['terminal', 'intermediate'] as const)('protects a shared %s approver during an opening-chain edit', async (sharedNode) => {
        // Given another member reaches a node whose onward routing the opening edit would change
        const policy = buildPolicy();
        const draft = buildPreview();
        if (!policy.employeeList) {
            throw new Error('Expected employee routing');
        }
        if (sharedNode === 'terminal') {
            policy.employeeList[sourceApprover.email] = {email: sourceApprover.email};
            draft.originalApprovers = [sourceApprover];
            draft.approvers = [sourceApprover, {...finalApprover, overLimitAmount: undefined}];
        } else {
            policy.approver = destinationApprover.email;
            policy.employeeList[sourceApprover.email] = {email: sourceApprover.email, forwardsTo: destinationApprover.email};
            policy.employeeList[peer.email] = {email: peer.email, submitsTo: destinationApprover.email};
            draft.originalApprovers = [sourceApprover, destinationApprover, {...finalApprover, overLimitAmount: undefined}];
            draft.approvers = [sourceApprover, destinationApprover];
        }
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);

        // When saving is invoked directly before destination confirmation
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy, rules: {}, shouldUseApprovalWorkflowRules: false});
        await waitForBatchedUpdates();

        // Then neither the shared routing nor the unsaved draft is discarded
        expect(write).not.toHaveBeenCalled();
        expect(await getDraft()).toEqual(draft);
    });

    it.each([false, true])('saves same-first-approver edits without Confirm (rules=%s)', async (shouldUseApprovalWorkflowRules) => {
        // Given a member-scoped opening draft with a changed limit and no destination confirmation
        const policy = buildPolicy();
        if (!shouldUseApprovalWorkflowRules && policy.employeeList) {
            policy.approver = destinationApprover.email;
            policy.employeeList[peer.email] = {email: peer.email, submitsTo: destinationApprover.email};
        }
        const rules: OnyxCollection<Rule> = {};
        for (const [ruleIndex, rule] of buildApprovalWorkflowRules(source).entries()) {
            const key = `${ONYXKEYS.COLLECTION.RULE}source-${ruleIndex}` as const;
            const scopedRule = {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID};
            rules[key] = scopedRule;
            await Onyx.set(key, scopedRule);
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        const draft = buildPreview();
        draft.approvers = [sourceApprover, {...finalApprover, overLimitAmount: 50000}];

        // When the edit is saved without changing the first approver
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy, rules, shouldUseApprovalWorkflowRules});
        const call = jest.mocked(write).mock.lastCall;

        // Then the routing write is sent, while rules-based edits leave source peers on their old chain
        expect(call?.[0]).toBe(shouldUseApprovalWorkflowRules ? WRITE_COMMANDS.SET_APPROVAL_WORKFLOW : WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL);
        await Onyx.update(call?.[2]?.optimisticData ?? []);
        if (shouldUseApprovalWorkflowRules) {
            const updatedRules = (await getOnyxValue(ONYXKEYS.COLLECTION.RULE)) ?? {};
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                rules: getApprovalWorkflowRulesForPolicy(updatedRules, policyID),
                localeCompare,
                currentUserLogin: '',
            });
            expect(approvalWorkflows.find((workflow) => workflow.members.some((entry) => entry.email === peer.email))?.approvers.at(1)?.overLimitAmount).toBe(finalApprover.overLimitAmount);
            expect(approvalWorkflows.find((workflow) => workflow.members.some((entry) => entry.email === member.email))?.approvers.at(1)?.overLimitAmount).toBe(50000);
        }

        // When the request fails, routing is restored and the member still receives visible error feedback
        await Onyx.update(call?.[2]?.failureData ?? []);
        const restored = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        expect(restored?.employeeList?.[member.email]?.submitsTo).toBe(sourceApprover.email);
        expect(Object.values(restored?.employeeList?.[member.email]?.errorFields?.submitsTo ?? {})).toEqual([translateLocal('workflowsApproverPage.genericErrorMessage')]);
        if (!shouldUseApprovalWorkflowRules) {
            // When legacy feedback is dismissed without any rules, only its error is cleared
            clearMemberApproverError(policyID, member.email);
            await waitForBatchedUpdates();
            // Then the restored employee routing stays intact
            const dismissed = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(dismissed?.employeeList?.[member.email]?.submitsTo).toBe(sourceApprover.email);
            expect(dismissed?.employeeList?.[member.email]?.errorFields?.submitsTo).toBeFalsy();
        }
    });

    it.each(['unchanged', 'reverted', 'first-approver', 'metadata'] as const)('rejects opening drafts without eligible chain edits (%s)', (change) => {
        // Given an opening draft with either no persisted change or an unconfirmed first-approver change
        const draft = buildPreview();
        if (change === 'reverted') {
            draft.approvers = [sourceApprover];
            draft.approvers = source.approvers;
        } else if (change === 'first-approver') {
            draft.approvers = [destinationApprover, finalApprover];
        } else if (change === 'metadata') {
            draft.approvers = [{...sourceApprover, displayName: 'Updated name'}, finalApprover];
        }

        // When the action is called directly, bypassing the Save button
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy: buildPolicy(), rules: {}, shouldUseApprovalWorkflowRules: true});

        // Then an unchanged draft or unconfirmed destination can never write routing
        expect(write).not.toHaveBeenCalled();
    });

    it('discards previous secondary approvers and limits on create, without persisting on Confirm', async () => {
        // Given an opening chain with secondary approvers and limits
        const draft = buildPreview();
        // When a new first approver is confirmed
        selectMemberApprovalWorkflowDestination(draft, destinationApprover);
        await waitForBatchedUpdates();
        // Then the new draft starts from scratch for this member only
        expect((await getDraft()).approvers).toEqual([destinationApprover]);
        expect((await getDraft()).members).toEqual([member]);
        expect((await getDraft()).memberWorkflow?.isConfirmed).toBe(true);
        expect(write).not.toHaveBeenCalled();
    });

    it.each([
        {shared: true, rules: false},
        {shared: false, rules: false},
        {shared: true, rules: true},
    ])('protects peers when saving a fresh intermediate destination (shared=$shared, rules=$rules)', async ({shared, rules}) => {
        // Given a safe fresh chain was confirmed before another member could start depending on its onward routing
        const intermediate = {email: 'intermediate@example.com', displayName: 'Intermediate'};
        const policy = buildPolicy();
        policy.approver = finalApprover.email;
        policy.employeeList = {
            ...policy.employeeList,
            [sourceApprover.email]: {email: sourceApprover.email, forwardsTo: intermediate.email},
            [intermediate.email]: {email: intermediate.email, forwardsTo: finalApprover.email},
            [peer.email]: {email: peer.email, submitsTo: finalApprover.email},
        };
        selectMemberApprovalWorkflowDestination(buildPreview(), intermediate);
        await waitForBatchedUpdates();
        const draft = await getDraft();
        expect(draft.approvers).toEqual([intermediate]);
        if (shared) {
            policy.employeeList[peer.email] = {email: peer.email, submitsTo: sourceApprover.email};
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        // When Save rechecks the current policy rather than trusting the earlier Confirm
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy, rules: {}, shouldUseApprovalWorkflowRules: rules});
        await waitForBatchedUpdates();
        // Then only an unsafe legacy save is rejected without a request or discarding the draft
        if (shared && !rules) {
            expect(write).not.toHaveBeenCalled();
            expect(await getDraft()).toEqual(draft);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`)).toEqual(policy);
        } else {
            expect(write).toHaveBeenCalledWith(rules ? WRITE_COMMANDS.SET_APPROVAL_WORKFLOW : WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL, expect.anything(), expect.anything());
            await Onyx.update(jest.mocked(write).mock.lastCall?.[2]?.optimisticData ?? []);
            if (!rules) {
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.employeeList?.[intermediate.email]?.forwardsTo).toBe('');
            }
        }
    });

    it('loads all target members and conditions without duplicating a member already there', async () => {
        // Given a destination that already includes this member
        const target = {...destination, members: [destinationMember, member]};
        // When that destination is confirmed
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, target);
        await waitForBatchedUpdates();
        // Then the draft reflects the full shared save scope, without a write
        expect((await getDraft()).members).toEqual(target.members);
        expect((await getDraft()).approvers).toEqual(target.approvers);
        expect(write).not.toHaveBeenCalled();
    });

    it.each([false, true])('does not write an unchanged destination already containing the member (default=%s)', async (isDefault) => {
        // Given Confirm resolved the same persisted chain and membership
        const target = {...destination, isDefault, members: [member, destinationMember]};
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, target);
        await waitForBatchedUpdates();
        const draft = await getDraft();
        // When Save is invoked directly, bypassing the disabled UI
        saveMemberApprovalWorkflow({approvalWorkflow: draft, policy: buildPolicy(), rules: {}, shouldUseApprovalWorkflowRules: false});
        await waitForBatchedUpdates();
        // Then no API call is sent and the unchanged draft is retained
        expect(write).not.toHaveBeenCalled();
        expect(await getDraft()).toEqual(draft);
    });

    it('saves a membership-only join even when the destination chain is unchanged', async () => {
        // Given the moved member is not yet in the destination
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, destination);
        await waitForBatchedUpdates();
        // When the unchanged chain is saved with its new member
        saveMemberApprovalWorkflow({approvalWorkflow: await getDraft(), policy: buildPolicy(), rules: {}, shouldUseApprovalWorkflowRules: false});
        // Then this is a real membership change rather than a no-op
        expect(write).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL, expect.anything(), expect.anything());
    });

    it('saves a new name when nothing else about the destination changed', async () => {
        // Given a member who is already in the workflow saved as rules that they are moved to
        const memberDestination = {...destination, members: [...destination.members, member]};
        const rules: OnyxCollection<Rule> = {};
        for (const [index, rule] of buildApprovalWorkflowRules(memberDestination).entries()) {
            rules[`${ONYXKEYS.COLLECTION.RULE}${index}`] = {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID};
        }
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, memberDestination);
        await waitForBatchedUpdates();

        // When the admin only gives it a name
        const approvalWorkflow = {...(await getDraft()), name: 'Travel'};
        saveMemberApprovalWorkflow({approvalWorkflow, policy: buildPolicy(), rules, shouldUseApprovalWorkflowRules: true});

        // Then the name is saved
        const parameters = jest.mocked(write).mock.lastCall?.[1];
        expect(jest.mocked(write).mock.lastCall?.[0]).toBe(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW);
        expect(JSON.stringify(parameters)).toContain('Travel');
    });

    it('rolls back routing that was absent before a failed save', async () => {
        // Given a member without routing and an approver without an onward step
        const policy = buildPolicy();
        policy.employeeList = {...policy.employeeList, [member.email]: {email: member.email}, [destinationApprover.email]: {email: destinationApprover.email}};
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, {...destination, approvers: [destinationApprover]});
        await waitForBatchedUpdates();
        // When a newly added forwarding step is saved and the request fails
        saveMemberApprovalWorkflow({
            approvalWorkflow: {...(await getDraft()), approvers: [destinationApprover, {...finalApprover, overLimitAmount: undefined}]},
            policy,
            rules: {},
            shouldUseApprovalWorkflowRules: false,
        });
        const data = jest.mocked(write).mock.lastCall?.[2];
        await Onyx.update(data?.optimisticData ?? []);
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.employeeList?.[destinationApprover.email]?.forwardsTo).toBe(finalApprover.email);
        await Onyx.update(data?.failureData ?? []);
        // Then omission in the old employee record must clear the optimistic values too
        const restored = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        expect(restored?.employeeList?.[destinationApprover.email]?.forwardsTo).toBeUndefined();
        expect(restored?.employeeList?.[member.email]?.submitsTo).toBeUndefined();
    });

    it.each([false, true])('edits the shared destination while preserving source peers, with rollback feedback (rules=%s)', async (shouldUseApprovalWorkflowRules) => {
        // Given two groups of submitters on different chains
        const policy = buildPolicy();
        const rules: OnyxCollection<Rule> = {};
        for (const [index, workflow] of [source, destination].entries()) {
            for (const [ruleIndex, rule] of buildApprovalWorkflowRules(workflow).entries()) {
                const key = `${ONYXKEYS.COLLECTION.RULE}${index}-${ruleIndex}` as const;
                const scopedRule = {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID};
                rules[key] = scopedRule;
                if (shouldUseApprovalWorkflowRules) {
                    await Onyx.set(key, scopedRule);
                }
            }
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        selectMemberApprovalWorkflowDestination(buildPreview(), destinationApprover, destination);
        await waitForBatchedUpdates();
        // When the destination's secondary approver is removed and Save is pressed
        saveMemberApprovalWorkflow({approvalWorkflow: {...(await getDraft()), approvers: [destinationApprover]}, policy, rules, shouldUseApprovalWorkflowRules});
        const call = jest.mocked(write).mock.lastCall;
        expect(call?.[0]).toBe(shouldUseApprovalWorkflowRules ? WRITE_COMMANDS.SET_APPROVAL_WORKFLOW : WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL);
        await Onyx.update(call?.[2]?.optimisticData ?? []);
        // Then the destination members share that edit, but source peers retain their original chain
        if (shouldUseApprovalWorkflowRules) {
            const updatedRules = (await getOnyxValue(ONYXKEYS.COLLECTION.RULE)) ?? {};
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                rules: getApprovalWorkflowRulesForPolicy(updatedRules, policyID),
                localeCompare,
                currentUserLogin: '',
            });
            expect(approvalWorkflows.find((workflow) => workflow.members.some((entry) => entry.email === peer.email))?.approvers.map((approver) => approver.email)).toEqual(
                source.approvers.map((approver) => approver.email),
            );
            const joined = approvalWorkflows.find((workflow) => workflow.members.some((entry) => entry.email === member.email));
            expect(joined?.members.map((entry) => entry.email).sort()).toEqual([member.email, destinationMember.email].sort());
            expect(joined?.approvers.map((approver) => approver.email)).toEqual([destinationApprover.email]);
        } else {
            const params = call?.[1];
            if (!params || !('employees' in params)) {
                throw new Error('Expected employee routing changes');
            }
            expect(params.employees).not.toContain(`"email":"${peer.email}"`);
            expect(params.employees).not.toContain(`"email":"${sourceApprover.email}"`);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.employeeList?.[member.email]?.submitsTo).toBe(destinationApprover.email);
        }
        // When the request fails, the old configuration and visible member error are restored together
        await Onyx.update(call?.[2]?.failureData ?? []);
        const restored = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        expect(restored?.employeeList?.[member.email]?.submitsTo).toBe(sourceApprover.email);
        expect(restored?.employeeList?.[member.email]?.pendingFields?.submitsTo).toBeFalsy();
        expect(Object.values(restored?.employeeList?.[member.email]?.errorFields?.submitsTo ?? {})).toEqual([translateLocal('workflowsApproverPage.genericErrorMessage')]);
    });
});
