type UpdateCountSyncReimbursedReportsParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether reports reimbursed in Expensify create bill payments in COUNT. */
    enabled: boolean;
};

export default UpdateCountSyncReimbursedReportsParams;
