/**
 * Asks the admin to confirm a change to the members of the approval workflow being edited when it moves people out of
 * other workflows, for every place that picks the members.
 */
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';

import {getDefaultApprover} from '@libs/PolicyUtils';
import {shouldFilterExpensifyTeam} from '@libs/PolicyUtils/expensifyTeam';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {getApproverChainKey, getRulesSubmitterToFirstApprover, getRulesSubmitterToWorkflowKey, includesEveryWorkspaceMember} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

type ApprovalWorkflowMemberOption = {
    login?: string | null;
    text?: string;
};

function useConfirmApprovalWorkflowMembersChange(policy: OnyxEntry<Policy>) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const [rulesCollection] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy?.owner, currentUserLogin);
    const isCreateAction = approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
    const firstApprover = approvalWorkflow?.originalApprovers?.[0]?.email ?? '';

    const policyRules = shouldUseApprovalWorkflowRules ? getApprovalWorkflowRulesForPolicy(rulesCollection, policy?.id) : {};

    // Build a map of member emails to their existing workflow's first approver, covering non-default
    // workflows only.
    const membersInExistingWorkflows = (() => {
        const defaultApprover = getDefaultApprover(policy);

        if (shouldUseApprovalWorkflowRules) {
            return new Map(Object.entries(getRulesSubmitterToFirstApprover(policyRules, policy?.employeeList ?? {}, defaultApprover)));
        }

        const employees = policy?.employeeList ?? {};
        const map = new Map<string, string>();

        for (const employee of Object.values(employees)) {
            if (!employee?.email || !employee.submitsTo || employee.submitsTo === defaultApprover) {
                continue;
            }
            // Only track members who submit to a non-default approver (i.e., they're in a custom workflow)
            if (employees[employee.submitsTo]) {
                map.set(employee.email, employee.submitsTo);
            }
        }
        return map;
    })();

    // Rules only: a key covering each submitter's full current approver chain, plus the same key for the
    // workflow being edited. Comparing whole chains rather than just first approvers lets us warn before
    // moving a member out of a workflow that merely shares its first approver with this one.
    const submitterToWorkflowKey = shouldUseApprovalWorkflowRules ? new Map(Object.entries(getRulesSubmitterToWorkflowKey(policyRules, policy?.employeeList ?? {}))) : undefined;
    const currentWorkflowKey = getApproverChainKey(approvalWorkflow?.originalApprovers ?? []);

    /** Resolves to whether the members can change from `selectedMembers` to `nextMembers`, asking the admin first when the change moves people */
    const confirmMembersChange = async (selectedMembers: ApprovalWorkflowMemberOption[], nextMembers: ApprovalWorkflowMemberOption[]): Promise<boolean> => {
        // Warn when selecting the last unselected workspace member: that moves everyone into this workflow,
        // which deletes every other workflow.
        const selectedLogins = selectedMembers.map((member) => member.login);
        const nextSelectedLogins = nextMembers.map((member) => member.login);
        const isSelectingLastMember =
            !includesEveryWorkspaceMember(selectedLogins, policy?.employeeList, shouldFilterOutExpensifyTeam) &&
            includesEveryWorkspaceMember(nextSelectedLogins, policy?.employeeList, shouldFilterOutExpensifyTeam);
        if (isSelectingLastMember) {
            const result = await showConfirmModal({
                title: translate('workflowsExpensesFromPage.moveEveryoneToThisWorkflowTitle'),
                prompt: translate('workflowsExpensesFromPage.moveEveryoneToThisWorkflowPrompt'),
                confirmText: translate('common.confirm'),
                cancelText: translate('common.cancel'),
            });
            return result.action === ModalActions.CONFIRM;
        }

        // Warn when adding a member who already belongs to another workflow. With rules this applies to both create and
        // edit, since a submitter can only be in one workflow and confirming moves them. Legacy keeps the create-only behavior.
        const shouldCheckCrossWorkflow = isCreateAction || shouldUseApprovalWorkflowRules;
        if (!shouldCheckCrossWorkflow || nextMembers.length <= selectedMembers.length) {
            return true;
        }

        const selectedLoginSet = new Set(selectedLogins);
        const newMembers = nextMembers.filter((member) => !!member.login && !selectedLoginSet.has(member.login));

        // Apply adds several members at once, so each one moving out of another workflow is confirmed on its own
        for (const newMember of newMembers) {
            const newMemberLogin = newMember.login ?? '';
            const existingApproverEmail = membersInExistingWorkflows.get(newMemberLogin);

            // With rules, compare full workflow identities so a member that submits to the same
            // first approver but through a different chain is still treated as a cross-workflow move.
            // Legacy has no diverging chains here, so first-approver comparison is enough.
            const belongsToDifferentWorkflow = shouldUseApprovalWorkflowRules
                ? !!submitterToWorkflowKey?.get(newMemberLogin) && submitterToWorkflowKey.get(newMemberLogin) !== currentWorkflowKey
                : !!existingApproverEmail && existingApproverEmail !== firstApprover;

            if (!existingApproverEmail || !belongsToDifferentWorkflow) {
                continue;
            }

            const rawMemberName = newMember.text ?? newMemberLogin;
            const memberName = Str.isSMSLogin(rawMemberName) ? formatPhoneNumber(rawMemberName) : rawMemberName;
            const rawApproverName = employeePersonalDetails[existingApproverEmail]?.displayName ?? existingApproverEmail;
            const approverName = Str.isSMSLogin(rawApproverName) ? formatPhoneNumber(rawApproverName) : rawApproverName;

            // eslint-disable-next-line no-await-in-loop -- the admin answers one member at a time
            const result = await showConfirmModal({
                title: translate('workflowsExpensesFromPage.memberAlreadyInWorkflowTitle'),
                prompt: translate('workflowsExpensesFromPage.memberAlreadyInWorkflowPrompt', {memberName, approverName}),
                confirmText: translate('common.confirm'),
                cancelText: translate('common.cancel'),
            });
            if (result.action !== ModalActions.CONFIRM) {
                return false;
            }
        }
        return true;
    };

    return confirmMembersChange;
}

export default useConfirmApprovalWorkflowMembersChange;
