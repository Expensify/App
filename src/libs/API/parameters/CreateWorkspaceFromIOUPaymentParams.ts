type CreateWorkspaceFromIOUPaymentParams = {
    policyID: string;
    adminsChatReportID: string;
    expenseChatReportID: string;
    ownerEmail: string;
    makeMeAdmin: boolean;
    policyName: string;
    type: string;
    adminsCreatedReportActionID: string;
    expenseCreatedReportActionID: string;
    customUnitID: string;
    customUnitRateID: string;
    iouReportID: string;
    memberData: string;
    reportActionID: string | undefined;
    expenseMovedReportActionID: string | undefined;
    currency: string;
    distanceRateUpdatedReportActionID?: string;
    /** Serialized transaction IDs mapped to modified-expense and optional new-thread IDs. */
    transactionIDToReportActionAndThreadData?: string;
};

export default CreateWorkspaceFromIOUPaymentParams;
