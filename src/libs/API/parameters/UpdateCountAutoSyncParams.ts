type UpdateCountAutoSyncParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether COUNT and Expensify sync automatically every day. */
    enabled: boolean;
};

export default UpdateCountAutoSyncParams;
