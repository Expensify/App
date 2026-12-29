type UpdatePolicyAgentRuleParams = {
    policyID: string;
    agentRuleID: string;
    prompt: string;

    /** Absent keeps the title. An empty string makes the server generate a new title from the prompt. */
    title?: string;
};

export default UpdatePolicyAgentRuleParams;
