import {act, render} from '@testing-library/react-native';

import type {SelectionListApprover} from '@components/ApproverSelectionList';
import ApproverSelectionList from '@components/ApproverSelectionList';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import Navigation from '@libs/Navigation/Navigation';
import {buildApprovalWorkflowRules, convertApprovalWorkflowRulesToWorkflows, convertPolicyEmployeesToApprovalWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';
import type * as WorkflowUtils from '@libs/WorkflowUtils';

import ChooseMemberApprovalWorkflow from '@pages/workspace/workflows/approvals/ChooseMemberApprovalWorkflow';
import WorkspaceWorkflowsApprovalsApproverPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage';

import {clearApprovalWorkflowStepApprover, selectApprovalWorkflowForEdit} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {mergePersonalDetailsList, setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails, localeCompare} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-approver-test-policy';
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_ACCOUNT_ID = 1;
const BOB_EMAIL = 'bob@example.com';
const BOB_ACCOUNT_ID = 2;
const ERIN_EMAIL = 'erin@example.com';
const ERIN_ACCOUNT_ID = 3;
const DAVE_EMAIL = 'dave@example.com';
const DAVE_ACCOUNT_ID = 4;
const REMOVED_EMAIL = 'removed@example.com';
const REMOVED_ACCOUNT_ID = 5;
let mockRhpRoutes: Array<{key: string; name: string}> = [];

// The tests read the rows the page hands the list and tap them through its callback, so the list itself renders nothing.
jest.mock('@components/ApproverSelectionList', () => jest.fn(() => null));
jest.mock('@pages/workspace/workflows/approvals/ChooseMemberApprovalWorkflow', () => jest.fn(() => null));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@libs/WorkflowUtils', () => {
    const actual = jest.requireActual<typeof WorkflowUtils>('@libs/WorkflowUtils');
    return {
        ...actual,
        convertPolicyEmployeesToApprovalWorkflows: jest.fn(actual.convertPolicyEmployeesToApprovalWorkflows),
        convertApprovalWorkflowRulesToWorkflows: jest.fn(actual.convertApprovalWorkflowRulesToWorkflows),
    };
});

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useNavigationState: () => mockRhpRoutes,
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

/** Bob approves Dave's reports and forwards to Erin, who still forwards to someone removed from the workspace. */
function buildEmployeeList(): PolicyEmployeeList {
    return {
        [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ADMIN_EMAIL},
        [BOB_EMAIL]: {email: BOB_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: ADMIN_EMAIL, forwardsTo: ERIN_EMAIL},
        [ERIN_EMAIL]: {email: ERIN_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: ADMIN_EMAIL, forwardsTo: REMOVED_EMAIL},
        [DAVE_EMAIL]: {email: DAVE_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: BOB_EMAIL},
    };
}

function buildPolicy(employeeList: PolicyEmployeeList): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ADMIN_EMAIL,
        approver: ADMIN_EMAIL,
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        preventSelfApproval: true,
        areWorkflowsEnabled: true,
        employeeList,
    });
}

function buildPersonalDetailsList(): PersonalDetailsList {
    return {
        [ADMIN_ACCOUNT_ID]: buildPersonalDetails(ADMIN_EMAIL, ADMIN_ACCOUNT_ID, 'admin'),
        [BOB_ACCOUNT_ID]: buildPersonalDetails(BOB_EMAIL, BOB_ACCOUNT_ID, 'bob'),
        [ERIN_ACCOUNT_ID]: buildPersonalDetails(ERIN_EMAIL, ERIN_ACCOUNT_ID, 'erin'),
        [DAVE_ACCOUNT_ID]: buildPersonalDetails(DAVE_EMAIL, DAVE_ACCOUNT_ID, 'dave'),
        [REMOVED_ACCOUNT_ID]: buildPersonalDetails(REMOVED_EMAIL, REMOVED_ACCOUNT_ID, 'removed'),
    };
}

/** Opens Bob > Erin > removed approver for editing, the way the Workflows page builds and selects it. */
async function editWorkflowWithRemovedApprover() {
    const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
        policy: buildPolicy(buildEmployeeList()),
        personalDetails: buildPersonalDetailsList(),
        localeCompare,
        currentUserLogin: ADMIN_EMAIL,
        hasLoadedMembers: true,
    });
    const workflow = approvalWorkflows.find((approvalWorkflow) => approvalWorkflow.approvers.at(0)?.email === BOB_EMAIL);
    if (!workflow) {
        throw new Error("Bob's workflow was not built");
    }
    await act(async () => {
        selectApprovalWorkflowForEdit({workflow, defaultWorkflowMembers: [], usedApproverEmails: []});
    });
    await waitForBatchedUpdatesWithAct();
}

/** A new workflow for Dave's reports, where Erin approves the ones over 1,000.00 after Bob, as the admin sees it in the panel. */
async function startNewWorkflowWithOverLimitApprover() {
    await act(async () => {
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
            ...INITIAL_APPROVAL_WORKFLOW,
            members: [{email: DAVE_EMAIL, displayName: 'dave'}],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email: ERIN_EMAIL, displayName: 'erin', overLimitAmount: 100000},
            ],
        });
    });
    await waitForBatchedUpdatesWithAct();
}

async function renderPage(
    approverIndex: number,
    routeName: typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER = SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER,
    chooserApproverEmail?: string,
) {
    const result = render(
        <ComposeProviders components={[OnyxListItemProvider, PersonalDetailsByLoginProvider, LocaleContextProvider]}>
            <WorkspaceWorkflowsApprovalsApproverPage
                // @ts-expect-error - the page only reads route.name and route.params
                route={{name: routeName, params: {policyID: POLICY_ID, approverIndex, chooserApproverEmail}}}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    return result;
}

function getRows(): SelectionListApprover[] {
    return jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers ?? [];
}

/** Taps a row the way ApproverSelectionList does with single selection: a selected row clears the selection. */
async function tapRow(email: string) {
    const listProps = jest.mocked(ApproverSelectionList).mock.lastCall?.[0];
    const row = listProps?.allApprovers.find((approver) => approver.login === email);
    if (!listProps || !row) {
        throw new Error(`${email} is not in the approver list`);
    }
    await act(async () => {
        listProps.onSelectApprover?.(row.isSelected ? [] : [{...row, isSelected: true}]);
    });
    await waitForBatchedUpdatesWithAct();
}

async function getApproverEmails() {
    const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
    return approvalWorkflow?.approvers.map((approver) => approver?.email);
}

async function startMemberPreview() {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
            members: [{email: DAVE_EMAIL, displayName: 'dave'}],
            approvers: [{email: ADMIN_EMAIL, displayName: 'admin'}],
            memberWorkflow: {policyID: POLICY_ID, member: {email: DAVE_EMAIL, displayName: 'dave'}, isConfirmed: false},
        });
    });
}

function getMemberConfirmButton() {
    const footer = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].children;
    if (!React.isValidElement<{onPress: () => void; isDisabled: boolean}>(footer)) {
        throw new Error('Expected a Confirm button');
    }
    return footer;
}

async function confirmMemberSelection() {
    await act(async () => getMemberConfirmButton().props.onPress());
    await waitForBatchedUpdatesWithAct();
}

describe('WorkspaceWorkflowsApprovalsApproverPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(convertApprovalWorkflowRulesToWorkflows).mockImplementation(jest.requireActual<typeof WorkflowUtils>('@libs/WorkflowUtils').convertApprovalWorkflowRulesToWorkflows);
        mockRhpRoutes = [];
        jest.mocked(ChooseMemberApprovalWorkflow).mockClear();
        jest.mocked(ApproverSelectionList).mockClear();
        jest.mocked(Navigation.goBack).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy(buildEmployeeList()));
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${POLICY_ID}`, {hasOnceLoaded: true});
            await setPersonalDetailsList(buildPersonalDetailsList());
            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
        await editWorkflowWithRemovedApprover();
    });

    it('does not rebuild configured workflows for the ordinary approver picker', async () => {
        // Given an ordinary Workflows edit rather than a Members destination picker
        jest.mocked(convertPolicyEmployeesToApprovalWorkflows).mockClear();
        // When its approver picker opens
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // Then listing selectable people does not rebuild all configured chains
        expect(convertPolicyEmployeesToApprovalWorkflows).not.toHaveBeenCalled();
        expect(getRows().length).toBeGreaterThan(0);
    });

    it.each([
        [true, false],
        [false, false],
        [true, true],
        [false, true],
    ])('filters self-approval using the moved member in the Members first-approver flow (memberFlow=%s, default=%s)', async (isMemberFlow, isDefault) => {
        // Given a shared destination that includes Bob and Dave, with self-approval prevented
        await startMemberPreview();
        await act(async () => {
            const workflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                ...workflow,
                isDefault,
                members: [
                    {email: BOB_EMAIL, displayName: 'bob'},
                    {email: DAVE_EMAIL, displayName: 'dave'},
                ],
                memberWorkflow: isMemberFlow ? workflow?.memberWorkflow : undefined,
            });
        });

        // When the first-approver picker opens for Dave or for the ordinary shared workflow
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);

        // Then Members always excludes Dave, while ordinary default editing retains its exemption
        expect(getRows().some((row) => row.login === DAVE_EMAIL)).toBe(!isMemberFlow && isDefault);
        expect(getRows().some((row) => row.login === BOB_EMAIL)).toBe(isMemberFlow || isDefault);
    });

    it.each([false, true])('requires a changed approver for Members Confirm, including after selecting the original again (rules=%s)', async (useRules) => {
        // Given a Members picker initially selecting the current approver
        if (useRules) {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
        }
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(getRows().find((row) => row.login === ADMIN_EMAIL)?.isSelected).toBe(true);
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);

        // When selection is cleared, changed to another person, then restored to the original
        await confirmMemberSelection();
        await tapRow(ADMIN_EMAIL);
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await tapRow(BOB_EMAIL);
        expect(getMemberConfirmButton().props.isDisabled).toBe(false);
        await tapRow(ADMIN_EMAIL);

        // Then Confirm disables again and even direct invocation leaves the draft and navigation untouched
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('keeps Members selection provisional and loads the matching legacy chain only on Confirm', async () => {
        // Given a preview showing the default approver and a destination with another submitter besides Dave
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[ADMIN_EMAIL]: {submitsTo: BOB_EMAIL}}});
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // When Bob is selected, the draft remains unchanged until Confirm
        await tapRow(BOB_EMAIL);
        expect(await getApproverEmails()).toEqual([ADMIN_EMAIL]);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        await confirmMemberSelection();
        // Then Bob's complete chain is loaded, without the new-engine chooser
        expect(await getApproverEmails()).toEqual([BOB_EMAIL, ERIN_EMAIL, REMOVED_EMAIL]);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.isConfirmed).toBe(true);
        expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('disables Members Confirm for an approver who already left the workspace', async () => {
        // Given a Members preview whose selected first approver is no longer a workspace member
        await startMemberPreview();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: [{email: REMOVED_EMAIL, displayName: 'removed', isNotWorkspaceMember: true}],
            });
        });
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);

        // When the removed approver remains visible and selected, Confirm cannot be used
        expect(getRows().find((row) => row.login === REMOVED_EMAIL)?.isSelected).toBe(true);
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();

        // Then even a direct handler invocation leaves the draft and navigation unchanged
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
    });

    it.each([true, false])('disables Members Confirm when the selected approver leaves while the picker is open (pending=%s)', async (isPendingDeletion) => {
        // Given a valid provisional selection in the mounted Members picker
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        await tapRow(BOB_EMAIL);
        expect(getMemberConfirmButton().props.isDisabled).toBe(false);
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);

        // When that approver is removed or optimistically marked for deletion without remounting
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[BOB_EMAIL]: isPendingDeletion ? {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE} : null},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then Confirm is disabled, cannot change the draft, and recovers after another member is selected
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
        await tapRow(ERIN_EMAIL);
        expect(getMemberConfirmButton().props.isDisabled).toBe(false);
        await confirmMemberSelection();
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.isConfirmed).toBe(true);
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it.each([false, true])('blocks a shared legacy intermediate approver without changing rules-based creation (rules=%s)', async (useRules) => {
        // Given another member still needs Bob to forward through Erin
        await act(async () => {
            if (useRules) {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[REMOVED_EMAIL]: {email: REMOVED_EMAIL, submitsTo: BOB_EMAIL}},
            });
        });
        await startMemberPreview();
        // When Dave's first-approver picker opens
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // Then legacy cannot terminate Erin's shared route, but rules can create an independent fresh chain
        expect(getRows().some((row) => row.login === ERIN_EMAIL)).toBe(useRules);
        if (useRules) {
            await tapRow(ERIN_EMAIL);
            await confirmMemberSelection();
            expect(await getApproverEmails()).toEqual([ERIN_EMAIL]);
        }
    });

    it('disables Confirm if a provisional legacy destination becomes shared while the picker is open', async () => {
        // Given only Dave needs Erin's onward routing, so a fresh chain is initially safe
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        await tapRow(ERIN_EMAIL);
        expect(getMemberConfirmButton().props.isDisabled).toBe(false);
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        // When another member starts depending on that onward route
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[REMOVED_EMAIL]: {email: REMOVED_EMAIL, submitsTo: BOB_EMAIL}},
            });
        });
        await waitForBatchedUpdatesWithAct();
        // Then Confirm disables and its handler cannot accept the now-unsafe selection
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('still joins a matching legacy destination with its complete chain', async () => {
        // Given a member submits directly to Erin, providing an existing destination
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[REMOVED_EMAIL]: {email: REMOVED_EMAIL, submitsTo: ERIN_EMAIL}},
            });
        });
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // When Erin is confirmed instead of creating an unmatched one-step chain
        await tapRow(ERIN_EMAIL);
        await confirmMemberSelection();
        // Then joining retains her onward chain and the existing destination's members
        expect(await getApproverEmails()).toEqual([ERIN_EMAIL, REMOVED_EMAIL]);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([REMOVED_EMAIL, DAVE_EMAIL]);
    });

    it('starts with only the selected first approver when no workflow matches', async () => {
        // Given Dave can be picked but no workflow starts with him
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {preventSelfApproval: false});
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // When Dave is selected and confirmed
        await tapRow(DAVE_EMAIL);
        await confirmMemberSelection();
        // Then only Dave remains in a new workflow draft
        expect(await getApproverEmails()).toEqual([DAVE_EMAIL]);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.destination).toBeUndefined();
    });

    it.each([BOB_EMAIL, ERIN_EMAIL])('preserves confirmed draft edits while the unchanged approver cannot be confirmed (%s)', async (email) => {
        // Given a confirmed shared or fresh destination, with secondary edits made afterwards
        await startMemberPreview();
        const {unmount} = await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        await tapRow(email);
        await confirmMemberSelection();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: [
                    {email, displayName: email},
                    {email: ADMIN_EMAIL, displayName: 'admin', overLimitAmount: 12345},
                ],
            });
        });
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        unmount();
        // When the picker is reopened and confirmation is attempted without changing the first approver
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();
        // Then the destination, members, limits, and secondary approvers are untouched
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
    });

    it('replaces the previous member scope when a confirmed first approver changes', async () => {
        // Given Dave joined the default destination, which includes Bob among Expenses from
        await startMemberPreview();
        await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [{email: ERIN_EMAIL, displayName: 'erin'}]});
        const {unmount} = await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        await tapRow(ADMIN_EMAIL);
        await confirmMemberSelection();
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.isDefault).toBe(true);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.some((member) => member.email === BOB_EMAIL)).toBe(true);
        unmount();
        // When Bob is selected and confirmed as the new first approver
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        expect(getRows().some((row) => row.login === DAVE_EMAIL)).toBe(false);
        expect(getRows().some((row) => row.login === BOB_EMAIL)).toBe(true);
        await tapRow(BOB_EMAIL);
        await confirmMemberSelection();
        // Then the old group is abandoned: Bob is not made his own approver
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([DAVE_EMAIL]);
        expect((await getApproverEmails())?.at(0)).toBe(BOB_EMAIL);
    });

    it('does not exempt an excluded solo workflow from legacy onward-routing safety', async () => {
        // Given only Dave submits directly to Bob, but the default workflow also forwards reports through Bob
        await startMemberPreview();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[ADMIN_EMAIL]: {forwardsTo: BOB_EMAIL}}});
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [{email: BOB_EMAIL, displayName: 'bob'}]});
        });
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);

        // When confirmation is attempted for Bob without a shared destination to join
        expect(getMemberConfirmButton().props.isDisabled).toBe(true);
        await confirmMemberSelection();

        // Then a new chain cannot clear onward routing still needed by other members
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
        expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
    });

    it.each([
        {isDefault: false, safeCount: 0},
        {isDefault: true, safeCount: 0},
        {isDefault: true, safeCount: 1},
        {isDefault: false, safeCount: 2},
    ])('excludes forked destinations before resolving safe matches (default: $isDefault, safe: $safeCount)', async ({isDefault, safeCount}) => {
        // Given a shared or empty default workflow whose employee routing forks, plus any safe destinations
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
        const forkedWorkflow: ApprovalWorkflow = {
            members: isDefault ? [] : [{email: ERIN_EMAIL, displayName: 'erin'}],
            approvers: [{email: BOB_EMAIL, displayName: 'bob', forkBranches: [{over: 100000, approvers: [{email: ADMIN_EMAIL, displayName: 'admin'}]}]}],
            isDefault,
        };
        const safeWorkflows: ApprovalWorkflow[] = [ERIN_EMAIL, ADMIN_EMAIL].slice(0, safeCount).map((email) => ({
            members: [{email, displayName: email}],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email, displayName: email, overLimitAmount: 100000},
            ],
            isDefault: false,
        }));
        const actualConverter = jest.requireActual<typeof WorkflowUtils>('@libs/WorkflowUtils').convertApprovalWorkflowRulesToWorkflows;
        jest.mocked(convertApprovalWorkflowRulesToWorkflows).mockImplementation((params) => ({
            ...actualConverter(params),
            approvalWorkflows: [forkedWorkflow, ...safeWorkflows],
        }));
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);

        // When Bob is confirmed, fork exclusion applies before both direct matching and chooser selection
        await tapRow(BOB_EMAIL);
        await confirmMemberSelection();

        // Then forked workflows cannot be joined, while ordinary over-limit chains remain available
        if (safeCount > 1) {
            const chooser = jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0];
            expect(chooser?.matches).toEqual(safeWorkflows);
            await act(async () => chooser?.onSelect(safeWorkflows[0]));
            await waitForBatchedUpdatesWithAct();
        } else {
            expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
        }
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.memberWorkflow?.isConfirmed).toBe(true);
        expect(draft?.memberWorkflow?.destination).toEqual(safeWorkflows.at(0));
        expect(draft?.isDefault).toBe(false);
        if (safeCount === 0) {
            expect(draft?.approvers.map((approver) => approver?.email)).toEqual([BOB_EMAIL]);
            expect(draft?.members.map((member) => member.email)).toEqual([DAVE_EMAIL]);
        } else {
            expect(draft?.approvers).toEqual(safeWorkflows.at(0)?.approvers);
        }
    });

    it.each([false, true])('joins an empty default workflow with its full chain (another matching workflow: %s)', async (hasSharedMatch) => {
        // Given converter output containing an empty default, Dave's solo chain, and optionally a shared chain with the same first approver
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
        const emptyDefault = {
            members: [],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email: ERIN_EMAIL, displayName: 'erin'},
            ],
            isDefault: true,
        };
        const soloWorkflow = {members: [{email: DAVE_EMAIL, displayName: 'dave'}], approvers: [{email: BOB_EMAIL, displayName: 'bob'}], isDefault: false};
        const sharedWorkflow = {
            members: [{email: ADMIN_EMAIL, displayName: 'admin'}],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email: ADMIN_EMAIL, displayName: 'admin'},
            ],
            isDefault: false,
        };
        const actualConverter = jest.requireActual<typeof WorkflowUtils>('@libs/WorkflowUtils').convertApprovalWorkflowRulesToWorkflows;
        jest.mocked(convertApprovalWorkflowRulesToWorkflows).mockImplementation((params) => ({
            ...actualConverter(params),
            approvalWorkflows: hasSharedMatch ? [emptyDefault, soloWorkflow, sharedWorkflow] : [emptyDefault, soloWorkflow],
        }));
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);

        // When the default approver is confirmed, the empty default joins directly or remains an available chooser destination
        await tapRow(BOB_EMAIL);
        await confirmMemberSelection();
        if (hasSharedMatch) {
            const chooser = jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0];
            expect(chooser?.matches).toEqual([emptyDefault, sharedWorkflow]);
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.isConfirmed).toBe(false);
            await act(async () => chooser?.onSelect(emptyDefault));
            await waitForBatchedUpdatesWithAct();
        } else {
            expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
        }

        // Then this is a default-workflow join, not creation of a one-approver non-default chain
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.memberWorkflow?.isConfirmed).toBe(true);
        expect(draft?.memberWorkflow?.destination).toEqual(emptyDefault);
        expect(draft?.isDefault).toBe(true);
        expect(draft?.approvers).toEqual(emptyDefault.approvers);
        expect(draft?.originalMembers).toEqual([]);
        expect(draft?.members.map((member) => member.email)).toEqual([DAVE_EMAIL]);
    });

    it.each([0, 1, 2])('excludes the moved-member-only workflow before resolving %s shared destinations', async (sharedCount) => {
        // Given Bob has Dave's solo workflow and zero, one, or two workflows with other submitters
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
        const soloWorkflow = {members: [{email: DAVE_EMAIL, displayName: 'dave'}], approvers: [{email: BOB_EMAIL, displayName: 'bob'}], isDefault: false};
        const sharedWorkflows = [ERIN_EMAIL, ADMIN_EMAIL].slice(0, sharedCount).map((email) => ({
            members: [{email: email === ERIN_EMAIL ? ADMIN_EMAIL : ERIN_EMAIL, displayName: email}],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email, displayName: email},
            ],
            isDefault: false,
        }));
        for (const [index, workflow] of [soloWorkflow, ...sharedWorkflows].entries()) {
            for (const [ruleIndex, rule] of buildApprovalWorkflowRules(workflow).entries()) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}solo-filter-${index}-${ruleIndex}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
            }
        }
        await startMemberPreview();
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);

        // When Bob is selected and confirmed
        await tapRow(BOB_EMAIL);
        await confirmMemberSelection();

        // Then only multiple shared destinations open the chooser; one joins directly and none starts a new chain
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        if (sharedCount > 1) {
            const matches = jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].matches;
            expect(matches).toHaveLength(sharedCount);
            expect(matches?.every((workflow) => workflow.members.some((member) => member.email !== DAVE_EMAIL))).toBe(true);
            expect(draft?.memberWorkflow?.isConfirmed).toBe(false);
        } else {
            expect(ChooseMemberApprovalWorkflow).not.toHaveBeenCalled();
            expect(draft?.memberWorkflow?.isConfirmed).toBe(true);
            expect(draft?.approvers.map((approver) => approver?.email)).toEqual(sharedCount === 1 ? [BOB_EMAIL, ERIN_EMAIL] : [BOB_EMAIL]);
            if (sharedCount === 1) {
                expect(draft?.memberWorkflow?.destination?.members.map((member) => member.email)).toEqual([ADMIN_EMAIL]);
                expect(draft?.members.map((member) => member.email)).toEqual([ADMIN_EMAIL, DAVE_EMAIL]);
            } else {
                expect(draft?.memberWorkflow?.destination).toBeUndefined();
                expect(draft?.members.map((member) => member.email)).toEqual([DAVE_EMAIL]);
            }
        }
    });

    it.each([true, false])('resolves the new-engine chooser existing/create branch (join=%s)', async (joinExisting) => {
        // Given two different rules-based workflows start with Bob
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
        const destinations = [ERIN_EMAIL, ADMIN_EMAIL].map((email) => ({
            members:
                email === ERIN_EMAIL
                    ? [
                          {email: DAVE_EMAIL, displayName: 'dave'},
                          {email: ADMIN_EMAIL, displayName: 'admin'},
                      ]
                    : [{email: ERIN_EMAIL, displayName: email}],
            approvers: [
                {email: BOB_EMAIL, displayName: 'bob'},
                {email, displayName: email},
            ],
            isDefault: false,
        }));
        for (const [index, workflow] of destinations.entries()) {
            for (const [ruleIndex, rule] of buildApprovalWorkflowRules(workflow).entries()) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${index}-${ruleIndex}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
            }
        }
        await startMemberPreview();
        const {unmount} = await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER);
        // When Bob is confirmed, a chooser opens without resolving the draft yet
        await tapRow(BOB_EMAIL);
        await confirmMemberSelection();
        expect(ChooseMemberApprovalWorkflow).toHaveBeenCalled();
        expect(jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].matches).toHaveLength(2);
        expect(jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0]).toEqual(expect.objectContaining({approverName: 'bob User', memberName: 'dave'}));
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.isConfirmed).toBe(false);
        // When the initial chooser is cancelled, the unconfirmed preview is not changed
        const preview = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        await act(async () => jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].onBack());
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(preview);
        await confirmMemberSelection();
        await act(async () => jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].onSelect(joinExisting ? destinations[1] : undefined));
        await waitForBatchedUpdatesWithAct();
        // Then the chosen destination determines both the chain and everyone affected by Save
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.memberWorkflow?.isConfirmed).toBe(true);
        expect(draft?.memberWorkflow?.chooserApprover?.email).toBe(BOB_EMAIL);
        expect(draft?.approvers.map((approver) => approver?.email)).toEqual(joinExisting ? [BOB_EMAIL, ADMIN_EMAIL] : [BOB_EMAIL]);
        expect(draft?.members.map((member) => member.email)).toEqual(joinExisting ? [ERIN_EMAIL, DAVE_EMAIL] : [DAVE_EMAIL]);
        // Given secondary edits after the first destination was confirmed
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: [
                    {email: BOB_EMAIL, displayName: 'bob'},
                    {email: ADMIN_EMAIL, displayName: 'admin', overLimitAmount: 12345},
                ],
            });
        });
        const edited = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        unmount();
        jest.mocked(ChooseMemberApprovalWorkflow).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        jest.mocked(Navigation.goBack).mockClear();
        mockRhpRoutes = [
            {key: 'retained-editor', name: SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT},
            {key: 'reopened-chooser', name: SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER},
        ];
        // When Back from the editor reopens the chooser, it needs no second Confirm and preserves the same approver
        await renderPage(0, SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER, BOB_EMAIL);
        expect(ChooseMemberApprovalWorkflow).toHaveBeenCalled();
        expect(jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].approverName).toBe('bob User');
        await act(async () => jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].onSelect(joinExisting ? destinations[1] : undefined));
        await waitForBatchedUpdatesWithAct();
        // Then choosing the same destination retains edits, while choosing another replaces them
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(edited);
        expect(Navigation.goBack).toHaveBeenLastCalledWith(undefined, {compareParams: false});
        expect(Navigation.navigate).not.toHaveBeenCalled();
        await act(async () => jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].onSelect(destinations[0]));
        await waitForBatchedUpdatesWithAct();
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.memberWorkflow?.destination).toEqual(destinations[0]);
        expect(await getApproverEmails()).toEqual([BOB_EMAIL, ERIN_EMAIL]);
        expect(Navigation.goBack).toHaveBeenLastCalledWith(undefined, {compareParams: false});
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When Back is pressed in the reopened chooser, it reveals the approver list without leaving the page
        jest.mocked(ApproverSelectionList).mockClear();
        jest.mocked(Navigation.goBack).mockClear();
        const pickedDraft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        await act(async () => jest.mocked(ChooseMemberApprovalWorkflow).mock.lastCall?.[0].onBack());

        // Then chooser Back clears only its return marker, keeping the destination and edits so editor Back can leave
        expect(ApproverSelectionList).toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        const draftAfterChooserBack = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draftAfterChooserBack?.memberWorkflow?.chooserApprover).toBeUndefined();
        expect(draftAfterChooserBack).toEqual({...pickedDraft, memberWorkflow: {...pickedDraft?.memberWorkflow, chooserApprover: undefined}});

        // When list Back pops to the retained editor, the cleared marker and remaining draft stay intact
        await act(async () => jest.mocked(ApproverSelectionList).mock.lastCall?.[0].onBackButtonPress());
        expect(Navigation.goBack).toHaveBeenCalledWith(undefined, {compareParams: false});
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draftAfterChooserBack);
    });

    it('lets the admin take just the approver who left off their step', async () => {
        // Given the edited workflow Bob > Erin > an approver who left the workspace
        expect(await getApproverEmails()).toEqual([BOB_EMAIL, ERIN_EMAIL, REMOVED_EMAIL]);

        // When the admin opens the approver who left
        await renderPage(2);

        // Then they are listed once, selected, even though they are no longer on employeeList
        const removedRows = getRows().filter((row) => row.login === REMOVED_EMAIL);
        expect(removedRows).toHaveLength(1);
        expect(removedRows.at(0)?.isSelected).toBe(true);

        // When the admin taps that selected row
        await tapRow(REMOVED_EMAIL);

        // Then only that approver is taken off, leaving their step empty for the admin to fill or delete in the editor, and the admin is taken back to the workflow
        expect(await getApproverEmails()).toStrictEqual([BOB_EMAIL, ERIN_EMAIL, undefined]);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(POLICY_ID, BOB_EMAIL, undefined), {compareParams: false});
    });

    it('returns to the Members editor after removing a secondary approver', async () => {
        // Given a Members draft with three approver steps
        await startMemberPreview();
        await act(async () => {
            const approvers = [
                {email: ADMIN_EMAIL, displayName: 'admin'},
                {email: BOB_EMAIL, displayName: 'bob'},
                {email: ERIN_EMAIL, displayName: 'erin'},
            ];
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers, originalApprovers: approvers});
        });
        await renderPage(1);
        // When the selected secondary approver is removed from their own page
        await tapRow(BOB_EMAIL);
        // Then their step stays empty for the admin to fill or delete in the editor, and the return route retains the moved member
        expect(await getApproverEmails()).toStrictEqual([ADMIN_EMAIL, undefined, ERIN_EMAIL]);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(POLICY_ID, ADMIN_EMAIL, undefined, DAVE_EMAIL), {compareParams: false});
    });

    it('never offers the approver who left as a new pick', async () => {
        // Given the edited workflow Bob > Erin > an approver who left the workspace

        // When the admin opens Erin's slot
        const {unmount} = await renderPage(1);

        // Then the approver who left can't be picked to replace Erin
        expect(getRows().some((row) => row.login === REMOVED_EMAIL)).toBe(false);
        unmount();

        // When the approver who left is removed from their slot and the admin opens that now empty slot
        await act(async () => {
            clearApprovalWorkflowStepApprover({approverIndex: 2, currentApprovalWorkflow: await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)});
        });
        await waitForBatchedUpdatesWithAct();
        await renderPage(2);

        // Then they can't be picked again
        expect(getRows().some((row) => row.login === REMOVED_EMAIL)).toBe(false);
    });

    it('keeps the reports a place in the workflow gets when its approver is picked again', async () => {
        // Given Erin only gets the reports over 1,000.00
        await act(async () => {
            const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: approvalWorkflow?.approvers.map((approver, index) => (approver && index === 1 ? {...approver, overLimitAmount: 100000} : approver)),
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the admin opens her place from the workflow and picks the admin instead
        await renderPage(1);
        await tapRow(ADMIN_EMAIL);

        // Then the admin only gets the reports over 1,000.00, since that belongs to the place rather than to Erin
        const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(approvalWorkflow?.approvers.at(1)).toEqual(expect.objectContaining({email: ADMIN_EMAIL, overLimitAmount: 100000}));
    });

    it('lists a flagged approver only once when they are back on the workspace', async () => {
        // Given the approver who left was invited back while the edited workflow still has them flagged
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[REMOVED_EMAIL]: {email: REMOVED_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: ADMIN_EMAIL}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the admin opens their slot
        await renderPage(2);

        // Then they appear as a single selected row rather than once from employeeList and once as the flagged approver
        const removedRows = getRows().filter((row) => row.login === REMOVED_EMAIL);
        expect(removedRows).toHaveLength(1);
        expect(removedRows.at(0)?.isSelected).toBe(true);
    });

    it('takes the admin back to the workflow after picking a new first approver', async () => {
        // Given the edited workflow Bob > Erin > an approver who left the workspace, on a workspace Frank just joined
        const frankEmail = 'frank@example.com';
        const frankAccountID = 6;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[frankEmail]: {email: frankEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ADMIN_EMAIL}}});
            await mergePersonalDetailsList({[frankAccountID]: buildPersonalDetails(frankEmail, frankAccountID, 'frank')});
        });
        await waitForBatchedUpdatesWithAct();

        // When the admin opens Bob's place from the workflow and picks Frank instead
        await renderPage(0);
        await tapRow(frankEmail);

        // Then Frank becomes the first approver and the admin goes straight back to the workflow, since every report reaches the first approver and there's nothing more to set
        expect((await getApproverEmails())?.at(0)).toBe(frankEmail);
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it('takes the admin back to the panel of a new workflow when they leave the picker without picking anyone', async () => {
        // Given the admin opened Erin's step from a new workflow
        await startNewWorkflowWithOverLimitApprover();
        await renderPage(1);

        // When they go back without picking anyone
        jest.mocked(ApproverSelectionList).mock.lastCall?.[0].onBackButtonPress();

        // Then they return to the panel the picker was opened from
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID), {compareParams: false});
    });

    it('keeps the step of an approver unselected in the picker, empty, instead of removing it', async () => {
        // Given the edited workflow Bob > Erin > an approver who left the workspace, where the admin opened Erin's step
        await renderPage(1);

        // When they unselect Erin
        await tapRow(ERIN_EMAIL);

        // Then her step stays in place without an approver, the same as removing her from the step in the editor, so the steps after it don't move
        expect(await getApproverEmails()).toStrictEqual([BOB_EMAIL, undefined, REMOVED_EMAIL]);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('keeps the first step when its approver is unselected, since every workflow needs one', async () => {
        // Given the edited workflow Bob > Erin > an approver who left the workspace, where the admin opened Bob's place
        await renderPage(0);

        // When they unselect Bob
        await tapRow(BOB_EMAIL);

        // Then the first step stays empty for a new first approver, rather than Erin moving up into it
        expect(await getApproverEmails()).toEqual([undefined, ERIN_EMAIL, REMOVED_EMAIL]);
    });

    it('keeps the condition of a step in a new workflow when its approver is unselected', async () => {
        // Given the admin opened Erin's step from a new workflow, where her step only gets the reports over 1,000.00
        await startNewWorkflowWithOverLimitApprover();
        await renderPage(1);

        // When they unselect Erin
        await tapRow(ERIN_EMAIL);

        // Then the step stays with its condition, so the approver picked next only gets those reports too, and the admin goes back to the workflow
        const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(approvalWorkflow?.approvers.at(1)).toEqual(expect.objectContaining({email: '', overLimitAmount: 100000}));
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID), {compareParams: false});
    });
});
