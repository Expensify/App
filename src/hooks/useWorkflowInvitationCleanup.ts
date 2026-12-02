/** Transfers abandoned workflow invitation cleanup back to a surviving picker, or disposes it when the flow is removed. */
import {clearInviteDraft, setWorkspaceInviteMembersDraft} from '@libs/actions/Policy/Member';
import {clearApprovalWorkflow, setApprovalWorkflowPendingInviteMembers} from '@libs/actions/Workflow';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';
import navigationRef from '@libs/Navigation/navigationRef';
import type {State} from '@libs/Navigation/types';

import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {NavigationRouteContext, useNavigation} from '@react-navigation/native';
import {useContext, useEffect, useRef} from 'react';

import useBeforeRemove from './useBeforeRemove';

function containsRoute(state: State | undefined, key: string): boolean {
    return !!state?.routes.some((route) => route.key === key || containsRoute(route.state, key));
}

function findPickerKey(state: State | undefined, invitationKey: string, policyID: string): string | undefined {
    if (!state) {
        return;
    }
    const invitationIndex = state.routes.findIndex((route) => route.key === invitationKey);
    if (invitationIndex !== -1) {
        return state.routes
            .slice(0, invitationIndex)
            .findLast(
                (route) => route.name === SCREENS.WORKSPACE.DYNAMIC_WORKFLOWS_APPROVALS_EXPENSES_FROM && route.params && 'policyID' in route.params && route.params.policyID === policyID,
            )?.key;
    }
    for (const route of state.routes) {
        const pickerKey = findPickerKey(route.state, invitationKey, policyID);
        if (pickerKey) {
            return pickerKey;
        }
    }
}

function useWorkflowInvitationCleanup(policyID: string, backTo: Route | undefined, shouldClearWorkflow: boolean | undefined): () => void {
    const route = useContext(NavigationRouteContext);
    const navigation = useNavigation();
    const isWorkflowInvitation = !!backTo?.split('?').at(0)?.endsWith('/expenses-from');
    const ownershipRef = useRef({backTo: isWorkflowInvitation ? backTo : undefined, shouldClearWorkflow});
    const hasSubmittedRef = useRef(false);

    useEffect(() => {
        // The dynamic back path can change when another screen becomes active. Keep this invitation's original owner.
        ownershipRef.current.backTo ??= isWorkflowInvitation ? backTo : undefined;
        ownershipRef.current.shouldClearWorkflow = shouldClearWorkflow;
    }, [backTo, isWorkflowInvitation, shouldClearWorkflow]);

    useBeforeRemove(() => {
        if (!ownershipRef.current.backTo) {
            return;
        }
        setApprovalWorkflowPendingInviteMembers(null);
        setWorkspaceInviteMembersDraft(policyID, {});
    });

    useEffect(() => {
        const invitationKey = route?.key;
        if (!invitationKey) {
            return;
        }
        const ownership = ownershipRef.current;
        const pickerKey = findPickerKey(navigation.getState(), invitationKey, policyID);
        return () => {
            if (!ownership.backTo || hasSubmittedRef.current || !navigationRef.isReady()) {
                return;
            }
            // beforeRemove sees the old tree and may be prevented. Teardown sees the committed removal, regardless of its action type.
            const state = navigationRef.getRootState();
            if (!state || containsRoute(state, invitationKey) || (pickerKey && containsRoute(state, pickerKey))) {
                return;
            }
            // A back action can reconstruct the picker instead of retaining its old route key.
            if (getPathFromState(state).replace(/^\//, '') === ownership.backTo.replace(/^\//, '')) {
                return;
            }
            clearInviteDraft(policyID);
            if (ownership.shouldClearWorkflow) {
                clearApprovalWorkflow();
            }
        };
    }, [navigation, policyID, route?.key]);

    return () => {
        hasSubmittedRef.current = true;
    };
}

export default useWorkflowInvitationCleanup;
