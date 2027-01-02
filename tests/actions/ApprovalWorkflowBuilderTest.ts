import {INITIAL_APPROVAL_WORKFLOW, calculateApprovers, isEmptyApprovalStep} from '@libs/WorkflowUtils';

import {
    addApprovalWorkflowStep,
    clearApprovalWorkflowConditionErrors,
    clearApprovalWorkflowStepApprover,
    removeApprovalBuilderStep,
    setApprovalBuilderApprover,
    setApprovalWorkflowStepCondition,
    validateApprovalBuilderWorkflow,
} from '@userActions/ApprovalWorkflowBuilder';

import {generatePolicyID} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalWorkflowOnyx, PersonalDetailsList, Policy as PolicyType} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {createGlobalFetchMock} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/WorkflowUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/WorkflowUtils'),
    calculateApprovers: jest.fn(),
}));

const calculateApproversMock = jest.mocked(calculateApprovers);

const employee1Email = 'test1@gmail.com';
const employee2Email = 'test2@gmail.com';
const employee3Email = 'test3@gmail.com';
const employee4Email = 'test4@gmail.com';
const ownerEmail = 'owner@gmail.com';

describe('actions/ApprovalWorkflowBuilder', () => {
    /** The key a step's error is stored under in the approval workflow */
    function getStepErrorKey(stepIndex: number) {
        return `approver-${stepIndex}`;
    }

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
        Onyx.init({keys: ONYXKEYS});
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        jest.clearAllMocks();
        mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('approval workflow steps', () => {
        it('should add an empty step at the end of the workflow', async () => {
            // Given a workflow with one approver
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [{email: 'approver1@example.com', displayName: 'Approver 1'}],
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin adds a step
            addApprovalWorkflowStep(currentApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then the workflow ends with a step that has no approver yet, for the admin to fill
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toHaveLength(2);
            expect(isEmptyApprovalStep(approvalWorkflow?.approvers.at(1))).toBe(true);
        });

        it('should keep a step in place, with its condition, when its approver is taken off it', async () => {
            // Given a workflow whose second step only gets the reports over $1,000.00, followed by another step
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: 'approver1@example.com', displayName: 'Approver 1'},
                    {email: 'approver2@example.com', displayName: 'Approver 2', overLimitAmount: 100000},
                    {email: 'approver3@example.com', displayName: 'Approver 3'},
                ],
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin takes the approver off the second step
            clearApprovalWorkflowStepApprover({approverIndex: 1, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            // Then the step stays where it is, still only for reports over $1,000.00, so the approver picked next keeps that condition
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toHaveLength(3);
            expect(isEmptyApprovalStep(approvalWorkflow?.approvers.at(1))).toBe(true);
            expect(approvalWorkflow?.approvers.at(1)?.overLimitAmount).toBe(100000);
            expect(approvalWorkflow?.approvers.at(2)?.email).toBe('approver3@example.com');
        });

        it('should set and remove the condition of a step, whether or not it has an approver', async () => {
            // Given a workflow with an approver on its first step and no approver yet on its second
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [{email: 'approver1@example.com', displayName: 'Approver 1'}, undefined],
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin gives both steps a condition
            setApprovalWorkflowStepCondition({approverIndex: 0, overLimitAmount: 50000, currentApprovalWorkflow});
            await waitForBatchedUpdates();
            const workflowWithFirstCondition = await getApprovalWorkflowState();
            setApprovalWorkflowStepCondition({approverIndex: 1, overLimitAmount: 100000, currentApprovalWorkflow: workflowWithFirstCondition ?? undefined});
            await waitForBatchedUpdates();

            // Then each step only gets the reports over its amount, and the empty step keeps its condition for the approver picked later
            const workflowWithConditions = await getApprovalWorkflowState();
            expect(workflowWithConditions?.approvers.at(0)).toEqual({email: 'approver1@example.com', displayName: 'Approver 1', overLimitAmount: 50000});
            expect(isEmptyApprovalStep(workflowWithConditions?.approvers.at(1))).toBe(true);
            expect(workflowWithConditions?.approvers.at(1)?.overLimitAmount).toBe(100000);

            // When the admin makes the empty step approve every report again
            setApprovalWorkflowStepCondition({approverIndex: 1, overLimitAmount: undefined, currentApprovalWorkflow: workflowWithConditions ?? undefined});
            await waitForBatchedUpdates();

            // Then the step is left with nothing set on it
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers.at(1)).toBeFalsy();
        });

        it("should clear the next step's amount error when a step's amount changes, since it was measured against the old amount", async () => {
            // Given the second step was flagged for an amount below the first step's, and the third for having no approver
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: 'approver1@example.com', displayName: 'Approver 1', overLimitAmount: 10000},
                    {email: 'approver2@example.com', displayName: 'Approver 2', overLimitAmount: 5000},
                    undefined,
                ],
                errors: {[getStepErrorKey(1)]: 'workflowsPage.overLimitAmountBelowPreviousApprover', [getStepErrorKey(2)]: 'common.error.fieldRequired'},
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin lowers the first step's amount
            setApprovalWorkflowStepCondition({approverIndex: 0, overLimitAmount: 4000, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            // Then the second step's amount error is gone, and the errors that don't depend on that amount stay
            const errors = (await getApprovalWorkflowState())?.errors;
            expect(errors?.['approver-1']).toBeUndefined();
            expect(errors?.['approver-2']).toBe('common.error.fieldRequired');

            // When the second step's amount changes, while the third step's error is not about an amount
            setApprovalWorkflowStepCondition({approverIndex: 1, overLimitAmount: 6000, currentApprovalWorkflow: (await getApprovalWorkflowState()) ?? undefined});
            await waitForBatchedUpdates();

            // Then the third step is still flagged
            expect((await getApprovalWorkflowState())?.errors?.['approver-2']).toBe('common.error.fieldRequired');
        });

        it('should clear only the condition errors, which Simple hides along with the conditions', async () => {
            // Given one step is flagged for its amount and another for having no approver
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [
                    {email: 'approver1@example.com', displayName: 'Approver 1', overLimitAmount: 10000},
                    {email: 'approver2@example.com', displayName: 'Approver 2', overLimitAmount: 5000},
                    undefined,
                ],
                errors: {[getStepErrorKey(1)]: 'workflowsPage.overLimitAmountBelowPreviousApprover', [getStepErrorKey(2)]: 'common.error.fieldRequired'},
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the admin switches to Simple
            clearApprovalWorkflowConditionErrors(currentApprovalWorkflow);
            await waitForBatchedUpdates();

            // Then the amount error is gone and the empty step is still flagged
            const errors = (await getApprovalWorkflowState())?.errors;
            expect(errors?.['approver-1']).toBeUndefined();
            expect(errors?.['approver-2']).toBe('common.error.fieldRequired');
        });
    });

    describe('removeApprovalBuilderStep', () => {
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
            removeApprovalBuilderStep({approverIndex: 1, currentApprovalWorkflow});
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

        it('should keep the steps before the removed one, even a step with no approver yet', async () => {
            // Given a workflow whose first step has no approver yet, followed by a step with one
            const currentApprovalWorkflow: ApprovalWorkflowOnyx = {
                ...INITIAL_APPROVAL_WORKFLOW,
                approvers: [undefined, {email: 'approver2@example.com', displayName: 'Approver 2'}],
            };
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, currentApprovalWorkflow);

            // When the second step is deleted
            removeApprovalBuilderStep({approverIndex: 1, currentApprovalWorkflow});
            await waitForBatchedUpdates();

            // Then the empty first step stays, since deleting a step only takes that step out
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toHaveLength(1);
            expect(isEmptyApprovalStep(approvalWorkflow?.approvers.at(0))).toBe(true);
        });
    });

    describe('validateApprovalBuilderWorkflow', () => {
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the save is blocked, flagging the empty slot and the missing members
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-0']).toBe('common.error.fieldRequired');
            expect(workflowState?.errors?.members).toBe('common.error.fieldRequired');

            // When a workflow with no approvers at all is saved
            validateApprovalBuilderWorkflow({...INITIAL_APPROVAL_WORKFLOW, members: [{email: employee1Email, displayName: employee1Email}]});
            await waitForBatchedUpdates();

            // Then it flags the empty Step 1 the editor shows
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.errors?.['approver-0']).toBe('common.error.fieldRequired');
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
            const isValid = validateApprovalBuilderWorkflow(approvalWorkflow);
            await waitForBatchedUpdates();

            // Then the repeated approver is flagged
            expect(isValid).toBe(false);
            const workflowState = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(workflowState?.errors?.['approver-1']).toBe('workflowsPage.approverCircularReference');
        });
    });

    describe('setApprovalBuilderApprover', () => {
        it('should do nothing without a workflow being edited', async () => {
            // Given no workflow being edited
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, null);

            // When an approver is picked or cleared
            setApprovalBuilderApprover({
                approver: {email: employee1Email, displayName: employee1Email},
                approverIndex: 0,
                policy: undefined,
                currentApprovalWorkflow: undefined,
                personalDetailsByEmail: {},
                shouldUseApprovalWorkflowRules: false,
            });
            clearApprovalWorkflowStepApprover({approverIndex: 0, currentApprovalWorkflow: undefined});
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
            setApprovalBuilderApprover({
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
            setApprovalBuilderApprover({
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
            // Given a workflow with no approvers yet, and requests held back so only the optimistic draft is read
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

            // When the admin picks the first approver
            setApprovalBuilderApprover({approver: newApprover, approverIndex, policy: fakePolicy, currentApprovalWorkflow, personalDetailsByEmail, shouldUseApprovalWorkflowRules: false});
            await waitForBatchedUpdates();

            // Then the approver is added without errors, and no chain is worked out from employee settings
            const approvalWorkflow = await getApprovalWorkflowState();
            expect(approvalWorkflow?.approvers).toEqual([{...newApprover, isCircularReference: false}]);
            expect(approvalWorkflow?.errors).toEqual({});
            expect(calculateApproversMock).not.toHaveBeenCalled();

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });
});
