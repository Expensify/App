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

import type {ApprovalWorkflowEditorMode} from './ApprovalWorkflowBuilderEditor';

function useApprovalWorkflowEditorMode(policy: OnyxEntry<Policy>) {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    // Report total conditions are a Control feature, so a Collect workspace opens in Simple
    const [mode, setMode] = useState<ApprovalWorkflowEditorMode>(isControlPolicy(policy) ? CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED : CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE);

    /** Simple shows every step as getting every report, so a save from Simple drops the conditions */
    const getApproversToSave = (approvers: Array<Approver | undefined>): Array<Approver | undefined> =>
        mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED ? approvers : approvers.map((approver) => approver && {...approver, overLimitAmount: undefined});

    /** Resolves to whether the save can go ahead, asking the admin first when a save from Simple removes conditions */
    const confirmConditionsRemoval = async (approvers: Array<Approver | undefined>): Promise<boolean> => {
        if (mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED || !hasApprovalStepConditions(approvers)) {
            return true;
        }

        const result = await showConfirmModal({
            title: translate('workflowsApprovalPanel.removeAdvancedSettingsTitle'),
            prompt: translate('workflowsApprovalPanel.removeAdvancedSettingsPrompt'),
            confirmText: translate('workflowsApprovalPanel.saveAndRemove'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        return result.action === ModalActions.CONFIRM;
    };

    return {mode, setMode, getApproversToSave, confirmConditionsRemoval};
}

export default useApprovalWorkflowEditorMode;
