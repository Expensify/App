import type ApplyToExistingDataParams from './ApplyToExistingDataParams';

type AddPolicyAgentRuleParams = {
    policyID: string;
    agentRuleID: string;
    prompt: string;
} & ApplyToExistingDataParams;

export default AddPolicyAgentRuleParams;
