import type ApplyToExistingDataParams from './ApplyToExistingDataParams';

type UpdatePolicyAgentRuleParams = {
    policyID: string;
    agentRuleID: string;
    prompt: string;
} & ApplyToExistingDataParams;

export default UpdatePolicyAgentRuleParams;
