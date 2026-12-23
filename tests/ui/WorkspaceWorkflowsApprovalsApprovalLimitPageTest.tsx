import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import {INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import WorkspaceWorkflowsApprovalsApprovalLimitPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApprovalLimitPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';

import type {PropsWithChildren} from 'react';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-approvals-approval-limit-test-policy';
const ALICE_EMAIL = 'alice@example.com';
const ALICE_ACCOUNT_ID = 1;
const BOB_EMAIL = 'bob@example.com';
const BOB_ACCOUNT_ID = 2;
const CAROL_EMAIL = 'carol@example.com';
const CAROL_ACCOUNT_ID = 3;
const EVERYONE = [ALICE_EMAIL, BOB_EMAIL, CAROL_EMAIL];

jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));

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
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

/** A Control workspace where everyone submits to Alice */
function buildPolicy(): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ALICE_EMAIL,
        employeeList: Object.fromEntries(EVERYONE.map((email) => [email, {email, submitsTo: ALICE_EMAIL}])),
        approver: ALICE_EMAIL,
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
    };
}

const Stack = createStackNavigator();

/** Opens the page for the workflow's second approver, Bob, in a workflow Alice approves first */
async function renderPageForBob(action: ApprovalWorkflowOnyx['action'], bob: Partial<Approver> = {}, carol?: Approver, isAddingCondition = false) {
    const approvers: Approver[] = [{email: ALICE_EMAIL, displayName: 'alice'}, {email: BOB_EMAIL, displayName: 'bob', ...bob}, ...(carol ? [carol] : [])];
    await act(async () => {
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
            ...INITIAL_APPROVAL_WORKFLOW,
            action,
            members: [{email: CAROL_EMAIL, displayName: 'carol'}],
            approvers,
            originalApprovers: approvers,
        });
    });
    await renderPageForApprover(1, isAddingCondition);
}

/** Opens the condition page for the step at `approverIndex` of the workflow being edited, either to add a condition or to edit it */
async function renderPageForApprover(approverIndex: number, isAddingCondition = false) {
    render(
        <NavigationContainer>
            <Stack.Navigator>
                <Stack.Screen name={SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT}>
                    {() => (
                        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                            <WorkspaceWorkflowsApprovalsApprovalLimitPage
                                // @ts-expect-error - the page only reads route.params
                                route={{
                                    name: SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT,
                                    params: {policyID: POLICY_ID, approverIndex, isAddingCondition: isAddingCondition ? 'true' : undefined},
                                }}
                            />
                        </ComposeProviders>
                    )}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function getApprovers() {
    return (await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.approvers;
}

describe('WorkspaceWorkflowsApprovalsApprovalLimitPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(Navigation.goBack).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await setPersonalDetailsList({
                [ALICE_ACCOUNT_ID]: buildPersonalDetails(ALICE_EMAIL, ALICE_ACCOUNT_ID, 'alice'),
                [BOB_ACCOUNT_ID]: buildPersonalDetails(BOB_EMAIL, BOB_ACCOUNT_ID, 'bob'),
                [CAROL_ACCOUNT_ID]: buildPersonalDetails(CAROL_EMAIL, CAROL_ACCOUNT_ID, 'carol'),
            });
            await Onyx.merge(ONYXKEYS.SESSION, {email: ALICE_EMAIL, accountID: ALICE_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('starts a condition added to a step on the report total, and saves it to the step', async () => {
        // Given the admin is adding a condition to Bob's step in a new workflow, where he gets every report
        await renderPageForBob(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, {}, undefined, true);
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.whenShouldApprove', {approverName: 'bob'}))).toBeOnTheScreen();

        // Then the report total is asked for right away, since adding a condition means the step should only get some reports
        expect(screen.getByLabelText(translateLocal('workflowsApprovalLimitPage.reportTotal'))).toBeOnTheScreen();

        // When the admin has him approve only the reports over 1,000.00
        fireEvent.changeText(screen.getByLabelText(translateLocal('workflowsApprovalLimitPage.reportTotal')), '1000');
        await waitForBatchedUpdatesWithAct();

        // Then the page says which reports he gets before the admin saves
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.approvesOverAmount', {approverName: 'bob', amount: '$1,000.00'}))).toBeOnTheScreen();

        // When the admin saves
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then Bob only gets the reports over that amount, and the admin goes back to the panel of the new workflow
        expect((await getApprovers())?.at(1)?.overLimitAmount).toBe(100000);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID), {compareParams: false});
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('asks for a report total before saving a condition', async () => {
        // Given the admin is adding a condition to Bob's step in a new workflow
        await renderPageForBob(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, {}, undefined, true);

        // When the admin saves without entering an amount
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is asked for the amount, and Bob still gets every report
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.enterAmountError'))).toBeOnTheScreen();
        expect((await getApprovers())?.at(1)?.overLimitAmount).toBeUndefined();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('keeps a step from getting the reports over less than the step right before it', async () => {
        // Given Bob gets the reports over 1,000.00, and the admin is adding a condition to Carol's step right after him
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                ...INITIAL_APPROVAL_WORKFLOW,
                action: CONST.APPROVAL_WORKFLOW.ACTION.CREATE,
                members: [{email: ALICE_EMAIL, displayName: 'alice'}],
                approvers: [
                    {email: ALICE_EMAIL, displayName: 'alice'},
                    {email: BOB_EMAIL, displayName: 'bob', overLimitAmount: 100000},
                    {email: CAROL_EMAIL, displayName: 'carol'},
                ],
            });
        });
        await renderPageForApprover(2, true);

        // When the admin has Carol approve only the reports over 500.00
        fireEvent.changeText(screen.getByLabelText(translateLocal('workflowsApprovalLimitPage.reportTotal')), '500');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is asked for a higher amount, since every report reaching Carol after Bob is already over 1,000.00
        expect(screen.getByText(translateLocal('workflowsPage.overLimitAmountBelowPreviousApprover'))).toBeOnTheScreen();
        expect((await getApprovers())?.at(2)?.overLimitAmount).toBeUndefined();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('has an optional over-limit approver approve every report again when the admin picks always', async () => {
        // Given Bob only gets the reports over 1,000.00 in the edited workflow
        await renderPageForBob(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, {overLimitAmount: 100000});

        // When the admin has him always approve and saves
        fireEvent.press(screen.getByText(translateLocal('workflowsApprovalLimitPage.always')));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then Bob gets every report again, and the admin goes back to the workflow
        expect((await getApprovers())?.at(1)?.overLimitAmount).toBeUndefined();
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(POLICY_ID, ALICE_EMAIL, undefined), {compareParams: false});
    });

    it('edits the condition of a step in a new workflow the same way as in an existing workflow', async () => {
        // Given Bob only gets the reports over 1,000.00, followed by Carol, in a new workflow, and the admin opened his condition from it
        await renderPageForBob(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, {overLimitAmount: 100000}, {email: CAROL_EMAIL, displayName: 'carol'});
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.editCondition'))).toBeOnTheScreen();

        // When the admin lowers his amount to 500.00 and saves
        fireEvent.changeText(screen.getByLabelText(translateLocal('workflowsApprovalLimitPage.reportTotal')), '500');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then Bob gets the reports over 500.00, Carol still approves after him, and the admin goes back to the new workflow they came from
        const approvers = await getApprovers();
        expect(approvers?.map((approver) => approver?.email)).toEqual([ALICE_EMAIL, BOB_EMAIL, CAROL_EMAIL]);
        expect(approvers?.at(1)?.overLimitAmount).toBe(50000);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID), {compareParams: false});
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('asks about the step itself when it has no approver yet, and keeps the condition on the empty step', async () => {
        // Given the second step of an edited workflow has no approver yet
        await act(async () => {
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {
                ...INITIAL_APPROVAL_WORKFLOW,
                action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
                members: [{email: CAROL_EMAIL, displayName: 'carol'}],
                approvers: [{email: ALICE_EMAIL, displayName: 'alice'}, undefined],
                originalApprovers: [{email: ALICE_EMAIL, displayName: 'alice'}],
            });
        });

        // When the admin adds a condition to that step
        await renderPageForApprover(1, true);

        // Then the page asks about the step, since there is no approver to name
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.whenShouldStepApprove'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.addCondition'))).toBeOnTheScreen();

        // When the admin has the step approve only the reports over 1,000.00 and saves
        fireEvent.changeText(screen.getByLabelText(translateLocal('workflowsApprovalLimitPage.reportTotal')), '1000');
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(translateLocal('workflowsApprovalLimitPage.stepApprovesOverAmount', {amount: '$1,000.00'}))).toBeOnTheScreen();
        fireEvent.press(screen.getByText(translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the step keeps the condition without an approver, so the approver picked later only gets those reports too
        expect((await getApprovers())?.at(1)).toEqual({email: '', displayName: '', overLimitAmount: 100000});
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(POLICY_ID, ALICE_EMAIL, undefined), {compareParams: false});
    });
});
