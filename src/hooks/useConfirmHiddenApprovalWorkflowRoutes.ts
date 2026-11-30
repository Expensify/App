/** Warn before converting employee routing with hidden branches into an explicit rules-based chain. */
import {ModalActions} from '@components/Modal/Global/ModalContext';

import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {extractSubmitterEmails, hasHiddenEmployeeRoutes} from '@libs/WorkflowUtils';

import type {Policy} from '@src/types/onyx';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';

type ConfirmHiddenRoutesParams = {
    /** The saved destination, before draft edits or membership changes. */
    workflow: ApprovalWorkflow | undefined;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;
    shouldUseApprovalWorkflowRules: boolean;
};

function useConfirmHiddenApprovalWorkflowRoutes() {
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();
    return async ({workflow, policy, rules, shouldUseApprovalWorkflowRules}: ConfirmHiddenRoutesParams) => {
        if (!workflow || !shouldUseApprovalWorkflowRules) {
            return true;
        }
        const listedSubmitters = new Set(Object.values(getApprovalWorkflowRulesForPolicy(rules, policy?.id)).flatMap(extractSubmitterEmails));
        if (workflow.members.some((member) => listedSubmitters.has(member.email)) || !hasHiddenEmployeeRoutes(workflow.approvers, policy?.employeeList ?? {})) {
            return true;
        }
        const result = await showConfirmModal({
            title: translate('workflowsEditApprovalsPage.hiddenRoutesTitle'),
            prompt: translate('workflowsEditApprovalsPage.hiddenRoutesPrompt'),
            confirmText: translate('common.save'),
            cancelText: translate('common.cancel'),
        });
        return result.action === ModalActions.CONFIRM;
    };
}

export default useConfirmHiddenApprovalWorkflowRoutes;
