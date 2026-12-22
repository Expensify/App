type MoveIOUReportToPolicyAndInviteSubmitterParams = {
    iouReportID: string;
    policyID: string;
    policyExpenseChatReportID: string;
    policyExpenseCreatedReportActionID: string;
    changePolicyReportActionID: string;
    dmMovedReportActionID: string;
    distanceRateUpdatedReportActionID?: string;
    /** Serialized transaction IDs mapped to modified-expense and optional new-thread IDs. */
    transactionIDToReportActionAndThreadData?: string;
};

export default MoveIOUReportToPolicyAndInviteSubmitterParams;
