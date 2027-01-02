import {isControlPolicy} from '@libs/PolicyUtils';
import {isNewApprovalWorkflowDraft} from '@libs/WorkflowUtils';

import {initializeApprovalBuilderDraft} from '@userActions/ApprovalWorkflowBuilder';

import type {ApprovalWorkflowOnyx, Member} from '@src/types/onyx/ApprovalWorkflow';
import type Policy from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

type UseInitializeApprovalBuilderDraftParams = {
    policy: OnyxEntry<Policy>;
    approvalWorkflow: OnyxEntry<ApprovalWorkflowOnyx>;
    availableMembers: Member[];
    usedApproverEmails: string[];
    shouldShowNotFoundView: boolean;
};

/**
 * The "Add approval workflow" button seeds the creation draft before opening the create page.
 * Direct links to the create page skip that, so seed it here when it's missing, belongs to another workspace or is an edit.
 */
function useInitializeApprovalBuilderDraft({policy, approvalWorkflow, availableMembers, usedApproverEmails, shouldShowNotFoundView}: UseInitializeApprovalBuilderDraftParams) {
    const isControlWorkspace = isControlPolicy(policy);

    useEffect(() => {
        if (isNewApprovalWorkflowDraft(approvalWorkflow, policy?.id) || isEmptyObject(policy) || shouldShowNotFoundView || !isControlWorkspace) {
            return;
        }

        initializeApprovalBuilderDraft({policyID: policy.id, availableMembers, usedApproverEmails});
    }, [approvalWorkflow, policy, shouldShowNotFoundView, availableMembers, usedApproverEmails, isControlWorkspace]);
}

export default useInitializeApprovalBuilderDraft;
