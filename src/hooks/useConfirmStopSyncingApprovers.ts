/** Warn an admin that the HR sync stops updating the approver of each member a Merge HR manager-mode workflow save moves. */
import {ModalActions} from '@components/Modal/Global/ModalContext';

import {getConnectedHRProvider, isMergeHRManagerMode} from '@libs/merge/HRUtils';
import {getMembersWithChangedApprover} from '@libs/WorkflowUtils';

import type {Policy} from '@src/types/onyx';
import type {Approver, Member} from '@src/types/onyx/ApprovalWorkflow';

import type {OnyxEntry} from 'react-native-onyx';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';

type ConfirmStopSyncingApproversParams = {
    /** The workflow as it will be saved */
    approvalWorkflow: {
        members: Member[];
        approvers: Array<Approver | undefined>;
    };

    /** Members the save moves out of the workflow, who then submit to the HR final approver */
    membersToRemove?: Member[];

    policy: OnyxEntry<Policy>;
};

function useConfirmStopSyncingApprovers() {
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();
    return async ({approvalWorkflow, membersToRemove = [], policy}: ConfirmStopSyncingApproversParams) => {
        if (!isMergeHRManagerMode(policy)) {
            return true;
        }
        const changedMembers = getMembersWithChangedApprover(approvalWorkflow, membersToRemove, policy?.employeeList);
        const firstChangedMember = changedMembers.at(0);
        if (!firstChangedMember) {
            return true;
        }
        const provider = getConnectedHRProvider(policy)?.displayName ?? '';
        const isSingleMember = changedMembers.length === 1;
        const result = await showConfirmModal({
            title: translate(isSingleMember ? 'workflowsEditApprovalsPage.stopSyncingApproverTitle' : 'workflowsEditApprovalsPage.stopSyncingApproversTitle'),
            prompt: isSingleMember
                ? translate('workflowsEditApprovalsPage.stopSyncingApproverPrompt', {
                      memberName: firstChangedMember.displayName,
                      provider,
                  })
                : translate('workflowsEditApprovalsPage.stopSyncingApproversPrompt', {
                      provider,
                      count: changedMembers.length,
                  }),
            confirmText: translate('workflowsEditApprovalsPage.changeApprover'),
            cancelText: translate('common.cancel'),
        });
        return result.action === ModalActions.CONFIRM;
    };
}

export default useConfirmStopSyncingApprovers;
