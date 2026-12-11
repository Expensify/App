type EnableDistanceRequestTaxParams = {
    policyID: string;
    customUnit: string;
    /** Stringified sourceRateID to optimistic customUnitRateID map, so the server persists the same IDs. */
    optimisticRateIDs?: string;

    /** Optimistic action ID for the "Review your workspace settings" onboarding task the backend completes as a side effect */
    completedTaskReportActionID?: string;
};

export default EnableDistanceRequestTaxParams;
