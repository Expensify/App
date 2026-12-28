import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import {convertPolicyEmployeesToApprovalWorkflows, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import WorkspaceWorkflowsApprovalsCreatePage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsCreatePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection} from 'react-native-onyx';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {buildPersonalDetails, getOnyxData, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-approvals-create-test-policy';
const ALICE_EMAIL = 'alice@example.com';
const ALICE_ACCOUNT_ID = 1;
const BOB_EMAIL = 'bob@example.com';
const BOB_ACCOUNT_ID = 2;
const CAROL_EMAIL = 'carol@example.com';
const CAROL_ACCOUNT_ID = 3;
const EVERYONE = [ALICE_EMAIL, BOB_EMAIL, CAROL_EMAIL];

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
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getActiveRoute: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
    navigate: jest.fn(),
}));

/** A workspace where everyone submits to Alice, the default approver. */
function buildPolicy(): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ALICE_EMAIL,
        employeeList: Object.fromEntries(EVERYONE.map((email) => [email, {email, submitsTo: ALICE_EMAIL}])),
        approver: ALICE_EMAIL,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
    } as Policy;
}

const mockRoute = {
    key: 'test-route',
    name: 'Workspace_Approvals_New',
    params: {policyID: POLICY_ID},
};

const Stack = createStackNavigator();

async function renderCreatePageWithMembers(memberEmails: string[]) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
            ...INITIAL_APPROVAL_WORKFLOW,
            policyID: POLICY_ID,
            approvers: [{email: BOB_EMAIL, displayName: 'bob'}],
            members: memberEmails.map((email) => ({email, displayName: email})),
        });
    });
    return renderCreatePage();
}

async function renderCreatePage() {
    const result = render(
        <NavigationContainer>
            <Stack.Navigator>
                <Stack.Screen name={SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW}>
                    {() => (
                        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                            <WorkspaceWorkflowsApprovalsCreatePage
                                // @ts-expect-error - route type from navigator
                                route={mockRoute}
                            />
                        </ComposeProviders>
                    )}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>,
    );
    await waitForBatchedUpdatesWithAct();
    return result;
}

async function getApprovalWorkflows() {
    const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`);
    return convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails: {}, localeCompare: (a: string, b: string) => a.localeCompare(b)}).approvalWorkflows;
}

describe('WorkspaceWorkflowsApprovalsCreatePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ALICE_ACCOUNT_ID]: buildPersonalDetails(ALICE_EMAIL, ALICE_ACCOUNT_ID, 'alice'),
                [BOB_ACCOUNT_ID]: buildPersonalDetails(BOB_EMAIL, BOB_ACCOUNT_ID, 'bob'),
                [CAROL_ACCOUNT_ID]: buildPersonalDetails(CAROL_EMAIL, CAROL_ACCOUNT_ID, 'carol'),
            });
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

    it.each([CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, CONST.POLICY.APPROVAL_MODE.ADVANCED])('initializes a missing draft on direct entry with %s approvals', async (approvalMode) => {
        // Given a workspace that allows approval creation, with no saved draft
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {approvalMode, dynamicExternalWorkflowHidePeople: false});
        });

        // When the create route is opened directly rather than from the Workflows page
        const page = await renderCreatePage();

        // Then the form is ready with a complete draft that supports editing its members and approvers
        expect(await screen.findByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeTruthy();
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft).toEqual({
            ...INITIAL_APPROVAL_WORKFLOW,
            policyID: POLICY_ID,
            availableMembers: expect.arrayContaining(EVERYONE.map((email) => expect.objectContaining({email}))),
            usedApproverEmails: [ALICE_EMAIL],
        });

        // When the page is reloaded without a persisted draft
        page.unmount();
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, null);
        });
        await renderCreatePage();

        // Then the form recovers rather than remaining on the loading indicator
        expect(await screen.findByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeTruthy();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
    });

    it("replaces a draft started in another workspace, so the panel never shows that workspace's members", async () => {
        // Given a draft left over from creating a workflow in another workspace
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {...INITIAL_APPROVAL_WORKFLOW, policyID: 'another-workspace', members: [{email: 'someone@other.com', displayName: 'someone'}]});
        });

        // When this workspace's create page is opened directly
        await renderCreatePage();
        await waitForBatchedUpdatesWithAct();

        // Then it starts a new draft for this workspace
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.policyID).toBe(POLICY_ID);
        expect(draft?.members).toEqual([]);
    });

    it('preserves an existing draft and its selections across reloads', async () => {
        // Given a draft with selected members and an approver
        const page = await renderCreatePageWithMembers([CAROL_EMAIL]);
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);

        // When the panel is reloaded with that persisted draft
        page.unmount();
        await renderCreatePage();

        // Then initialization does not replace the in-progress selections
        expect(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeTruthy();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
    });

    it.each([
        [CONST.POLICY.TYPE.TEAM, false],
        [CONST.POLICY.TYPE.TEAM, true],
        [CONST.POLICY.TYPE.SUBMIT, false],
        [CONST.POLICY.TYPE.SUBMIT, true],
    ] as const)('redirects a %s workspace to upgrade with an existing draft: %s', async (type, hasDraft) => {
        // Given a non-Control workspace with permission to write workflows
        const draft = hasDraft ? {...INITIAL_APPROVAL_WORKFLOW, members: [{email: CAROL_EMAIL, displayName: 'carol'}]} : undefined;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {type});
            if (draft) {
                await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, draft);
            }
        });

        // When the create route is opened directly, bypassing the plan check on the Workflows page
        await renderCreatePage();

        // Then the appropriate upgrade replaces the route without exposing the form or changing the draft
        const isSubmit = type === CONST.POLICY.TYPE.SUBMIT;
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.WORKSPACE_UPGRADE.getRoute(
                POLICY_ID,
                isSubmit ? CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmit.alias : CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias,
                isSubmit ? ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID) : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID),
            ),
            {forceReplace: true},
        );
        expect(screen.queryByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeNull();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(draft);
    });

    it('does not initialize a draft when DEW hides people', async () => {
        // Given a DEW workspace whose people must not be shown
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                dynamicExternalWorkflowHidePeople: true,
            });
        });

        // When the create route is opened directly
        await renderCreatePage();

        // Then access remains blocked without creating a draft
        expect(screen.getByText(translateLocal('workspace.common.notAuthorized'))).toBeTruthy();
        expect(screen.queryByText(translateLocal('workflowsApprovalPanel.saveWorkflow'))).toBeNull();
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toBeUndefined();
    });

    it('makes a new workflow with everyone in it the default one', async () => {
        // Given a new workflow approved by Bob with everyone in it
        await renderCreatePageWithMembers(EVERYONE);

        // When the admin adds the workflow
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));

        // Then Bob's workflow replaces Alice's as the default one, rather than leaving Alice's behind with no one in it
        await waitFor(async () => expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`))?.approver).toBe(BOB_EMAIL));
        const approvalWorkflows = await getApprovalWorkflows();
        expect(approvalWorkflows).toHaveLength(1);
        expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
        expect(approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([BOB_EMAIL]);
    });

    it('makes a workflow with every visible member the default despite hidden staff', async () => {
        // Given a customer workspace with an additional hidden staff member
        const staffEmail = 'guide@team.expensify.com';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {[staffEmail]: {email: staffEmail, submitsTo: ALICE_EMAIL}},
            });
        });
        await renderCreatePageWithMembers(EVERYONE);

        // When creating the workflow without the hidden staff member
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));

        // Then the selected visible members are enough to replace the default workflow
        await waitFor(async () => expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`))?.approver).toBe(BOB_EMAIL));
    });

    it('keeps the current default workflow when the new workflow leaves someone out', async () => {
        // Given a new workflow approved by Bob with everyone except Alice
        await renderCreatePageWithMembers([BOB_EMAIL, CAROL_EMAIL]);

        // When the admin adds the workflow
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));

        // Then Alice stays the default approver for herself, next to Bob's new workflow
        await waitFor(async () => expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`))?.employeeList?.[CAROL_EMAIL]?.submitsTo).toBe(BOB_EMAIL));
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`))?.approver).toBe(ALICE_EMAIL);
        const approvalWorkflows = await getApprovalWorkflows();
        expect(approvalWorkflows).toHaveLength(2);
        expect(approvalWorkflows.find((workflow) => workflow.isDefault)?.approvers.map((approver) => approver.email)).toEqual([ALICE_EMAIL]);
    });

    describe('workflow name', () => {
        const getNameInput = () => screen.getByLabelText(translateLocal('workflowsApprovalPanel.workflowName'));
        const saveWorkflow = () => fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));
        const getSavedNames = async () => {
            let rules: OnyxCollection<Rule> = {};
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.RULE,
                callback: (collection) => {
                    rules = collection;
                },
            });
            return Object.values(rules ?? {}).flatMap((rule) => (rule && 'approvalWorkflowName' in rule ? [rule.approvalWorkflowName] : []));
        };

        beforeEach(async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            });
        });

        it('saves the suggestion, which follows the approvers, when the admin clears the field', async () => {
            // Given a new workflow approved by Bob, named after him
            await renderCreatePageWithMembers([CAROL_EMAIL]);
            expect(getNameInput().props.value).toBe('bob approves');

            // When Carol becomes the approver, and the admin clears the suggested name and saves
            await act(async () => {
                await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [{email: CAROL_EMAIL, displayName: 'carol'}]});
            });
            expect(getNameInput().props.value).toBe('carol approves');
            fireEvent.changeText(getNameInput(), '');
            await waitForBatchedUpdatesWithAct();
            expect(getNameInput().props.value).toBe('');
            saveWorkflow();

            // Then the workflow gets the suggested name, since a workflow is never saved without one
            await waitFor(async () => expect(await getSavedNames()).toEqual(['carol approves']));
        });

        it('keeps the name the admin typed when the approvers change, and saves it without the spaces around it', async () => {
            // Given a new workflow whose name the admin typed
            await renderCreatePageWithMembers([CAROL_EMAIL]);
            fireEvent.changeText(getNameInput(), '  Travel ');
            await waitForBatchedUpdatesWithAct();

            // When the approver changes and the admin saves
            await act(async () => {
                await Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [{email: CAROL_EMAIL, displayName: 'carol'}]});
            });
            expect(getNameInput().props.value).toBe('  Travel ');
            saveWorkflow();

            // Then the typed name is saved, trimmed
            await waitFor(async () => expect(await getSavedNames()).toEqual(['Travel']));
        });

        it('blocks saving a name over 100 characters', async () => {
            // Given a new workflow with a name of 101 characters
            await renderCreatePageWithMembers([CAROL_EMAIL]);
            fireEvent.changeText(getNameInput(), 'a'.repeat(101));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('common.error.characterLimitExceedCounter', 101, 100))).toBeTruthy();

            // When the admin saves
            saveWorkflow();
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved
            expect(await getSavedNames()).toEqual([]);
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
        });

        it('has no name field when workflows route by employee settings', async () => {
            // Given a workspace without Multiple Approvers, whose workflows have nowhere to keep a name
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, []);
            });

            // When the panel opens
            await renderCreatePageWithMembers([CAROL_EMAIL]);

            // Then it doesn't ask for a name
            expect(screen.queryByLabelText(translateLocal('workflowsApprovalPanel.workflowName'))).toBeNull();
        });
    });

    it('moves a member out of their current workflow when the new workflow takes them, with Multiple Approvers on', async () => {
        // Given Multiple Approvers is on and a rule already sends Alice's and Carol's reports to Alice
        const aliceWorkflowRuleKey = `${ONYXKEYS.COLLECTION.RULE}aliceWorkflowRule` as const;
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await Onyx.set(aliceWorkflowRuleKey, {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: POLICY_ID,
                triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
                filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [ALICE_EMAIL, CAROL_EMAIL]},
                actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: ALICE_EMAIL}]]),
            });
        });
        await renderCreatePageWithMembers([CAROL_EMAIL]);

        // When the admin adds a workflow approved by Bob with Carol in it
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalPanel.saveWorkflow')));

        // Then Carol leaves Alice's rule, since a member can only belong to one workflow, and Alice stays in it
        await waitFor(async () => expect((await getOnyxValue(aliceWorkflowRuleKey))?.filters).toEqual(expect.objectContaining({right: [ALICE_EMAIL]})));
    });
});
