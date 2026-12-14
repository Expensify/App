type SetPolicyDistanceRatesEnabledParams = {
    policyID: string;
    customUnitID: string;
    customUnitRateArray: string;

    /** Optimistic action ID for the "Review your workspace settings" onboarding task the backend completes as a side effect */
    completedTaskReportActionID?: string;
};

export default SetPolicyDistanceRatesEnabledParams;
