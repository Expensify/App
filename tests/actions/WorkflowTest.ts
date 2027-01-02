import {WRITE_COMMANDS} from '@libs/API/types';
import type {WriteCommand} from '@libs/API/types';
import {INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {generatePolicyID} from '@src/libs/actions/Policy/Policy';
import * as Task from '@src/libs/actions/Task';
import {
    clearApprovalWorkflow,
    clearApprovalWorkflowApprover,
    clearApprovalWorkflowApprovers,
    clearApprovalWorkflowRulesErrors,
    createApprovalWorkflow,
    createApprovalWorkflowRules,
    importApprovalWorkflowRules,
    removeApprovalWorkflow,
    removeApprovalWorkflowApprover,
    removeApprovalWorkflowForks,
    removeApprovalWorkflowRules,
    resetMemberApproverToHR,
    saveApprovalWorkflowsOnApproversRemoval,
    saveFastEditApprovalWorkflow,
    selectApprovalWorkflowForEdit,
    setApprovalWorkflow,
    setApprovalWorkflowApprover,
    setApprovalWorkflowIsInitialFlow,
    setApprovalWorkflowMembers,
    updateApprovalWorkflow,
    updateApprovalWorkflowRules,
    validateApprovalWorkflow,
} from '@src/libs/actions/Workflow';
import {getApprovalWorkflowRulesForPolicy, isApprovalWorkflowRule} from '@src/libs/RuleUtils';
import {
    buildApprovalWorkflowRules,
    calculateApprovers,
    convertApprovalWorkflowRulesToWorkflows,
    convertPolicyEmployeesToApprovalWorkflows,
    extractSubmitterEmails,
    getApprovalWorkflowRulesOfflineFeedback,
    getApproverPendingActionByMemberEmail,
    hasApprovalWorkflowForks,
} from '@src/libs/WorkflowUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalWorkflowOnyx, PersonalDetailsList, Policy, Policy as PolicyType, Report} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowRule} from '@src/types/onyx/ApprovalWorkflowRules';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {createGlobalFetchMock, getFetchMockCalls, getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/libs/WorkflowUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@src/libs/WorkflowUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        calculateApprovers: jest.fn(),
    };
});

jest.mock('@src/libs/actions/Task', () => ({
    completeTask: jest.fn(),
}));

const calculateApproversMock = jest.mocked(calculateApprovers);
const completeTaskMock = jest.mocked(Task.completeTask);

OnyxUpdateManager();

const employee1Email = 'test1@gmail.com';
const employee2Email = 'test2@gmail.com';
const employee3Email = 'test3@gmail.com';
const employee4Email = 'test4@gmail.com';
const ownerEmail = 'owner@gmail.com';

/**
 * Reads every rule in the `ONYXKEYS.COLLECTION.RULE` collection that belongs to the given policy and is
 * not optimistically pending deletion.
 */
async function getRulesCollection(): Promise<OnyxCollection<Rule>> {
    let collection: OnyxCollection<Rule> = {};
    await getOnyxData({
        key: ONYXKEYS.COLLECTION.RULE,
        callback: (value) => {
            collection = value ?? {};
        },
    });
    return collection;
}

/** The rules collection also holds rules of other kinds, so these tests narrow it to approval workflow rules. */
async function getActivePolicyRules(policyID: string): Promise<Array<Rule & ApprovalWorkflowRule>> {
    const collection = await getRulesCollection();
    return Object.values(collection ?? {}).filter(
        (rule): rule is Rule & ApprovalWorkflowRule =>
            !!rule &&
            rule.scope === CONST.RULES.SCOPE.POLICY &&
            rule.scopeID === policyID &&
            rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
            isApprovalWorkflowRule(rule),
    );
}

/** Build the index-keyed object shape the rules API uses for lists */
function indexMap<T>(...values: T[]): Record<string, T> {
    return Object.fromEntries(values.map((value, index) => [String(index + 1), value]));
}

/**
 * Write the two rules (submit -> forward, approve -> finalize) that describe a `submitters -> approver` workflow.
 * Pass `isDefaultApprovalWorkflow` to make them part of the policy's default workflow, the way the builder does.
 */
async function createForwardApproveRules(policyID: string, submitters: string[], approver: string, keyPrefix = 'rule', isDefaultApprovalWorkflow = false) {
    const defaultMarker = isDefaultApprovalWorkflow ? {isDefaultApprovalWorkflow: true} : {};
    await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${keyPrefix}1`, {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        triggers: indexMap(CONST.RULES.TRIGGERS.REPORT_SUBMIT),
        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: submitters},
        actions: indexMap({name: CONST.RULES.ACTIONS.FORWARD_TO, approver}),
        ...defaultMarker,
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${keyPrefix}2`, {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        triggers: indexMap(CONST.RULES.TRIGGERS.REPORT_APPROVE),
        filters: {
            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
            left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: submitters},
            right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: approver},
        },
        actions: indexMap({name: CONST.RULES.ACTIONS.APPROVE_REPORT}),
        ...defaultMarker,
    });
}

describe('actions/Workflow', () => {
    function getApprovalWorkflowState(): Promise<ApprovalWorkflowOnyx | null> {
        return new Promise((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.APPROVAL_WORKFLOW,
                callback: (workflow) => {
                    if (!workflow) {
                        return;
                    }
                    connection.unsubscribe();
                    resolve(workflow);
                },
            });
        });
    }

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        calculateApproversMock.mockClear();
        calculateApproversMock.mockImplementation(() => []);
        completeTaskMock.mockClear();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('clearApprovalWorkflowApprover', () => {
        it('should clear an approver', async () => {
            mockFetch.pause();

            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {
                        email: 'approver1@example.com',
                        avatar: 'avatar1',
                        displayName: 'Approver 1',
                    },
                ],
            };
            Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);
            await waitForBatchedUpdates();

            clearApprovalWorkflowApprover({approverIndex: 0, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toEqual([]);
            expect(approvalWorkflow?.errors).toBeUndefined();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('removeApprovalWorkflowApprover', () => {
        it('should move up the approvers after the removed one, so no empty place is left to fill', async () => {
            // Given a workflow whose last approver was only marked as circular because they repeat the approver about to be removed
            const circularApproverIndex = 3;
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: 'approver1@example.com', displayName: 'Approver 1'},
                    {email: 'approver2@example.com', displayName: 'Approver 2', overLimitAmount: 100000},
                    {email: 'approver3@example.com', displayName: 'Approver 3', overLimitAmount: 200000},
                    {email: 'approver2@example.com', displayName: 'Approver 2', isCircularReference: true},
                ],
                errors: {[`approver-${circularApproverIndex}`]: 'workflowsPage.approverCircularReference'},
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the second approver is removed
            removeApprovalWorkflowApprover({approverIndex: 1, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            // Then the approvers after them move up with the reports they get, and the last one no longer repeats anyone
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toEqual([
                {email: 'approver1@example.com', displayName: 'Approver 1', isCircularReference: false},
                {email: 'approver3@example.com', displayName: 'Approver 3', overLimitAmount: 200000, isCircularReference: false},
                {email: 'approver2@example.com', displayName: 'Approver 2', isCircularReference: false},
            ]);
            expect(approvalWorkflow?.errors).toBeUndefined();
        });

        it('should not leave the place of a cleared approver at the end once the approver after them is removed', async () => {
            // Given a workflow whose first approver was cleared, leaving only the approver after them
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [undefined, {email: 'approver2@example.com', displayName: 'Approver 2'}],
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When that approver is removed too
            removeApprovalWorkflowApprover({approverIndex: 1, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            // Then no approver is left, so the editor asks for a first approver instead of showing an empty approver before an additional one
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toHaveLength(0);
        });
    });

    describe('validateApprovalWorkflow', () => {
        const removedApprover: Approver = {email: 'removed@example.com', displayName: 'removed@example.com', isNotWorkspaceMember: true};

        it('should block saving a workflow whose approver is no longer a workspace member', async () => {
            // Given a custom workflow whose only approver was removed from the workspace
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [removedApprover],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the save is blocked and the approver shows the error offering to replace them or delete the workflow
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-0']).toBe('workflowsPage.approverNotWorkspaceMember');
        });

        it('should not offer deleting the default workflow when its approver is no longer a workspace member', async () => {
            // Given the default workflow, whose approver was removed from the workspace
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                isDefault: true,
                approvers: [removedApprover],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the save is blocked, and since the default workflow can't be deleted the error only asks for a new approver
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-0']).toBe('workflowsPage.defaultWorkflowApproverNotWorkspaceMember');
        });

        it('should block saving a workflow whose optional over-limit approver is no longer a workspace member', async () => {
            // Given a workflow whose reports over 10.00 also go to an optional over-limit approver who was removed
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [
                    {email: ownerEmail, displayName: ownerEmail},
                    {...removedApprover, overLimitAmount: 1000},
                ],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the save is blocked and that approver shows the error asking to replace them
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-1']).toBe('workflowsPage.approverNotWorkspaceMember');
        });

        it.each([
            ['block', 'go down', 5000, 1000, false],
            ['allow', 'go up', 1000, 5000, true],
            ['allow', 'stay the same', 1000, 1000, true],
        ])('should %s saving optional over-limit approvers in a row whose amounts %s', async (_action, _description, firstAmount, secondAmount, expectedIsValid) => {
            // Given a workflow with two optional over-limit approvers in a row after its first approver
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                members: [{email: employee4Email, displayName: employee4Email}],
                approvers: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email, overLimitAmount: firstAmount},
                    {email: employee3Email, displayName: employee3Email, overLimitAmount: secondAmount},
                ],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then it only saves when the amounts don't go down, since without approval workflow rules the first approver sends
            // the reports over a single amount to a single over-limit approver
            expect(isValid).toBe(expectedIsValid);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-2']).toBe(expectedIsValid ? undefined : 'workflowsPage.overLimitAmountBelowPreviousApprover');
        });

        it('should require an approver in every slot, members for a custom workflow, and at least one approver', async () => {
            // Given a custom workflow with no members and an empty approver slot
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [undefined],
            };

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the save is blocked, flagging the empty slot and the missing members
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-0']).toBe('common.error.fieldRequired');
            expect(workflowState?.errors?.members).toBe('common.error.fieldRequired');

            // When a workflow with no approvers at all is saved
            validateApprovalWorkflow({...INITIAL_APPROVAL_WORKFLOW, members: [{email: employee1Email, displayName: employee1Email}]});
            await waitForBatchedUpdates();

            // Then it asks for an approver
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.errors?.additionalApprover).toBe('common.error.fieldRequired');
        });

        it('should block an approver listed twice', async () => {
            // Given a workflow whose second approver repeats the first
            const approvalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [
                    {email: employee2Email, displayName: employee2Email},
                    {email: employee2Email, displayName: employee2Email, isCircularReference: true},
                ],
            };

            // When the admin tries to save it
            const isValid = validateApprovalWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the repeated approver is flagged
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-1']).toBe('workflowsPage.approverCircularReference');
        });
    });

    describe('approval workflow draft', () => {
        it('stores the members, the initial-flow flag and cleared approvers of the workflow being edited', async () => {
            // Given a workflow being edited with one approver
            setApprovalWorkflow({...INITIAL_APPROVAL_WORKFLOW, approvers: [{email: employee1Email, displayName: employee1Email}]});
            await waitForBatchedUpdates();

            // When the admin picks members, leaves the initial flow and clears the approvers
            setApprovalWorkflowMembers([{email: employee2Email, displayName: employee2Email}]);
            setApprovalWorkflowIsInitialFlow(false);
            clearApprovalWorkflowApprovers();
            await waitForBatchedUpdates();

            // Then the draft reflects each change
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.members).toEqual([{email: employee2Email, displayName: employee2Email}]);
            expect(workflowState?.isInitialFlow).toBe(false);
            expect(workflowState?.approvers).toEqual([]);

            // When the draft is discarded
            clearApprovalWorkflow();
            await waitForBatchedUpdates();

            // Then nothing is left of it
            expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toBeUndefined();
        });

        it('opens an existing workflow for editing with its members offered alongside the rest', async () => {
            // Given an existing workflow and the members outside it
            const workflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: false,
            };

            // When it is opened for editing
            selectApprovalWorkflowForEdit({workflow, defaultWorkflowMembers: [{email: employee2Email, displayName: employee2Email}], usedApproverEmails: [ownerEmail]});
            await waitForBatchedUpdates();

            // Then the draft is in edit mode, remembers the original approvers, and offers every member
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.action).toBe(CONST.APPROVAL_WORKFLOW.ACTION.EDIT);
            expect(workflowState?.originalApprovers).toEqual(workflow.approvers);
            expect(workflowState?.availableMembers).toEqual([
                {email: employee1Email, displayName: employee1Email},
                {email: employee2Email, displayName: employee2Email},
            ]);
        });

        it('leaves everything alone when there is no policy or nothing to import', async () => {
            // Given no policy to work on
            const workflow = {members: [{email: employee1Email, displayName: employee1Email}], approvers: [], isDefault: false};

            // When a workflow is deleted or members are imported without one
            const didRemoveRules = removeApprovalWorkflowRules(workflow, undefined, {});
            importApprovalWorkflowRules({policy: undefined, rules: {}, members: [], addedMemberEmails: []});
            await waitForBatchedUpdates();

            // Then the caller falls back to the employeeList path and no request is made
            expect(didRemoveRules).toBe(false);
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(0);
        });
    });

    describe('setApprovalWorkflowApprover', () => {
        it('should do nothing without a workflow being edited', async () => {
            // Given no workflow being edited
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, null);

            // When an approver is picked or cleared
            setApprovalWorkflowApprover({
                approver: {email: employee1Email, displayName: employee1Email},
                approverIndex: 0,
                policy: undefined,
                currentApprovalWorkflow: undefined,
                personalDetailsByEmail: {},
                shouldUseApprovalWorkflowRules: false,
            });
            clearApprovalWorkflowApprover({approverIndex: 0, currentApprovalWorkflow: undefined});
            await waitForBatchedUpdates();

            // Then no draft is created
            expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toBeUndefined();
        });

        it('should keep the reports an approver gets when their employee settings add the approvers after them', async () => {
            // Given an approver being picked as an optional over-limit approver, who forwards approved reports to employee2
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {...INITIAL_APPROVAL_WORKFLOW, approvers: [{email: ownerEmail, displayName: ownerEmail}]};
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);
            const policy = createMock<PolicyType>({
                id: generatePolicyID(),
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail, forwardsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, role: 'user', submitsTo: ownerEmail},
                },
            });

            // When they're set as the second approver, with employee settings that read the same as when they were loaded
            calculateApproversMock.mockImplementation(() => [
                {email: employee1Email, displayName: employee1Email, forwardsTo: employee2Email},
                {email: employee2Email, displayName: employee2Email},
            ]);
            setApprovalWorkflowApprover({
                approver: {email: employee1Email, displayName: employee1Email, overLimitAmount: 1000},
                approverIndex: 1,
                policy,
                currentApprovalWorkflow,
                personalDetailsByEmail: {},
                shouldUseApprovalWorkflowRules: false,
            });
            await waitForBatchedUpdates();

            // Then the approver they forward to is added after them, and they still only get the reports over the amount
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers.map((approver) => approver?.email)).toEqual([ownerEmail, employee1Email, employee2Email]);
            expect(approvalWorkflow?.approvers.at(1)?.overLimitAmount).toBe(1000);
        });

        it('should keep the approvers after a picked approver when the workflow uses approval workflow rules', async () => {
            // Given a rules workflow approved by the owner, then employee2, then employee3, where employee1's employee settings forward to employee2
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: ownerEmail, displayName: ownerEmail},
                    {email: employee2Email, displayName: employee2Email},
                    {email: employee3Email, displayName: employee3Email},
                ],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);
            const policy = createMock<PolicyType>({
                id: generatePolicyID(),
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail, forwardsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, role: 'user', submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, role: 'user', submitsTo: ownerEmail},
                },
            });

            // When employee1 replaces employee2 as the second approver
            setApprovalWorkflowApprover({
                approver: {email: employee1Email, displayName: employee1Email},
                approverIndex: 1,
                policy,
                currentApprovalWorkflow,
                personalDetailsByEmail: {},
                shouldUseApprovalWorkflowRules: true,
            });
            await waitForBatchedUpdates();

            // Then the third approver the admin set up stays, since employee1's employee settings don't decide this workflow's steps
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers.map((approver) => approver?.email)).toEqual([ownerEmail, employee1Email, employee3Email]);
            expect(calculateApproversMock).not.toHaveBeenCalled();
        });

        it('should add an approver at an empty index', async () => {
            mockFetch.pause();

            const policyID = generatePolicyID();
            const newApprover: Approver = {
                email: 'newapprover@example.com',
                displayName: 'New Approver',
            };
            const approverIndex = 0;

            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [],
                errors: undefined,
            };
            Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            const personalDetailsByEmail: PersonalDetailsList = {
                [newApprover.email]: {
                    login: newApprover.email,
                    displayName: newApprover.displayName,
                    avatar: newApprover.avatar,
                    accountID: 1,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(1),
                id: policyID,
                employeeList: {},
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            setApprovalWorkflowApprover({approver: newApprover, approverIndex, policy: fakePolicy, currentApprovalWorkflow, personalDetailsByEmail, shouldUseApprovalWorkflowRules: false});
            await waitForBatchedUpdates();

            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toEqual([{...newApprover, isCircularReference: false}]);
            expect(approvalWorkflow?.errors).toEqual({});
            expect(calculateApproversMock).not.toHaveBeenCalled();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('createApprovalWorkflow', () => {
        it('should clear pendingFields when the API is success', async () => {
            mockFetch.pause();

            const policy = createMock<Policy>({
                id: '123456789',
                name: "Mkzie2+bnmsn@gmail.com's Workspace",
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        role: 'user',
                        submitsTo: ownerEmail,
                        forwardsTo: '',
                    },
                    [employee3Email]: {
                        email: employee3Email,
                        role: 'user',
                        submitsTo: ownerEmail,
                        forwardsTo: '',
                    },
                },
            });

            const approvalWorkflow = {
                members: [
                    {
                        displayName: employee1Email,
                        email: employee1Email,
                    },
                ],
                approvers: [
                    {
                        email: employee1Email,
                        displayName: employee1Email,
                        isCircularReference: false,
                    },
                    {
                        email: employee2Email,
                        displayName: employee2Email,
                        isCircularReference: false,
                    },
                ],
                availableMembers: [
                    {
                        email: ownerEmail,
                        displayName: ownerEmail,
                    },
                    {
                        email: employee1Email,
                        displayName: employee1Email,
                    },
                    {
                        email: employee2Email,
                        displayName: employee2Email,
                    },
                    {
                        email: employee3Email,
                        displayName: employee3Email,
                    },
                ],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined});
            await mockFetch.resume();

            let updatedPolicy: Policy | undefined;
            const policyKey: `${typeof ONYXKEYS.COLLECTION.POLICY}${string}` = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`;
            await getOnyxData({
                key: policyKey,
                callback: (val) => (updatedPolicy = val),
            });

            expect(updatedPolicy?.employeeList?.[employee1Email]?.pendingFields).toBeUndefined();
            expect(updatedPolicy?.employeeList?.[employee2Email]?.pendingFields).toBeUndefined();
        });

        it('should keep DYNAMIC_EXTERNAL approval mode on a Dynamic External Workflow policy', async () => {
            mockFetch.pause();

            // Given a Dynamic External Workflow policy where everyone submits to the owner
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                },
            });

            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When creating a new workflow, which would switch a non-DEW policy to ADVANCED
            createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined});
            await waitForBatchedUpdates();

            // Then approvalMode stays DYNAMIC_EXTERNAL because the backend keeps the policy on DEW
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);

            // Resume before asserting so a failed assertion can't leave the request queued and block later tests
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL);
        });

        it('should auto-complete the addExpenseApprovals task when creating an approval workflow', async () => {
            mockFetch.pause();

            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            const addExpenseApprovalsTaskReport: Report = {
                reportID: '999',
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const approvalWorkflow = {
                members: [
                    {
                        displayName: employee1Email,
                        email: employee1Email,
                    },
                ],
                approvers: [
                    {
                        email: employee1Email,
                        displayName: employee1Email,
                        isCircularReference: false,
                    },
                ],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport});
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(completeTaskMock).toHaveBeenCalledWith(addExpenseApprovalsTaskReport, false, false, undefined, undefined, undefined, false);
        });

        it('should not auto-complete the task if it is already approved', async () => {
            mockFetch.pause();

            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            const addExpenseApprovalsTaskReport: Report = {
                reportID: '999',
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            };

            const approvalWorkflow = {
                members: [
                    {
                        displayName: employee1Email,
                        email: employee1Email,
                    },
                ],
                approvers: [
                    {
                        email: employee1Email,
                        displayName: employee1Email,
                        isCircularReference: false,
                    },
                ],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport});
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(completeTaskMock).not.toHaveBeenCalled();
        });

        it('should not auto-complete the task if addExpenseApprovalsTaskReport is undefined', async () => {
            mockFetch.pause();

            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            const approvalWorkflow = {
                members: [
                    {
                        displayName: employee1Email,
                        email: employee1Email,
                    },
                ],
                approvers: [
                    {
                        email: employee1Email,
                        displayName: employee1Email,
                        isCircularReference: false,
                    },
                ],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined});
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(completeTaskMock).not.toHaveBeenCalled();
        });

        it('makes a workflow with everyone in it the default workflow', async () => {
            mockFetch.pause();

            // Given a default workflow that routes everyone through the owner and then employee3
            const everyone = [ownerEmail, employee1Email, employee2Email, employee3Email];
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: Object.fromEntries(
                    everyone.map((email) => [email, {email, role: email === ownerEmail ? 'admin' : 'user', submitsTo: ownerEmail, forwardsTo: email === ownerEmail ? employee3Email : ''}]),
                ),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When a workflow approved by employee1 is created with everyone in it, as the default workflow
            createApprovalWorkflow({
                approvalWorkflow: {
                    members: everyone.map((email) => ({email, displayName: email})),
                    approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                    isDefault: true,
                },
                policy,
                addExpenseApprovalsTaskReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then employee1 becomes the policy's default approver, both optimistically and in the request
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approver).toBe(employee1Email);
            const requestBody = getFetchMockCalls(WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL).at(0)?.[1]?.body;
            expect(requestBody instanceof FormData ? requestBody.get('defaultApprover') : undefined).toBe(employee1Email);

            // Then the new workflow is the only one left, so the old default workflow with its second approver is gone
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy: updatedPolicy, personalDetails: {}, localeCompare: (a: string, b: string) => a.localeCompare(b)});
            expect(approvalWorkflows).toHaveLength(1);
            expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
            expect(approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([employee1Email]);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('removeApprovalWorkflow', () => {
        it('should optimistically point the removed workflow members at the default approver instead of leaving submitsTo empty', async () => {
            mockFetch.pause();

            // Given a policy whose default approver is not the owner, so the test also proves the value comes from
            // `getDefaultApprover` rather than falling back to the owner
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: employee2Email,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: employee2Email},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: 'user', submitsTo: employee2Email},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: 'user', submitsTo: employee1Email},
                },
            });

            // The non-default workflow being removed: employee3 submits to employee1
            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [employee2Email],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing that workflow while the request is still in flight
            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            // Then the member reads as submitting to the default approver rather than to nobody. Storing the empty
            // string the request carries would blank this member's approver until the response lands, and for as long
            // as the user stays offline.
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.employeeList?.[employee3Email]?.submitsTo).toBe(employee2Email);
            expect(updatedPolicy?.employeeList?.[employee3Email]?.pendingFields?.submitsTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should keep ADVANCED approval mode when default approver has forwardsTo chain', async () => {
            mockFetch.pause();

            // Given a policy with two workflows:
            // - Default workflow: employee1 submits to owner, owner forwards to employee2 (multi-level)
            // - Second workflow: employee3 submits to employee1
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: employee2Email,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee3Email]: {
                        email: employee3Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: employee1Email,
                    },
                },
            });

            // The second workflow to remove: employee3 submits to employee1
            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing the second workflow
            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            // Then approvalMode should stay ADVANCED because default approver has forwardsTo chain
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should keep ADVANCED approval mode when default approver has overLimitForwardsTo but no forwardsTo', async () => {
            mockFetch.pause();

            // Given a policy with two workflows:
            // - Default workflow: employee1 submits to owner (single-level, no forwardsTo but has overLimitForwardsTo)
            // - Second workflow: employee3 submits to employee2
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        overLimitForwardsTo: employee1Email,
                        approvalLimit: 500000,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee3Email]: {
                        email: employee3Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: employee2Email,
                    },
                },
            });

            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            // Then approvalMode should stay ADVANCED because default approver has overLimitForwardsTo
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should set BASIC approval mode when no forwardsTo chain and only default workflow remains', async () => {
            mockFetch.pause();

            // Given a policy with two workflows:
            // - Default workflow: employee1 submits to owner (single-level, no forwardsTo)
            // - Second workflow: employee3 submits to employee2
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee3Email]: {
                        email: employee3Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: employee2Email,
                    },
                },
            });

            // The second workflow to remove: employee3 submits to employee2
            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing the second workflow
            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            // Then approvalMode should be BASIC because no forwardsTo chain and only default workflow remains
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should drop to BASIC mode without sending the non-member when a workflow whose approver left the workspace is deleted', async () => {
            mockFetch.pause();

            // Given an ADVANCED policy where employee3 still submits to someone no longer on the workspace
            const removedApproverEmail = 'removed@gmail.com';
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: 'user', submitsTo: removedApproverEmail},
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the admin deletes the flagged workflow shown on the Workflows page
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                hasLoadedMembers: true,
            });
            const brokenWorkflow = approvalWorkflows.find((workflow) => workflow.approvers.at(0)?.isNotWorkspaceMember);
            expect(brokenWorkflow?.members.map((member) => member.email)).toEqual([employee3Email]);
            if (!brokenWorkflow) {
                return;
            }
            removeApprovalWorkflow(brokenWorkflow, policy);
            await waitForBatchedUpdates();

            // Then the workspace drops to BASIC, the member is shown submitting to the default approver, and the
            // request carries no entry for the non-member approver. The request itself clears `submitsTo`, which the
            // backend resolves to that same approver, so the optimistic copy states the resolved value.
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(updatedPolicy?.employeeList?.[employee3Email]?.submitsTo).toBe(ownerEmail);
            expect(updatedPolicy?.employeeList?.[removedApproverEmail]).toBeUndefined();

            const requestBody = getFetchMockCalls(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL).at(0)?.[1]?.body;
            const sentEmployees = requestBody instanceof FormData ? requestBody.get('employees') : undefined;
            expect(typeof sentEmployees === 'string' ? sentEmployees : '').toContain(employee3Email);
            expect(typeof sentEmployees === 'string' ? sentEmployees : '').not.toContain(removedApproverEmail);

            // And once the request succeeds, the member is no longer shown as pending
            await mockFetch.resume();
            await waitForBatchedUpdates();
            const settledPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(settledPolicy?.employeeList?.[employee3Email]?.pendingAction).toBeFalsy();
            expect(settledPolicy?.employeeList?.[employee3Email]?.pendingFields).toBeFalsy();
        });

        it('should keep the forwarding of an over-limit approver another group submits to when a workflow they are in is deleted', async () => {
            mockFetch.pause();

            // Given employee3 submits to employee1, who sends reports over 500.00 to employee2, who forwards them to employee4,
            // while employee4 submits straight to employee2
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', approvalLimit: 50000, overLimitForwardsTo: employee2Email, role: 'user', submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: employee4Email, role: 'user', submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: 'user', submitsTo: employee1Email},
                    [employee4Email]: {email: employee4Email, forwardsTo: '', role: 'user', submitsTo: employee2Email},
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the admin deletes employee3's workflow as the Workflows page shows it, with employee2 as its over-limit approver
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails: {}, localeCompare: (a: string, b: string) => a.localeCompare(b)});
            const workflow = approvalWorkflows.find((approvalWorkflow) => approvalWorkflow.approvers.at(0)?.email === employee1Email);
            expect(workflow?.approvers.map((approver) => approver.email)).toEqual([employee1Email, employee2Email, employee4Email]);
            if (!workflow) {
                return;
            }
            removeApprovalWorkflow(workflow, policy);
            await waitForBatchedUpdates();

            // Then employee1 stops sending reports on, while employee2 still forwards employee4's reports, so the request leaves them out
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.employeeList?.[employee1Email]?.approvalLimit).toBeUndefined();
            expect(updatedPolicy?.employeeList?.[employee1Email]?.overLimitForwardsTo).toBe('');
            expect(updatedPolicy?.employeeList?.[employee2Email]?.forwardsTo).toBe(employee4Email);
            expect(updatedPolicy?.employeeList?.[employee3Email]?.submitsTo).toBe(ownerEmail);

            const requestBody = getFetchMockCalls(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL).at(0)?.[1]?.body;
            const sentEmployees = requestBody instanceof FormData ? requestBody.get('employees') : undefined;
            const sentEmployeesText = typeof sentEmployees === 'string' ? sentEmployees : '';
            expect(sentEmployeesText).toContain(employee1Email);
            expect(sentEmployeesText).toContain(employee3Email);
            expect(sentEmployeesText).not.toContain(`"email":"${employee2Email}"`);
            expect(sentEmployeesText).not.toContain(`"email":"${employee4Email}"`);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('updateApprovalWorkflow', () => {
        it('should set BASIC approval mode when second approver is removed from default workflow', async () => {
            mockFetch.pause();

            // Given a policy with a default workflow that has two approvers:
            // owner forwards to employee2 (multi-level)
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: employee2Email,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            // The updated workflow: only one approver (owner), second approver removed
            const approvalWorkflow = {
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: true,
                action: 'update',
                originalApprovers: [{email: ownerEmail}, {email: employee2Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When updating the workflow to remove the second approver
            updateApprovalWorkflow(approvalWorkflow, [], [{email: employee2Email, displayName: employee2Email}], policy);
            await waitForBatchedUpdates();

            // Then approvalMode should be BASIC because no forwardsTo chain remains
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should keep DYNAMIC_EXTERNAL approval mode on a Dynamic External Workflow policy', async () => {
            mockFetch.pause();

            // Given a Dynamic External Workflow policy with a second workflow where employee3 submits to employee2
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: 'user', submitsTo: employee2Email},
                },
            });

            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing the second workflow, which would drop a non-DEW policy to BASIC
            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            // Then approvalMode stays DYNAMIC_EXTERNAL because the backend keeps the policy on DEW
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);

            // Resume before asserting so a failed assertion can't leave the request queued and block later tests
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL);
        });

        it('should restore the previous approval mode when the request fails', async () => {
            mockFetch.pause();

            // Given a BASIC policy with a second workflow where employee3 submits to employee2
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: 'user', submitsTo: employee2Email},
                },
            });

            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing the workflow and the request fails
            mockFetch.fail();
            removeApprovalWorkflow(approvalWorkflow, policy);
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then approvalMode goes back to BASIC instead of being forced to ADVANCED
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.employeeList?.[employee3Email]?.submitsTo).toBe(employee2Email);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
        });
    });

    describe('updateApprovalWorkflow', () => {
        it('should set BASIC approval mode when second approver is removed from default workflow', async () => {
            mockFetch.pause();

            // Given a policy with a default workflow that has two approvers:
            // owner forwards to employee2 (multi-level)
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: employee2Email,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            // The updated workflow: only one approver (owner), second approver removed
            const approvalWorkflow = {
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: true,
                action: 'update',
                originalApprovers: [{email: ownerEmail}, {email: employee2Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When updating the workflow to remove the second approver
            updateApprovalWorkflow(approvalWorkflow, [], [{email: employee2Email, displayName: employee2Email}], policy);
            await waitForBatchedUpdates();

            // Then approvalMode should be BASIC because no forwardsTo chain remains
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should clear pendingFields when the API fails', async () => {
            // Given a custom workflow that two members submit to
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: '',
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: employee3Email,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: employee3Email,
                    },
                    [employee3Email]: {
                        email: employee3Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail, employee3Email],
                isDefault: false,
                action: 'update',
                originalApprovers: [{email: employee3Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When a member is taken off the workflow and the backend rejects the save
            mockFetch.fail?.();
            updateApprovalWorkflow(approvalWorkflow, [{email: employee2Email, displayName: employee2Email}], [], policy);
            await waitForBatchedUpdates();

            // Then the rollback restores the approver and leaves nothing marked pending, so the member is not shown
            // as mid-change for good on the surfaces that read these fields
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.employeeList?.[employee2Email]?.submitsTo).toBe(employee3Email);
            expect(updatedPolicy?.employeeList?.[employee2Email]?.pendingFields).toBeFalsy();
            expect(updatedPolicy?.employeeList?.[employee2Email]?.pendingAction).toBeFalsy();

            mockFetch.succeed?.();
        });

        it('should keep ADVANCED approval mode when default approver has overLimitForwardsTo after removing second approver', async () => {
            mockFetch.pause();

            // Given a policy where default approver has both forwardsTo and an optional over-limit approver
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: employee2Email,
                        overLimitForwardsTo: employee1Email,
                        approvalLimit: 500000,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            // Remove employee2 as second approver (forwardsTo will be cleared)
            // but employee1 remains as the optional over-limit approver
            const approvalWorkflow = {
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
                approvers: [
                    {email: ownerEmail, displayName: ownerEmail, isCircularReference: false},
                    {email: employee1Email, displayName: employee1Email, isCircularReference: false, overLimitAmount: 500000},
                ],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: true,
                action: 'update',
                originalApprovers: [{email: ownerEmail}, {email: employee2Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflow(approvalWorkflow, [], [{email: employee2Email, displayName: employee2Email}], policy);
            await waitForBatchedUpdates();

            // Then approvalMode should stay ADVANCED because overLimitForwardsTo still exists
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should keep ADVANCED approval mode when second approver remains in default workflow', async () => {
            mockFetch.pause();

            // Given a policy with a default workflow that has two approvers
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {
                        email: ownerEmail,
                        forwardsTo: employee2Email,
                        role: 'admin',
                        submitsTo: ownerEmail,
                    },
                    [employee1Email]: {
                        email: employee1Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                    [employee2Email]: {
                        email: employee2Email,
                        forwardsTo: '',
                        role: 'user',
                        submitsTo: ownerEmail,
                    },
                },
            });

            // The updated workflow: change second approver from employee2 to employee1
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [
                    {email: ownerEmail, displayName: ownerEmail, isCircularReference: false},
                    {email: employee1Email, displayName: employee1Email, isCircularReference: false},
                ],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: true,
                action: 'update',
                originalApprovers: [{email: ownerEmail}, {email: employee2Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When updating the workflow (replacing second approver)
            updateApprovalWorkflow(approvalWorkflow, [], [{email: employee2Email, displayName: employee2Email}], policy);
            await waitForBatchedUpdates();

            // Then approvalMode should stay ADVANCED because forwardsTo chain still exists
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should keep DYNAMIC_EXTERNAL approval mode on a Dynamic External Workflow policy', async () => {
            mockFetch.pause();

            // Given a Dynamic External Workflow policy whose default workflow has two approvers
            const policy = createMock<Policy>({
                id: '123456789',
                name: 'Test Workspace',
                role: 'admin',
                type: 'corporate',
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: employee2Email, role: 'admin', submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: 'user', submitsTo: ownerEmail},
                },
            });

            const approvalWorkflow = {
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [ownerEmail],
                isDefault: true,
                action: 'update',
                originalApprovers: [{email: ownerEmail}, {email: employee2Email}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When removing the second approver, which would drop a non-DEW policy to BASIC
            updateApprovalWorkflow(approvalWorkflow, [], [{email: employee2Email, displayName: employee2Email}], policy);
            await waitForBatchedUpdates();

            // Then approvalMode stays DYNAMIC_EXTERNAL because the backend keeps the policy on DEW
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);

            // Resume before asserting so a failed assertion can't leave the request queued and block later tests
            await mockFetch.resume();
            await waitForBatchedUpdates();

            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL);
        });
    });

    describe('createApprovalWorkflowRules', () => {
        it('writes a new rule-based approval workflow to the rules collection', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflowRules({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // A one-approver workflow produces a submit rule (forward to the approver) and a terminal approve rule.
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);

            const submitRule = rules.find((rule) => Object.values(rule.triggers).includes(CONST.RULES.TRIGGERS.REPORT_SUBMIT));
            expect(submitRule?.scope).toBe(CONST.RULES.SCOPE.POLICY);
            expect(submitRule?.scopeID).toBe(policyID);
            expect(submitRule?.filters).toEqual({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [employee1Email]});
            expect(submitRule?.actions[1]).toEqual({name: CONST.RULES.ACTIONS.FORWARD_TO, approver: ownerEmail});

            const approveRule = rules.find((rule) => Object.values(rule.triggers).includes(CONST.RULES.TRIGGERS.REPORT_APPROVE));
            expect(approveRule?.actions[1]).toEqual({name: CONST.RULES.ACTIONS.APPROVE_REPORT});

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('folds a new submitter into the existing same-chain rules instead of creating a new pair', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            // Existing workflow: employee1 (A) and employee2 (B) submit to owner (C).
            await createForwardApproveRules(policyID, [employee1Email, employee2Email], ownerEmail);

            // New workflow: employee3 (D) submits to owner (C) — same chain as the existing workflow.
            const approvalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflowRules({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            const rules = await getActivePolicyRules(policyID);
            // D should be folded into the two existing rules, not create a third/fourth rule.
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee2Email, employee3Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('E2E: creating A,B→C then D→C via two successive create calls folds D into the same rules', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // First: A and B submit to C.
            createApprovalWorkflowRules({
                approvalWorkflow: {
                    members: [
                        {email: employee1Email, displayName: employee1Email},
                        {email: employee2Email, displayName: employee2Email},
                    ],
                    approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                    isDefault: false,
                },
                policy,
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            const rulesAfterFirst = await getActivePolicyRules(policyID);
            expect(rulesAfterFirst).toHaveLength(2);

            // Second: D submits to C (same approver chain).
            createApprovalWorkflowRules({
                approvalWorkflow: {
                    members: [{email: employee3Email, displayName: employee3Email}],
                    approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                    isDefault: false,
                },
                policy,
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            const rulesAfterSecond = await getActivePolicyRules(policyID);
            // Still only two rules, each now listing all three submitters.
            expect(rulesAfterSecond).toHaveLength(2);
            for (const rule of rulesAfterSecond) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee2Email, employee3Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('folds a workflow whose chain matches the rule-backed default workflow into it', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                rules: {},
            };

            // The default workflow is rule-backed and routes to the owner.
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail, 'default', true);

            // A new workflow for employee2 whose only approver is the default approver. That is the same chain.
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflowRules({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // employee2 joins the default workflow's rules rather than getting a duplicate pair of their own.
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(rule.isDefaultApprovalWorkflow).toBe(true);
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee2Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('writes no rules when the chain matches a default workflow that has no rules of its own', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
                rules: {},
            };

            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'create',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            createApprovalWorkflowRules({approvalWorkflow, policy, addExpenseApprovalsTaskReport: undefined, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // employee2 already reaches the default approver through employeeList, so writing rules here would
            // split them onto a workflow card of their own.
            expect(await getActivePolicyRules(policyID)).toHaveLength(0);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('persists the default route when a member matching an unbacked default workflow has a stale submitsTo', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    // employee2 still submits to employee3 from a workflow that was saved through the rules
                    // backend, which never syncs employeeList.
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee3Email},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
                rules: {},
            };

            // employee2's workflow routes to employee3, and the default workflow has no rules of its own.
            await createForwardApproveRules(policyID, [employee2Email], employee3Email);

            const initialApprovalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'update',
                originalApprovers: [],
            };

            // Edited so its chain matches the default workflow's.
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // Dropping employee2's rules would leave employeeList routing them to employee3, so the default
            // route has to be written out instead.
            const rules = await getActivePolicyRules(policyID);
            expect(rules.length).toBeGreaterThan(0);
            const forwardApprovers = rules
                .flatMap((rule) => Object.values(rule.actions))
                .filter((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)
                .map((action) => action.approver);
            expect(forwardApprovers).toEqual([ownerEmail]);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee2Email]);
                expect(rule.isDefaultApprovalWorkflow).toBe(true);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it.each([false, true])('replaces the default workflow with two approvers when hidden staff remain: %s', async (hasHiddenStaff) => {
            mockFetch.pause();

            const policyID = '123456789';
            const everyone = [ownerEmail, employee1Email, employee2Email, employee3Email];
            const everyoneAsMembers = everyone.map((email) => ({email, displayName: email}));
            const defaultMembers = hasHiddenStaff ? [...everyone, 'guide@team.expensify.com'] : everyone;
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: Object.fromEntries(defaultMembers.map((email) => [email, {email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail}])),
                rules: {},
            };

            // Given a rule-backed default workflow that routes everyone through the owner and then employee3
            const defaultWorkflowRules = buildApprovalWorkflowRules({
                members: defaultMembers.map((email) => ({email, displayName: email})),
                approvers: [ownerEmail, employee3Email].map((email) => ({email, displayName: email, isCircularReference: false})),
                isDefault: true,
            });
            for (const [index, rule] of defaultWorkflowRules.entries()) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}default${index}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID});
            }
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When a workflow approved by employee1 is created with everyone in it, as the default workflow
            createApprovalWorkflowRules({
                approvalWorkflow: {
                    members: everyoneAsMembers,
                    approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                    isDefault: true,
                },
                policy,
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            // Then employee1 becomes the policy's default approver
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approver).toBe(employee1Email);
            const activeRules = await getActivePolicyRules(policyID);
            expect(activeRules.filter((rule) => rule.isDefaultApprovalWorkflow && Object.values(rule.triggers).includes(CONST.RULES.TRIGGERS.REPORT_SUBMIT))).toHaveLength(1);

            // Then the new workflow is the only one left, so the old default workflow with its second approver is gone
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy: updatedPolicy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            expect(approvalWorkflows).toHaveLength(1);
            expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
            expect(approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([employee1Email]);
            const memberEmails = approvalWorkflows.at(0)?.members.map((member) => member.email);
            expect(memberEmails).toHaveLength(defaultMembers.length);
            expect(memberEmails).toEqual(expect.arrayContaining(defaultMembers));

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('importApprovalWorkflowRules', () => {
        const policyID = '123456789';

        /** A policy where every given member submits to the owner through the employeeList */
        function buildPolicy(memberEmails: string[]): Policy {
            return {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: Object.fromEntries(memberEmails.map((email) => [email, {email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail}])),
                rules: {},
            };
        }

        async function setUpPolicy(policy: Policy) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();
        }

        it('moves the imported members into one workflow per list of approvers, out of the workflows they were in', async () => {
            mockFetch.pause();

            // Given employee1 and employee2 in a rule-based workflow approved by the owner
            const policy = buildPolicy([ownerEmail, employee1Email, employee2Email, employee3Email, employee4Email]);
            await createForwardApproveRules(policyID, [employee1Email, employee2Email], ownerEmail);
            await setUpPolicy(policy);

            // When a spreadsheet lists the same approvers for both of them, the second one an over limit approver
            const approvers = [{email: employee3Email}, {email: employee4Email, overLimitAmount: 10000}, {email: ownerEmail}];
            importApprovalWorkflowRules({
                policy,
                rules: await getRulesCollection(),
                members: [
                    {email: employee1Email, approvers},
                    {email: employee2Email, approvers},
                ],
                addedMemberEmails: [],
            });
            await waitForBatchedUpdates();

            // Then they share a single workflow with those approvers, saved in one request
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(1);
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            const importedWorkflow = approvalWorkflows.find((workflow) => workflow.approvers.at(0)?.email === employee3Email);
            expect(importedWorkflow?.members.map((member) => member.email).sort()).toEqual([employee1Email, employee2Email]);
            expect(importedWorkflow?.approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: employee3Email, overLimitAmount: undefined},
                {email: employee4Email, overLimitAmount: 10000},
                {email: ownerEmail, overLimitAmount: undefined},
            ]);

            // And no other workflow still lists them
            const otherWorkflowMembers = approvalWorkflows.filter((workflow) => workflow !== importedWorkflow).flatMap((workflow) => workflow.members.map((member) => member.email));
            expect(otherWorkflowMembers).not.toContain(employee1Email);
            expect(otherWorkflowMembers).not.toContain(employee2Email);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('keeps the added members the backend lists in the default workflow there unless the spreadsheet gives them approvers', async () => {
            mockFetch.pause();

            // Given a rule-based default workflow approved by the owner
            const policy = buildPolicy([ownerEmail, employee1Email]);
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail, 'default', true);
            await setUpPolicy(policy);

            // When an import adds employee2 and employee3, and only lists approvers for employee2
            importApprovalWorkflowRules({
                policy,
                rules: await getRulesCollection(),
                members: [{email: employee2Email, approvers: [{email: employee4Email}]}],
                addedMemberEmails: [employee2Email, employee3Email],
            });
            await waitForBatchedUpdates();

            // Then the default workflow keeps employee3, whom the backend listed in it when adding them
            const rules = await getActivePolicyRules(policyID);
            const defaultWorkflowRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow);
            expect(defaultWorkflowRules).toHaveLength(2);
            for (const rule of defaultWorkflowRules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee3Email]);
            }

            // And employee2 is only in a workflow of their own
            const employee2Rules = rules.filter((rule) => extractSubmitterEmails(rule).includes(employee2Email));
            expect(employee2Rules).toHaveLength(2);
            expect(employee2Rules.some((rule) => rule.isDefaultApprovalWorkflow)).toBe(false);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('lists the added members in only one default workflow when the rules declare two', async () => {
            mockFetch.pause();

            // Given rules declaring two default workflows, one approved by the default approver (owner) and one by
            // employee1, as rules saved before the backend refused a second default can
            const policy = buildPolicy([ownerEmail, employee2Email, employee3Email]);
            await createForwardApproveRules(policyID, [employee2Email], ownerEmail, 'ownerDefault', true);
            await createForwardApproveRules(policyID, [employee3Email], employee1Email, 'otherDefault', true);
            await setUpPolicy(policy);

            // When an import adds a member without listing approvers for them, and moves employee3 to employee4
            const addedMemberEmail = 'added@gmail.com';
            importApprovalWorkflowRules({
                policy,
                rules: await getRulesCollection(),
                members: [{email: employee3Email, approvers: [{email: employee4Email}]}],
                addedMemberEmails: [addedMemberEmail],
            });
            await waitForBatchedUpdates();

            // Then the added member stays out of the default workflow the backend did not list them in, so taking
            // employee3 out of it leaves it empty
            const rules = await getActivePolicyRules(policyID);
            expect(rules.some((rule) => extractSubmitterEmails(rule).includes(addedMemberEmail))).toBe(false);
            const collection = await getRulesCollection();
            for (const ruleID of ['otherDefault1', 'otherDefault2']) {
                expect(collection?.[`${ONYXKEYS.COLLECTION.RULE}${ruleID}`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('makes a workflow with every member in it the default workflow', async () => {
            mockFetch.pause();

            // Given a policy whose default approver is the owner
            const policy = buildPolicy([ownerEmail, employee1Email]);
            await setUpPolicy(policy);

            // When the spreadsheet lists employee2 as the approver of every member
            importApprovalWorkflowRules({
                policy,
                rules: await getRulesCollection(),
                members: [
                    {email: ownerEmail, approvers: [{email: employee2Email}]},
                    {email: employee1Email, approvers: [{email: employee2Email}]},
                ],
                addedMemberEmails: [],
            });
            await waitForBatchedUpdates();

            // Then employee2 becomes the default approver, and their workflow the default one
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approver).toBe(employee2Email);
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            expect(rules.every((rule) => rule.isDefaultApprovalWorkflow)).toBe(true);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('updateApprovalWorkflowRules', () => {
        it('replaces the approver chain when the workflow approver changes', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            // Seed the existing [employee1] → [owner] workflow as rules in the collection.
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail);

            const initialApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'update',
                originalApprovers: [],
            };
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // The old rules (forwarding to the owner) are removed and new rules forwarding to employee2 are created.
            const rules = await getActivePolicyRules(policyID);
            const forwardApprovers = rules
                .flatMap((rule) => Object.values(rule.actions))
                .filter((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)
                .map((action) => action.approver);
            expect(forwardApprovers).toContain(employee2Email);
            expect(forwardApprovers).not.toContain(ownerEmail);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('marks rewritten rules as pending update rather than pending add', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            // Seed the existing [employee1] → [owner] workflow as rules in the collection.
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail);

            const initialApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'update',
                originalApprovers: [],
            };

            // Adding a member keeps the same approver chain, so the seeded rules are rewritten under their own IDs.
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            const collection = await getRulesCollection();
            expect(collection?.[`${ONYXKEYS.COLLECTION.RULE}rule1`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(collection?.[`${ONYXKEYS.COLLECTION.RULE}rule2`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('promotes the new first approver to the policy default approver when the default workflow is edited', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                rules: {},
            };

            // Seed the default [employee1] → [owner] workflow as rules in the collection.
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail);

            const initialApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: true,
                action: 'update',
                originalApprovers: [],
            };
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approver).toBe(employee2Email);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('moves the default workflow members the page does not list along with the ones it does', async () => {
            mockFetch.pause();

            // Given a default workflow approved by the owner, where employee3 is pending removal, so the page leaves them out
            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {
                        email: employee3Email,
                        forwardsTo: '',
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: ownerEmail,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
                rules: {},
            };
            await createForwardApproveRules(policyID, [employee1Email, employee2Email, employee3Email], ownerEmail, 'default', true);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the default workflow, listing only employee1 and employee2, is changed to be approved by employee4
            const initialApprovalWorkflow = {
                members: [
                    {email: employee1Email, displayName: employee1Email},
                    {email: employee2Email, displayName: employee2Email},
                ],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {...initialApprovalWorkflow, approvers: [{email: employee4Email, displayName: employee4Email, isCircularReference: false}]};
            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // Then employee3 moves with them, so no rule still routes anyone to the owner as a second default workflow
            const rules = await getActivePolicyRules(policyID);
            const forwardApprovers = rules.flatMap((rule) => Object.values(rule.actions)).flatMap((action) => (action.name === CONST.RULES.ACTIONS.FORWARD_TO ? [action.approver] : []));
            expect(forwardApprovers).toEqual([employee4Email]);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule).sort()).toEqual([employee1Email, employee2Email, employee3Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('promotes the new first approver even when the default workflow has no members of its own', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                rules: {},
            };

            // Only employee1 → employee3 is covered by rules, so the default workflow around the owner has no members.
            await createForwardApproveRules(policyID, [employee1Email], employee3Email);

            const initialApprovalWorkflow = {
                members: [],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: true,
                action: 'update',
                originalApprovers: [],
            };
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approver).toBe(employee2Email);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('leaves the policy default approver alone when a non-default workflow is edited', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                rules: {},
            };

            await createForwardApproveRules(policyID, [employee1Email], employee3Email);

            const initialApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'update',
                originalApprovers: [],
            };
            const approvalWorkflow = {
                ...initialApprovalWorkflow,
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approver).toBe(ownerEmail);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('E2E: taking a member out of a workflow lists them in the default workflow rules', async () => {
            mockFetch.pause();

            // Given a default workflow edited to approve through the owner and then employee3, and a custom workflow for
            // employee1 and employee2 approved by employee4. employeeList still routes everyone to the owner alone,
            // because saving workflows through rules doesn't touch it.
            const policyID = '123456789';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const basePolicy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee4Email]: {email: employee4Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await Onyx.set(policyKey, basePolicy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            const buildMember = (email: string) => ({email, displayName: email});
            const buildApprover = (email: string) => ({email, displayName: email, isCircularReference: false});

            const defaultMembers = [ownerEmail, employee1Email, employee2Email, employee3Email, employee4Email].map(buildMember);
            updateApprovalWorkflowRules({
                approvalWorkflow: {members: defaultMembers, approvers: [buildApprover(ownerEmail), buildApprover(employee3Email)], isDefault: true},
                initialApprovalWorkflow: {members: defaultMembers, approvers: [buildApprover(ownerEmail)], isDefault: true},
                policy: await getOnyxValue(policyKey),
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            const customWorkflow = {members: [buildMember(employee1Email), buildMember(employee2Email)], approvers: [buildApprover(employee4Email)], isDefault: false};
            createApprovalWorkflowRules({
                approvalWorkflow: customWorkflow,
                policy: await getOnyxValue(policyKey),
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            // When employee2 is taken out of the custom workflow the way the edit page does, handing over the default
            // workflow the converter resolves
            const policyAfterCreate = await getOnyxValue(policyKey);
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy: policyAfterCreate,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            updateApprovalWorkflowRules({
                approvalWorkflow: {...customWorkflow, members: [buildMember(employee1Email)]},
                initialApprovalWorkflow: customWorkflow,
                policy: policyAfterCreate,
                rules: await getRulesCollection(),
                defaultApprovalWorkflow: approvalWorkflows.find((workflow) => workflow.isDefault),
            });
            await waitForBatchedUpdates();

            // Then every rule of the default workflow lists employee2, so their reports go to the owner and then
            // employee3 instead of following employeeList to the owner alone
            const rules = await getActivePolicyRules(policyID);
            const defaultRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow);
            const customRules = rules.filter((rule) => !rule.isDefaultApprovalWorkflow);
            expect(defaultRules).toHaveLength(3);
            for (const rule of defaultRules) {
                expect(extractSubmitterEmails(rule)).toContain(employee2Email);
            }
            for (const rule of customRules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
        it('E2E: marks a member taken out of a workflow as pending when no rule of theirs records the change', async () => {
            mockFetch.pause();

            // Given a custom workflow for employee1 and employee2 approved by employee3, on a policy whose default
            // workflow has no rules of its own, so employeeList still routes everyone to the owner
            const policyID = '123456789';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const basePolicy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await Onyx.set(policyKey, basePolicy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            const buildMember = (email: string) => ({email, displayName: email});
            const buildApprover = (email: string) => ({email, displayName: email, isCircularReference: false});
            const customWorkflow = {members: [buildMember(employee1Email), buildMember(employee2Email)], approvers: [buildApprover(employee3Email)], isDefault: false};
            createApprovalWorkflowRules({
                approvalWorkflow: customWorkflow,
                policy: await getOnyxValue(policyKey),
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            // When employee2 is taken out of it, falling back to the default approver
            const policyAfterCreate = await getOnyxValue(policyKey);
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy: policyAfterCreate,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            updateApprovalWorkflowRules({
                approvalWorkflow: {...customWorkflow, members: [buildMember(employee1Email)]},
                initialApprovalWorkflow: customWorkflow,
                policy: policyAfterCreate,
                rules: await getRulesCollection(),
                defaultApprovalWorkflow: approvalWorkflows.find((workflow) => workflow.isDefault),
            });
            await waitForBatchedUpdates();

            // Then employee2 is reported as mid-change. The rules they left no longer list them and the default
            // workflow has no rules to join, so nothing else would show their row as pending.
            const policyAfterUpdate = await getOnyxValue(policyKey);
            const rulesAfterUpdate = await getRulesCollection();
            expect(policyAfterUpdate?.employeeList?.[employee2Email]?.pendingFields?.submitsTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(getApproverPendingActionByMemberEmail(policyAfterUpdate, [], rulesAfterUpdate)).toMatchObject({
                [employee2Email]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            });

            // And the marker is cleared once the request lands
            await mockFetch.resume();
            await waitForBatchedUpdates();
            const settledPolicy = await getOnyxValue(policyKey);
            expect(settledPolicy?.employeeList?.[employee2Email]?.pendingFields?.submitsTo).toBeFalsy();
        });
    });

    describe('removeApprovalWorkflowForks', () => {
        const policyID = '123456789';
        const employeeList = {
            [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
            [employee1Email]: {email: employee1Email, role: CONST.POLICY.ROLE.USER, submitsTo: employee2Email},
            [employee2Email]: {email: employee2Email, role: CONST.POLICY.ROLE.USER, forwardsTo: ownerEmail, approvalLimit: 100000, overLimitForwardsTo: employee3Email},
            [employee3Email]: {email: employee3Email, role: CONST.POLICY.ROLE.USER},
        };
        const policy: Policy = {
            ...createRandomPolicy(1),
            id: policyID,
            owner: ownerEmail,
            approver: ownerEmail,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList,
            rules: {},
        };

        // employee1 submits to employee2, who sends reports over 1,000.00 to employee3, and employee3 approves them instead of
        // sending them on to the owner, so the workflow forks at employee3
        const approvalWorkflow = {
            members: [{email: employee1Email, displayName: employee1Email}],
            approvers: [
                {email: employee2Email, displayName: employee2Email, forwardsTo: ownerEmail},
                {email: employee3Email, displayName: employee3Email, overLimitAmount: 100000, forkBranches: [{approvers: []}]},
                {email: ownerEmail, displayName: ownerEmail},
            ],
            isDefault: false,
        };

        beforeEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();
        });

        it('saves the workflow as rules with the approvers it shows and leaves the employee settings that forked it', async () => {
            mockFetch.pause();

            // Given a workflow that forks at employee3
            // When the admin removes its forks
            removeApprovalWorkflowForks({approvalWorkflow, policy, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // Then the workflow is saved in one request, as rules that read back as the approvers it showed with no forks left
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(1);
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            const savedWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === employee1Email));
            expect(savedWorkflow?.approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: employee2Email, overLimitAmount: undefined},
                {email: employee3Email, overLimitAmount: 100000},
                {email: ownerEmail, overLimitAmount: undefined},
            ]);
            expect(hasApprovalWorkflowForks({approvers: savedWorkflow?.approvers ?? []})).toBe(false);

            // And the workflow shows the save as pending until the server confirms it
            expect(getApprovalWorkflowRulesOfflineFeedback(approvalWorkflow.members, await getRulesCollection()).pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // And the employee settings stay as they were, since other workflows can still go through them
            const savedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(savedPolicy?.employeeList).toEqual(employeeList);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('shows the error of a failed removal on the workflow until the admin dismisses it, which brings the forks back', async () => {
            // Given a workflow that forks at employee3
            // When the admin removes its forks and the request fails
            mockFetch.fail();
            removeApprovalWorkflowForks({approvalWorkflow, policy, rules: await getRulesCollection()});
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the rules it was saved as stay pending with an error, so the workflow shows them greyed out with the error
            const failedFeedback = getApprovalWorkflowRulesOfflineFeedback(approvalWorkflow.members, await getRulesCollection());
            expect(failedFeedback.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(failedFeedback.errors).not.toBeUndefined();

            // When the admin dismisses the error
            clearApprovalWorkflowRulesErrors({members: approvalWorkflow.members, rules: await getRulesCollection()});
            await waitForBatchedUpdates();

            // Then the rules that never reached the server are gone, so the workflow routes by the employee settings again
            expect(await getActivePolicyRules(policyID)).toHaveLength(0);
            expect(getApprovalWorkflowRulesOfflineFeedback(approvalWorkflow.members, await getRulesCollection())).toEqual({pendingAction: undefined, errors: undefined});
        });
    });

    describe('removeApprovalWorkflowRules', () => {
        it('E2E: editing the default workflow, then creating and deleting a workflow, returns the member to the edited default', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const basePolicy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };

            await Onyx.set(policyKey, basePolicy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            const buildMember = (email: string) => ({email, displayName: email});
            const buildApprover = (email: string) => ({email, displayName: email, isCircularReference: false});

            // 1. Edit the default workflow so it approves through employee3 instead of the owner.
            const defaultMembers = [buildMember(employee1Email), buildMember(employee2Email), buildMember(employee3Email)];
            updateApprovalWorkflowRules({
                approvalWorkflow: {members: defaultMembers, approvers: [buildApprover(employee3Email)], isDefault: true},
                initialApprovalWorkflow: {members: defaultMembers, approvers: [buildApprover(ownerEmail)], isDefault: true},
                policy: await getOnyxValue(policyKey),
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            // 2. Move employee2 into a workflow of their own, approved by employee1.
            const customWorkflow = {members: [buildMember(employee2Email)], approvers: [buildApprover(employee1Email)], isDefault: false};
            createApprovalWorkflowRules({
                approvalWorkflow: customWorkflow,
                policy: await getOnyxValue(policyKey),
                addExpenseApprovalsTaskReport: undefined,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();

            // 3. Delete it, the way the edit page does. That means passing the default workflow the converter
            // resolves.
            const policyAfterCreate = await getOnyxValue(policyKey);
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy: policyAfterCreate,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            removeApprovalWorkflowRules(
                customWorkflow,
                policyAfterCreate,
                await getRulesCollection(),
                approvalWorkflows.find((workflow) => workflow.isDefault),
            );
            await waitForBatchedUpdates();

            // employee2 is back in the edited default workflow's rules, not stranded on the original approver.
            const rules = await getActivePolicyRules(policyID);
            const defaultRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow);
            expect(rules).toHaveLength(defaultRules.length);
            for (const rule of defaultRules) {
                expect(extractSubmitterEmails(rule)).toContain(employee2Email);
            }
            const forwardApprovers = defaultRules
                .flatMap((rule) => Object.values(rule.actions))
                .filter((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)
                .map((action) => action.approver);
            expect(forwardApprovers).toEqual([employee3Email]);
            expect(forwardApprovers).not.toContain(ownerEmail);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('E2E: deleting a workflow keeps a single default workflow when employeeList still routes members to an older default approver', async () => {
            mockFetch.pause();

            // Given a default workflow whose rules route employee3 to the owner, while employeeList still names employee1,
            // who forwards to employee2, as the default approver. No rule covers employee1 or employee2, so employeeList
            // routes them down that older chain. employee4 is in a custom workflow approved by employee3.
            const policyID = '123456789';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: employee1Email,
                employeeList: {
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee1Email},
                    [employee1Email]: {email: employee1Email, forwardsTo: employee2Email, role: CONST.POLICY.ROLE.USER, submitsTo: employee1Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee1Email},
                    [employee4Email]: {email: employee4Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ''},
                },
                rules: {},
            };
            await Onyx.set(policyKey, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await createForwardApproveRules(policyID, [employee3Email], ownerEmail, 'default', true);
            await createForwardApproveRules(policyID, [employee4Email], employee3Email, 'custom');
            await waitForBatchedUpdates();

            // When the custom workflow is deleted the way the edit page does, handing over the default workflow the
            // converter resolves
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            const customWorkflow = approvalWorkflows.find((workflow) => workflow.approvers.at(0)?.email === employee3Email);
            expect(customWorkflow).toBeDefined();
            if (customWorkflow) {
                removeApprovalWorkflowRules(
                    customWorkflow,
                    policy,
                    await getRulesCollection(),
                    approvalWorkflows.find((workflow) => workflow.isDefault),
                );
            }
            await waitForBatchedUpdates();

            // Then employee4 joins the default workflow's own rules. Writing the older employeeList chain as default rules
            // would leave the policy with a second default workflow.
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(rule.isDefaultApprovalWorkflow).toBe(true);
                expect(extractSubmitterEmails(rule)).toEqual([employee3Email, employee4Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('folds the removed members into the default workflow rules when handed a default workflow that routes differently', async () => {
            mockFetch.pause();

            // Given a rule-backed default workflow approved by the owner, and a default workflow approved by employee1 handed
            // over for it, the way a default workflow resolved from stale data would be
            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ''},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await createForwardApproveRules(policyID, [employee3Email], ownerEmail, 'default', true);
            await createForwardApproveRules(policyID, [employee2Email], employee3Email, 'custom');

            const defaultApprovalWorkflow = {
                members: [],
                approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                isDefault: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the custom workflow is deleted
            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then employee2 joins the rules that already declare the default workflow, because new rules declaring
            // themselves default would stand up a second default workflow next to them
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(rule.isDefaultApprovalWorkflow).toBe(true);
                expect(extractSubmitterEmails(rule)).toEqual([employee3Email, employee2Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('returns the removed members to only one default workflow when the rules declare two', async () => {
            mockFetch.pause();

            // Given rules declaring two default workflows, one approved by the default approver (owner) and one by
            // employee1, as rules saved before the backend refused a second default can
            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee4Email]: {email: employee4Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await createForwardApproveRules(policyID, [employee3Email], ownerEmail, 'ownerDefault', true);
            await createForwardApproveRules(policyID, [employee4Email], employee1Email, 'otherDefault', true);
            await createForwardApproveRules(policyID, [employee2Email], employee3Email, 'custom');

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the custom workflow is deleted, handing over a default workflow resolved from stale data that matches
            // neither of them
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                isDefault: false,
            };
            const staleApproverEmail = 'stale-approver@gmail.com';
            const defaultApprovalWorkflow = {members: [], approvers: [{email: staleApproverEmail, displayName: staleApproverEmail, isCircularReference: false}], isDefault: true};
            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then employee2 joins the default workflow approved by the default approver, and the other one keeps its members
            const rules = getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID);
            for (const ruleID of ['ownerDefault1', 'ownerDefault2']) {
                const rule = rules[ruleID];
                expect(rule ? extractSubmitterEmails(rule) : []).toEqual([employee3Email, employee2Email]);
            }
            for (const ruleID of ['otherDefault1', 'otherDefault2']) {
                const rule = rules[ruleID];
                expect(rule ? extractSubmitterEmails(rule) : []).toEqual([employee4Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('removes the rules that belong only to the workflow members', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                rules: {},
            };

            // Seed the existing [employee1] → [owner] workflow as rules in the collection.
            await createForwardApproveRules(policyID, [employee1Email], ownerEmail);

            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection());
            await waitForBatchedUpdates();

            // Both rules belonged only to the removed member, so no live rules remain for the policy.
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(0);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('returns false when the workflow only exists in the employee list so the caller can fall back', async () => {
            mockFetch.pause();

            const policyID = '987654321';
            const policy: Policy = {
                ...createRandomPolicy(2),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };

            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            expect(removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection())).toBe(false);
            await waitForBatchedUpdates();

            // Falling back to the employee-list command detaches the member from the removed approver.
            removeApprovalWorkflow(approvalWorkflow, policy);
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.[employee1Email]?.submitsTo).not.toBe(employee2Email);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('returns members with only employee list routing to an implicit default workflow on a policy with custom rules', async () => {
            mockFetch.pause();

            // Given an invited member with a custom approver but no rules, and another workflow that makes the policy rule-based
            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await createForwardApproveRules(policyID, [employee3Email], employee2Email, 'custom');

            const defaultApprovalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                isDefault: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When the invited member's workflow is deleted
            const didRemoveRules = removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then the rules backend handles the deletion without changing the unrelated custom workflow
            expect(didRemoveRules).toBe(true);
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(1);
            expect(getFetchMockCalls(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL)).toHaveLength(0);
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(4);
            const defaultRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow);
            expect(defaultRules).toHaveLength(2);
            for (const rule of defaultRules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email]);
            }
            for (const rule of rules.filter((customRule) => !customRule.isDefaultApprovalWorkflow)) {
                expect(extractSubmitterEmails(rule)).toEqual([employee3Email]);
            }

            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                rules: getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID),
            });
            const memberWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === employee1Email));
            expect(memberWorkflow?.isDefault).toBe(true);
            expect(memberWorkflow?.approvers.at(0)?.email).toBe(ownerEmail);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('lists the members of a workflow no rule covers in the rule-backed default workflow when it is deleted', async () => {
            mockFetch.pause();

            // Given a rule-backed default workflow approved by the owner, and employee1 in a workflow only employeeList
            // describes. The backend rejects employeeList routing changes once a policy's approvals are rule-based.
            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee2Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };
            await createForwardApproveRules(policyID, [employee3Email], ownerEmail, 'default', true);

            const defaultApprovalWorkflow = {
                members: [{email: employee3Email, displayName: employee3Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee2Email, displayName: employee2Email, isCircularReference: false}],
                isDefault: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When that workflow is deleted
            const didRemoveRules = removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then employee1 joins the default workflow's rules instead of the caller falling back to employeeList
            expect(didRemoveRules).toBe(true);
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee3Email, employee1Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('folds the removed workflow members into a rule-backed default workflow', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                // The default workflow was edited to approve through employee3, but employeeList still names the
                // owner. That is the state a removed member would fall back to without any rule covering them.
                approver: employee3Email,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };

            // Default workflow [employee1] → employee3 and a second workflow [employee2] → owner, both rule-backed.
            await createForwardApproveRules(policyID, [employee1Email], employee3Email, 'default', true);
            await createForwardApproveRules(policyID, [employee2Email], ownerEmail, 'second');

            const defaultApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Only the default workflow's own two rules survive, and they now cover employee2 as well.
            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee2Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('folds the removed members into a rule-backed default workflow whose rules do not declare themselves default', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: employee3Email,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                rules: {},
            };

            // Rules written before `isDefaultApprovalWorkflow` existed, so the default pair does not set it.
            await createForwardApproveRules(policyID, [employee1Email], employee3Email, 'default');
            await createForwardApproveRules(policyID, [employee2Email], ownerEmail, 'second');

            const defaultApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            const rules = await getActivePolicyRules(policyID);
            expect(rules).toHaveLength(2);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email, employee2Email]);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('leaves the removed members to the employee-list fallback when the default workflow has no rules', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [employee1Email]: {email: employee1Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
                rules: {},
            };

            // Only the workflow being removed is rule-backed. The default workflow still lives in employeeList,
            // and employee2 already submits to the default approver there.
            await createForwardApproveRules(policyID, [employee2Email], employee3Email);

            const defaultApprovalWorkflow = {
                members: [{email: employee1Email, displayName: employee1Email}],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // Writing rules for employee2 here would split them off from the employeeList-based default workflow.
            expect(await getActivePolicyRules(policyID)).toHaveLength(0);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('re-establishes the edited default workflow when its rules were dropped with their last submitter', async () => {
            mockFetch.pause();

            const policyID = '123456789';
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                // The default workflow was edited to approve through employee3, so employeeList still names the
                // previous approver everywhere.
                approver: employee3Email,
                owner: ownerEmail,
                employeeList: {
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [employee3Email]: {email: employee3Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
                rules: {},
            };

            // employee2 was the edited default workflow's last member, so moving them into a custom workflow
            // deleted the default's rules. Only the custom workflow's rules remain.
            await createForwardApproveRules(policyID, [employee2Email], employee1Email);

            const defaultApprovalWorkflow = {
                members: [],
                approvers: [{email: employee3Email, displayName: employee3Email, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {
                members: [{email: employee2Email, displayName: employee2Email}],
                approvers: [{email: employee1Email, displayName: employee1Email, isCircularReference: false}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: 'remove',
                originalApprovers: [],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            removeApprovalWorkflowRules(approvalWorkflow, policy, await getRulesCollection(), defaultApprovalWorkflow);
            await waitForBatchedUpdates();

            // No default rules survived to fold into, but employeeList still routes employee2 to the owner, so
            // the default route has to be written rather than assumed.
            const rules = await getActivePolicyRules(policyID);
            expect(rules.length).toBeGreaterThan(0);
            const forwardApprovers = rules
                .flatMap((rule) => Object.values(rule.actions))
                .filter((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)
                .map((action) => action.approver);
            expect(forwardApprovers).toEqual([employee3Email]);
            expect(forwardApprovers).not.toContain(ownerEmail);
            for (const rule of rules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee2Email]);
                expect(rule.isDefaultApprovalWorkflow).toBe(true);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('saveApprovalWorkflowsOnApproversRemoval', () => {
        const policyID = '123456789';
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
        const localeCompare = (a: string, b: string) => a.localeCompare(b);
        const buildMember = (email: string) => ({email, displayName: email});
        const buildApprover = (email: string) => ({email, displayName: email, isCircularReference: false});

        async function setUpPolicy(employeeList: Policy['employeeList'], approver: string) {
            const policy: Policy = {...createRandomPolicy(1), id: policyID, owner: ownerEmail, approver, employeeList, rules: {}};
            await Onyx.set(policyKey, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();
            return policy;
        }

        /** Set up a policy whose default workflow, saved as rules, goes through `approverEmails` for the owner and employees 1 to 3 */
        async function setUpDefaultWorkflowRules(approverEmails: string[]) {
            const emails = [ownerEmail, employee1Email, employee2Email, employee3Email];
            const role = (email: string) => (email === ownerEmail ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER);
            const policy = await setUpPolicy(Object.fromEntries(emails.map((email) => [email, {email, forwardsTo: '', role: role(email), submitsTo: ownerEmail}])), ownerEmail);
            const members = emails.map(buildMember);
            updateApprovalWorkflowRules({
                approvalWorkflow: {members, approvers: approverEmails.map(buildApprover), isDefault: true},
                initialApprovalWorkflow: {members, approvers: [buildApprover(ownerEmail)], isDefault: true},
                policy,
                rules: await getRulesCollection(),
            });
            await waitForBatchedUpdates();
        }

        /** The workflows the Workflows page builds from the policy's rules, without the members in `removedMemberEmails` */
        async function getWorkflows(removedMemberEmails: string[] = []) {
            const policy = await getOnyxValue(policyKey);
            const employeeList = Object.fromEntries(Object.entries(policy?.employeeList ?? {}).filter(([email]) => !removedMemberEmails.includes(email)));
            const rules = getApprovalWorkflowRulesForPolicy(await getRulesCollection(), policyID);
            return convertApprovalWorkflowRulesToWorkflows({policy: policy && {...policy, employeeList}, personalDetails: {}, localeCompare, rules}).approvalWorkflows;
        }

        /** Remove `removedMemberEmails` from the rules-based workflows the page shows */
        async function removeApprovers(removedMemberEmails: string[]) {
            saveApprovalWorkflowsOnApproversRemoval({
                policy: await getOnyxValue(policyKey),
                approvalWorkflows: await getWorkflows(),
                removedMemberEmails,
                ownerEmail,
                rules: await getRulesCollection(),
                shouldUseApprovalWorkflowRules: true,
            });
            await waitForBatchedUpdates();
        }

        /** Whether a rule still routes a report to `email` or acts on a report sent to them */
        async function doRulesRouteThrough(email: string) {
            const rules = await getActivePolicyRules(policyID);
            return rules.some((rule) => Object.values(rule.actions).some((action) => action.approver === email) || JSON.stringify(rule.filters).includes(`"right":"${email}"`));
        }

        describe('when the workflows are saved as rules', () => {
            // Keep the optimistic rules in Onyx, as they are before the backend answers
            beforeEach(() => mockFetch.pause());
            afterEach(async () => {
                await mockFetch.resume();
                await waitForBatchedUpdates();
            });

            it('saves the shortened default workflow as rules, so the owner is its only approver', async () => {
                // Given a default workflow saved as rules where employee1 approves first and the owner approves last
                await setUpDefaultWorkflowRules([employee1Email, ownerEmail]);

                // When employee1 is removed from the workspace
                await removeApprovers([employee1Email]);

                // Then no rule names employee1. Before, one did, and once the backend put the owner in employee1's place, the
                // owner forwarded to the owner and showed up as both first and final approver.
                expect(await doRulesRouteThrough(employee1Email)).toBe(false);
                expect((await getWorkflows([employee1Email])).find((workflow) => workflow.isDefault)?.approvers.map(({email}) => email)).toEqual([ownerEmail]);
                expect((await getOnyxValue(policyKey))?.approver).toBe(ownerEmail);
            });

            it('saves each removal against the rules the previous one left when several approvers are removed at once', async () => {
                // Given a default workflow saved as rules that goes through employee1, then employee2, then the owner
                await setUpDefaultWorkflowRules([employee1Email, employee2Email, ownerEmail]);

                // When both are removed together, which saves the default workflow once for each of them
                await removeApprovers([employee1Email, employee2Email]);

                // Then the second save doesn't write back the rules the first one replaced
                expect(await doRulesRouteThrough(employee1Email)).toBe(false);
                expect(await doRulesRouteThrough(employee2Email)).toBe(false);
                expect((await getWorkflows([employee1Email, employee2Email])).find((workflow) => workflow.isDefault)?.approvers.map(({email}) => email)).toEqual([ownerEmail]);
            });

            it('keeps the members of a removed workflow in the default workflow when a later removal in the same batch saves it', async () => {
                // Given a default workflow through employee2 then the owner, and a workflow for employee3 that only employee1 approves
                await setUpDefaultWorkflowRules([employee2Email, ownerEmail]);
                updateApprovalWorkflowRules({
                    approvalWorkflow: {members: [buildMember(employee3Email)], approvers: [buildApprover(employee1Email)], isDefault: false},
                    initialApprovalWorkflow: {members: [], approvers: [buildApprover(employee1Email)], isDefault: false},
                    policy: await getOnyxValue(policyKey),
                    rules: await getRulesCollection(),
                });
                await waitForBatchedUpdates();

                // When both approvers are removed together, so employee3 joins the default workflow before it is saved without employee2
                await removeApprovers([employee1Email, employee2Email]);

                // Then employee3 stays in the default workflow. Before, the save of the default workflow left employee3 on the old
                // chain through employee2, which turned into "the owner forwards to the owner".
                expect(await doRulesRouteThrough(employee2Email)).toBe(false);
                const workflows = await getWorkflows([employee1Email, employee2Email]);
                expect(workflows).toHaveLength(1);
                expect(workflows.at(0)?.approvers.map(({email}) => email)).toEqual([ownerEmail]);
                expect(workflows.at(0)?.members.map(({email}) => email)).toContain(employee3Email);
            });

            it('keeps a workflow only the owner approves when the removed approver is not in it', async () => {
                // Given a default workflow that employee1 approves, a workflow for employee3 that only the owner approves, and a
                // workflow for employee1 that only employee2 approves, so employee2 approves through rules alone
                await setUpDefaultWorkflowRules([employee1Email]);
                for (const [memberEmail, approverEmail] of [
                    [employee3Email, ownerEmail],
                    [employee1Email, employee2Email],
                ]) {
                    updateApprovalWorkflowRules({
                        approvalWorkflow: {members: [buildMember(memberEmail)], approvers: [buildApprover(approverEmail)], isDefault: false},
                        initialApprovalWorkflow: {members: [], approvers: [buildApprover(approverEmail)], isDefault: false},
                        policy: await getOnyxValue(policyKey),
                        rules: await getRulesCollection(),
                    });
                    await waitForBatchedUpdates();
                }

                // When employee2 is removed from the workspace
                await removeApprovers([employee2Email]);

                // Then employee3's reports still go to the owner. Before, the removal also dropped the owner's workflow and moved
                // employee3 to the default workflow, which employee1 approves.
                expect(await doRulesRouteThrough(employee2Email)).toBe(false);
                const workflows = await getWorkflows([employee2Email]);
                const employee3Workflow = workflows.find((workflow) => workflow.members.some(({email}) => email === employee3Email));
                expect(employee3Workflow?.isDefault).toBeFalsy();
                expect(employee3Workflow?.approvers.map(({email}) => email)).toEqual([ownerEmail]);
            });

            it('saves the removal of several approvers in one request, so a failure brings back the rules from before', async () => {
                // Given a default workflow saved as rules that goes through employee1, then employee2, then the owner
                // that the backend has saved
                await setUpDefaultWorkflowRules([employee1Email, employee2Email, ownerEmail]);
                await mockFetch.resume();
                await waitForBatchedUpdates();
                const rulesBeforeRemoval = await getActivePolicyRules(policyID);
                const setApprovalWorkflowCallCount = getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW).length;

                // When both are removed together and the request fails
                mockFetch.fail();
                await removeApprovers([employee1Email, employee2Email]);
                mockFetch.succeed();

                // Then the removal went out as a single request. Before, each removal sent its own, and the second one rolled back to
                // rules the first one only expected to save, so a rule the backend never saved came back.
                expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(setApprovalWorkflowCallCount + 1);

                // And once the admin dismisses the error, the rules are the ones from before the removal
                clearApprovalWorkflowRulesErrors({members: [ownerEmail, employee1Email, employee2Email, employee3Email].map(buildMember), rules: await getRulesCollection()});
                await waitForBatchedUpdates();
                const stripOfflineFields = (policyRules: Awaited<ReturnType<typeof getActivePolicyRules>>) => policyRules.map(({pendingAction, errors, ...rule}) => rule);
                expect(stripOfflineFields(await getActivePolicyRules(policyID))).toEqual(stripOfflineFields(rulesBeforeRemoval));
            });

            it('removes a workflow on employee settings only after the request that deletes the last rules', async () => {
                // Given the policy's only rules, which send employee3's reports to employee1, and a workflow on employee settings where
                // the owner submits to employee2
                const role = (email: string) => (email === ownerEmail ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER);
                const policy = await setUpPolicy(
                    Object.fromEntries(
                        [ownerEmail, employee1Email, employee2Email, employee3Email].map((email) => [
                            email,
                            {email, forwardsTo: '', role: role(email), submitsTo: email === ownerEmail ? employee2Email : ownerEmail},
                        ]),
                    ),
                    ownerEmail,
                );
                updateApprovalWorkflowRules({
                    approvalWorkflow: {members: [buildMember(employee3Email)], approvers: [buildApprover(employee1Email)], isDefault: false},
                    initialApprovalWorkflow: {members: [], approvers: [buildApprover(employee1Email)], isDefault: false},
                    policy,
                    rules: await getRulesCollection(),
                });
                await mockFetch.resume();
                await waitForBatchedUpdates();
                const callCountBeforeRemoval = jest.mocked(globalThis.fetch).mock.calls.length;

                // When employee1 and employee2 are removed together, so the first removal deletes the last rules and the second
                // removes the owner's workflow on employee settings
                await removeApprovers([employee1Email, employee2Email]);

                // Then the workflow on employee settings is removed after the rules are deleted. Before, it was removed first, while
                // the old rules still existed, and the backend rejected the change to employee settings.
                const callsAfterRemoval = jest.mocked(globalThis.fetch).mock.calls.slice(callCountBeforeRemoval);
                const findCommandIndex = (command: WriteCommand) => {
                    const commandCalls = getFetchMockCalls(command);
                    return callsAfterRemoval.findIndex((call) => commandCalls.includes(call));
                };
                const setRulesIndex = findCommandIndex(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW);
                const removeApprovalIndex = findCommandIndex(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL);
                expect(setRulesIndex).toBeGreaterThanOrEqual(0);
                expect(removeApprovalIndex).toBeGreaterThan(setRulesIndex);
            });

            it('leaves a workflow with forks on its employee settings when an approver in it is removed', async () => {
                // Given a default workflow saved as rules that goes through employee1, then the owner, and a workflow on employee settings
                // for employee1 that goes through employee2, sends reports over 1,000.00 to employee3, then the owner, and forks at employee2
                await setUpDefaultWorkflowRules([employee1Email, ownerEmail]);
                await mockFetch.resume();
                await waitForBatchedUpdates();
                const forkedWorkflow = {
                    members: [buildMember(employee1Email)],
                    approvers: [{...buildApprover(employee2Email), forkBranches: [{approvers: []}]}, {...buildApprover(employee3Email), overLimitAmount: 100000}, buildApprover(ownerEmail)],
                    isDefault: false,
                };
                const setApprovalWorkflowCallCount = getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW).length;

                // When employee3, the optional over-limit approver, is removed from the workspace
                saveApprovalWorkflowsOnApproversRemoval({
                    policy: await getOnyxValue(policyKey),
                    approvalWorkflows: [...(await getWorkflows()), forkedWorkflow],
                    removedMemberEmails: [employee3Email],
                    ownerEmail,
                    rules: await getRulesCollection(),
                    shouldUseApprovalWorkflowRules: true,
                });
                await waitForBatchedUpdates();

                // Then the workflow isn't saved as rules. Rules would send every report along the approvers shown and drop the
                // routes its forks take.
                expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(setApprovalWorkflowCallCount);
            });

            it('leaves the workflows alone when none of the removed members approves reports', async () => {
                // Given a default workflow saved as rules that only the owner approves
                await setUpDefaultWorkflowRules([ownerEmail]);
                const setApprovalWorkflowCallCount = getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW).length;

                // When a member who approves nothing is removed
                await removeApprovers([employee2Email]);

                // Then nothing about the workflows is saved
                expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(setApprovalWorkflowCallCount);
            });
        });

        it.each([
            ['the workflows are not saved as rules', false],
            ['the workflows could be saved as rules but the policy has none yet', true],
        ])('keeps saving on employeeList when %s', async (_, shouldUseApprovalWorkflowRules) => {
            // Given a default workflow on employeeList where employee1 approves first and the owner approves last
            const policy = await setUpPolicy(
                {
                    [ownerEmail]: {email: ownerEmail, forwardsTo: '', role: CONST.POLICY.ROLE.ADMIN, submitsTo: employee1Email},
                    [employee1Email]: {email: employee1Email, forwardsTo: ownerEmail, role: CONST.POLICY.ROLE.USER, submitsTo: employee1Email},
                    [employee2Email]: {email: employee2Email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo: employee1Email},
                },
                employee1Email,
            );
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails: {}, localeCompare});

            // When employee1 is removed from the workspace
            saveApprovalWorkflowsOnApproversRemoval({policy, approvalWorkflows, removedMemberEmails: [employee1Email], ownerEmail, rules: {}, shouldUseApprovalWorkflowRules});
            await waitForBatchedUpdates();

            // Then the members submit to the owner through employeeList, which still routes this policy's reports, and no rules are written
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(0);
            const updatedPolicy = await getOnyxValue(policyKey);
            expect(updatedPolicy?.approver).toBe(ownerEmail);
            expect(updatedPolicy?.employeeList?.[employee2Email]?.submitsTo).toBe(ownerEmail);
        });
    });

    describe('saveFastEditApprovalWorkflow', () => {
        const policyID = '123456789';

        // [employee1, employee2] -> employee3, alongside the owner's default workflow
        const policy = createMock<Policy>({
            id: policyID,
            name: 'Test Workspace',
            role: 'admin',
            type: 'corporate',
            owner: ownerEmail,
            approver: ownerEmail,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail, forwardsTo: ''},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: employee3Email, forwardsTo: ''},
                [employee2Email]: {email: employee2Email, role: 'user', submitsTo: employee3Email, forwardsTo: ''},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: ownerEmail, forwardsTo: ''},
            },
        });

        const employee1Member = {email: employee1Email, displayName: employee1Email};
        const employee2Member = {email: employee2Email, displayName: employee2Email};
        const employee3Approver = {email: employee3Email, displayName: employee3Email, isCircularReference: false};

        function buildFastEditDraft(members: ApprovalWorkflowOnyx['members']): ApprovalWorkflowOnyx {
            return {
                members,
                originalMembers: [employee1Member, employee2Member],
                approvers: [employee3Approver],
                originalApprovers: [employee3Approver],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                isFastEdit: true,
            };
        }

        async function seed(approvalWorkflow: ApprovalWorkflowOnyx) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();
        }

        it.each([false, true])('promotes all visible members with rules enabled: %s, ignoring hidden staff', async (shouldUseApprovalWorkflowRules) => {
            // Given a customer workspace with hidden staff and every visible member selected in a quick edit
            mockFetch.pause();
            const staffEmail = 'guide@team.expensify.com';
            const policyWithStaff = {
                ...policy,
                employeeList: {...policy.employeeList, [staffEmail]: {email: staffEmail, submitsTo: ownerEmail}},
            };
            const everyMember = [employee1Member, employee2Member, {email: ownerEmail, displayName: ownerEmail}, {email: employee3Email, displayName: employee3Email}];
            const approvalWorkflow = buildFastEditDraft(everyMember);
            await seed(approvalWorkflow);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policyWithStaff);

            // When saving through the shared quick-edit action used by direct saves and invitation completion
            saveFastEditApprovalWorkflow({approvalWorkflow, policy: policyWithStaff, rules: {}, shouldUseApprovalWorkflowRules, currentUserLogin: ownerEmail});
            await waitForBatchedUpdates();

            // Then hidden staff do not prevent default promotion in either storage mode
            if (shouldUseApprovalWorkflowRules) {
                const rules = await getActivePolicyRules(policyID);
                expect(rules.some((rule) => rule.isDefaultApprovalWorkflow)).toBe(true);
            } else {
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.approver).toBe(employee3Email);
            }
            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('moves a deselected member back to the default approver and clears the draft', async () => {
            mockFetch.pause();

            // Given a "+N more" edit where employee2 was deselected
            const approvalWorkflow = buildFastEditDraft([employee1Member]);
            await seed(approvalWorkflow);

            // When the fast edit is saved
            saveFastEditApprovalWorkflow({approvalWorkflow, policy, rules: {}, shouldUseApprovalWorkflowRules: false});
            await waitForBatchedUpdates();

            // Then employee2 submits to the default approver again, employee1 stays put, and the draft is gone
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.[employee2Email]?.submitsTo).toBe(ownerEmail);
            expect(updatedPolicy?.employeeList?.[employee1Email]?.submitsTo).toBe(employee3Email);
            await expect(getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).resolves.toBeUndefined();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('clears the draft even when nothing changed', async () => {
            mockFetch.pause();

            // Given a "+N more" edit saved with the original members, so updateApprovalWorkflow exits before its optimistic data
            const approvalWorkflow = buildFastEditDraft([employee1Member, employee2Member]);
            await seed(approvalWorkflow);

            // When the fast edit is saved
            saveFastEditApprovalWorkflow({approvalWorkflow, policy, rules: {}, shouldUseApprovalWorkflowRules: false});
            await waitForBatchedUpdates();

            // Then the draft is still cleared, so the next "+N more" starts clean
            await expect(getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).resolves.toBeUndefined();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('drops a deselected member from the workflow rules when the workflow is saved as rules', async () => {
            mockFetch.pause();

            // Given the [employee1, employee2] -> employee3 workflow stored as rules, and a "+N more" edit where employee2 was deselected,
            // with the owner's default workflow on the draft the way the workflows page stores it
            await createForwardApproveRules(policyID, [employee1Email, employee2Email], employee3Email);
            const defaultApprovalWorkflow = {
                members: [
                    {email: ownerEmail, displayName: ownerEmail},
                    {email: employee3Email, displayName: employee3Email},
                ],
                approvers: [{email: ownerEmail, displayName: ownerEmail, isCircularReference: false}],
                isDefault: true,
            };
            const approvalWorkflow = {...buildFastEditDraft([employee1Member]), defaultApprovalWorkflow};
            await seed(approvalWorkflow);

            // When the fast edit is saved as rules
            saveFastEditApprovalWorkflow({approvalWorkflow, policy, rules: await getRulesCollection(), shouldUseApprovalWorkflowRules: true});
            await waitForBatchedUpdates();

            // Then the rules that route to employee3 only list employee1 as a submitter, every rule of the default workflow
            // lists employee2 so their reports go to the owner, and the draft is gone
            const rules = await getActivePolicyRules(policyID);
            const workflowRules = rules.filter((rule) => Object.values(rule.actions).some((action) => action.approver === employee3Email));
            expect(workflowRules.length).toBeGreaterThan(0);
            for (const rule of workflowRules) {
                expect(extractSubmitterEmails(rule)).toEqual([employee1Email]);
            }
            const defaultRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow);
            expect(defaultRules.length).toBeGreaterThan(0);
            for (const rule of defaultRules) {
                expect(extractSubmitterEmails(rule)).toContain(employee2Email);
            }
            await expect(getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).resolves.toBeUndefined();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('lists every member once when selecting everyone makes the workflow the default one', async () => {
            mockFetch.pause();

            // Given the workflow of employee1 and employee2 approved by employee3, and the owner's default workflow of the owner and employee3,
            // both stored as rules, and a "+N more" edit selecting every member
            await createForwardApproveRules(policyID, [employee1Email, employee2Email], employee3Email);
            await createForwardApproveRules(policyID, [ownerEmail, employee3Email], ownerEmail, 'default', true);
            const everyMember = [employee1Member, employee2Member, {email: ownerEmail, displayName: ownerEmail}, {email: employee3Email, displayName: employee3Email}];
            const approvalWorkflow = buildFastEditDraft(everyMember);
            await seed(approvalWorkflow);

            // When the fast edit is saved as rules, making the workflow the default one
            saveFastEditApprovalWorkflow({approvalWorkflow, policy, rules: await getRulesCollection(), shouldUseApprovalWorkflowRules: true});
            await waitForBatchedUpdates();

            // Then every rule lists each member once, since the members who just joined from the old default workflow are not added again.
            // extractSubmitterEmails drops repeats, so the `from` list is read as saved.
            const getSavedSubmitters = (node: unknown): unknown[] => {
                if (!node || typeof node !== 'object') {
                    return [];
                }
                const {left, right} = node as {left?: unknown; right?: unknown};
                if (left === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM) {
                    return Array.isArray(right) ? right : [right];
                }
                return [...getSavedSubmitters(left), ...getSavedSubmitters(right)];
            };
            const rules = await getActivePolicyRules(policyID);
            expect(rules.length).toBeGreaterThan(0);
            for (const rule of rules) {
                const submitters = getSavedSubmitters(rule.filters);
                expect(submitters).toHaveLength(new Set(submitters).size);
            }

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('saving the default workflow when rules flagged as the default list submitters it does not show', () => {
        const policyID = '123456789';
        const approverK = 'approverk@gmail.com';
        const approverE = 'approvere@gmail.com';
        const approverX = 'approverx@gmail.com';
        const branchMember = 'branch@gmail.com';
        const visibleMembers = ['member1@gmail.com', 'member2@gmail.com', 'member3@gmail.com', 'member4@gmail.com', 'member5@gmail.com'];
        const legacyMembers = ['legacy1@gmail.com', 'legacy2@gmail.com'];
        const removedMembers = Array.from({length: 10}, (_, index) => `removed${index + 1}@gmail.com`);
        const importJunkRow = '#n/a';

        type FixtureRule = {
            trigger: typeof CONST.RULES.TRIGGERS.REPORT_SUBMIT | typeof CONST.RULES.TRIGGERS.REPORT_APPROVE;
            submitters: string[];

            /** The approver a `ReportApprove` rule fires for */
            to?: string;

            /** The approver the rule forwards to, or none when it approves the report */
            forwardTo?: string;
        };

        /** Store a rule flagged as part of the default workflow, the way rules saved before the backend refused a second default can look */
        async function setDefaultFlaggedRule(ruleID: string, {trigger, submitters, to, forwardTo}: FixtureRule) {
            const submitterFilter = {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: submitters};
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`, {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: policyID,
                triggers: indexMap(trigger),
                filters: to
                    ? {
                          operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                          left: submitterFilter,
                          right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: to},
                      }
                    : submitterFilter,
                actions: indexMap(forwardTo ? {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: forwardTo} : {name: CONST.RULES.ACTIONS.APPROVE_REPORT}),
                isDefaultApprovalWorkflow: true,
            });
        }

        function buildEmployee(email: string, submitsTo = approverK) {
            return [email, {email, forwardsTo: '', role: CONST.POLICY.ROLE.USER, submitsTo}] as const;
        }

        /** The policy's rules once the optimistic save is applied, which is the sent diff applied to the existing rules */
        async function getSavedRules() {
            return getActivePolicyRules(policyID);
        }

        function isDefaultSubmitRule(rule: ApprovalWorkflowRule) {
            return !!rule.isDefaultApprovalWorkflow && Object.values(rule.triggers).includes(CONST.RULES.TRIGGERS.REPORT_SUBMIT);
        }

        function getForwardApprover(rule: ApprovalWorkflowRule) {
            return Object.values(rule.actions).find((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)?.approver;
        }

        function getWorkflows(policy: Policy, rules: Awaited<ReturnType<typeof getRulesCollection>>) {
            return convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: {},
                localeCompare: (a: string, b: string) => a.localeCompare(b),
                currentUserLogin: ownerEmail,
                rules: getApprovalWorkflowRulesForPolicy(rules, policyID),
            }).approvalWorkflows;
        }

        /**
         * The default submit rule forwards to approverK. Its "approverK approves" step lists the visible members, while the
         * "approverK forwards to approverE" and "approverE approves" steps list branchMember, every rule flagged as the default.
         * Members removed from the policy and a junk row from a spreadsheet import stay listed in the rules.
         */
        async function setUpBranchedDefaultWorkflow(): Promise<Policy> {
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: approverK,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: Object.fromEntries([
                    ...visibleMembers.map((email) => buildEmployee(email)),
                    ...legacyMembers.map((email) => buildEmployee(email)),
                    buildEmployee(branchMember),
                    buildEmployee(approverK, ''),
                    buildEmployee(approverE, ''),
                ]),
                rules: {},
            };
            await setDefaultFlaggedRule('S1', {
                trigger: CONST.RULES.TRIGGERS.REPORT_SUBMIT,
                submitters: [...removedMembers, importJunkRow, ...visibleMembers, branchMember],
                forwardTo: approverK,
            });
            await setDefaultFlaggedRule('A1', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: [...removedMembers.slice(0, 7), importJunkRow, ...visibleMembers], to: approverK});
            await setDefaultFlaggedRule('A2', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: [...removedMembers.slice(7), branchMember], to: approverK, forwardTo: approverE});
            await setDefaultFlaggedRule('A3', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: [...removedMembers.slice(7), branchMember], to: approverE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();
            return policy;
        }

        async function expectBranchMemberOnUnflaggedRules(policy: Policy) {
            const branchMemberRules = (await getSavedRules()).filter((rule) => extractSubmitterEmails(rule).includes(branchMember));
            expect(branchMemberRules.length).toBeGreaterThan(0);
            expect(branchMemberRules.some((rule) => rule.isDefaultApprovalWorkflow)).toBe(false);
            const branchWorkflow = getWorkflows(policy, await getRulesCollection()).find((workflow) => workflow.members.some((member) => member.email === branchMember));
            expect(branchWorkflow?.isDefault).toBe(false);
            expect(branchWorkflow?.approvers.map((approver) => approver.email)).toEqual([approverK, approverE]);
        }

        it('leaves a single default submit rule when the default approver changes', async () => {
            mockFetch.pause();

            // Given the branched default workflow, where the page shows branchMember in a workflow of their own
            const policy = await setUpBranchedDefaultWorkflow();
            const workflows = getWorkflows(policy, await getRulesCollection());
            const defaultWorkflow = workflows.find((workflow) => workflow.isDefault);
            expect(defaultWorkflow?.members.map((member) => member.email).sort()).toEqual([...visibleMembers, ...legacyMembers].sort());
            expect(defaultWorkflow?.approvers.map((approver) => approver.email)).toEqual([approverK]);
            if (!defaultWorkflow) {
                return;
            }

            // When the default workflow's approver changes from approverK to approverE
            updateApprovalWorkflowRules({
                approvalWorkflow: {...defaultWorkflow, approvers: [{email: approverE, displayName: approverE, isCircularReference: false}]},
                initialApprovalWorkflow: defaultWorkflow,
                policy,
                rules: await getRulesCollection(),
                currentUserLogin: ownerEmail,
            });
            await waitForBatchedUpdates();

            // Then a single default submit rule is left, forwarding to approverE every submitter the default rules listed but branchMember
            const rules = await getSavedRules();
            const expectedSubmitters = [...visibleMembers, ...legacyMembers, ...removedMembers, importJunkRow].sort();
            const defaultSubmitRules = rules.filter(isDefaultSubmitRule);
            expect(defaultSubmitRules).toHaveLength(1);
            expect(defaultSubmitRules.map(getForwardApprover)).toEqual([approverE]);
            expect(defaultSubmitRules.map((rule) => extractSubmitterEmails(rule).sort())).toEqual([expectedSubmitters]);

            // And approverE approves the reports of those same submitters
            const defaultApproveRules = rules.filter((rule) => rule.isDefaultApprovalWorkflow && !isDefaultSubmitRule(rule));
            expect(defaultApproveRules).toHaveLength(1);
            expect(defaultApproveRules.map(getForwardApprover)).toEqual([undefined]);
            expect(defaultApproveRules.map((rule) => extractSubmitterEmails(rule).sort())).toEqual([expectedSubmitters]);

            // And branchMember keeps being routed through approverK and approverE, on rules not flagged as the default
            await expectBranchMemberOnUnflaggedRules(policy);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('leaves a single default submit rule when only a second approver is added to the default workflow', async () => {
            mockFetch.pause();

            // Given the branched default workflow
            const policy = await setUpBranchedDefaultWorkflow();
            const defaultWorkflow = getWorkflows(policy, await getRulesCollection()).find((workflow) => workflow.isDefault);
            if (!defaultWorkflow) {
                throw new Error('The page shows no default workflow');
            }

            // When approverX is added as the default workflow's second approver
            updateApprovalWorkflowRules({
                approvalWorkflow: {...defaultWorkflow, approvers: [...defaultWorkflow.approvers, {email: approverX, displayName: approverX, isCircularReference: false}]},
                initialApprovalWorkflow: defaultWorkflow,
                policy,
                rules: await getRulesCollection(),
                currentUserLogin: ownerEmail,
            });
            await waitForBatchedUpdates();

            // Then a single default submit rule is left, still forwarding to approverK
            const defaultSubmitRules = (await getSavedRules()).filter(isDefaultSubmitRule);
            expect(defaultSubmitRules).toHaveLength(1);
            expect(defaultSubmitRules.map(getForwardApprover)).toEqual([approverK]);
            expect(defaultSubmitRules.flatMap(extractSubmitterEmails)).not.toContain(branchMember);

            // And branchMember is split off onto rules not flagged as the default, with the same approvers
            await expectBranchMemberOnUnflaggedRules(policy);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('leaves a single default submit rule when a fast edit selects every member', async () => {
            mockFetch.pause();

            // Given the default workflow of member1 and removed members, approved by approverK, where some removed members are only on
            // a branch through approverE, and member2 in a workflow approved by approverX
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: approverK,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: Object.fromEntries([buildEmployee('member1@gmail.com'), buildEmployee('member2@gmail.com', approverX)]),
                rules: {},
            };
            await setDefaultFlaggedRule('S1', {trigger: CONST.RULES.TRIGGERS.REPORT_SUBMIT, submitters: ['member1@gmail.com', ...removedMembers], forwardTo: approverK});
            await setDefaultFlaggedRule('A1', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: ['member1@gmail.com', ...removedMembers.slice(0, 7)], to: approverK});
            await setDefaultFlaggedRule('A2', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: removedMembers.slice(7), to: approverK, forwardTo: approverE});
            await setDefaultFlaggedRule('A3', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: removedMembers.slice(7), to: approverE});
            await createForwardApproveRules(policyID, ['member2@gmail.com'], approverX, 'custom');
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When a "+N more" edit of approverX's workflow selects every member, which makes it the default workflow
            const member2 = {email: 'member2@gmail.com', displayName: 'member2@gmail.com'};
            const approverXApprover = {email: approverX, displayName: approverX, isCircularReference: false};
            saveFastEditApprovalWorkflow({
                approvalWorkflow: {
                    members: [member2, {email: 'member1@gmail.com', displayName: 'member1@gmail.com'}],
                    originalMembers: [member2],
                    approvers: [approverXApprover],
                    originalApprovers: [approverXApprover],
                    availableMembers: [],
                    usedApproverEmails: [],
                    isDefault: false,
                    action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                    isFastEdit: true,
                },
                policy,
                rules: await getRulesCollection(),
                shouldUseApprovalWorkflowRules: true,
                currentUserLogin: ownerEmail,
            });
            await waitForBatchedUpdates();

            // Then a single default submit rule is left, forwarding everyone, the removed members included, to approverX
            const defaultSubmitRules = (await getSavedRules()).filter(isDefaultSubmitRule);
            expect(defaultSubmitRules).toHaveLength(1);
            expect(defaultSubmitRules.map(getForwardApprover)).toEqual([approverX]);
            expect(defaultSubmitRules.map((rule) => extractSubmitterEmails(rule).sort())).toEqual([['member1@gmail.com', 'member2@gmail.com', ...removedMembers].sort()]);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('leaves a single default submit rule when an import gives every member a new approver', async () => {
            mockFetch.pause();

            // Given the default workflow of member1 and removed members, approved by approverK
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: approverK,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: Object.fromEntries([buildEmployee('member1@gmail.com')]),
                rules: {},
            };
            await setDefaultFlaggedRule('S1', {trigger: CONST.RULES.TRIGGERS.REPORT_SUBMIT, submitters: ['member1@gmail.com', ...removedMembers], forwardTo: approverK});
            await setDefaultFlaggedRule('A1', {trigger: CONST.RULES.TRIGGERS.REPORT_APPROVE, submitters: ['member1@gmail.com', ...removedMembers], to: approverK});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: '123456789'});
            await waitForBatchedUpdates();

            // When an import adds member2 and gives both members approverX as their approver
            importApprovalWorkflowRules({
                policy,
                rules: await getRulesCollection(),
                members: [
                    {email: 'member1@gmail.com', approvers: [{email: approverX}]},
                    {email: 'member2@gmail.com', approvers: [{email: approverX}]},
                ],
                addedMemberEmails: ['member2@gmail.com'],
                currentUserLogin: ownerEmail,
            });
            await waitForBatchedUpdates();

            // Then a single default submit rule is left, forwarding everyone, the removed members included, to approverX
            const defaultSubmitRules = (await getSavedRules()).filter(isDefaultSubmitRule);
            expect(defaultSubmitRules).toHaveLength(1);
            expect(defaultSubmitRules.map(getForwardApprover)).toEqual([approverX]);
            expect(defaultSubmitRules.map((rule) => extractSubmitterEmails(rule).sort())).toEqual([['member1@gmail.com', 'member2@gmail.com', ...removedMembers].sort()]);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('Merge HR manager mode', () => {
        const finalApproverEmail = ownerEmail;

        function buildMergeHRManagerPolicy(employeeList: PolicyType['employeeList']): PolicyType {
            return createMock<PolicyType>({
                id: generatePolicyID(),
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                        config: {integration: 'bamboohr', approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER, finalApprover: finalApproverEmail, groups: []},
                    },
                },
                employeeList,
            });
        }

        function getSentEmployees(command: WriteCommand): unknown {
            const requestBody = getFetchMockCalls(command).at(0)?.[1]?.body;
            const employees = requestBody instanceof FormData ? requestBody.get('employees') : null;
            return typeof employees === 'string' ? JSON.parse(employees) : undefined;
        }

        it('rebuilds the chain as the picked approver followed by the HR final approver', async () => {
            // Given a workflow whose synced manager is employee2, followed by the HR final approver
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail, forwardsTo: employee3Email},
                [employee2Email]: {email: employee2Email, role: 'user', submitsTo: ownerEmail, forwardsTo: ownerEmail},
            });
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: employee2Email, displayName: employee2Email},
                    {email: finalApproverEmail, displayName: finalApproverEmail},
                ],
            };
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin picks employee1, whose own employee settings forward to employee3
            setApprovalWorkflowApprover({
                approver: {email: employee1Email, displayName: employee1Email},
                approverIndex: 0,
                policy,
                currentApprovalWorkflow,
                personalDetailsByEmail: {},
                shouldUseApprovalWorkflowRules: false,
            });
            await waitForBatchedUpdates();

            // Then the final approver from the HR settings follows them, not employee1's own route
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers.map((approver) => approver?.email)).toEqual([employee1Email, finalApproverEmail]);
        });

        it('sends the manual flag for a moved member and leaves the default approver and approval mode alone', async () => {
            // Given employee3 synced to employee2, on the default workflow of a Merge HR manager-mode workspace
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail, forwardsTo: ownerEmail},
                [employee2Email]: {email: employee2Email, role: 'user', submitsTo: ownerEmail, forwardsTo: ownerEmail},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: employee2Email},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the admin moves employee3 to employee1 on a card that also counts as the default one
            updateApprovalWorkflow(
                {
                    members: [{email: employee3Email, displayName: employee3Email}],
                    approvers: [
                        {email: employee1Email, displayName: employee1Email},
                        {email: finalApproverEmail, displayName: finalApproverEmail},
                    ],
                    isDefault: true,
                },
                [],
                [],
                policy,
            );
            await waitForBatchedUpdates();

            // Then employee3 is sent as manual, no default approver change goes out, and the HR sync's approval mode stays
            const sentEmployees = getSentEmployees(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL);
            expect(sentEmployees).toEqual(expect.arrayContaining([expect.objectContaining({email: employee3Email, submitsTo: employee1Email, isApproverManual: true})]));
            const requestBody = getFetchMockCalls(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL).at(0)?.[1]?.body;
            expect(requestBody instanceof FormData ? requestBody.get('defaultApprover') : null).toBeNull();
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
            expect(updatedPolicy?.employeeList?.[employee3Email]).toMatchObject({isApproverManual: true, hrApprover: employee2Email});
        });

        it('creates a default workflow without changing the default approver and marks its members manual', async () => {
            // Given employee3 synced to employee2 in a Merge HR manager-mode workspace
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail, forwardsTo: ownerEmail},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: employee2Email},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the admin creates a default workflow that routes employee3 to employee1
            createApprovalWorkflow({
                approvalWorkflow: {
                    members: [{email: employee3Email, displayName: employee3Email}],
                    approvers: [
                        {email: employee1Email, displayName: employee1Email},
                        {email: finalApproverEmail, displayName: finalApproverEmail},
                    ],
                    isDefault: true,
                },
                policy,
                addExpenseApprovalsTaskReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the policy's default approver stays with the HR sync, and employee3 no longer follows it
            const requestBody = getFetchMockCalls(WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL).at(0)?.[1]?.body;
            expect(requestBody instanceof FormData ? requestBody.get('defaultApprover') : null).toBeNull();
            expect(getSentEmployees(WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL)).toEqual(
                expect.arrayContaining([expect.objectContaining({email: employee3Email, submitsTo: employee1Email, isApproverManual: true, hrApprover: employee2Email})]),
            );
        });

        it('marks the members of a removed workflow manual so the sync does not move them back', async () => {
            // Given employee3, synced to employee2, on a workflow the admin built
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: employee4Email},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: employee2Email},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the admin removes the workflow
            removeApprovalWorkflow(
                {
                    members: [{email: employee3Email, displayName: employee3Email}],
                    approvers: [
                        {email: employee2Email, displayName: employee2Email},
                        {email: finalApproverEmail, displayName: finalApproverEmail},
                    ],
                    isDefault: false,
                },
                policy,
            );
            await waitForBatchedUpdates();

            // Then employee3 falls back to the HR final approver and keeps the approver the sync last set, for switching back later
            expect(getSentEmployees(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL)).toEqual(
                expect.arrayContaining([expect.objectContaining({email: employee3Email, submitsTo: '', isApproverManual: true, hrApprover: employee2Email})]),
            );
            const updatedEmployee = (await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`))?.employeeList?.[employee3Email];
            expect(updatedEmployee).toMatchObject({submitsTo: finalApproverEmail, isApproverManual: true, hrApprover: employee2Email});
        });

        it('sends a manual member back to their HR approver and clears the flag', async () => {
            // Given employee3, moved by hand from employee2 to employee1
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail},
                [employee2Email]: {email: employee2Email, role: 'user', submitsTo: ownerEmail},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: employee1Email, isApproverManual: true, hrApprover: employee2Email},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the admin switches them back to their HR manager
            resetMemberApproverToHR(policy, employee3Email);
            await waitForBatchedUpdates();

            // Then they submit to employee2 again, the request clears the flag, and Onyx drops both keys
            expect(getSentEmployees(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL)).toEqual([{email: employee3Email, submitsTo: employee2Email, isApproverManual: false}]);
            const updatedEmployee = (await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`))?.employeeList?.[employee3Email];
            expect(updatedEmployee?.submitsTo).toBe(employee2Email);
            expect(updatedEmployee?.isApproverManual).toBeUndefined();
            expect(updatedEmployee?.hrApprover).toBeUndefined();
        });

        it('sends a manual member to the HR final approver when their HR approver left the workspace', async () => {
            // Given employee3, whose HR manager is no longer a workspace member
            const policy = buildMergeHRManagerPolicy({
                [ownerEmail]: {email: ownerEmail, role: 'admin', submitsTo: ownerEmail},
                [employee1Email]: {email: employee1Email, role: 'user', submitsTo: ownerEmail},
                [employee3Email]: {email: employee3Email, role: 'user', submitsTo: employee1Email, isApproverManual: true, hrApprover: employee4Email},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the admin switches them back to their HR manager
            resetMemberApproverToHR(policy, employee3Email);
            await waitForBatchedUpdates();

            // Then they submit to the final approver, where the sync sends members without a manager
            expect(getSentEmployees(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL)).toEqual([{email: employee3Email, submitsTo: finalApproverEmail, isApproverManual: false}]);
        });
    });
});
