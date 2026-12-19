type AddPolicyAgentRuleParams = {
    policyID: string;
    agentRuleID: string;
    prompt: string;

    /** The server generates a title from the prompt when this is absent */
    title?: string;
};

export default AddPolicyAgentRuleParams;
