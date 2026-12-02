type SyncPolicyToCountParams = {
    /** The workspace whose COUNT data is synced. */
    policyID: string;

    /** Makes a retried request start only one sync. */
    idempotencyKey: string;
};

export default SyncPolicyToCountParams;
