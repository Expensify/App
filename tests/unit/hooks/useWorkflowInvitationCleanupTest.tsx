import {act, fireEvent, render, screen} from '@testing-library/react-native';

import useBeforeRemove from '@hooks/useBeforeRemove';
import useWorkflowInvitationCleanup from '@hooks/useWorkflowInvitationCleanup';

import {clearInviteDraft} from '@libs/actions/Policy/Member';
import {clearApprovalWorkflow, setApprovalWorkflowPendingInviteMembers} from '@libs/actions/Workflow';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';
import navigationRef from '@libs/Navigation/navigationRef';

import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {CommonActions, NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import {Button} from 'react-native';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'invitation-cleanup-policy';
const BACK_TO = `workspaces/${POLICY_ID}/workflows/approvals/expenses-from` as Route;
const PICKER = SCREENS.WORKSPACE.DYNAMIC_WORKFLOWS_APPROVALS_EXPENSES_FROM;
const INVITATION = SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE;
const OUTSIDE = 'Outside';
const MODAL = 'WorkflowModal';
const Stack = createStackNavigator();
const RootStack = createStackNavigator();

jest.mock('@libs/actions/Policy/Member', () => ({clearInviteDraft: jest.fn(), setWorkspaceInviteMembersDraft: jest.fn()}));
jest.mock('@libs/actions/Workflow', () => ({clearApprovalWorkflow: jest.fn(), setApprovalWorkflowPendingInviteMembers: jest.fn()}));
jest.mock('@libs/Navigation/helpers/getPathFromState', () => jest.fn(() => '/outside'));

function EmptyScreen() {
    return null;
}

function InvitationScreen({shouldClearWorkflow, shouldPreventRemoval}: {shouldClearWorkflow: boolean; shouldPreventRemoval: boolean}) {
    const markSubmitted = useWorkflowInvitationCleanup(POLICY_ID, BACK_TO, shouldClearWorkflow);
    useBeforeRemove((event) => {
        if (!shouldPreventRemoval) {
            return;
        }
        event.preventDefault();
    });
    return (
        <Button
            title="Invite"
            onPress={markSubmitted}
        />
    );
}

function WorkflowNavigator({shouldClearWorkflow, shouldPreventRemoval}: {shouldClearWorkflow: boolean; shouldPreventRemoval: boolean}) {
    return (
        <Stack.Navigator screenOptions={{animation: 'none'}}>
            <Stack.Screen
                name={PICKER}
                component={EmptyScreen}
            />
            <Stack.Screen name={INVITATION}>
                {() => (
                    <InvitationScreen
                        shouldClearWorkflow={shouldClearWorkflow}
                        shouldPreventRemoval={shouldPreventRemoval}
                    />
                )}
            </Stack.Screen>
            <Stack.Screen
                name={OUTSIDE}
                component={EmptyScreen}
            />
        </Stack.Navigator>
    );
}

async function renderFlow(shouldClearWorkflow = true, shouldPreventRemoval = false, isNested = false) {
    const workflowState = {
        index: 2,
        routes: [{name: OUTSIDE}, {name: PICKER, params: {policyID: POLICY_ID}}, {name: INVITATION, params: {policyID: POLICY_ID}}],
    };
    const view = render(
        <NavigationContainer
            ref={navigationRef}
            initialState={isNested ? {index: 1, routes: [{name: OUTSIDE}, {name: MODAL, state: workflowState}]} : workflowState}
        >
            {isNested ? (
                <RootStack.Navigator screenOptions={{animation: 'none'}}>
                    <RootStack.Screen
                        name={OUTSIDE}
                        component={EmptyScreen}
                    />
                    <RootStack.Screen name={MODAL}>
                        {() => (
                            <WorkflowNavigator
                                shouldClearWorkflow={shouldClearWorkflow}
                                shouldPreventRemoval={shouldPreventRemoval}
                            />
                        )}
                    </RootStack.Screen>
                </RootStack.Navigator>
            ) : (
                <WorkflowNavigator
                    shouldClearWorkflow={shouldClearWorkflow}
                    shouldPreventRemoval={shouldPreventRemoval}
                />
            )}
        </NavigationContainer>,
    );
    await waitForBatchedUpdatesWithAct();
    return view;
}

describe('useWorkflowInvitationCleanup', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getPathFromState).mockReturnValue('/outside');
    });

    it.each(['RESET', 'NAVIGATE'])('clears an abandoned standalone flow after %s removes both screens', async (actionType) => {
        // Given a picker that handed ownership to an unsubmitted invitation
        await renderFlow();

        // When committed navigation removes the complete flow without refocusing the picker
        await act(async () => {
            navigationRef.dispatch(actionType === 'RESET' ? CommonActions.reset({index: 0, routes: [{name: OUTSIDE}]}) : CommonActions.navigate(OUTSIDE, undefined, {pop: true}));
        });
        await waitForBatchedUpdatesWithAct();

        // Then cleanup follows removed ownership rather than the action's type
        expect(clearInviteDraft).toHaveBeenCalledWith(POLICY_ID);
        expect(clearApprovalWorkflow).toHaveBeenCalledTimes(1);
    });

    it.each(['RESET', 'NAVIGATE'])('cleans up exactly once when parent %s removes the entire modal navigator', async (actionType) => {
        // Given an unsubmitted invitation and picker inside a nested modal navigator
        await renderFlow(true, false, true);

        // When the root navigator removes that entire modal for an independent destination
        await act(async () => {
            const action = actionType === 'RESET' ? CommonActions.reset({index: 0, routes: [{name: OUTSIDE}]}) : CommonActions.navigate(OUTSIDE, undefined, {pop: true});
            navigationRef.dispatch({...action, target: navigationRef.getRootState().key});
        });
        await waitForBatchedUpdatesWithAct();

        // Then nested listener teardown does not hide the committed root removal or duplicate cleanup
        expect(clearInviteDraft).toHaveBeenCalledTimes(1);
        expect(clearInviteDraft).toHaveBeenCalledWith(POLICY_ID);
        expect(clearApprovalWorkflow).toHaveBeenCalledTimes(1);
    });

    it('keeps cleanup with a surviving picker when the invitation goes Back', async () => {
        // Given an unsubmitted workflow invitation above its original picker
        await renderFlow();

        // When Back removes only the invitation
        await act(async () => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then only provisional members are discarded, leaving accepted members for the picker
        expect(setApprovalWorkflowPendingInviteMembers).toHaveBeenCalledWith(null);
        expect(clearInviteDraft).not.toHaveBeenCalled();
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('does not abandon a flow when navigation leaves its routes mounted', async () => {
        // Given a workflow invitation that can remain below another destination
        await renderFlow();

        // When navigation pushes another screen without removing the flow
        await act(async () => navigationRef.dispatch(CommonActions.navigate(OUTSIDE)));
        await waitForBatchedUpdatesWithAct();

        // Then losing focus alone does not dispose the invitation
        expect(clearInviteDraft).not.toHaveBeenCalled();
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('does not dispose drafts when another listener prevents removal', async () => {
        // Given an invitation whose navigation guard can cancel leaving the screen
        await renderFlow(true, true);

        // When a reset is attempted but the screen remains in the committed tree
        await act(async () => navigationRef.dispatch(CommonActions.reset({index: 0, routes: [{name: OUTSIDE}]})));
        await waitForBatchedUpdatesWithAct();

        // Then an attempted removal is not mistaken for abandonment
        expect(navigationRef.getCurrentRoute()?.name).toBe(INVITATION);
        expect(clearInviteDraft).not.toHaveBeenCalled();
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('preserves a picker reconstructed at the same workflow path', async () => {
        // Given an invitation whose original picker will be replaced with a new route instance
        await renderFlow();
        jest.mocked(getPathFromState).mockReturnValue(`/${BACK_TO}`);

        // When navigation returns to that same context with a different picker key
        await act(async () => navigationRef.dispatch(CommonActions.reset({index: 0, routes: [{name: PICKER, key: 'reconstructed-picker'}]})));
        await waitForBatchedUpdatesWithAct();

        // Then the reconstructed picker still owns the workflow draft
        expect(getPathFromState).toHaveBeenCalled();
        expect(clearInviteDraft).not.toHaveBeenCalled();
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('preserves a submitted workflow while its save can still be deferred', async () => {
        // Given a successfully submitted invitation whose owner has captured the save payload
        await renderFlow();
        fireEvent.press(screen.getByText('Invite'));

        // When both screens disappear before deferred work runs
        await act(async () => navigationRef.dispatch(CommonActions.reset({index: 0, routes: [{name: OUTSIDE}]})));
        await waitForBatchedUpdatesWithAct();

        // Then abandonment cleanup cannot erase the submitted workflow
        expect(clearInviteDraft).not.toHaveBeenCalled();
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });

    it('preserves accepted nested-editor members while clearing abandoned invitation settings', async () => {
        // Given a nested edit whose workflow draft belongs to its parent editor
        await renderFlow(false);

        // When independent navigation removes the invitation and picker
        await act(async () => navigationRef.dispatch(CommonActions.reset({index: 0, routes: [{name: OUTSIDE}]})));
        await waitForBatchedUpdatesWithAct();

        // Then the invitation is discarded without clearing the accepted parent draft
        expect(clearInviteDraft).toHaveBeenCalledWith(POLICY_ID);
        expect(clearApprovalWorkflow).not.toHaveBeenCalled();
    });
});
