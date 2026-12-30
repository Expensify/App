import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import FormHelpMessage from '@components/FormHelpMessage';
import Header from '@components/Header';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import Navigation from '@libs/Navigation/Navigation';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {getIsOffline, setForceOffline} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {convertApprovalWorkflowRulesToWorkflows, convertPolicyEmployeesToApprovalWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import ApprovalWorkflowBuilderEditPage from '@pages/workspace/workflows/approvals/builder/ApprovalWorkflowBuilderEditPage';

import * as ModalActions from '@userActions/Modal';
import {removeApprovalWorkflow, updateApprovalWorkflow, updateApprovalWorkflowRules} from '@userActions/Workflow';
import type * as WorkflowActions from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type {ApprovalWorkflowOnyx, Approver, Member} from '@src/types/onyx/ApprovalWorkflow';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {buildPersonalDetails, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-approvals-edit-test-policy';
const ALICE_EMAIL = 'alice@example.com';
const ALICE_ACCOUNT_ID = 1;
const BOB_EMAIL = 'bob@example.com';
const BOB_ACCOUNT_ID = 2;
const CAROL_EMAIL = 'carol@example.com';
const CAROL_ACCOUNT_ID = 3;

jest.mock('@userActions/Workflow', () => {
    const actual = jest.requireActual<typeof WorkflowActions>('@userActions/Workflow');
    // These stay wired to the real implementations so tests can assert on the Onyx writes as well as the calls.
    return {
        ...actual,
        updateApprovalWorkflow: jest.fn(actual.updateApprovalWorkflow),
        updateApprovalWorkflowRules: jest.fn(actual.updateApprovalWorkflowRules),
        removeApprovalWorkflow: jest.fn(actual.removeApprovalWorkflow),
    };
});

// Matches ModalActions.CONFIRM (components/Modal/Global/ModalContext.tsx), inlined since a jest.mock factory
// can't reference an out-of-scope import.
const mockShowConfirmModal = jest.fn<Promise<{action: string}>, [{title: string}]>(() => Promise.resolve({action: 'CONFIRM'}));
// Wrapped so a test can switch to the narrow layout, where the members list opens without measuring the field
jest.mock('@hooks/useResponsiveLayout', () => {
    const actual = jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout');
    return jest.fn(actual.default);
});

// The members list renders in place of its measured container, which never lays out under Jest
let mockCloseMembersList: (() => void) | undefined;
// Turned on by a test that looks at the list while it animates out, when the container still shows it
let mockShouldKeepMembersListOnClose = false;
jest.mock('@components/AnchoredSelectionListPopover', () => ({isVisible, onClose, children}: {isVisible: boolean; onClose: () => void; children: React.ReactNode}) => {
    mockCloseMembersList = onClose;
    return isVisible || mockShouldKeepMembersListOnClose ? children : null;
});

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useIsFocused: () => true,
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
}));

function buildPolicy(): Policy {
    const employeeList: PolicyEmployeeList = {
        [ALICE_EMAIL]: {
            email: ALICE_EMAIL,
            submitsTo: ALICE_EMAIL,
            forwardsTo: undefined,
        },
        // A second, non-default workflow (Bob submits to Carol rather than Alice, the policy's default approver),
        // so the delete test below can exercise a workflow the "isDefault" guard would otherwise hide the Delete
        // button for.
        [BOB_EMAIL]: {
            email: BOB_EMAIL,
            submitsTo: CAROL_EMAIL,
            forwardsTo: undefined,
        },
        [CAROL_EMAIL]: {
            email: CAROL_EMAIL,
            forwardsTo: undefined,
        },
    };
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ALICE_EMAIL,
        employeeList,
        approver: ALICE_EMAIL,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
        avatarURL: '',
        lastModified: new Date().toISOString(),
        pendingAction: null,
        errors: {},
    };
}

function buildPersonalDetailsList(): PersonalDetailsList {
    return {
        [ALICE_ACCOUNT_ID]: buildPersonalDetails(ALICE_EMAIL, ALICE_ACCOUNT_ID, 'alice'),
        [BOB_ACCOUNT_ID]: buildPersonalDetails(BOB_EMAIL, BOB_ACCOUNT_ID, 'bob'),
        [CAROL_ACCOUNT_ID]: buildPersonalDetails(CAROL_EMAIL, CAROL_ACCOUNT_ID, 'carol'),
    };
}

const mockRoute = {
    key: 'test-route',
    name: 'Workspace_Approvals_Edit',
    params: {
        policyID: POLICY_ID,
        firstApproverEmail: ALICE_EMAIL,
    },
};

const bobsWorkflowRoute = {
    key: 'test-route-bob',
    name: 'Workspace_Approvals_Edit',
    params: {
        policyID: POLICY_ID,
        firstApproverEmail: CAROL_EMAIL,
    },
};

const Stack = createStackNavigator();

function buildConfirmedMemberDraft(isDefault = false): ApprovalWorkflowOnyx {
    const destination = {members: [{email: BOB_EMAIL, displayName: 'bob'}], approvers: [{email: CAROL_EMAIL, displayName: 'carol'}], isDefault};
    return {
        ...INITIAL_APPROVAL_WORKFLOW,
        ...destination,
        action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
        originalApprovers: destination.approvers,
        memberWorkflow: {policyID: POLICY_ID, member: destination.members[0], isConfirmed: true, destination},
    };
}

type EditPageTestRoute = Omit<typeof mockRoute, 'params'> & {
    params: WorkspaceSplitNavigatorParamList[typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT];
};

const renderEditPage = (route: EditPageTestRoute = mockRoute) =>
    render(
        <NavigationContainer>
            <Stack.Navigator>
                <Stack.Screen name={SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT}>
                    {() => (
                        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                            <ApprovalWorkflowBuilderEditPage
                                // @ts-expect-error - route type from navigator
                                route={route}
                            />
                        </ComposeProviders>
                    )}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>,
    );

describe('ApprovalWorkflowBuilderEditPage', () => {
    it.each([false, true])('returns Members editor Back to its entry point (from chooser: %s)', async (fromChooser) => {
        // Given a confirmed draft, optionally opened by selecting a destination in Choose workflow
        const draft = buildConfirmedMemberDraft();
        if (fromChooser && draft.memberWorkflow) {
            draft.memberWorkflow.chooserApprover = {email: CAROL_EMAIL, displayName: 'carol'};
        }
        await act(async () => Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft));
        const view = renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // When the member editor's Back button is pressed
        fireEvent.press(view.UNSAFE_getByType(Header.BackButton));

        // Then chooser entries open above the retained editor; direct entries still return to the member
        if (fromChooser) {
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(POLICY_ID, 0, CAROL_EMAIL));
            expect(Navigation.goBack).not.toHaveBeenCalled();
        } else {
            expect(Navigation.goBack).toHaveBeenCalled();
        }
    });

    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);

            const policy = buildPolicy();
            const personalDetails = buildPersonalDetailsList();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${POLICY_ID}`, {hasOnceLoaded: true});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.SESSION, {email: ALICE_EMAIL, accountID: ALICE_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
        await act(async () => {
            setForceOffline(false);
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it.each([false, true])('requires the Control upgrade for an inactive custom join (alreadyMember=%s)', async (alreadyMember) => {
        // Given retained custom routing on a downgraded workspace, even if its stored membership already matches
        const draft = buildConfirmedMemberDraft();
        if (!alreadyMember && draft.memberWorkflow?.destination) {
            draft.memberWorkflow.destination = {...draft.memberWorkflow.destination, members: []};
        }
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});
        });
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
        await waitForBatchedUpdatesWithAct();
        // When the retained custom destination is saved
        fireEvent.press(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')}));
        await waitForBatchedUpdatesWithAct();
        // Then the upgrade opens rather than navigating away and persisting the custom routing
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('upgrade'));
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(updateApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('shows Everyone after a default join and only enables meaningful edits, including offline', async () => {
        // Given a default destination whose persisted membership and chain already match
        const draft = buildConfirmedMemberDraft(true);
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
            setForceOffline(true);
        });
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
        await waitForBatchedUpdatesWithAct();
        expect(getIsOffline()).toBe(true);
        expect(screen.getByText(translateLocal('workspace.common.everyone'))).toBeOnTheScreen();
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).toBeDisabled();
        // When a real secondary-approver edit is made and then reverted
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [...draft.approvers, {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: 50000}]});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).not.toBeDisabled();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: draft.approvers});
        });
        await waitForBatchedUpdatesWithAct();
        // Then reverting disables Save again, without treating offline state as a reason to block real edits
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).toBeDisabled();
    });

    it.each([false, true])('enables opening-chain edits without changing the first approver, including offline (limitOnly=%s)', async (limitOnly) => {
        // Given an unchanged opening chain and no first-approver destination confirmation
        const originalApprovers: Approver[] = [{email: CAROL_EMAIL, displayName: 'carol'}];
        if (limitOnly) {
            originalApprovers.push({email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: 50000});
        }
        const draft: ApprovalWorkflowOnyx = {
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            members: [{email: BOB_EMAIL, displayName: 'bob'}],
            approvers: originalApprovers,
            originalApprovers,
            availableMembers: [],
            usedApproverEmails: [],
            isDefault: false,
            memberWorkflow: {policyID: POLICY_ID, member: {email: BOB_EMAIL, displayName: 'bob'}, isConfirmed: false},
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
        });
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).toBeDisabled();

        // When an approver is added or just an existing limit changes, without Confirm
        await act(async () => {
            setForceOffline(true);
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: [originalApprovers[0], {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: limitOnly ? 60000 : 50000}],
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then Save is enabled, but the edit is still draft-only and Delete stays absent
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).not.toBeDisabled();
        expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        expect(updateApprovalWorkflowRules).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(screen.queryByText(translateLocal('common.delete'))).not.toBeOnTheScreen();

        // When the chain is reverted, Save becomes a no-op again
        await act(async () => Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: originalApprovers}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).toBeDisabled();
    });

    it('disables fresh legacy Save when another member starts needing its onward route after Confirm', async () => {
        // Given a confirmed one-approver draft whose onward routing was needed only by Bob
        const draft: ApprovalWorkflowOnyx = {
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            members: [{email: BOB_EMAIL, displayName: 'bob'}],
            approvers: [{email: CAROL_EMAIL, displayName: 'carol'}],
            originalApprovers: [{email: CAROL_EMAIL, displayName: 'carol'}],
            availableMembers: [],
            usedApproverEmails: [],
            isDefault: false,
            memberWorkflow: {policyID: POLICY_ID, member: {email: BOB_EMAIL, displayName: 'bob'}, isConfirmed: true},
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[CAROL_EMAIL]: {forwardsTo: ALICE_EMAIL}}});
        });
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')})).not.toBeDisabled();
        // When Alice starts submitting through Carol while the editor remains open
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[ALICE_EMAIL]: {submitsTo: CAROL_EMAIL}}});
        });
        await waitForBatchedUpdatesWithAct();
        // Then Save disables before navigating away, preserving the draft for correction
        const save = screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')});
        expect(save).toBeDisabled();
        fireEvent.press(save);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
    });

    it.each([true, false])('uses the appropriate Members not-found subtitle for a permission failure (denied=%s)', async (isPermissionDenied) => {
        // Given a valid member draft, with either restricted workflows or a mismatched route
        const draft: ApprovalWorkflowOnyx = {
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            members: [{email: BOB_EMAIL, displayName: 'bob'}],
            approvers: [{email: CAROL_EMAIL, displayName: 'carol'}],
            originalApprovers: [{email: CAROL_EMAIL, displayName: 'carol'}],
            availableMembers: [],
            usedApproverEmails: [],
            isDefault: false,
            memberWorkflow: {policyID: POLICY_ID, member: {email: BOB_EMAIL, displayName: 'bob'}, isConfirmed: false},
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
            if (isPermissionDenied) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                    dynamicExternalWorkflowHidePeople: true,
                });
            }
        });

        // When the member editor is opened
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: isPermissionDenied ? BOB_EMAIL : CAROL_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // Then only a permission restriction uses the unauthorized subtitle
        expect(screen.getByText(translateLocal(isPermissionDenied ? 'workspace.common.notAuthorized' : 'notFound.pageNotFound'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal(isPermissionDenied ? 'notFound.pageNotFound' : 'workspace.common.notAuthorized'))).not.toBeOnTheScreen();
    });

    it('preserves pending edits when resuming an EDIT-mode workflow on first mount', async () => {
        const PENDING_MEMBER: Member = {
            email: 'pending-edit@example.com',
            displayName: 'Pending Edit User',
        };
        const aliceApprover: Approver = {
            email: ALICE_EMAIL,
            displayName: 'alice',
        };
        const seededWorkflow: ApprovalWorkflowOnyx = {
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            policyID: POLICY_ID,
            approvers: [aliceApprover],
            originalApprovers: [aliceApprover],
            members: [PENDING_MEMBER],
            availableMembers: [],
            usedApproverEmails: [],
            isDefault: false,
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, seededWorkflow);
            await waitForBatchedUpdatesWithAct();
        });

        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        const members = await new Promise<Member[]>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.APPROVAL_WORKFLOW,
                callback: (state) => {
                    resolve(state?.members ?? []);
                    connection.unsubscribe();
                },
            });
        });

        expect(members.map((m) => m.email)).toContain(PENDING_MEMBER.email);
    });

    it("starts over from a draft of another workspace's workflow with the same first approver", async () => {
        // Given an unfinished edit in another workspace of a workflow that also starts with Alice
        const aliceApprover: Approver = {email: ALICE_EMAIL, displayName: 'alice'};
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                ...INITIAL_APPROVAL_WORKFLOW,
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                policyID: 'another-workspace',
                approvers: [aliceApprover],
                originalApprovers: [aliceApprover],
                members: [{email: 'someone@other.com', displayName: 'someone'}],
            });
        });

        // When this workspace's workflow is opened directly
        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        // Then it shows its own members, since saving the other workspace's here would route the wrong people
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.members.map((member) => member.email)).toEqual([ALICE_EMAIL]);
        expect(draft?.policyID).toBe(POLICY_ID);
    });

    it('starts over from a draft of another workflow in the same workspace with the same first approver', async () => {
        // Given an unfinished edit of Carol's workflow, which starts with Alice like the one Alice is in
        const aliceApprover: Approver = {email: ALICE_EMAIL, displayName: 'alice'};
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                ...INITIAL_APPROVAL_WORKFLOW,
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                policyID: POLICY_ID,
                memberEmail: CAROL_EMAIL,
                approvers: [aliceApprover],
                originalApprovers: [aliceApprover],
                members: [{email: CAROL_EMAIL, displayName: 'carol'}],
            });
        });

        // When the workflow Alice is in is opened directly
        renderEditPage({...mockRoute, params: {...mockRoute.params, memberEmail: ALICE_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // Then it shows its own members, since saving Carol's here would move her into the wrong workflow
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.members.map((member) => member.email)).toEqual([ALICE_EMAIL]);
        expect(draft?.memberEmail).toBe(ALICE_EMAIL);
    });

    it('should write deduplicated availableMembers to the approval workflow onyx state for self-approval workflow', async () => {
        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        const availableMembers = await new Promise<Member[]>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.APPROVAL_WORKFLOW,
                callback: (state) => {
                    resolve(state?.availableMembers ?? []);
                    connection.unsubscribe();
                },
            });
        });
        const emails = availableMembers.map((m) => m.email);
        const uniqueEmails = [...new Set(emails)];

        expect(emails.length).toBeGreaterThan(0);
        expect(emails).toHaveLength(uniqueEmails.length);
        expect(emails).toContain(ALICE_EMAIL);
    });

    it('makes the workflow the default one when it is saved with every visible member despite hidden staff', async () => {
        // Given Bob approves Carol's workflow while the default workflow routes Alice and Bob to Alice
        const bobEmail = 'bob@example.com';
        const staffEmail = 'guide@team.expensify.com';
        const bobAccountID = 2;
        const carolEmail = 'carol@example.com';
        const carolAccountID = 3;
        const bobApprover: Approver = {email: bobEmail, displayName: 'bob'};
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {
                    [bobEmail]: {email: bobEmail, submitsTo: ALICE_EMAIL},
                    [carolEmail]: {email: carolEmail, submitsTo: bobEmail},
                    [staffEmail]: {email: staffEmail, submitsTo: ALICE_EMAIL},
                },
            });
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [bobAccountID]: buildPersonalDetails(bobEmail, bobAccountID, 'bob'),
                [carolAccountID]: buildPersonalDetails(carolEmail, carolAccountID, 'carol'),
            });

            // And the admin has added everyone to Bob's workflow
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                policyID: POLICY_ID,
                approvers: [bobApprover],
                originalApprovers: [bobApprover],
                members: [ALICE_EMAIL, bobEmail, carolEmail].map((email) => ({email, displayName: email})),
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: bobEmail}});
        await waitForBatchedUpdatesWithAct();

        // When the admin saves the workflow
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
        await waitForBatchedUpdatesWithAct();

        // The editor defers the write to the close animation, so run that callback to get the write to happen.
        const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
        await act(async () => {
            options?.afterTransition?.();
        });

        // Then Bob becomes the default approver, so Bob's workflow is the only one left and it is the default one
        await waitFor(async () => expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`))?.approver).toBe(bobEmail));
        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`);
        const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
            policy,
            personalDetails: {},
            localeCompare: (a: string, b: string) => a.localeCompare(b),
            currentUserLogin: ALICE_EMAIL,
        });
        expect(approvalWorkflows).toHaveLength(1);
        expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
        expect(approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([bobEmail]);
    });

    describe('Save', () => {
        it('pops only the editor and applies the update after the transition', async () => {
            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();

            // Pops just this screen (via the mocked Navigation.goBack) rather than tearing down the whole RHP stack
            // with dismissModal, and defers the write to an afterTransition callback instead of writing immediately.
            expect(Navigation.goBack).toHaveBeenCalled();
            expect(Navigation.dismissModal).not.toHaveBeenCalled();

            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            expect(options?.afterTransition).toBeInstanceOf(Function);
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();

            options?.afterTransition?.();

            expect(updateApprovalWorkflow).toHaveBeenCalledTimes(1);
            expect(updateApprovalWorkflowRules).not.toHaveBeenCalled();
        });

        it('writes through the rules-based path instead when MULTIPLE_APPROVERS is enabled', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            });

            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();

            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            options?.afterTransition?.();

            expect(updateApprovalWorkflowRules).toHaveBeenCalledTimes(1);
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        });

        it('writes rules under MULTIPLE_APPROVERS for a policy without rules whose over-limit approver sends reports along the workflow', async () => {
            // Given the beta is on, and the policy has no rules while Alice sends reports over her limit to Carol, who approves
            // them, just as the workflow ends after Alice for every other report
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[ALICE_EMAIL]: {approvalLimit: 10000, overLimitForwardsTo: CAROL_EMAIL}}});
                await waitForBatchedUpdatesWithAct();
            });

            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            // When the admin saves Alice's workflow
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();
            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            options?.afterTransition?.();

            // Then it's saved as rules, which send the reports over Alice's limit to Carol the same way
            expect(updateApprovalWorkflowRules).toHaveBeenCalledTimes(1);
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        });

        it("doesn't open a workflow whose employee settings fork some reports away from it", async () => {
            // Given the beta is on, and Carol sends Bob's reports to Alice, but the ones over 500.00 to Bob, who approves them,
            // so Alice never gets them
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                    employeeList: {[CAROL_EMAIL]: {email: CAROL_EMAIL, forwardsTo: ALICE_EMAIL, approvalLimit: 50000, overLimitForwardsTo: BOB_EMAIL}},
                });
                await waitForBatchedUpdatesWithAct();
            });

            // When the admin opens Bob's workflow for editing
            renderEditPage(bobsWorkflowRoute);
            await waitForBatchedUpdatesWithAct();

            // Then the editor isn't shown, since saving the workflow would drop its fork unseen, which only removing it should do
            expect(screen.queryByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeNull();
            expect(updateApprovalWorkflowRules).not.toHaveBeenCalled();
        });

        it.each([true, false])('warns before a Members destination drops employee routing forks (confirm=%s)', async (confirm) => {
            // Given a confirmed Members destination still has a hidden employee-routing fork
            const policy = {
                ...buildPolicy(),
                employeeList: {...buildPolicy().employeeList, [CAROL_EMAIL]: {email: CAROL_EMAIL, forwardsTo: ALICE_EMAIL, approvalLimit: 50000, overLimitForwardsTo: BOB_EMAIL}},
            };
            const original = convertApprovalWorkflowRulesToWorkflows({
                policy,
                personalDetails: buildPersonalDetailsList(),
                rules: {},
                localeCompare: (a, b) => a.localeCompare(b),
            }).approvalWorkflows.find((workflow) => workflow.approvers[0]?.email === CAROL_EMAIL);
            if (!original) {
                throw new Error('Expected the employee-routed destination');
            }
            const draft = buildConfirmedMemberDraft();
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                    ...draft,
                    approvers: [
                        {email: CAROL_EMAIL, displayName: 'carol'},
                        {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: 100000},
                    ],
                    memberWorkflow: {policyID: POLICY_ID, member: {email: BOB_EMAIL, displayName: 'bob'}, isConfirmed: true, destination: original},
                });
            });
            mockShowConfirmModal.mockImplementationOnce(() => Promise.resolve({action: confirm ? 'CONFIRM' : 'CLOSE'}));
            renderEditPage({...bobsWorkflowRoute, params: {...bobsWorkflowRoute.params, memberToMove: BOB_EMAIL}});
            await waitForBatchedUpdatesWithAct();
            // When Save is pressed and the admin confirms or cancels the warning
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();
            // Then saving can navigate away only after explicit confirmation
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: translateLocal('workflowsEditApprovalsPage.hiddenRoutesTitle')}));
            expect(Navigation.goBack).toHaveBeenCalledTimes(confirm ? 1 : 0);
        });
    });

    describe('Delete', () => {
        it('pops only the editor and removes the workflow after the transition', async () => {
            // Given Bob's workflow, which submits to Carol and so isn't the policy's default, is open in the editor
            renderEditPage(bobsWorkflowRoute);
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the trash button in the header and confirms
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.delete')}), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            expect(Navigation.goBack).toHaveBeenCalled();
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(removeApprovalWorkflow).not.toHaveBeenCalled();

            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            options?.afterTransition?.();

            expect(removeApprovalWorkflow).toHaveBeenCalledTimes(1);
        });
    });

    describe('report total conditions', () => {
        const aliceApprover: Approver = {email: ALICE_EMAIL, displayName: 'alice'};
        const bobOverLimitApprover: Approver = {email: BOB_EMAIL, displayName: 'bob', overLimitAmount: 10000};

        /** Resumes an edit of Alice's workflow where the admin added Bob as a step that only gets the reports over 100.00 */
        async function resumeEditWithApprovers(approvers: Approver[]) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                    action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                    policyID: POLICY_ID,
                    approvers,
                    originalApprovers: [aliceApprover],
                    members: [{email: ALICE_EMAIL, displayName: 'alice'}],
                    availableMembers: [],
                    usedApproverEmails: [],
                    isDefault: true,
                });
                await waitForBatchedUpdatesWithAct();
            });
            renderEditPage();
            await waitForBatchedUpdatesWithAct();
        }

        async function saveAndFinishTransition() {
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();
            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            options?.afterTransition?.();
        }

        it.each([false, true])('counts dropping the conditions as a change from a member profile (Carol shared with another member: %s)', async (isCarolShared) => {
            // Given Bob's profile shows Carol's chain, where reports over 1000.00 also go to Alice, saved that way on the legacy backend
            const approvers: Approver[] = [
                {email: CAROL_EMAIL, displayName: 'carol'},
                {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: 100000},
            ];
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                    employeeList: {
                        [CAROL_EMAIL]: {approvalLimit: 100000, overLimitForwardsTo: ALICE_EMAIL},
                        ...(isCarolShared ? {[ALICE_EMAIL]: {submitsTo: CAROL_EMAIL}} : {}),
                    },
                });
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                    ...INITIAL_APPROVAL_WORKFLOW,
                    action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                    members: [{email: BOB_EMAIL, displayName: 'bob'}],
                    approvers,
                    originalApprovers: approvers,
                    memberWorkflow: {policyID: POLICY_ID, member: {email: BOB_EMAIL, displayName: 'bob'}, isConfirmed: false},
                });
            });
            renderEditPage({...mockRoute, params: {...mockRoute.params, memberToMove: BOB_EMAIL}});
            await waitForBatchedUpdatesWithAct();
            const getSaveButton = () => screen.getByRole('button', {name: translateLocal('workflowsApprovalPanel.saveWorkflow')});
            expect(getSaveButton()).toBeDisabled();

            // When the admin switches to Simple, which saves every step without its condition
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: new RegExp(translateLocal('workflowsApprovalPanel.simple'))}));
            await waitForBatchedUpdatesWithAct();

            if (isCarolShared) {
                // Then Save stays disabled, since dropping the condition would also reroute the other member's reports
                expect(getSaveButton()).toBeDisabled();
                return;
            }

            // Then Save is enabled, and pressing it warns about the conditions before saving
            expect(getSaveButton()).not.toBeDisabled();
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: translateLocal('workflowsApprovalPanel.removeAdvancedSettingsTitle')}));
            expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        });

        it('lets the admin press Save with an empty step, and points at the step instead of saving', async () => {
            // Given Alice's workflow has a second step with no approver yet
            await resumeEditWithApprovers([aliceApprover, {email: '', displayName: ''}]);

            // When the admin presses Save
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();

            // Then the empty step is flagged and nothing is saved
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.errors?.['approver-1']).toBe('common.error.fieldRequired');
            expect(Navigation.goBack).not.toHaveBeenCalled();
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        });

        it('flags an empty step from Simple before asking to remove the conditions, so the admin never agrees to a save that fails', async () => {
            // Given Alice's workflow has a second step with a condition but no approver yet, while the admin is in Simple
            await resumeEditWithApprovers([aliceApprover, {email: '', displayName: '', overLimitAmount: 10000}]);
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: new RegExp(translateLocal('workflowsApprovalPanel.simple'))}));
            await waitForBatchedUpdatesWithAct();

            // When the admin presses Save
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();

            // Then the empty step is flagged without the warning, and nothing is saved
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.errors?.['approver-1']).toBe('common.error.fieldRequired');
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        });

        it('saves the conditions without a warning from Advanced', async () => {
            // Given a Control workspace, which opens the editor in Advanced, and a changed workflow with a condition
            await resumeEditWithApprovers([aliceApprover, bobOverLimitApprover]);

            // When the admin saves
            await saveAndFinishTransition();

            // Then the condition is saved as it is, without asking the admin first
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(jest.mocked(updateApprovalWorkflow).mock.calls.at(0)?.[0].approvers.at(1)?.overLimitAmount).toBe(10000);
        });

        it('warns before a change saved from Simple drops the conditions, and drops them once the admin agrees', async () => {
            // Given a changed workflow with a condition, while the admin is in Simple where conditions are hidden
            await resumeEditWithApprovers([aliceApprover, bobOverLimitApprover]);
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: new RegExp(translateLocal('workflowsApprovalPanel.simple'))}));
            await waitForBatchedUpdatesWithAct();

            // When the admin saves and agrees to remove the Advanced settings
            await saveAndFinishTransition();

            // Then the admin was warned, and Bob is saved as a step that gets every report
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: translateLocal('workflowsApprovalPanel.removeAdvancedSettingsTitle'),
                    confirmText: translateLocal('workflowsApprovalPanel.saveAndRemove'),
                }),
            );
            const savedApprovers = jest.mocked(updateApprovalWorkflow).mock.calls.at(0)?.[0].approvers;
            expect(savedApprovers?.map((approver) => approver.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
            expect(savedApprovers?.at(1)?.overLimitAmount).toBeUndefined();
        });

        it('saves nothing when the admin cancels the warning about dropping the conditions', async () => {
            // Given a changed workflow with a condition, while the admin is in Simple
            await resumeEditWithApprovers([aliceApprover, bobOverLimitApprover]);
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: new RegExp(translateLocal('workflowsApprovalPanel.simple'))}));
            await waitForBatchedUpdatesWithAct();

            // When the admin saves but cancels the warning
            mockShowConfirmModal.mockResolvedValueOnce({action: 'CLOSE'});
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();

            // Then the editor stays open and the workflow keeps its condition
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(Navigation.goBack).not.toHaveBeenCalled();
            expect(updateApprovalWorkflow).not.toHaveBeenCalled();
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.approvers.at(1)?.overLimitAmount).toBe(10000);
        });
    });

    describe('approver no longer on the workspace', () => {
        it('flags the approver as soon as the editor opens and blocks saving', async () => {
            // Given Bob still submits to someone who was removed from the workspace
            const bobEmail = 'bob@example.com';
            const removedEmail = 'removed@example.com';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[bobEmail]: {email: bobEmail, submitsTo: removedEmail}}});
                await waitForBatchedUpdatesWithAct();
            });

            // When the admin opens that workflow in the editor
            renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: removedEmail}});
            await waitForBatchedUpdatesWithAct();

            // Then the approver shows the error right away, before any Save attempt
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: `${removedEmail}. ${translateLocal('workflowsPage.approverNotWorkspaceMember')}`})).toBeOnTheScreen();
            expect(await screen.findByText(translateLocal('workflowsPage.approverNotWorkspaceMember'))).toBeOnTheScreen();
            const errorMessage = screen.UNSAFE_getAllByType(FormHelpMessage).find((message) => message.props.message === translateLocal('workflowsPage.approverNotWorkspaceMember'));
            expect(errorMessage?.props.shouldShowRedDotIndicator).toBe(true);
            expect(errorMessage?.props.style).toEqual(expect.arrayContaining([expect.objectContaining({alignItems: 'flex-start'})]));

            // And saving is blocked until the admin picks a new approver or deletes the workflow
            jest.mocked(Navigation.goBack).mockClear();
            fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
            await waitForBatchedUpdatesWithAct();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });
    });

    it('tells screen readers the members field needs a review and stops once it is repaired', async () => {
        // Given an editable workflow with a member validation error
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                policyID: POLICY_ID,
                approvers: [{email: ALICE_EMAIL, displayName: 'alice'}],
                originalApprovers: [{email: ALICE_EMAIL, displayName: 'alice'}],
                members: [{email: BOB_EMAIL, displayName: 'bob'}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                errors: {members: 'common.error.fieldRequired'},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // When the editor opens, the field must announce that it needs a review rather than only display the error
        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        // Then the field names its members and that it needs a review, and the error itself shows below it
        const fieldLabel = `${translateLocal('workflowsApprovalPanel.workflowAppliesTo')}, bob`;
        const errorLabel = `${fieldLabel}. ${translateLocal('common.yourReviewIsRequired')}`;
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: errorLabel})).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();

        // When the member error is repaired
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the stale review announcement is no longer part of the field's name
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: fieldLabel})).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: errorLabel})).not.toBeOnTheScreen();
    });

    it('adds the members checked in the list only once the admin applies them', async () => {
        // Given Bob's workflow, where Bob submits to Carol, is open in the editor on a phone, where the list opens as a bottom sheet
        const actualUseResponsiveLayout = jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout').default;
        jest.mocked(useResponsiveLayout).mockImplementation(() => ({...actualUseResponsiveLayout(), shouldUseNarrowLayout: true, isSmallScreenWidth: true}));
        renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: CAROL_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // When the admin opens the members list and checks Alice
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: new RegExp(`^${translateLocal('workflowsApprovalPanel.workflowAppliesTo')}`)}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getAllByText(ALICE_EMAIL).at(0) ?? screen.getByText(ALICE_EMAIL));
        await waitForBatchedUpdatesWithAct();

        // Then checking a row alone leaves the workflow's members as they were
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([BOB_EMAIL]);

        // When the admin applies the checked members
        fireEvent.press(screen.getByText(translateLocal('common.apply')));
        await waitForBatchedUpdatesWithAct();

        // Then Alice joins the workflow next to Bob
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email).sort()).toEqual([ALICE_EMAIL, BOB_EMAIL]);
        jest.mocked(useResponsiveLayout).mockImplementation(actualUseResponsiveLayout);
    });

    it('invites someone who is not a member yet before adding them, as the Expenses from page does', async () => {
        // Given Bob's workflow open in the editor
        const newMemberEmail = 'dave@example.com';
        renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: CAROL_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // When the admin searches the members list for someone outside the workspace, checks them and applies
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: new RegExp(`^${translateLocal('workflowsApprovalPanel.workflowAppliesTo')}`)}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText(translateLocal('workflowsApprovalPanel.searchMembers')), newMemberEmail);
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.USE_DEBOUNCED_STATE_DELAY + 100);
            });
        });
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getAllByText(newMemberEmail).at(0) ?? screen.getByText(newMemberEmail));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.apply')));
        await waitForBatchedUpdatesWithAct();

        // Then the invite page opens with them, and they join the workflow only once the invitation is sent
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE.path));
        expect(Object.keys((await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)) ?? {})).toEqual([newMemberEmail]);
        const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(approvalWorkflow?.pendingInviteMembers?.map((member) => member.email).sort()).toEqual([BOB_EMAIL, newMemberEmail]);
        expect(approvalWorkflow?.members.map((member) => member.email)).toEqual([BOB_EMAIL]);
    });

    it('closes the members list before it asks about or applies the change, since iOS cannot show a modal over the open sheet', async () => {
        // Given Bob's workflow open in the editor, with the list's close held until the test lets it finish
        let finishClosing: (() => void | Promise<void>) | undefined;
        const closeSpy = jest.spyOn(ModalActions, 'close').mockImplementation((onModalCloseCallback) => {
            finishClosing = onModalCloseCallback;
        });
        renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: CAROL_EMAIL}});
        await waitForBatchedUpdatesWithAct();

        // When the admin checks Alice and applies
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: new RegExp(`^${translateLocal('workflowsApprovalPanel.workflowAppliesTo')}`)}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getAllByText(ALICE_EMAIL).at(0) ?? screen.getByText(ALICE_EMAIL));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.apply')));
        await waitForBatchedUpdatesWithAct();

        // Then the list starts closing and nothing changes until it has closed
        expect(closeSpy).toHaveBeenCalledTimes(1);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([BOB_EMAIL]);

        // When the list has closed
        await act(async () => {
            await finishClosing?.();
        });
        await waitForBatchedUpdatesWithAct();

        // Then Alice joins the workflow
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email).sort()).toEqual([ALICE_EMAIL, BOB_EMAIL]);
        closeSpy.mockRestore();
    });

    it('keeps showing what the admin picked while the members list closes', async () => {
        // Given Bob's workflow open in the editor, with a members list that stays on screen as it animates out, and its close held
        mockShouldKeepMembersListOnClose = true;
        let finishClosing: (() => void | Promise<void>) | undefined;
        const closeSpy = jest.spyOn(ModalActions, 'close').mockImplementation((onModalCloseCallback) => {
            finishClosing = onModalCloseCallback;
            mockCloseMembersList?.();
        });
        renderEditPage({...mockRoute, params: {policyID: POLICY_ID, firstApproverEmail: CAROL_EMAIL}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: new RegExp(`^${translateLocal('workflowsApprovalPanel.workflowAppliesTo')}`)}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // When the admin swaps Bob for Alice and applies
        fireEvent.press(screen.getAllByText(ALICE_EMAIL).at(0) ?? screen.getByText(ALICE_EMAIL));
        fireEvent.press(screen.getAllByText(BOB_EMAIL).at(-1) ?? screen.getByText(BOB_EMAIL));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.apply')));
        await waitForBatchedUpdatesWithAct();

        // Then the closing list still shows that choice, since the workflow only changes once the list is gone
        const rowStates = (email: string) => screen.getAllByLabelText(email).map((row): unknown => row.props.accessibilityState);
        expect(rowStates(ALICE_EMAIL)).toContainEqual(expect.objectContaining({checked: true}));
        expect(rowStates(ALICE_EMAIL)).not.toContainEqual(expect.objectContaining({checked: false}));
        expect(rowStates(BOB_EMAIL)).toContainEqual(expect.objectContaining({checked: false}));
        expect(rowStates(BOB_EMAIL)).not.toContainEqual(expect.objectContaining({checked: true}));

        await act(async () => {
            await finishClosing?.();
        });
        closeSpy.mockRestore();
        mockShouldKeepMembersListOnClose = false;
    });

    it('announces circular-reference errors without reading HTML formatting aloud', async () => {
        // Given a circular-reference error whose visual copy contains HTML formatting
        const invalidApproverIndex = 1;
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                policyID: POLICY_ID,
                approvers: [
                    {email: ALICE_EMAIL, displayName: 'alice'},
                    {email: BOB_EMAIL, displayName: 'bob'},
                ],
                originalApprovers: [{email: ALICE_EMAIL, displayName: 'alice'}],
                members: [{email: CAROL_EMAIL, displayName: 'carol'}],
                availableMembers: [],
                usedApproverEmails: [],
                isDefault: false,
                errors: {[`approver-${invalidApproverIndex}`]: 'workflowsPage.approverCircularReference'},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // When the editor exposes the invalid approver to assistive technology
        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        // Then its name includes the useful error text, not the visual markup
        const errorText = translateLocal('workflowsPage.approverCircularReference', 'bob', 'alice');
        const errorLabel = `bob. ${Parser.htmlToText(errorText)}`;
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: errorLabel})).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: `bob. ${errorText}`})).not.toBeOnTheScreen();

        // When the error is cleared, the row must stop announcing the old problem
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then only the approver name remains
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'bob'})).toBeOnTheScreen();
    });

    describe('shared approver hint', () => {
        const aliceApprover: Approver = {
            email: ALICE_EMAIL,
            displayName: 'alice',
        };

        // Alice also approves another workflow, which is the case the hint is about.
        const workflowWithSharedApprover: ApprovalWorkflowOnyx = {
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            policyID: POLICY_ID,
            approvers: [aliceApprover],
            originalApprovers: [aliceApprover],
            members: [{email: 'member@example.com', displayName: 'Member'}],
            availableMembers: [],
            usedApproverEmails: [ALICE_EMAIL],
            isDefault: false,
        };

        it('is shown without the multiple approvers beta', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, workflowWithSharedApprover);
                await waitForBatchedUpdatesWithAct();
            });

            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('workflowsPage.approverInMultipleWorkflows'))).toBeOnTheScreen();
        });

        it('is hidden with the multiple approvers beta, since each workflow routes through its own rules', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, workflowWithSharedApprover);
                await waitForBatchedUpdatesWithAct();
            });

            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('workflowsPage.approverInMultipleWorkflows'))).not.toBeOnTheScreen();
        });
    });
});
