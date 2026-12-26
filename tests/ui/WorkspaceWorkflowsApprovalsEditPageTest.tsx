import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import FormHelpMessage from '@components/FormHelpMessage';
import Header from '@components/Header';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {getIsOffline, setForceOffline} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {convertApprovalWorkflowRulesToWorkflows, convertPolicyEmployeesToApprovalWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import WorkspaceWorkflowsApprovalsEditPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsEditPage';

import {removeApprovalWorkflow, updateApprovalWorkflow, updateApprovalWorkflowRules} from '@userActions/Workflow';
import type * as WorkflowActions from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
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
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
        avatarURL: '',
        lastModified: new Date().toISOString(),
        pendingAction: null,
        errors: {},
    } as Policy;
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
                            <WorkspaceWorkflowsApprovalsEditPage
                                // @ts-expect-error - route type from navigator
                                route={route}
                            />
                        </ComposeProviders>
                    )}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>,
    );

describe('WorkspaceWorkflowsApprovalsEditPage', () => {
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
        fireEvent.press(screen.getByRole('button', {name: translateLocal('common.save')}));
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
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).toBeDisabled();
        // When a real secondary-approver edit is made and then reverted
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [...draft.approvers, {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: 50000}]});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).not.toBeDisabled();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: draft.approvers});
        });
        await waitForBatchedUpdatesWithAct();
        // Then reverting disables Save again, without treating offline state as a reason to block real edits
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).toBeDisabled();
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
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).toBeDisabled();

        // When an approver is added or just an existing limit changes, without Confirm
        await act(async () => {
            setForceOffline(true);
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
                approvers: [originalApprovers[0], {email: ALICE_EMAIL, displayName: 'alice', overLimitAmount: limitOnly ? 60000 : 50000}],
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then Save is enabled, but the edit is still draft-only and Delete stays absent
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).not.toBeDisabled();
        expect(updateApprovalWorkflow).not.toHaveBeenCalled();
        expect(updateApprovalWorkflowRules).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(screen.queryByText(translateLocal('common.delete'))).not.toBeOnTheScreen();

        // When the chain is reverted, Save becomes a no-op again
        await act(async () => Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: originalApprovers}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: translateLocal('common.save')})).toBeDisabled();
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
        expect(screen.getByRole('button', {name: translateLocal('workflowsCreateApprovalsPage.submitButton')})).not.toBeDisabled();
        // When Alice starts submitting through Carol while the editor remains open
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[ALICE_EMAIL]: {submitsTo: CAROL_EMAIL}}});
        });
        await waitForBatchedUpdatesWithAct();
        // Then Save disables before navigating away, preserving the draft for correction
        const save = screen.getByRole('button', {name: translateLocal('workflowsCreateApprovalsPage.submitButton')});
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
        fireEvent.press(screen.getByText(translateLocal('common.save')));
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

    describe('basic approval mode', () => {
        beforeEach(async () => {
            // Given a basic approval workspace where Alice, the default approver, still forwards to Carol from when it used advanced approvals
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    employeeList: {
                        [ALICE_EMAIL]: {forwardsTo: CAROL_EMAIL},
                        [BOB_EMAIL]: {submitsTo: ALICE_EMAIL},
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });
        });

        it.each([false, true])(
            'ends the default workflow at its first approver, since basic approval ignores forwardsTo (multiple approvers beta: %s)',
            async (isMultipleApproversBetaEnabled) => {
                // Given the multiple approvers beta is on or off
                await act(async () => {
                    await Onyx.set(ONYXKEYS.BETAS, isMultipleApproversBetaEnabled ? [CONST.BETAS.MULTIPLE_APPROVERS] : []);
                });

                // When the admin opens the default workflow in the editor
                renderEditPage();
                await waitForBatchedUpdatesWithAct();

                // Then Alice is its only approver, as on the Approvals tab, because reports stop at her
                const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
                expect(approvalWorkflow?.approvers.map((approver) => approver?.email)).toEqual([ALICE_EMAIL]);
                expect(screen.queryByText('carol')).not.toBeOnTheScreen();
            },
        );

        it('keeps basic approval and drops the stale forwardsTo when the default workflow is saved', async () => {
            // Given the admin opened the default workflow in the editor
            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            // When they save it without changes
            fireEvent.press(screen.getByText(translateLocal('common.save')));
            await waitForBatchedUpdatesWithAct();
            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            await act(async () => {
                options?.afterTransition?.();
            });

            // Then Carol, whom the workflow didn't show, isn't turned into a live approver by an upgrade to advanced approval
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`);
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(policy?.employeeList?.[ALICE_EMAIL]?.forwardsTo).toBeFalsy();
        });
    });

    describe('Save', () => {
        it('pops only the editor and applies the update after the transition', async () => {
            renderEditPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText(translateLocal('common.save')));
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

            fireEvent.press(screen.getByText(translateLocal('common.save')));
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
            fireEvent.press(screen.getByText(translateLocal('common.save')));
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
            expect(screen.queryByText(translateLocal('common.save'))).toBeNull();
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
            fireEvent.press(screen.getByText(translateLocal('common.save')));
            await waitForBatchedUpdatesWithAct();
            // Then saving can navigate away only after explicit confirmation
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: translateLocal('workflowsEditApprovalsPage.hiddenRoutesTitle')}));
            expect(Navigation.goBack).toHaveBeenCalledTimes(confirm ? 1 : 0);
        });
    });

    describe('Delete', () => {
        it('pops only the editor and removes the workflow after the transition', async () => {
            // Bob's workflow (submits to Carol) is not the policy's default, so the Delete button renders for it.
            renderEditPage(bobsWorkflowRoute);
            await waitForBatchedUpdatesWithAct();

            // MenuItem's onPressAction only forwards to onPress when it is handed a truthy event, so fireEvent.press
            // has to supply one rather than being called bare the way the Save button above can be.
            fireEvent.press(screen.getByText(translateLocal('common.delete')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            expect(Navigation.goBack).toHaveBeenCalled();
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(removeApprovalWorkflow).not.toHaveBeenCalled();

            const [, options] = jest.mocked(Navigation.goBack).mock.calls.at(-1) ?? [];
            options?.afterTransition?.();

            expect(removeApprovalWorkflow).toHaveBeenCalledTimes(1);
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
            fireEvent.press(screen.getByText(translateLocal('common.save')));
            await waitForBatchedUpdatesWithAct();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });
    });

    it('includes the expenses-from error in the row accessible name and clears it after repair', async () => {
        // Given an editable workflow with a member validation error
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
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

        // When the editor opens, the row must announce the error rather than only display it
        renderEditPage();
        await waitForBatchedUpdatesWithAct();

        // Then the interactive row includes both its member label and the localized error
        const errorLabel = `bob. ${translateLocal('common.error.fieldRequired')}`;
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: errorLabel})).toBeOnTheScreen();

        // When the member error is repaired
        await act(async () => {
            await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then stale error copy is no longer part of the row's name
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'bob'})).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: errorLabel})).not.toBeOnTheScreen();
    });

    it('announces circular-reference errors without reading HTML formatting aloud', async () => {
        // Given a circular-reference error whose visual copy contains HTML formatting
        const invalidApproverIndex = 1;
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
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
