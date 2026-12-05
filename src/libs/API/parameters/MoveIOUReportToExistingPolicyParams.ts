type MoveIOUReportToExistingPolicyParams = {
    iouReportID: string;
    policyID: string;
    changePolicyReportActionID: string;
    dmMovedReportActionID: string;
    optimisticReportID?: string;
    distanceRateUpdatedReportActionID?: string;
    /** Serialized transaction IDs mapped to modified-expense and optional new-thread IDs. */
    transactionIDToReportActionAndThreadData?: string;
};

export default MoveIOUReportToExistingPolicyParams;
