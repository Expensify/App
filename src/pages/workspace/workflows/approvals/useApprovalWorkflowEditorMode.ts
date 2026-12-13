/**
 * Which view the approval workflow editor is in, Simple or Advanced, and the warning a save from Simple shows before it takes
 * the workflow's report total conditions off.
 */
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';

import {isControlPolicy} from '@libs/PolicyUtils';
import {hasApprovalStepConditions} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';

import type {OnyxEntry} from 'react-native-onyx';

import {useState} from 'react';

import type {ApprovalWorkflowEditorMode} from './ApprovalWorkflowEditor';

function useApprovalWorkflowEditorMode(policy: OnyxEntry<Policy>) {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    // Report total conditions are a Control feature, so a Collect workspace opens in Simple
    const [mode, setMode] = useState<ApprovalWorkflowEditorMode>(isControlPolicy(policy) ? CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED : CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE);

    /**
     * Resolves to the approvers to save. Switching to Simple only hides the conditions, so a change saved from Simple drops them
     * once the admin agrees, and the save stops with undefined when they don't. Saving without a change keeps them.
     */
    const confirmApproversToSave = async (approvers: Approver[], hasChanges: boolean): Promise<Approver[] | undefined> => {
        if (mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED || !hasChanges || !hasApprovalStepConditions(approvers)) {
            return approvers;
        }

        const result = await showConfirmModal({
            title: translate('workflowsApprovalPanel.removeAdvancedSettingsTitle'),
            prompt: translate('workflowsApprovalPanel.removeAdvancedSettingsPrompt'),
            confirmText: translate('workflowsApprovalPanel.saveAndRemove'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (result.action !== ModalActions.CONFIRM) {
            return undefined;
        }
        return approvers.map((approver) => ({...approver, overLimitAmount: undefined}));
    };

    return {mode, setMode, confirmApproversToSave};
}

export default useApprovalWorkflowEditorMode;
