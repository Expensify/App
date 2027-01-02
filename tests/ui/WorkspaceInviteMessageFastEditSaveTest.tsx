import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useBeforeRemove from '@hooks/useBeforeRemove';

import {addMembersToWorkspace} from '@libs/actions/Policy/Member';
import {saveFastEditApprovalWorkflow, setApprovalWorkflowMembers} from '@libs/actions/Workflow';
import type * as WorkflowActions from '@libs/actions/Workflow';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import WorkspaceInviteMessageComponent from '@pages/workspace/members/WorkspaceInviteMessageComponent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {ApprovalWorkflowOnyx, Approver, Member} from '@src/types/onyx/ApprovalWorkflow';
import type {CurrentUserPersonalDetails, PersonalDetailsList} from '@src/types/onyx/PersonalDetails';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-fast-edit-invite-test-policy';
const ALICE_EMAIL = 'alice@example.com';
const ALICE_ACCOUNT_ID = 1;
const BOB_EMAIL = 'bob@example.com';
const BOB_ACCOUNT_ID = 2;
const CAROL_EMAIL = 'carol@example.com';
const CAROL_ACCOUNT_ID = 3;
// Not in the workspace yet, so picking them on the expenses-from page is what leads to the invite page.
const DANA_EMAIL = 'dana@example.com';
const DANA_ACCOUNT_ID = 4;

// "+N more" and the create flow open expenses-from directly. The Edit page opens it as a dynamic child route.
const DIRECT_EXPENSES_FROM_ROUTE = `workspaces/${POLICY_ID}/workflows/approvals/expenses-from` as Route;
const EDIT_PAGE_ROUTE = `workspaces/${POLICY_ID}/workflows/approvals/edit`;
const EDIT_PAGE_EXPENSES_FROM_ROUTE = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path, EDIT_PAGE_ROUTE);
const RETURN_TO_PICKER_ACTIONS = [CONST.NAVIGATION.ACTION_TYPE.GO_BACK, CONST.NAVIGATION.ACTION_TYPE.POP];
const LEAVE_FLOW_ACTIONS = [CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL, CONST.NAVIGATION.ACTION_TYPE.RESET, CONST.NAVIGATION.ACTION_TYPE.NAVIGATE];
const REMOVAL_ACTIONS = [...RETURN_TO_PICKER_ACTIONS, ...LEAVE_FLOW_ACTIONS];

jest.mock('@hooks/useBeforeRemove', () => jest.fn());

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

// goBack runs afterTransition right away, since no screen transition ever finishes in a test.
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn((_route?: string, options?: {afterTransition?: () => void}) => options?.afterTransition?.()),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
}));

jest.mock('@libs/actions/Workflow', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/Workflow');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        saveFastEditApprovalWorkflow: jest.fn(),
        setApprovalWorkflowMembers: jest.fn(jest.requireActual<typeof WorkflowActions>('@libs/actions/Workflow').setApprovalWorkflowMembers),
    };
});

jest.mock('@libs/actions/Policy/Member', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/Policy/Member');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        addMembersToWorkspace: jest.fn(),
    };
});

const saveFastEditApprovalWorkflowMock = jest.mocked(saveFastEditApprovalWorkflow);
const addMembersToWorkspaceMock = jest.mocked(addMembersToWorkspace);
const goBackMock = jest.mocked(Navigation.goBack);
const navigateMock = jest.mocked(Navigation.navigate);

const CAROL_APPROVER: Approver = {email: CAROL_EMAIL, displayName: 'carol'};
const ALICE_MEMBER: Member = {email: ALICE_EMAIL, displayName: 'alice'};
const BOB_MEMBER: Member = {email: BOB_EMAIL, displayName: 'bob'};
const DANA_MEMBER: Member = {email: DANA_EMAIL, displayName: 'dana'};

function buildPolicy(): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ALICE_EMAIL,
        employeeList: {
            [ALICE_EMAIL]: {email: ALICE_EMAIL, submitsTo: ALICE_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            [BOB_EMAIL]: {email: BOB_EMAIL, submitsTo: CAROL_EMAIL, role: CONST.POLICY.ROLE.USER},
            [CAROL_EMAIL]: {email: CAROL_EMAIL, submitsTo: ALICE_EMAIL, role: CONST.POLICY.ROLE.USER},
        },
        approver: ALICE_EMAIL,
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
        avatarURL: '',
        pendingAction: null,
        errors: {},
    } as Policy;
}

const currentUserPersonalDetails = {
    accountID: ALICE_ACCOUNT_ID,
    login: ALICE_EMAIL,
    email: ALICE_EMAIL,
    displayName: 'alice',
} as CurrentUserPersonalDetails;

/** Seeds a provisional invitation without changing the parent editor's accepted members. */
async function seedHandOff(overrides: Partial<ApprovalWorkflowOnyx>) {
    const seededWorkflow: ApprovalWorkflowOnyx = {
        action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
        approvers: [CAROL_APPROVER],
        originalApprovers: [CAROL_APPROVER],
        originalMembers: [ALICE_MEMBER, BOB_MEMBER],
        members: [ALICE_MEMBER, BOB_MEMBER],
        pendingInviteMembers: [ALICE_MEMBER, BOB_MEMBER, DANA_MEMBER],
        availableMembers: [ALICE_MEMBER, BOB_MEMBER],
        usedApproverEmails: [],
        isDefault: false,
        ...overrides,
    };
    await act(async () => {
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, seededWorkflow);
        await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`, {[DANA_EMAIL]: DANA_ACCOUNT_ID});
        await waitForBatchedUpdatesWithAct();
    });
}

async function renderInviteMessage(backTo: Route, policy = buildPolicy()) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <WorkspaceInviteMessageComponent
                        policy={policy}
                        policyID={POLICY_ID}
                        backTo={backTo}
                        currentUserPersonalDetails={currentUserPersonalDetails}
                    />
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function renderAndPressInvite(backTo: Route) {
    await renderInviteMessage(backTo);
    fireEvent.press(screen.getByText('Invite'));
    await waitForBatchedUpdatesWithAct();
}

async function removeInvitationScreen(actionType: string) {
    await act(async () => {
        jest.mocked(useBeforeRemove).mock.lastCall?.[0]({
            type: 'beforeRemove',
            data: {action: {type: actionType}},
            preventDefault: jest.fn(),
            defaultPrevented: false,
        });
    });
    await waitForBatchedUpdatesWithAct();
}

describe('WorkspaceInviteMessageComponent - "+N more" workflow edit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(ONYXKEYS.BETAS, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ALICE_ACCOUNT_ID]: buildPersonalDetails(ALICE_EMAIL, ALICE_ACCOUNT_ID, 'alice'),
                [BOB_ACCOUNT_ID]: buildPersonalDetails(BOB_EMAIL, BOB_ACCOUNT_ID, 'bob'),
                [CAROL_ACCOUNT_ID]: buildPersonalDetails(CAROL_EMAIL, CAROL_ACCOUNT_ID, 'carol'),
                [DANA_ACCOUNT_ID]: buildPersonalDetails(DANA_EMAIL, DANA_ACCOUNT_ID, 'dana'),
            } satisfies PersonalDetailsList);
            await Onyx.merge(ONYXKEYS.SESSION, {email: ALICE_EMAIL, accountID: ALICE_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('hides the work arrangement row when its beta is disabled', async () => {
        // Given a home and office workspace where the work arrangement beta is disabled
        const policy = {
            ...buildPolicy(),
            commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, isOfficeWorkArrangement: true},
        };
        await renderInviteMessage(DIRECT_EXPENSES_FROM_ROUTE, policy);

        // When the invite confirmation page renders
        // Then the unavailable work arrangement editor is not shown
        expect(screen.queryByText('Work arrangement')).not.toBeOnTheScreen();
    });

    it('goes back to Workflows and saves the workflow with the invited member on a "+N more" edit', async () => {
        // Given a "+N more" edit that came here to invite Dana
        await seedHandOff({isFastEdit: true});

        // When the admin sends the invite
        await renderAndPressInvite(DIRECT_EXPENSES_FROM_ROUTE);

        // Then the admin lands on the Workflows page and the workflow is saved with Dana in it
        expect(goBackMock).toHaveBeenCalledTimes(1);
        expect(goBackMock.mock.calls.at(0)?.at(0)).toBe(`workspaces/${POLICY_ID}/workflows`);
        expect(saveFastEditApprovalWorkflowMock).toHaveBeenCalledTimes(1);
        const [params] = saveFastEditApprovalWorkflowMock.mock.calls.at(0) ?? [];
        expect(params?.approvalWorkflow.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL, DANA_EMAIL]);
        expect(navigateMock).not.toHaveBeenCalled();
    });

    it.each(LEAVE_FLOW_ACTIONS)('preserves the deferred fast-edit save with a different invitation approver on %s', async (actionType) => {
        // Given a "+N more" edit where the admin explicitly assigns Dana to Alice instead of the edited workflow's approver, Carol
        await seedHandOff({isFastEdit: true, pendingInviteMembers: [ALICE_MEMBER, DANA_MEMBER]});
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${POLICY_ID}`, ALICE_EMAIL);
            await waitForBatchedUpdatesWithAct();
        });

        // When the admin sends the invite
        goBackMock.mockImplementationOnce(() => {});
        await renderAndPressInvite(DIRECT_EXPENSES_FROM_ROUTE);

        // Then accepted members are not overwritten while the transition is pending
        expect(jest.mocked(setApprovalWorkflowMembers)).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        await removeInvitationScreen(actionType);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
        await act(async () => {
            goBackMock.mock.lastCall?.[1]?.afterTransition?.();
        });

        // Then the captured save retains Bob's removal without reassigning Dana from Alice to Carol
        expect(addMembersToWorkspaceMock.mock.lastCall?.[8]?.approverEmail).toBe(ALICE_EMAIL);
        expect(saveFastEditApprovalWorkflowMock).toHaveBeenCalledTimes(1);
        const [params] = saveFastEditApprovalWorkflowMock.mock.calls.at(0) ?? [];
        expect(params?.approvalWorkflow.members.map((member) => member.email)).toEqual([ALICE_EMAIL]);
    });

    it('uses the submission snapshot for both the workflow mode and pending members', async () => {
        // Given an invitation rendered before the latest workflow draft is available to its subscription
        await seedHandOff({isFastEdit: false});
        const renderedDraft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        await renderInviteMessage(DIRECT_EXPENSES_FROM_ROUTE);
        const getSpy = jest.spyOn(Onyx, 'get').mockResolvedValueOnce({...renderedDraft, isFastEdit: true, pendingInviteMembers: [BOB_MEMBER, DANA_MEMBER]});

        // When Invite reads the current draft rather than using the earlier rendered selection
        try {
            fireEvent.press(screen.getByText('Invite'));
            await waitForBatchedUpdatesWithAct();

            // Then the latest mode and candidate selection are saved together without publishing unfiltered members
            expect(getSpy).toHaveBeenCalledWith(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(saveFastEditApprovalWorkflowMock.mock.lastCall?.[0].approvalWorkflow.members.map((member) => member.email)).toEqual([BOB_EMAIL, DANA_EMAIL]);
            expect(jest.mocked(setApprovalWorkflowMembers)).not.toHaveBeenCalled();
            expect(navigateMock).not.toHaveBeenCalled();
        } finally {
            getSpy.mockRestore();
        }
    });

    it('does not republish accepted members when no invitation candidates are pending', async () => {
        // Given an invitation without a staged workflow selection
        await seedHandOff({pendingInviteMembers: undefined});

        // When the admin sends the invitation
        await renderAndPressInvite(EDIT_PAGE_EXPENSES_FROM_ROUTE);

        // Then existing members and their errors are not rewritten unnecessarily
        expect(jest.mocked(setApprovalWorkflowMembers)).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
    });

    it.each(REMOVAL_ACTIONS)('discards the provisional selection on %s without changing accepted nested-editor members', async (actionType) => {
        // Given a candidate selection that also removes Bob from the accepted workflow
        await seedHandOff({isFastEdit: false, pendingInviteMembers: [ALICE_MEMBER, DANA_MEMBER]});
        await renderInviteMessage(EDIT_PAGE_EXPENSES_FROM_ROUTE);

        // When the invitation screen is removed without submitting, including whole-modal dismissal
        await removeInvitationScreen(actionType);

        // Then the accepted members are untouched and no candidate can leak into the next editor session
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
        expect(draft?.pendingInviteMembers).toBeFalsy();
        expect(addMembersToWorkspaceMock).not.toHaveBeenCalled();
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({});
    });

    it('accepts candidate members on Invite and keeps them after the invitation screen is removed', async () => {
        // Given a nested workflow edit where the invitation candidate removes Bob and adds Dana
        await seedHandOff({isFastEdit: false, pendingInviteMembers: [ALICE_MEMBER, DANA_MEMBER]});

        // When the admin confirms the invitation and the screen is removed
        await renderAndPressInvite(EDIT_PAGE_EXPENSES_FROM_ROUTE);
        await removeInvitationScreen('GO_BACK');

        // Then the parent receives the accepted selection, without saving the workflow prematurely
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, DANA_EMAIL]);
        expect(draft?.pendingInviteMembers).toBeFalsy();
        expect(addMembersToWorkspaceMock).toHaveBeenCalledTimes(1);
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
    });

    it('publishes candidates before returning to an explicit parent editor', async () => {
        // Given an invitation that returns to an existing workflow editor
        await seedHandOff({pendingInviteMembers: [ALICE_MEMBER, DANA_MEMBER]});
        const backTo = `workspaces/${POLICY_ID}/workflows/approvals/expenses-from?backTo=${encodeURIComponent(EDIT_PAGE_ROUTE)}` as const;

        // When the admin sends the invitation
        await renderAndPressInvite(backTo);

        // Then the existing parent receives the selection without saving or opening the creation step
        expect(goBackMock).toHaveBeenCalledWith(EDIT_PAGE_ROUTE);
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, DANA_EMAIL]);
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        expect(navigateMock).not.toHaveBeenCalled();
    });

    describe.each([false, true])('unsubmitted standalone invitation (fast edit: %s)', (isFastEdit) => {
        beforeEach(async () => {
            await seedHandOff({
                action: isFastEdit ? CONST.APPROVAL_WORKFLOW.ACTION.EDIT : CONST.APPROVAL_WORKFLOW.ACTION.CREATE,
                isFastEdit,
                isInitialFlow: !isFastEdit,
            });
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${POLICY_ID}`, ALICE_EMAIL);
                await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${POLICY_ID}`, CONST.POLICY.ROLE.USER);
                await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${POLICY_ID}`, ['Meals']);
                await Onyx.set(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM_DRAFT, {welcomeMessage: 'Draft invitation'});
            });
            await renderInviteMessage(DIRECT_EXPENSES_FROM_ROUTE);
        });

        it.each(RETURN_TO_PICKER_ACTIONS)('preserves the workflow and invitation settings when %s returns to the picker', async (actionType) => {
            // Given an unsubmitted standalone invitation with saved invitation settings
            // When Back removes the invitation but leaves its picker open
            await removeInvitationScreen(actionType);

            // Then candidates are discarded while accepted members and settings remain available to the picker
            const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
            expect(draft?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
            expect(draft?.pendingInviteMembers).toBeFalsy();
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({});
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${POLICY_ID}`)).resolves.toBe(ALICE_EMAIL);
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${POLICY_ID}`)).resolves.toBe(CONST.POLICY.ROLE.USER);
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${POLICY_ID}`)).resolves.toEqual(['Meals']);
            await expect(getOnyxValue(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM_DRAFT)).resolves.toEqual({welcomeMessage: 'Draft invitation'});
            expect(addMembersToWorkspaceMock).not.toHaveBeenCalled();
            expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        });

        it.each(LEAVE_FLOW_ACTIONS)('disposes the workflow and invitation settings when abandoned through %s', async (actionType) => {
            // Given an unsubmitted standalone invitation with saved invitation settings
            // When navigation removes the flow instead of returning to the picker
            await removeInvitationScreen(actionType);

            // Then neither the workflow nor the abandoned invitation settings can leak into a new flow
            await expect(getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).resolves.toBeFalsy();
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({});
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${POLICY_ID}`)).resolves.toBeFalsy();
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${POLICY_ID}`)).resolves.toBeFalsy();
            await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${POLICY_ID}`)).resolves.toBeFalsy();
            await expect(getOnyxValue(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM_DRAFT)).resolves.toBeFalsy();
            expect(addMembersToWorkspaceMock).not.toHaveBeenCalled();
            expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        });
    });

    it.each(REMOVAL_ACTIONS)('preserves a submitted creation flow when the invitation screen is removed through %s', async (actionType) => {
        // Given the initial creation invitation
        await seedHandOff({action: CONST.APPROVAL_WORKFLOW.ACTION.CREATE, isInitialFlow: true});

        // When Invite accepts the candidates and the screen is removed
        await renderAndPressInvite(DIRECT_EXPENSES_FROM_ROUTE);
        await removeInvitationScreen(actionType);

        // Then the approver step still owns the accepted workflow draft
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL, DANA_EMAIL]);
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
    });

    it('protects a submitted workflow before the asynchronous draft read completes', async () => {
        // Given a fast-edit invitation whose draft read will remain pending during navigation
        await seedHandOff({isFastEdit: true});
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        await renderInviteMessage(DIRECT_EXPENSES_FROM_ROUTE);
        let resolveDraft: ((value: typeof draft) => void) | undefined;
        const pendingDraft = new Promise<typeof draft>((resolve) => {
            resolveDraft = resolve;
        });
        const getSpy = jest.spyOn(Onyx, 'get').mockReturnValueOnce(pendingDraft);

        // When Invite begins submission and the screen is removed before Onyx.get resolves
        try {
            fireEvent.press(screen.getByText('Invite'));
            await waitForBatchedUpdatesWithAct();
            await removeInvitationScreen(CONST.NAVIGATION.ACTION_TYPE.RESET);

            // Then the submission guard already protects the draft, and the captured selection still saves afterward
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL]);
            expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
            resolveDraft?.(draft);
            await waitForBatchedUpdatesWithAct();
            expect(saveFastEditApprovalWorkflowMock.mock.lastCall?.[0].approvalWorkflow.members.map((member) => member.email)).toEqual([ALICE_EMAIL, BOB_EMAIL, DANA_EMAIL]);
        } finally {
            resolveDraft?.(draft);
            getSpy.mockRestore();
        }
    });

    it('replaces the invite page with the Approver step without saving when the invite came from the Edit page', async () => {
        // Given an invite reached from the Edit page, which owns the save
        await seedHandOff({isFastEdit: false});

        // When the admin sends the invite
        await renderAndPressInvite(EDIT_PAGE_EXPENSES_FROM_ROUTE);

        // Then the invite page is replaced by the Approver step so it cannot be reopened by a swipe-back, and nothing is saved here
        expect(navigateMock).toHaveBeenCalledWith(`workspaces/${POLICY_ID}/workflows/approvals/approver?approverIndex=0`, {forceReplace: true});
        expect(goBackMock).not.toHaveBeenCalled();
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
    });

    it('still continues the create flow to the approver step', async () => {
        // Given an invite reached from the first step of creating a workflow
        await seedHandOff({action: CONST.APPROVAL_WORKFLOW.ACTION.CREATE, isInitialFlow: true});

        // When the admin sends the invite
        await renderAndPressInvite(DIRECT_EXPENSES_FROM_ROUTE);

        // Then the admin continues to the approver step and nothing is saved yet
        expect(navigateMock).toHaveBeenCalledTimes(1);
        expect(navigateMock.mock.calls.at(0)?.at(0)).toBe(`workspaces/${POLICY_ID}/workflows/approvals/approver?approverIndex=0`);
        expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
    });

    it.each([`workspaces/${POLICY_ID}/workflows/approvals/new`, `workspaces/${POLICY_ID}/workflows/approvals/${encodeURIComponent(ALICE_EMAIL)}/edit`] as const)(
        'adds the invitees to the workflow and goes back to the approval workflow builder at %s',
        async (panelRoute) => {
            // Given an invite started from the panel's members list, so this page does not own its save
            await seedHandOff({isFastEdit: false, pendingInviteMembers: [ALICE_MEMBER, DANA_MEMBER]});

            // When the admin sends the invite
            await renderAndPressInvite(panelRoute);

            // Then the invitees join the panel's draft and the admin goes back to the panel, with nothing saved here
            expect(goBackMock).toHaveBeenCalledWith(panelRoute);
            expect(navigateMock).not.toHaveBeenCalled();
            expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.members.map((member) => member.email)).toEqual([ALICE_EMAIL, DANA_EMAIL]);
            expect(saveFastEditApprovalWorkflowMock).not.toHaveBeenCalled();
        },
    );
});
