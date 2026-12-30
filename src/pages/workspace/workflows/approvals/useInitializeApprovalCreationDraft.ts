import {isControlPolicy} from '@libs/PolicyUtils';

import {initializeApprovalCreationDraft} from '@userActions/Workflow';

import type {ApprovalWorkflowOnyx, Member} from '@src/types/onyx/ApprovalWorkflow';
import type Policy from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

type UseInitializeApprovalCreationDraftParams = {
    policy: OnyxEntry<Policy>;
    approvalWorkflow: OnyxEntry<ApprovalWorkflowOnyx>;
    availableMembers: Member[];
    usedApproverEmails: string[];
    shouldShowNotFoundView: boolean;
};

/**
 * The "Add approval workflow" button seeds the creation draft before opening the wizard.
 * Direct links to the create page skip that, so seed it here when it's missing or belongs to another workspace.
 */
function useInitializeApprovalCreationDraft({policy, approvalWorkflow, availableMembers, usedApproverEmails, shouldShowNotFoundView}: UseInitializeApprovalCreationDraftParams) {
    const isControlWorkspace = isControlPolicy(policy);

    useEffect(() => {
        if ((approvalWorkflow && approvalWorkflow.policyID === policy?.id) || isEmptyObject(policy) || shouldShowNotFoundView || !isControlWorkspace) {
            return;
        }

        initializeApprovalCreationDraft({policyID: policy.id, availableMembers, usedApproverEmails});
    }, [approvalWorkflow, policy, shouldShowNotFoundView, availableMembers, usedApproverEmails, isControlWorkspace]);
}

export default useInitializeApprovalCreationDraft;
