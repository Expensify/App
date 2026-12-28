/**
 * The name suggested for the approval workflow in the editor, and the name a save gives it: what the admin typed, or the
 * suggestion when they left the field empty or never typed in it.
 */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';

import {shouldFilterExpensifyTeam} from '@libs/PolicyUtils/expensifyTeam';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {getSuggestedWorkflowName, getWorkflowMemberEmails, hasMemberApprovalWorkflowChanges, hasRuleBasedDefaultWorkflow, includesEveryWorkspaceMember} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type UseApprovalWorkflowNameParams = {
    approvalWorkflow: OnyxEntry<ApprovalWorkflowOnyx>;

    /** The steps a save would keep, which have no report total conditions in Simple */
    approversToSave: ApprovalWorkflowOnyx['approvers'];

    policy: OnyxEntry<Policy>;
};

function useApprovalWorkflowName({approvalWorkflow, approversToSave, policy}: UseApprovalWorkflowNameParams) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const hasRuleBasedDefaultSelector = (rules: OnyxCollection<Rule>) => hasRuleBasedDefaultWorkflow(getApprovalWorkflowRulesForPolicy(rules, policy?.id));
    const [hasRuleBasedDefault = false] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: hasRuleBasedDefaultSelector});

    if (!approvalWorkflow) {
        return {suggestedName: undefined, nameToSave: undefined};
    }

    // A name is stored on the workflow's rules, so workflows routed by employee settings can't have one. A member's profile first
    // shows the workflow they are in as a preview, and their changes to it make a new workflow, which is when it can be named.
    const isMemberPreview = !!approvalWorkflow.memberWorkflow && !approvalWorkflow.memberWorkflow.isConfirmed && !hasMemberApprovalWorkflowChanges(approvalWorkflow);
    const canHaveName = shouldUseApprovalWorkflowRules && (!approvalWorkflow.isDefault || hasRuleBasedDefault) && !isMemberPreview;
    if (!canHaveName) {
        return {suggestedName: undefined, nameToSave: approvalWorkflow.originalName};
    }

    // A workflow with everyone in it is saved as the default one
    const isDefault =
        approvalWorkflow.isDefault ||
        includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));
    const suggestedName = getSuggestedWorkflowName({
        approvers: approversToSave,
        isDefault,
        currency: policy?.outputCurrency ?? CONST.CURRENCY.USD,
        translate,
        convertToDisplayString,
        formatPhoneNumber,
    });
    return {suggestedName, nameToSave: approvalWorkflow.name?.trim() || suggestedName};
}

export default useApprovalWorkflowName;
