import {act, render} from '@testing-library/react-native';

import type {SelectionListApprover} from '@components/ApproverSelectionList';
import ApproverSelectionList from '@components/ApproverSelectionList';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import Navigation from '@libs/Navigation/Navigation';
import {convertPolicyEmployeesToApprovalWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import WorkspaceWorkflowsApprovalsApproverPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage';

import {clearApprovalWorkflowStepApprover, selectApprovalWorkflowForEdit} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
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

// The tests read the rows the page hands the list and tap them through its callback, so the list itself renders nothing.
jest.mock('@components/ApproverSelectionList', () => jest.fn(() => null));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useNavigationState: () => [],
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

async function renderPage(approverIndex: number) {
    const result = render(
        <ComposeProviders components={[OnyxListItemProvider, PersonalDetailsByLoginProvider, LocaleContextProvider]}>
            <WorkspaceWorkflowsApprovalsApproverPage
                // @ts-expect-error - the page only reads route.name and route.params
                route={{name: SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER, params: {policyID: POLICY_ID, approverIndex}}}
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

describe('WorkspaceWorkflowsApprovalsApproverPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(ApproverSelectionList).mockClear();
        jest.mocked(Navigation.goBack).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy(buildEmployeeList()));
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, buildPersonalDetailsList());
            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
        await editWorkflowWithRemovedApprover();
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
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[frankAccountID]: buildPersonalDetails(frankEmail, frankAccountID, 'frank')});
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
